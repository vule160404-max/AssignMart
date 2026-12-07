import { BRAND_CONFIG } from "@/config/brand";
import { prisma } from "@/lib/db";
import { formatVnd, toSafeVndNumber } from "@/lib/codes";
import { getShopPaymentConfig } from "@/modules/payments/pay-personal-client";

interface EmailProviderConfig {
  resendApiKey: string;
  emailFrom: string;
  emailWebhookUrl: string;
  appBaseUrl: string;
}

async function getEmailProviderConfig(): Promise<EmailProviderConfig> {
  let savedResendKey = "";
  let savedFrom = "";
  let savedWebhookUrl = "";

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "NOTIFICATION_CONFIG" },
    });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value) as {
        resendApiKey?: string;
        emailFrom?: string;
        emailWebhookUrl?: string;
      };
      savedResendKey = parsed.resendApiKey?.trim() ?? "";
      savedFrom = parsed.emailFrom?.trim() ?? "";
      savedWebhookUrl = parsed.emailWebhookUrl?.trim() ?? "";
    }
  } catch {
    // Fallback cleanly to env vars
  }

  return {
    resendApiKey: savedResendKey || (process.env.RESEND_API_KEY ?? "").trim(),
    emailFrom:
      savedFrom ||
      (process.env.EMAIL_FROM ?? "").trim() ||
      `${BRAND_CONFIG.name} <no-reply@assignmart.forum>`,
    emailWebhookUrl:
      savedWebhookUrl || (process.env.EMAIL_WEBHOOK_URL ?? "").trim(),
    appBaseUrl: (
      process.env.APP_BASE_URL ||
      (process.env.VERCEL || process.env.RENDER || process.env.NETLIFY
        ? "https://assignmart.forum"
        : "http://localhost:3000")
    )
      .trim()
      .replace(/\/+$/, ""),
  };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAssignMartEmailShell(params: {
  badge: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaHref: string;
}): string {
  return `<!DOCTYPE html>
<html lang="vi">
<body style="margin:0;padding:24px;background:#F3F7FE;font-family:'Be Vietnam Pro',-apple-system,Segoe UI,Roboto,sans-serif;color:#06162D;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE5FA;border-radius:18px;padding:28px;">
    <div style="display:inline-block;background:#EEF2FC;color:#2447E5;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;margin-bottom:14px;">
      ${escapeHtml(params.badge)}
    </div>
    <h2 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#06162D;">
      ${escapeHtml(params.heading)}
    </h2>
    <div style="font-size:14.5px;line-height:1.65;color:#334155;">
      ${params.bodyHtml}
    </div>
    <div style="margin-top:24px;">
      <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;background:#2447E5;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:11px;">
        ${escapeHtml(params.ctaLabel)}
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #E5EAF5;margin:24px 0 14px;" />
    <p style="margin:0;font-size:12px;color:#64748B;">
      ${escapeHtml(BRAND_CONFIG.name)} — ${escapeHtml(BRAND_CONFIG.tagline)} Mọi trao đổi được bảo mật ẩn danh hai chiều.
    </p>
  </div>
</body>
</html>`;
}

async function dispatchEmailAndLog(params: {
  to: string;
  subject: string;
  html: string;
  preview: string;
  eventType: string;
  relatedOrderId?: string | null;
}) {
  // AssignMart operates on Telegram-only order notifications; customer/mentor emails are disabled by default.
  if (process.env.ENABLE_EMAIL_NOTIFICATIONS !== "true") {
    return { sent: false, status: "LOGGED_DEV" as const, provider: "DISABLED_TELEGRAM_ONLY" };
  }

  const cfg = await getEmailProviderConfig();

  if (cfg.resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.emailFrom,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
      });
      const ok = res.ok;
      const errText = ok ? null : (await res.text().catch(() => "Resend HTTP error")).slice(0, 300);

      await prisma.notificationLog.create({
        data: {
          channel: "EMAIL",
          eventType: params.eventType,
          recipient: params.to,
          subject: params.subject,
          bodyPreview: params.preview.slice(0, 240),
          status: ok ? "SENT" : "FAILED",
          provider: "RESEND",
          errorMessage: errText,
          relatedOrderId: params.relatedOrderId ?? null,
        },
      });
      return { sent: ok, status: ok ? "SENT" : "FAILED", provider: "RESEND" as const };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Resend network error";
      await prisma.notificationLog.create({
        data: {
          channel: "EMAIL",
          eventType: params.eventType,
          recipient: params.to,
          subject: params.subject,
          bodyPreview: params.preview.slice(0, 240),
          status: "FAILED",
          provider: "RESEND",
          errorMessage: msg.slice(0, 300),
          relatedOrderId: params.relatedOrderId ?? null,
        },
      });
      return { sent: false, status: "FAILED" as const, provider: "RESEND" as const };
    }
  }

  if (cfg.emailWebhookUrl) {
    try {
      const shopCfg = await getShopPaymentConfig();
      const bridgeSecret =
        shopCfg.webhookSecret ||
        process.env.PAY_PERSONAL_WEBHOOK_SECRET ||
        process.env.PAYMENT_WEBHOOK_SECRET ||
        "";

      const res = await fetch(cfg.emailWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(bridgeSecret ? { "X-Bridge-Secret": bridgeSecret } : {}),
        },
        body: JSON.stringify({
          action: "send_email",
          secret: bridgeSecret,
          to: params.to,
          from: cfg.emailFrom,
          subject: params.subject,
          html: params.html,
          eventType: params.eventType,
        }),
      });

      const rawText = await res.text().catch(() => "");
      let parsedBody: { ok?: boolean; error?: string } | null = null;
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText) as { ok?: boolean; error?: string };
        } catch {
          parsedBody = null;
        }
      }

      const ok = res.ok && (!parsedBody || parsedBody.ok !== false);
      const errText = ok
        ? null
        : (
            parsedBody?.error ||
            rawText ||
            "Webhook HTTP error"
          ).slice(0, 300);

      await prisma.notificationLog.create({
        data: {
          channel: "EMAIL",
          eventType: params.eventType,
          recipient: params.to,
          subject: params.subject,
          bodyPreview: params.preview.slice(0, 240),
          status: ok ? "SENT" : "FAILED",
          provider: "EMAIL_WEBHOOK",
          errorMessage: errText,
          relatedOrderId: params.relatedOrderId ?? null,
        },
      });
      return {
        sent: ok,
        status: ok ? "SENT" : "FAILED",
        provider: "EMAIL_WEBHOOK" as const,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Email webhook error";
      await prisma.notificationLog.create({
        data: {
          channel: "EMAIL",
          eventType: params.eventType,
          recipient: params.to,
          subject: params.subject,
          bodyPreview: params.preview.slice(0, 240),
          status: "FAILED",
          provider: "EMAIL_WEBHOOK",
          errorMessage: msg.slice(0, 300),
          relatedOrderId: params.relatedOrderId ?? null,
        },
      });
      return {
        sent: false,
        status: "FAILED" as const,
        provider: "EMAIL_WEBHOOK" as const,
      };
    }
  }

  // Default safe local/dev fallback — always records to NotificationLog
  await prisma.notificationLog.create({
    data: {
      channel: "EMAIL",
      eventType: params.eventType,
      recipient: params.to,
      subject: params.subject,
      bodyPreview: params.preview.slice(0, 240),
      status: "LOGGED_DEV",
      provider: "LOGGED_DEV",
      relatedOrderId: params.relatedOrderId ?? null,
    },
  });

  return { sent: false, status: "LOGGED_DEV" as const, provider: "LOGGED_DEV" as const };
}

export async function sendOrderClaimedClientEmail(params: {
  clientEmail: string;
  notifyEmail?: boolean;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  mentorAlias: string;
  deadlineAt: Date | string;
}) {
  if (params.notifyEmail === false) {
    return { skipped: true };
  }
  const cfg = await getEmailProviderConfig();
  const deadlineStr = new Date(params.deadlineAt).toLocaleString("vi-VN");
  const subject = `[${BRAND_CONFIG.name}] Đơn #${params.orderCode} đã có chuyên gia nhận thực hiện`;
  const preview = `${params.mentorAlias} đã đặt cọc cam kết đúng hẹn và bắt đầu làm bài #${params.orderCode}.`;
  const html = renderAssignMartEmailShell({
    badge: "ĐÃ CÓ NGƯỜI NHẬN BÀI",
    heading: `Bài #${params.orderCode} của bạn đã bắt đầu được thực hiện`,
    bodyHtml: `
      <p>Xin chào bạn,</p>
      <p>Đơn bài <strong>${escapeHtml(params.orderTitle)}</strong> (<code>#${escapeHtml(params.orderCode)}</code>) vừa được <strong>${escapeHtml(params.mentorAlias)}</strong> tiếp nhận cùng khoản đặt cọc cam kết đúng hẹn.</p>
      <p>• Hạn bàn giao dự kiến: <strong>${escapeHtml(deadlineStr)}</strong><br/>• Bạn có thể nhắn trao đổi yêu cầu chi tiết trực tiếp trong Phòng hợp tác ẩn danh.</p>
    `,
    ctaLabel: "Mở phòng hợp tác ẩn danh →",
    ctaHref: `${cfg.appBaseUrl}/workspace/${encodeURIComponent(params.orderCode)}`,
  });

  return dispatchEmailAndLog({
    to: params.clientEmail,
    subject,
    html,
    preview,
    eventType: "ORDER_CLAIMED_CLIENT",
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderAssignedMentorEmail(params: {
  mentorEmail: string;
  notifyEmail?: boolean;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  orderAmount: bigint | number;
  platformFeeBps: number;
  deadlineAt: Date | string;
  assignedByAdmin?: boolean;
  adminNote?: string;
}) {
  if (params.notifyEmail === false) {
    return { skipped: true };
  }
  const cfg = await getEmailProviderConfig();
  const gross = toSafeVndNumber(params.orderAmount);
  const net = gross - Math.floor((gross * params.platformFeeBps) / 10000);
  const deadlineStr = new Date(params.deadlineAt).toLocaleString("vi-VN");

  const subject = params.assignedByAdmin
    ? `[${BRAND_CONFIG.name}] Ban điều phối vừa giao đơn #${params.orderCode} cho bạn`
    : `[${BRAND_CONFIG.name}] Xác nhận nhận thực hiện đơn #${params.orderCode}`;

  const preview = `Đơn #${params.orderCode} (${params.orderTitle}) — Thù lao thực nhận ${formatVnd(net)}, hạn nộp ${deadlineStr}.`;

  const html = renderAssignMartEmailShell({
    badge: params.assignedByAdmin ? "GIAO ĐƠN TỪ QUẢN TRỊ" : "ĐÃ NHẬN ĐƠN THÀNH CÔNG",
    heading: `Sẵn sàng thực hiện đơn #${params.orderCode}`,
    bodyHtml: `
      <p>Xin chào Chuyên gia,</p>
      <p>Bạn đã được xác nhận phụ trách đơn <strong>${escapeHtml(params.orderTitle)}</strong> (<code>#${escapeHtml(params.orderCode)}</code>). Ngân sách 100% của khách đã được giữ an toàn tại sàn.</p>
      <p>• Thù lao thực nhận dự kiến: <strong>${escapeHtml(formatVnd(net))}</strong><br/>• Hạn bàn giao: <strong>${escapeHtml(deadlineStr)}</strong>${
        params.adminNote
          ? `<br/>• Ghi chú điều phối: <em>${escapeHtml(params.adminNote)}</em>`
          : ""
      }</p>
    `,
    ctaLabel: "Vào phòng làm việc ngay →",
    ctaHref: `${cfg.appBaseUrl}/workspace/${encodeURIComponent(params.orderCode)}`,
  });

  return dispatchEmailAndLog({
    to: params.mentorEmail,
    subject,
    html,
    preview,
    eventType: "ORDER_ASSIGNED_MENTOR",
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderDeliveredClientEmail(params: {
  clientEmail: string;
  notifyEmail?: boolean;
  orderId: string;
  orderCode: string;
  orderTitle: string;
}) {
  if (params.notifyEmail === false) {
    return { skipped: true };
  }
  const cfg = await getEmailProviderConfig();
  const subject = `[${BRAND_CONFIG.name}] Đơn #${params.orderCode} đã có Bản xem trước chờ bạn kiểm tra`;
  const preview = `Người làm đã nộp bài đơn #${params.orderCode}. Mở phòng làm việc kiểm tra và bấm Đồng ý nhận bài để tải file gốc.`;
  const html = renderAssignMartEmailShell({
    badge: "ĐÃ NỘP BẢN XEM TRƯỚC",
    heading: `Bài #${params.orderCode} đã hoàn thành chờ bạn nghiệm thu`,
    bodyHtml: `
      <p>Xin chào bạn,</p>
      <p>Đơn bài <strong>${escapeHtml(params.orderTitle)}</strong> (<code>#${escapeHtml(params.orderCode)}</code>) đã có Bản xem trước (đã xóa tên thật ẩn trong file).</p>
      <p>• Vui lòng mở Phòng làm việc kiểm tra nội dung. Khi ưng ý, bấm <strong>Đồng ý nhận bài</strong> để mở khóa tải file gốc!</p>
    `,
    ctaLabel: "Xem bài & Nghiệm thu ngay →",
    ctaHref: `${cfg.appBaseUrl}/workspace/${encodeURIComponent(params.orderCode)}`,
  });

  return dispatchEmailAndLog({
    to: params.clientEmail,
    subject,
    html,
    preview,
    eventType: "ORDER_DELIVERED_CLIENT",
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderSettledMentorEmail(params: {
  mentorEmail: string;
  notifyEmail?: boolean;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  netPayout: bigint | number;
}) {
  if (params.notifyEmail === false) {
    return { skipped: true };
  }
  const cfg = await getEmailProviderConfig();
  const payoutStr = formatVnd(params.netPayout);
  const subject = `[${BRAND_CONFIG.name}] Đã giải ngân +${payoutStr} đơn #${params.orderCode} vào ví của bạn`;
  const preview = `Khách đã nghiệm thu đơn #${params.orderCode}. Thù lao ${payoutStr} và tiền cọc cam kết đã hoàn vào Số dư khả dụng.`;
  const html = renderAssignMartEmailShell({
    badge: "ĐÃ GIẢI NGÂN THÙ LAO",
    heading: `Đơn #${params.orderCode} hoàn tất — Đã cộng +${payoutStr}`,
    bodyHtml: `
      <p>Xin chào Chuyên gia,</p>
      <p>Khách hàng đã đồng ý nghiệm thu đơn <strong>${escapeHtml(params.orderTitle)}</strong> (<code>#${escapeHtml(params.orderCode)}</code>).</p>
      <p>• Thù lao thực nhận <strong>+${escapeHtml(payoutStr)}</strong> (cùng 100% cọc cam kết đúng hẹn) đã được mở khóa sang <strong>Số dư khả dụng</strong> trong ví của bạn.</p>
    `,
    ctaLabel: "Kiểm tra số dư & Rút tiền →",
    ctaHref: `${cfg.appBaseUrl}/settings?tab=withdraw`,
  });

  return dispatchEmailAndLog({
    to: params.mentorEmail,
    subject,
    html,
    preview,
    eventType: "ORDER_SETTLED_MENTOR",
    relatedOrderId: params.orderId,
  });
}
