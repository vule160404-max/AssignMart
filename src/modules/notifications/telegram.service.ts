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
import {
  formatVnDateTime,
  getRecentUserDeposits,
  recordUserActivity,
} from "@/modules/activity/activity.service";

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  botUsername: string;
}

function getAppBaseUrl(): string {
  return (
    process.env.APP_BASE_URL ||
    (process.env.VERCEL || process.env.RENDER || process.env.NETLIFY
      ? "https://assignmart.forum"
      : "http://localhost:3000")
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
  const expectedBuf = Buffer.from(computeTelegramWebhookSecret(botToken), "utf8");
  const actualBuf = Buffer.from(headerToken.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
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

  // Only process private 1-on-1 user chats with the personal notification bot
  if (chat.type && chat.type !== "private") {
    return { handled: false };
  }

  const cfg = await getTelegramNotificationConfig();
  const chatIdStr = String(chat.id);
  const tgUsername = from?.username?.trim() || null;
  const appBase = getAppBaseUrl();

  // Step 1: Secure single-use cryptographic deep-link token (/start am_tg_<hex> or pasted am_tg_<hex>)
  // NEVER link by public web username, which would allow unauthenticated notification hijacking!
  const startMatch = rawText.match(/^\/start(?:\s+(\S+))?/i);
  const candidateToken = startMatch
    ? (startMatch[1] ?? "").trim()
    : /^am_tg_[a-f0-9]{16,64}$/i.test(rawText)
      ? rawText.trim()
      : "";

  if (!candidateToken) {
    if (startMatch || !rawText.startsWith("/")) {
      if (cfg.botToken) {
        await sendDirectTelegramHtmlMessage({
          botToken: cfg.botToken,
          chatId: chatIdStr,
          html: [
            `<b>🔐 Liên kết bảo mật AssignMart Bot</b>`,
            `Để bảo vệ tài khoản và số dư ví, vui lòng mở <b>Cài đặt → Thông báo Telegram</b> trên web AssignMart rồi bấm trực tiếp nút <b>Mở Telegram Bot</b> (hoặc quét mã QR liên kết riêng của bạn).`,
          ].join("\n"),
          ctaLabel: "Mở Cài đặt AssignMart →",
          ctaHref: `${appBase}/settings`,
        }).catch(() => undefined);
      }
      return { handled: true };
    }
    return { handled: false };
  }

  if (!/^am_tg_[a-f0-9]{16,64}$/i.test(candidateToken)) {
    if (cfg.botToken) {
      await sendDirectTelegramHtmlMessage({
        botToken: cfg.botToken,
        chatId: chatIdStr,
        html: `<b>⚠️ Mã liên kết không hợp lệ hoặc đã hết hạn</b>\nVui lòng bấm lại nút <b>Mở Telegram Bot</b> từ trang Cài đặt trên web AssignMart.`,
        ctaLabel: "Mở Cài đặt AssignMart →",
        ctaHref: `${appBase}/settings`,
      }).catch(() => undefined);
    }
    return { handled: true };
  }

  const user = await prisma.user.findUnique({
    where: { telegramLinkToken: candidateToken },
    select: {
      id: true,
      publicCode: true,
      username: true,
      role: true,
      status: true,
      mentorProfile: { select: { username: true } },
    },
  });

  if (!user || user.status !== "ACTIVE") {
    if (cfg.botToken) {
      await sendDirectTelegramHtmlMessage({
        botToken: cfg.botToken,
        chatId: chatIdStr,
        html: `<b>❌ Mã liên kết đã hết hạn hoặc đã được sử dụng</b>\nVui lòng tải lại trang Cài đặt trên AssignMart để lấy đường dẫn kết nối mới.`,
        ctaLabel: "Mở Cài đặt AssignMart →",
        ctaHref: `${appBase}/settings`,
      }).catch(() => undefined);
    }
    return { handled: true };
  }

  // Atomically consume the single-use link token so replay is impossible
  const consumed = await prisma.user.updateMany({
    where: {
      id: user.id,
      telegramLinkToken: candidateToken,
      status: "ACTIVE",
    },
    data: {
      telegramChatId: chatIdStr,
      telegramUsername: tgUsername,
      notifyTelegram: true,
      telegramLinkToken: null,
    },
  });

  if (consumed.count === 0) {
    return { handled: true };
  }

  const webUsername =
    user.username || user.mentorProfile?.username || user.publicCode.replace(/^#+/, "");
  const roleName =
    user.role === "MENTOR"
      ? "Mentor"
      : user.role === "ADMIN"
        ? "Admin"
        : "Khách hàng";
  const identityLabel = `@${webUsername} · ${roleName} (#${user.publicCode.replace(/^#+/, "")})`;

  if (cfg.botToken) {
    await sendDirectTelegramHtmlMessage({
      botToken: cfg.botToken,
      chatId: chatIdStr,
      html: [
        `<b>✅ ĐÃ LIÊN KẾT TELEGRAM</b>`,
        `• Tài khoản: <b>${escapeHtml(identityLabel)}</b>`,
        `• Trạng thái: <b>Bật thông báo đơn &amp; ví</b>`,
      ].join("\n"),
      ctaLabel: "Vào AssignMart →",
      ctaHref:
        user.role === "MENTOR" ? `${appBase}/mentor` : `${appBase}/client`,
    }).catch(() => undefined);
  }

  await recordUserActivity({
    userId: user.id,
    actorRole: user.role,
    actionType: "TELEGRAM_LINKED",
    title: `Đã xác nhận Username @${webUsername} trên Telegram Bot${tgUsername ? ` (@${tgUsername})` : ""}`,
    detail: `Đồng bộ tài khoản ${identityLabel} với Chat ID ${chatIdStr}.`,
  });

  await prisma.notificationLog
    .create({
      data: {
        channel: "TELEGRAM",
        eventType: "TELEGRAM_USER_LINKED",
        recipient: tgUsername ? `@${tgUsername} (${chatIdStr})` : chatIdStr,
        subject: `Liên kết Telegram ${identityLabel}`,
        bodyPreview: `Đã liên kết nhận thông báo đơn hàng cá nhân cho ${identityLabel}.`,
        status: "SENT",
        provider: "TELEGRAM_BOT",
      },
    })
    .catch(() => undefined);

  return { handled: true, linkedUserId: user.id };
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
      role: true,
      publicCode: true,
      username: true,
      telegramChatId: true,
      telegramUsername: true,
      notifyTelegram: true,
      mentorProfile: { select: { username: true } },
    },
  });

  const webUsername = user?.username || user?.mentorProfile?.username || null;
  if (
    !user ||
    (!webUsername && user.role !== "ADMIN") ||
    !user.telegramChatId ||
    user.notifyTelegram === false
  ) {
    return { sent: false, skipped: true };
  }

  const cfg = await getTelegramNotificationConfig();
  const appBase = getAppBaseUrl();
  const ctaHref = `${appBase}${params.ctaPath.startsWith("/") ? params.ctaPath : `/${params.ctaPath}`}`;
  const recipientLabel = user.telegramUsername
    ? `@${user.telegramUsername} (${user.telegramChatId})`
    : user.telegramChatId;

  const html = [
    `<b>[${escapeHtml(params.badge)}]</b> ${escapeHtml(params.heading)}`,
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
    badge: "ĐƠN ĐÃ DUYỆT",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Tạm giữ: <b>${escapeHtml(formatVnd(params.orderAmount))}</b> · Trạng thái: <b>Đang mở nhận</b>`,
    ],
    ctaLabel: "Xem đơn →",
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
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_CLAIMED_CLIENT",
    badge: "ĐÃ CÓ NGƯỜI NHẬN",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Phụ trách: <b>${escapeHtml(params.mentorAlias)}</b>`,
      `• Hạn giao: <b>${escapeHtml(formatVnDateTime(params.deadlineAt))}</b>`,
    ],
    ctaLabel: "Mở phòng làm việc →",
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
  const lines = [
    `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
    `• Thực nhận: <b>${escapeHtml(formatVnd(net))}</b> · Hạn giao: <b>${escapeHtml(formatVnDateTime(params.deadlineAt))}</b>`,
  ];
  if (params.adminNote) {
    lines.push(`• Ghi chú: <i>${escapeHtml(params.adminNote.slice(0, 160))}</i>`);
  }

  return sendUserOrderTelegramAlert({
    userId: params.mentorId,
    eventType: "ORDER_ASSIGNED_MENTOR",
    badge: params.assignedByAdmin ? "ADMIN GIAO ĐƠN" : "NHẬN ĐƠN XONG",
    heading: `#${params.orderCode}`,
    lines,
    ctaLabel: "Vào phòng làm việc →",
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
    badge: "ĐÃ NỘP BẢN XEM TRƯỚC",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Hành động: Kiểm tra bản xem trước &amp; bấm <b>Nghiệm thu</b> (hoặc yêu cầu sửa trong 72h).`,
    ],
    ctaLabel: "Xem bài & Nghiệm thu →",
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
    badge: `YÊU CẦU SỬA #${params.revisionCount}`,
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Nội dung sửa: <i>${escapeHtml(params.reason.slice(0, 220))}</i>`,
    ],
    ctaLabel: "Mở phòng xử lý →",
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
    badge: "ĐÃ GIẢI NGÂN",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Cộng ví: <b>+${escapeHtml(formatVnd(params.netPayout))}</b> (+ hoàn 100% cọc cam kết)`,
    ],
    ctaLabel: "Xem ví →",
    ctaPath: `/settings?tab=withdraw`,
    relatedOrderId: params.orderId,
  });
}

export async function sendWalletDepositCreditedTelegram(params: {
  userId: string;
  amount: bigint | number;
  availableBalance: bigint | number;
  referenceCode?: string | null;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.userId,
    eventType: "WALLET_DEPOSIT_CREDITED",
    badge: "NẠP TIỀN +",
    heading: `+${formatVnd(params.amount)}`,
    lines: [
      `• Số dư khả dụng: <b>${escapeHtml(formatVnd(params.availableBalance))}</b>`,
      ...(params.referenceCode
        ? [`• Mã GD: <code>${escapeHtml(params.referenceCode)}</code>`]
        : []),
    ],
    ctaLabel: "Xem ví →",
    ctaPath: `/settings?tab=withdraw`,
  });
}

export async function sendOrderFundedClientTelegram(params: {
  clientId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  orderAmount: bigint | number;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_FUNDED_CLIENT",
    badge: "ĐÃ TẠM GIỮ · CHỜ DUYỆT",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Tạm giữ: <b>${escapeHtml(formatVnd(params.orderAmount))}</b> · Trạng thái: <b>Chờ Admin duyệt</b>`,
    ],
    ctaLabel: "Xem đơn →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendOrderRejectedClientTelegram(params: {
  clientId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  refundedAmount: bigint | number;
  reason?: string;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.clientId,
    eventType: "ORDER_REJECTED_CLIENT",
    badge: "TỪ CHỐI ĐƠN · HOÀN TIỀN",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Hoàn ví: <b>+${escapeHtml(formatVnd(params.refundedAmount))}</b>`,
      ...(params.reason
        ? [`• Lý do: <i>${escapeHtml(params.reason.slice(0, 200))}</i>`]
        : []),
    ],
    ctaLabel: "Xem ví →",
    ctaPath: `/client`,
    relatedOrderId: params.orderId,
  });
}

export async function sendWithdrawalCreatedUserTelegram(params: {
  userId: string;
  withdrawalCode: string;
  amount: bigint | number;
  bankName: string;
  bankAccountNo: string;
}) {
  const digits = params.bankAccountNo.replace(/\s+/g, "");
  const maskedAcc =
    digits.length > 4
      ? `${"*".repeat(Math.min(6, digits.length - 4))}${digits.slice(-4)}`
      : "****";
  return sendUserOrderTelegramAlert({
    userId: params.userId,
    eventType: "WITHDRAWAL_CREATED_USER",
    badge: "CHỜ CHI RÚT TIỀN",
    heading: params.withdrawalCode,
    lines: [
      `• Số tiền: <b>${escapeHtml(formatVnd(params.amount))}</b>`,
      `• Nhận về: <b>${escapeHtml(params.bankName)}</b> · <code>${escapeHtml(maskedAcc)}</code>`,
    ],
    ctaLabel: "Xem lệnh rút →",
    ctaPath: `/settings?tab=withdraw`,
  });
}

export async function sendWithdrawalProcessedUserTelegram(params: {
  userId: string;
  withdrawalCode: string;
  action: "APPROVE" | "REJECT";
  amount: bigint | number;
  bankName: string;
  note?: string;
}) {
  const isApproved = params.action === "APPROVE";
  return sendUserOrderTelegramAlert({
    userId: params.userId,
    eventType: isApproved
      ? "WITHDRAWAL_APPROVED_USER"
      : "WITHDRAWAL_REJECTED_USER",
    badge: isApproved ? "ĐÃ CHUYỂN KHOẢN" : "TỪ CHỐI RÚT · ĐÃ HOÀN VÍ",
    heading: params.withdrawalCode,
    lines: [
      `• Số tiền: <b>${escapeHtml(formatVnd(params.amount))}</b> (${escapeHtml(params.bankName)})`,
      ...(params.note
        ? [`• Ghi chú: <i>${escapeHtml(params.note.slice(0, 180))}</i>`]
        : []),
    ],
    ctaLabel: "Xem ví →",
    ctaPath: `/settings?tab=withdraw`,
  });
}

export async function sendDisputeOpenedTelegram(params: {
  userId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  reason: string;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.userId,
    eventType: "DISPUTE_OPENED",
    badge: "MỞ KHIẾU NẠI",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Lý do: <i>${escapeHtml(params.reason.slice(0, 200))}</i>`,
    ],
    ctaLabel: "Vào phòng xử lý →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendMentorMilestoneReminderTelegram(params: {
  mentorId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  reminderKind: "HEARTBEAT_50_SOON" | "HEARTBEAT_80_SOON" | "DEADLINE_6H_SOON";
  dueAt: Date | string;
}) {
  const badgeMap = {
    HEARTBEAT_50_SOON: "NHẮC TIẾN ĐỘ 50%",
    HEARTBEAT_80_SOON: "NHẮC TIẾN ĐỘ 80%",
    DEADLINE_6H_SOON: "SẮP TỚI HẠN NỘP",
  } as const;

  const actionText =
    params.reminderKind === "DEADLINE_6H_SOON"
      ? "Còn dưới 6 giờ tới hạn bàn giao — vui lòng nộp bài đúng giờ để giữ tiền cọc."
      : "Sắp tới mốc báo tiến độ — vui lòng cập nhật trong Phòng làm việc để giữ tiền cọc.";

  return sendUserOrderTelegramAlert({
    userId: params.mentorId,
    eventType: `REMINDER_${params.reminderKind}`,
    badge: badgeMap[params.reminderKind],
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Mốc hạn: <b>${escapeHtml(formatVnDateTime(params.dueAt))}</b>`,
      `• Lưu ý: ${actionText}`,
    ],
    ctaLabel: "Báo tiến độ / Nộp bài →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

export async function sendDisputeResolvedTelegram(params: {
  userId: string;
  orderId: string;
  orderCode: string;
  orderTitle: string;
  decisionSummary: string;
}) {
  return sendUserOrderTelegramAlert({
    userId: params.userId,
    eventType: "DISPUTE_RESOLVED",
    badge: "ĐÃ PHÂN XỬ",
    heading: `#${params.orderCode}`,
    lines: [
      `• Đề tài: <b>${escapeHtml(params.orderTitle)}</b>`,
      `• Quyết định: <b>${escapeHtml(params.decisionSummary.slice(0, 220))}</b>`,
    ],
    ctaLabel: "Xem kết quả →",
    ctaPath: `/workspace/${encodeURIComponent(params.orderCode)}`,
    relatedOrderId: params.orderId,
  });
}

async function sendVietQrPhotoToTelegram(params: {
  botToken: string;
  chatId: string;
  qrImageUrl: string;
  captionHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}): Promise<{ ok: boolean; error?: string }> {
  let lastErr = "";
  const canUseInlineUrl =
    Boolean(params.ctaLabel && params.ctaHref) &&
    Boolean(params.ctaHref?.startsWith("https://"));

  const replyMarkup = canUseInlineUrl
    ? {
        inline_keyboard: [
          [
            {
              text: params.ctaLabel!,
              url: params.ctaHref!,
            },
          ],
        ],
      }
    : undefined;

  const captionWithOptionalLink =
    !canUseInlineUrl && params.ctaHref
      ? `${params.captionHtml}\n🔗 ${escapeHtml(params.ctaLabel || "Nhật ký hoạt động")}: ${escapeHtml(params.ctaHref)}`
      : params.captionHtml;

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
      form.append("caption", captionWithOptionalLink);
      if (replyMarkup) {
        form.append("reply_markup", JSON.stringify(replyMarkup));
      }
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
  const msgBody: Record<string, unknown> = {
    chat_id: params.chatId,
    text: `${captionWithOptionalLink}\n\n🔗 <a href="${params.qrImageUrl}">Mở ảnh VietQR quét thanh toán</a>`,
    parse_mode: "HTML",
  };
  if (replyMarkup) {
    msgBody.reply_markup = replyMarkup;
  }

  const msgRes = await fetch(
    `https://api.telegram.org/bot${params.botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(msgBody),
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
  userUsername?: string | null;
  userRole?: string | null;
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

  const [userRecord, recentDeposits] = await Promise.all([
    prisma.user
      .findUnique({
        where: { id: withdrawal.userId },
        select: {
          publicCode: true,
          username: true,
          role: true,
          telegramUsername: true,
          mentorProfile: { select: { username: true } },
        },
      })
      .catch(() => null),
    getRecentUserDeposits(withdrawal.userId, 3).catch(() => []),
  ]);

  const resolvedUsername =
    withdrawal.userUsername ||
    userRecord?.username ||
    userRecord?.mentorProfile?.username ||
    null;
  const resolvedRole = withdrawal.userRole || userRecord?.role || "CLIENT";
  const resolvedRoleLabel =
    resolvedRole === "MENTOR"
      ? "Cộng tác viên"
      : resolvedRole === "ADMIN"
        ? "Quản trị viên"
        : "Khách hàng";
  const resolvedPublicCode =
    withdrawal.userPublicCode || userRecord?.publicCode || withdrawal.userId;
  const userAlias = `#${resolvedPublicCode.replace(/^#+/, "")}`;
  const usernameDisplay = resolvedUsername
    ? `@${resolvedUsername} (${userAlias})`
    : `Chưa đặt username (${userAlias})`;

  const depositLines =
    recentDeposits.length > 0
      ? recentDeposits.map(
          (dep, idx) =>
            `  ${idx + 1}. <b>+${escapeHtml(formatVnd(dep.amount))}</b> — <code>${escapeHtml(formatVnDateTime(dep.createdAt))}</code>${
              dep.referenceCode
                ? ` (${escapeHtml(dep.referenceCode.slice(0, 22))})`
                : ""
            }`
        )
      : [`  • <i>Chưa có lịch sử nạp tiền tự động</i>`];

  const appBase = getAppBaseUrl();
  const activityLogUrl = `${appBase}/admin/users/${encodeURIComponent(withdrawal.userId)}/activity`;

  const captionHtml = [
    `<b>💸 LỆNH RÚT TIỀN MỚI — ASSIGNMART</b>`,
    `• Mã lệnh: <code>${escapeHtml(wdCode)}</code>`,
    `• Thành viên: <b>${escapeHtml(usernameDisplay)}</b>`,
    `• Vai trò: <b>${escapeHtml(resolvedRoleLabel)}</b>${
      userRecord?.telegramUsername
        ? ` | TG: @${escapeHtml(userRecord.telegramUsername)}`
        : ""
    }`,
    `• Số tiền rút: <b>${escapeHtml(formatVnd(amountNum))}</b>`,
    `• Ngân hàng: <b>${escapeHtml(bankShort)}</b> (BIN <code>${escapeHtml(bankBin)}</code>)`,
    `• Số tài khoản: <code>${escapeHtml(cleanAcc)}</code>`,
    `• Chủ tài khoản: <b>${escapeHtml(withdrawal.bankAccountHolder)}</b>`,
    `• Nội dung CK: <code>${escapeHtml(addInfo)}</code>`,
    `• Đối soát sổ cái: <b>✅ HỢP LỆ</b>`,
    ``,
    `<b>📥 3 lần nạp tiền gần nhất:</b>`,
    ...depositLines,
  ].join("\n");

  const cfg = await getTelegramNotificationConfig();

  if (!cfg.botToken || !cfg.chatId) {
    await prisma.notificationLog.create({
      data: {
        channel: "TELEGRAM",
        eventType: "WITHDRAWAL_PAYOUT_QR",
        recipient: "TELEGRAM_UNCONFIGURED",
        subject: `Lệnh rút ${wdCode} (${formatVnd(amountNum)})`,
        bodyPreview: `${usernameDisplay} [${resolvedRoleLabel}] | ${bankShort} ${cleanAcc} - ${formatVnd(amountNum)} | Nạp gần nhất: ${recentDeposits.length} GD`,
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
      ctaLabel: "📋 Xem Nhật ký hoạt động đầy đủ →",
      ctaHref: activityLogUrl,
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
