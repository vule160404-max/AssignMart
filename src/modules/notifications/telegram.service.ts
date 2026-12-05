import crypto from "node:crypto";
import sharp from "sharp";
import { BRAND_CONFIG } from "@/config/brand";
import { prisma } from "@/lib/db";
import { formatVnd, toSafeVndNumber } from "@/lib/codes";
import { findBank } from "@/modules/payments/banks";
import {
  buildVietQRImageUrl,
  generateVietQRPayload,
  normalizeAccountNumber,
} from "@/modules/payments/vietqr";

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  botUsername: string;
}

function getAppBaseUrl(): string {
  return (
    process.env.APP_BASE_URL ||
    (process.env.VERCEL ? "https://assignmart.forum" : "http://localhost:3000")
  )
    .trim()
    .replace(/\/+$/, "");
}

export async function getTelegramNotificationConfig(override?: {
  botToken?: string;
  chatId?: string;
}): Promise<TelegramConfig> {
  let savedBotToken = "";
  let savedChatId = "";
  let savedBotUsername = "";

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "NOTIFICATION_CONFIG" },
    });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value) as {
        telegramBotToken?: string;
        telegramWithdrawChatId?: string;
        telegramBotUsername?: string;
      };
      savedBotToken = parsed.telegramBotToken?.trim() ?? "";
      savedChatId = parsed.telegramWithdrawChatId?.trim() ?? "";
      savedBotUsername =
        parsed.telegramBotUsername?.trim().replace(/^@+/, "") ?? "";
    }
  } catch {
    // Ignore malformed JSON and fall back to env
  }

  return {
    botToken:
      override?.botToken?.trim() ||
      savedBotToken ||
      (process.env.TELEGRAM_BOT_TOKEN ?? "").trim(),
    chatId:
      override?.chatId?.trim() ||
      savedChatId ||
      (process.env.TELEGRAM_WITHDRAW_CHAT_ID ?? "").trim(),
    botUsername:
      savedBotUsername ||
      (process.env.TELEGRAM_BOT_USERNAME ?? "").trim().replace(/^@+/, ""),
  };
}

export function computeTelegramWebhookSecret(botToken: string): string {
  return crypto
    .createHmac("sha256", botToken.trim())
    .update("assignmart-telegram-bot-webhook-v1")
    .digest("hex")
    .slice(0, 48);
}

export function verifyTelegramWebhookSecretHeader(
  botToken: string,
  headerToken: string | null
): boolean {
  if (!botToken || !headerToken) return false;
  const expected = computeTelegramWebhookSecret(botToken);
  const actual = headerToken.trim();
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(actual, "utf8")
  );
}

export async function resolveTelegramBotUsername(
  overrideToken?: string
): Promise<string | null> {
  const cfg = await getTelegramNotificationConfig(
    overrideToken ? { botToken: overrideToken } : undefined
  );
  if (cfg.botUsername && !overrideToken) {
    return cfg.botUsername;
  }
  if (!cfg.botToken) {
    return cfg.botUsername || null;
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/getMe`,
      { cache: "no-store" }
    );
    if (!res.ok) return cfg.botUsername || null;
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { username?: string };
    };
    const fetchedUsername = data.result?.username?.trim().replace(/^@+/, "");
    if (!fetchedUsername) return cfg.botUsername || null;

    // Cache botUsername in NOTIFICATION_CONFIG so subsequent loads don't hit getMe
    try {
      const existingRow = await prisma.systemSetting.findUnique({
        where: { key: "NOTIFICATION_CONFIG" },
      });
      const existingObj = existingRow?.value
        ? (JSON.parse(existingRow.value) as Record<string, unknown>)
        : {};
      if (existingObj.telegramBotUsername !== fetchedUsername) {
        const merged = { ...existingObj, telegramBotUsername: fetchedUsername };
        await prisma.systemSetting.upsert({
          where: { key: "NOTIFICATION_CONFIG" },
          update: { value: JSON.stringify(merged) },
          create: {
            key: "NOTIFICATION_CONFIG",
            value: JSON.stringify(merged),
            description: "Cấu hình Telegram Bot & Email thông báo đơn",
          },
        });
      }
    } catch {
      // Non-fatal cache write
    }

    return fetchedUsername;
  } catch {
    return cfg.botUsername || null;
  }
}

export async function registerTelegramBotWebhook(params: {
  appBaseUrl: string;
  botToken?: string;
}): Promise<{
  ok: boolean;
  botUsername: string | null;
  webhookUrl?: string;
  message: string;
}> {
  const cfg = await getTelegramNotificationConfig(
    params.botToken ? { botToken: params.botToken } : undefined
  );
  if (!cfg.botToken) {
    return {
      ok: false,
      botUsername: null,
      message: "Chưa có Telegram Bot Token để kích hoạt Webhook.",
    };
  }

  const botUsername = await resolveTelegramBotUsername(cfg.botToken);
  const cleanOrigin = params.appBaseUrl.trim().replace(/\/+$/, "");

  if (!cleanOrigin.startsWith("https://")) {
    return {
      ok: true,
      botUsername,
      message: botUsername
        ? `Đã xác nhận Bot @${botUsername}. Đang chạy nội bộ HTTP nên dùng chế độ kiểm tra trực tiếp (khi chạy trên https://assignmart.forum hệ thống tự gắn Webhook tức thì).`
        : "Đang chạy HTTP nội bộ — Webhook Telegram yêu cầu HTTPS.",
    };
  }

  const webhookUrl = `${cleanOrigin}/api/webhooks/telegram`;
  const secretToken = computeTelegramWebhookSecret(cfg.botToken);

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/setWebhook`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: secretToken,
          allowed_updates: ["message"],
          drop_pending_updates: false,
        }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        botUsername,
        webhookUrl,
        message: `Không thể đăng ký Webhook Telegram: ${data.description || "HTTP error"}`,
      };
    }

    return {
      ok: true,
      botUsername,
      webhookUrl,
      message: `Đã kích hoạt Bot ${botUsername ? `@${botUsername}` : ""} nhận kết nối tự động từ Khách hàng & Người làm bài tại ${webhookUrl}!`,
    };
  } catch (err) {
    return {
      ok: false,
      botUsername,
      webhookUrl,
      message:
        err instanceof Error
          ? err.message
          : "Lỗi mạng khi gọi setWebhook Telegram.",
    };
  }
}

export async function ensureUserTelegramLinkToken(
  userId: string
): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramLinkToken: true },
  });
  if (existing?.telegramLinkToken) {
    return existing.telegramLinkToken;
  }

  const token = `am_tg_${crypto.randomBytes(12).toString("hex")}`;
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { telegramLinkToken: token },
    select: { telegramLinkToken: true },
  });
  return updated.telegramLinkToken!;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendDirectTelegramHtmlMessage(params: {
  botToken: string;
  chatId: string;
  html: string;
  ctaLabel?: string;
  ctaHref?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const canUseInlineUrl =
    Boolean(params.ctaLabel && params.ctaHref) &&
    Boolean(params.ctaHref?.startsWith("https://"));

  const finalHtml =
    !canUseInlineUrl && params.ctaHref
      ? `${params.html}\n\n🔗 ${escapeHtml(params.ctaLabel || "Xem chi tiết")}: ${escapeHtml(params.ctaHref)}`
      : params.html;

  const body: Record<string, unknown> = {
    chat_id: params.chatId,
    text: finalHtml,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };

  if (canUseInlineUrl) {
    body.reply_markup = {
      inline_keyboard: [
        [
          {
            text: params.ctaLabel,
            url: params.ctaHref,
          },
        ],
      ],
    };
  }

  const res = await fetch(
    `https://api.telegram.org/bot${params.botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (res.ok) {
    return { ok: true };
  }
  const errText = await res.text().catch(() => "Telegram sendMessage error");
  return { ok: false, error: errText.slice(0, 260) };
}

export async function handleInboundTelegramUpdate(update: unknown): Promise<{
  handled: boolean;
  linkedUserId?: string;
}> {
  if (!update || typeof update !== "object") {
    return { handled: false };
  }
  const msg = (update as { message?: Record<string, unknown> }).message;
  if (!msg || typeof msg !== "object") {
    return { handled: false };
  }

  const chat = msg.chat as { id?: number | string; type?: string } | undefined;
  const from = msg.from as { username?: string; first_name?: string } | undefined;
  const rawText = typeof msg.text === "string" ? msg.text.trim() : "";

  if (!chat?.id || !rawText) {
    return { handled: false };
  }

  // Only process /start commands in private user chats so channel messages aren't echoed
  if (chat.type && chat.type !== "private") {
    return { handled: false };
  }

  const startMatch = rawText.match(/^\/start(?:\s+([A-Za-z0-9_-]{6,64}))?/i);
  if (!startMatch) {
    return { handled: false };
  }

  const cfg = await getTelegramNotificationConfig();
  const chatIdStr = String(chat.id);
  const tgUsername = from?.username?.trim() || null;
  const startToken = startMatch[1]?.trim() || "";
  const appBase = getAppBaseUrl();

  if (startToken && startToken.startsWith("am_tg_")) {
    const user = await prisma.user.findUnique({
      where: { telegramLinkToken: startToken },
      select: { id: true, publicCode: true, role: true },
    });

    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          telegramChatId: chatIdStr,
          telegramUsername: tgUsername,
          notifyTelegram: true,
        },
      });

      const roleLabel =
        user.role === "MENTOR"
          ? `Người nhận bài #${user.publicCode.replace(/^#+/, "")}`
          : user.role === "ADMIN"
            ? `Quản trị #${user.publicCode.replace(/^#+/, "")}`
            : `Khách đặt bài #${user.publicCode.replace(/^#+/, "")}`;

      if (cfg.botToken) {
        await sendDirectTelegramHtmlMessage({
          botToken: cfg.botToken,
          chatId: chatIdStr,
          html: [
            `<b>✅ KẾT NỐI THÀNH CÔNG — ${escapeHtml(BRAND_CONFIG.name.toUpperCase())}</b>`,
            `Tài khoản ẩn danh <b>${escapeHtml(roleLabel)}</b> đã được liên kết với Telegram này.`,
            ``,
            `• Từ bây giờ, mỗi khi đơn hàng có người nhận, có bài nộp xem trước, yêu cầu chỉnh sửa hoặc nghiệm thu giải ngân, Bot sẽ báo ngay tại đây (song song với Email).`,
            `• Bạn có thể bật/tắt thông báo bất cứ lúc nào tại mục <b>Cài đặt ⚙️</b> trên web.`,
          ].join("\n"),
          ctaLabel: "Quay lại AssignMart →",
          ctaHref:
            user.role === "MENTOR" ? `${appBase}/mentor` : `${appBase}/client`,
        }).catch(() => undefined);
      }

      await prisma.notificationLog
        .create({
          data: {
            channel: "TELEGRAM",
            eventType: "TELEGRAM_USER_LINKED",
            recipient: tgUsername ? `@${tgUsername} (${chatIdStr})` : chatIdStr,
            subject: `Liên kết Telegram ${roleLabel}`,
            bodyPreview: `Đã liên kết nhận thông báo đơn hàng tự động cho ${roleLabel}.`,
            status: "SENT",
            provider: "TELEGRAM_BOT",
          },
        })
        .catch(() => undefined);

      return { handled: true, linkedUserId: user.id };
    }
  }

  if (cfg.botToken) {
    await sendDirectTelegramHtmlMessage({
      botToken: cfg.botToken,
      chatId: chatIdStr,
      html: [
        `<b>👋 Xin chào bạn đến với Bot Thông Báo Đơn Hàng ${escapeHtml(BRAND_CONFIG.name)}!</b>`,
        `Để liên kết đúng với tài khoản ẩn danh của bạn trên sàn, vui lòng mở trang <b>Cài đặt ⚙️</b> trên web và bấm nút <b>"Mở Telegram & Bấm Start"</b>.`,
      ].join("\n"),
      ctaLabel: "Mở Cài đặt AssignMart →",
      ctaHref: `${appBase}/settings?tab=bank`,
    }).catch(() => undefined);
  }

  return { handled: true };
}

/**
 * Fallback polling check when webhook isn't active (e.g. local dev HTTP).
 * If a webhook URL is already active on Telegram, skips getUpdates (since Telegram
 * forbids getUpdates while a webhook is set — the webhook handles it automatically).
 */
export async function pollTelegramUpdatesForUserLink(
  userId: string
): Promise<boolean> {
  const cfg = await getTelegramNotificationConfig();
  if (!cfg.botToken) return false;

  try {
    const whRes = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/getWebhookInfo`,
      { cache: "no-store" }
    );
    if (whRes.ok) {
      const whJson = (await whRes.json()) as {
        result?: { url?: string };
      };
      if (whJson.result?.url) {
        const refreshed = await prisma.user.findUnique({
          where: { id: userId },
          select: { telegramChatId: true },
        });
        return Boolean(refreshed?.telegramChatId);
      }
    }

    const updRes = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/getUpdates?limit=30&allowed_updates=%5B%22message%22%5D`,
      { cache: "no-store" }
    );
    if (!updRes.ok) return false;

    const updJson = (await updRes.json()) as {
      ok?: boolean;
      result?: Array<{ update_id: number; message?: Record<string, unknown> }>;
    };
    let maxUpdateId = 0;
    for (const item of updJson.result ?? []) {
      if (item.update_id > maxUpdateId) {
        maxUpdateId = item.update_id;
      }
      await handleInboundTelegramUpdate(item);
    }
    if (maxUpdateId > 0) {
      await fetch(
        `https://api.telegram.org/bot${cfg.botToken}/getUpdates?offset=${maxUpdateId + 1}&limit=1`,
        { cache: "no-store" }
      ).catch(() => undefined);
    }

    const refreshed = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true },
    });
    return Boolean(refreshed?.telegramChatId);
  } catch {
    return false;
  }
}

export async function sendUserOrderTelegramAlert(params: {
  userId: string;
  eventType: string;
  badge: string;
  heading: string;
  lines: string[];
  ctaLabel: string;
  ctaPath: string;
  relatedOrderId?: string;
}): Promise<{
  sent: boolean;
  skipped?: boolean;
  status?: "SENT" | "LOGGED_DEV" | "FAILED";
}> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      id: true,
      publicCode: true,
      telegramChatId: true,
      telegramUsername: true,
      notifyTelegram: true,
    },
  });

  if (!user || !user.telegramChatId || user.notifyTelegram === false) {
    return { sent: false, skipped: true };
  }

  const cfg = await getTelegramNotificationConfig();
  const appBase = getAppBaseUrl();
  const ctaHref = `${appBase}${params.ctaPath.startsWith("/") ? params.ctaPath : `/${params.ctaPath}`}`;
  const recipientLabel = user.telegramUsername
    ? `@${user.telegramUsername} (${user.telegramChatId})`
    : user.telegramChatId;

  const html = [
    `<b>🔔 [${escapeHtml(params.badge)}] — ${escapeHtml(BRAND_CONFIG.name.toUpperCase())}</b>`,
    `<b>${escapeHtml(params.heading)}</b>`,
    ``,
    ...params.lines,
  ].join("\n");

  const previewText = params.lines
    .join(" | ")
    .replace(/<[^>]+>/g, "")
    .slice(0, 240);

  if (!cfg.botToken) {
    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: params.eventType,
        recipient: recipientLabel,
        subject: params.heading,
        bodyPreview: previewText,
        status: "LOGGED_DEV",
        provider: "LOCAL_DEV_LOG",
        relatedOrderId: params.relatedOrderId ?? null,
      },
    });
    return { sent: false, status: "LOGGED_DEV" };
  }

  try {
    const sendRes = await sendDirectTelegramHtmlMessage({
      botToken: cfg.botToken,
      chatId: user.telegramChatId,
      html,
      ctaLabel: params.ctaLabel,
      ctaHref,
    });

    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: params.eventType,
        recipient: recipientLabel,
        subject: params.heading,
        bodyPreview: previewText,
        status: sendRes.ok ? "SENT" : "FAILED",
        provider: "TELEGRAM_BOT",
        errorMessage: sendRes.ok ? null : (sendRes.error ?? null),
        relatedOrderId: params.relatedOrderId ?? null,
      },
    });

    return {
      sent: sendRes.ok,
      status: sendRes.ok ? "SENT" : "FAILED",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Telegram send error";
    await prisma.notificationLog
      .create({
        data: {
          channel: "TELEGRAM",
          eventType: params.eventType,
          recipient: recipientLabel,
          subject: params.heading,
          bodyPreview: previewText,
          status: "FAILED",
          provider: "TELEGRAM_BOT",
          errorMessage: msg.slice(0, 260),
          relatedOrderId: params.relatedOrderId ?? null,
        },
      })
      .catch(() => undefined);
    return { sent: false, status: "FAILED" };
  }
}

export async function sendOrderApprovedClientTelegram(params: {
  clientId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  orderAmount: bigint | number;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_APPROVED_CLIENT",
    badge: "ĐÃ ĐĂNG LÊN SẢNH ĐƠN",
    heading: `Đơn #${params.orderCode} đã được duyệt đăng tìm người làm`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Tiền sàn đang giữ hộ: <b>${escapeHtml(formatVnd(params.orderAmount))}</b>`,
      `• Ngay khi có chuyên gia đặt cọc nhận bài, hệ thống sẽ báo cho bạn tại đây.`,
    ],
    ctaLabel: "Xem tiến độ đơn hàng →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderClaimedClientTelegram(params: {
  clientId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  mentorAlias: string;
  deadlineAt: Date | string;
}) {
  const deadlineStr = new Date(params.deadlineAt).toLocaleString("vi-VN");
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_CLAIMED_CLIENT",
    badge: "ĐÃ CÓ NGƯỜI NHẬN ĐƠN",
    heading: `Đơn #${params.orderCode} đã bắt đầu được thực hiện`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Người phụ trách: <b>${escapeHtml(params.mentorAlias)}</b> (đã khóa cọc cam kết đúng hẹn)`,
      `• Hạn bàn giao dự kiến: <b>${escapeHtml(deadlineStr)}</b>`,
    ],
    ctaLabel: "Mở phòng hợp tác ẩn danh →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderAssignedMentorTelegram(params: {
  mentorId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  orderAmount: bigint | number;
  platformFeeBps: number;
  deadlineAt: Date | string;
  assignedByAdmin?: boolean;
  adminNote?: string;
}) {
  const gross = toSafeVndNumber(params.orderAmount);
  const net = gross - Math.floor((gross * params.platformFeeBps) / 10000);
  const deadlineStr = new Date(params.deadlineAt).toLocaleString("vi-VN");
  const lines = [
    `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
    `• Thù lao thực nhận dự kiến: <b>${escapeHtml(formatVnd(net))}</b>`,
    `• Hạn bàn giao: <b>${escapeHtml(deadlineStr)}</b>`,
  ];
  if (params.adminNote) {
    lines.push(`• Ghi chú điều phối: <i>${escapeHtml(params.adminNote)}</i>`);
  }

  return sendUserOrderTelegramAlert({
    userId: params.mentorId,
    eventType: "ORDER_ASSIGNED_MENTOR",
    badge: params.assignedByAdmin
      ? "QUẢN TRỊ GIAO ĐƠN"
      : "NHẬN ĐƠN THÀNH CÔNG",
    heading: `Bạn đang phụ trách đơn #${params.orderCode}`,
    lines,
    ctaLabel: "Vào phòng làm việc ngay →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderDeliveredClientTelegram(params: {
  clientId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_DELIVERED_CLIENT",
    badge: "ĐÃ CÓ BẢN XEM TRƯỚC",
    heading: `Đơn #${params.orderCode} đã được nộp bài chờ bạn kiểm tra`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Vui lòng mở Phòng làm việc xem Bản xem trước. Khi ưng ý, bấm <b>Đồng ý nhận bài</b> để mở khóa file gốc!`,
    ],
    ctaLabel: "Xem bài & Nghiệm thu ngay →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderRevisionMentorTelegram(params: {
  mentorId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  revisionCount: number;
  reason: string;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.mentorId,
    eventType: "ORDER_REVISION_MENTOR",
    badge: `YÊU CẦU CHỈNH SỬA LẦN ${params.revisionCount}`,
    heading: `Khách hàng vừa gửi góp ý chỉnh sửa cho đơn #${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Nội dung cần sửa: <i>${escapeHtml(params.reason.slice(0, 220))}</i>`,
    ],
    ctaLabel: "Vào phòng làm việc xử lý →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderSettledMentorTelegram(params: {
  mentorId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  netPayout: bigint | number;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.mentorId,
    eventType: "ORDER_SETTLED_MENTOR",
    badge: "ĐÃ GIẢI NGÂN THÙ LAO",
    heading: `Khách đã nghiệm thu đơn #${params.orderCode} thành công!`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Thù lao đã cộng vào Số dư khả dụng: <b>+${escapeHtml(formatVnd(params.netPayout))}</b> (đã hoàn trả 100% cọc cam kết đúng hẹn)`,
    ],
    ctaLabel: "Kiểm tra số dư ví →",
    ctaPath: `/settings?tab=withdraw`,
    relatedOrderId: params.orderId,
  });
}

async function sendVietQrPhotoToTelegram(params: {
  botToken: string;
  chatId: string;
  qrImageUrl: string;
  captionHtml: string;
}): Promise<{ ok: boolean; error?: string }> {
  let lastErr = "";

  // 1. Fetch VietQR image server-side (img.vietqr.io returns SVG under .png URL and blocks Telegram's URL fetcher)
  try {
    const imgRes = await fetch(params.qrImageUrl, { cache: "no-store" });
    if (imgRes.ok) {
      const rawBuf = Buffer.from(await imgRes.arrayBuffer());
      const pngBuf = await sharp(rawBuf, { density: 180 })
        .flatten({ background: "#ffffff" })
        .png()
        .toBuffer();

      const form = new FormData();
      form.append("chat_id", params.chatId);
      form.append("parse_mode", "HTML");
      form.append("caption", params.captionHtml);
      form.append(
        "photo",
        new Blob([new Uint8Array(pngBuf)], { type: "image/png" }),
        "vietqr-payout.png"
      );

      const photoRes = await fetch(
        `https://api.telegram.org/bot${params.botToken}/sendPhoto`,
        {
          method: "POST",
          body: form,
        }
      );

      if (photoRes.ok) {
        return { ok: true };
      }
      lastErr = await photoRes.text().catch(() => "Telegram sendPhoto error");
    } else {
      lastErr = `VietQR HTTP ${imgRes.status}`;
    }
  } catch (err) {
    lastErr =
      err instanceof Error ? err.message : "VietQR PNG conversion error";
  }

  // 2. Fallback: send caption + clickable VietQR link via sendMessage
  const msgRes = await fetch(
    `https://api.telegram.org/bot${params.botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: params.chatId,
        text: `${params.captionHtml}\n\n🔗 <a href="${params.qrImageUrl}">Mở ảnh VietQR quét thanh toán</a>`,
        parse_mode: "HTML",
      }),
    }
  );

  if (msgRes.ok) {
    return { ok: true };
  }
  const fallbackErr = await msgRes
    .text()
    .catch(() => lastErr || "Telegram HTTP error");
  return { ok: false, error: fallbackErr };
}

export interface WithdrawalTelegramPayload {
  id: string;
  withdrawalCode?: string | null;
  userId: string;
  userPublicCode?: string | null;
  amount: bigint | number;
  bankCode?: string | null;
  bankBin?: string | null;
  bankName: string;
  bankAccountNoEncrypted: string;
  bankAccountHolder: string;
  reconciledBalanceBefore?: number | null;
}

export async function sendWithdrawalTelegramAlert(
  withdrawal: WithdrawalTelegramPayload
): Promise<{
  sent: boolean;
  status: "SENT" | "LOGGED_DEV" | "FAILED";
  qrImageUrl: string;
  qrPayload: string;
  error?: string;
}> {
  const bank = findBank(withdrawal.bankCode || withdrawal.bankName);
  const bankCode = bank?.code || withdrawal.bankCode || "VCB";
  const bankBin = bank?.bin || withdrawal.bankBin || "970436";
  const bankShort = bank?.shortName || withdrawal.bankName;
  const cleanAcc = normalizeAccountNumber(withdrawal.bankAccountNoEncrypted);
  const amountNum = toSafeVndNumber(withdrawal.amount);
  const wdCode = withdrawal.withdrawalCode || withdrawal.id;
  const addInfo = `HOAN TIEN ${wdCode}`;

  const qrImageUrl = buildVietQRImageUrl({
    bankCode,
    accountNumber: cleanAcc,
    accountHolder: withdrawal.bankAccountHolder,
    amount: amountNum,
    addInfo,
    template: "compact2",
  });

  const qrPayload = generateVietQRPayload({
    bin: bankBin,
    accountNumber: cleanAcc,
    amount: amountNum,
    addInfo,
  });

  const userAlias = withdrawal.userPublicCode
    ? `#${withdrawal.userPublicCode.replace(/^#+/, "")}`
    : withdrawal.userId;

  const captionHtml = [
    `<b>💸 LỆNH RÚT TIỀN MỚI — ASSIGNMART</b>`,
    `• Mã lệnh: <code>${escapeHtml(wdCode)}</code>`,
    `• Thành viên: <b>${escapeHtml(userAlias)}</b>`,
    `• Số tiền rút: <b>${escapeHtml(formatVnd(amountNum))}</b>`,
    `• Ngân hàng: <b>${escapeHtml(bankShort)}</b> (BIN <code>${escapeHtml(bankBin)}</code>)`,
    `• Số tài khoản: <code>${escapeHtml(cleanAcc)}</code>`,
    `• Chủ tài khoản: <b>${escapeHtml(withdrawal.bankAccountHolder)}</b>`,
    `• Nội dung CK: <code>${escapeHtml(addInfo)}</code>`,
    `• Đối soát sổ cái: <b>✅ HỢP LỆ (HMAC + Ledger Verified)</b>`,
  ].join("\n");

  const cfg = await getTelegramNotificationConfig();

  if (!cfg.botToken || !cfg.chatId) {
    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "WITHDRAWAL_PAYOUT_QR",
        recipient: "TELEGRAM_UNCONFIGURED",
        subject: `Lệnh rút ${wdCode} (${formatVnd(amountNum)})`,
        bodyPreview: `${bankShort} ${cleanAcc} - ${withdrawal.bankAccountHolder} - ${formatVnd(amountNum)}`,
        status: "LOGGED_DEV",
        provider: "LOCAL_DEV_LOG",
        relatedWithdrawalId: withdrawal.id,
      },
    });

    return {
      sent: false,
      status: "LOGGED_DEV",
      qrImageUrl,
      qrPayload,
    };
  }

  try {
    const sendResult = await sendVietQrPhotoToTelegram({
      botToken: cfg.botToken,
      chatId: cfg.chatId,
      qrImageUrl,
      captionHtml,
    });

    const ok = sendResult.ok;
    const errText = sendResult.error ?? "";

    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "WITHDRAWAL_PAYOUT_QR",
        recipient: cfg.chatId,
        subject: `Lệnh rút ${wdCode} (${formatVnd(amountNum)})`,
        bodyPreview: `${bankShort} ${cleanAcc} - ${withdrawal.bankAccountHolder} - ${formatVnd(amountNum)}`,
        status: ok ? "SENT" : "FAILED",
        provider: "TELEGRAM_BOT",
        errorMessage: ok ? null : errText.slice(0, 300),
        relatedWithdrawalId: withdrawal.id,
      },
    });

    return {
      sent: ok,
      status: ok ? "SENT" : "FAILED",
      qrImageUrl,
      qrPayload,
      ...(ok ? {} : { error: errText.slice(0, 200) }),
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Lỗi kết nối Telegram";
    await prisma.notificationLog
      .create({
        data: {
          channel: "TELEGRAM",
          eventType: "WITHDRAWAL_PAYOUT_QR",
          recipient: cfg.chatId,
          subject: `Lệnh rút ${wdCode}`,
          bodyPreview: `${bankShort} ${cleanAcc} - ${formatVnd(amountNum)}`,
          status: "FAILED",
          provider: "TELEGRAM_BOT",
          errorMessage: errMsg.slice(0, 300),
          relatedWithdrawalId: withdrawal.id,
        },
      })
      .catch(() => undefined);

    return {
      sent: false,
      status: "FAILED",
      qrImageUrl,
      qrPayload,
      error: errMsg,
    };
  }
}

export async function sendTelegramTestAlert(override?: {
  botToken?: string;
  chatId?: string;
}): Promise<{
  ok: boolean;
  status: "SENT" | "LOGGED_DEV" | "FAILED";
  message: string;
}> {
  const cfg = await getTelegramNotificationConfig(override);
  const sampleQr = buildVietQRImageUrl({
    bankCode: "MB",
    accountNumber: "0901234567",
    accountHolder: "ASSIGNMART TEST",
    amount: 50000,
    addInfo: "HOAN TIEN WD TEST",
    template: "compact2",
  });

  if (!cfg.botToken || !cfg.chatId) {
    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "TELEGRAM_TEST_ALERT",
        recipient: "TELEGRAM_UNCONFIGURED",
        subject: "Kiểm tra kết nối Telegram Bot",
        bodyPreview:
          "Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_WITHDRAW_CHAT_ID — đã ghi nhận LOGGED_DEV.",
        status: "LOGGED_DEV",
        provider: "LOCAL_DEV_LOG",
      },
    });
    return {
      ok: true,
      status: "LOGGED_DEV",
      message:
        "Chưa cấu hình Bot Token / Chat ID thật — đã ghi nhận bản ghi kiểm thử vào Nhật ký Thông báo (LOGGED_DEV).",
    };
  }

  try {
    const sendResult = await sendVietQrPhotoToTelegram({
      botToken: cfg.botToken,
      chatId: cfg.chatId,
      qrImageUrl: sampleQr,
      captionHtml:
        "<b>✅ KẾT NỐI TELEGRAM THÀNH CÔNG — ASSIGNMART</b>\nBot đã sẵn sàng gửi mã VietQR rút tiền cho Quản trị viên & báo đơn hàng tức thì cho Khách / Người làm bài.",
    });

    const ok = sendResult.ok;
    const errBody = sendResult.error ?? "";

    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "TELEGRAM_TEST_ALERT",
        recipient: cfg.chatId,
        subject: "Kiểm tra kết nối Telegram Bot",
        bodyPreview: ok
          ? "Đã gửi ảnh VietQR mẫu 50.000đ lên kênh Telegram quản trị."
          : `Lỗi gửi Telegram: ${errBody.slice(0, 160)}`,
        status: ok ? "SENT" : "FAILED",
        provider: "TELEGRAM_BOT",
        errorMessage: ok ? null : errBody.slice(0, 300),
      },
    });

    return {
      ok,
      status: ok ? "SENT" : "FAILED",
      message: ok
        ? "Đã gửi tin nhắn kèm mã VietQR mẫu tới Telegram thành công!"
        : `Gửi Telegram thất bại: ${errBody.slice(0, 160)}`,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Lỗi mạng khi gọi Telegram API";
    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "TELEGRAM_TEST_ALERT",
        recipient: cfg.chatId,
        subject: "Kiểm tra kết nối Telegram Bot",
        bodyPreview: msg.slice(0, 200),
        status: "FAILED",
        provider: "TELEGRAM_BOT",
        errorMessage: msg.slice(0, 300),
      },
    });
    return {
      ok: false,
      status: "FAILED",
      message: msg,
    };
  }
}
