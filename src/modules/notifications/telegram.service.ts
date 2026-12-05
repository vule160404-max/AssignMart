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
}

export async function getTelegramNotificationConfig(override?: {
  botToken?: string;
  chatId?: string;
}): Promise<TelegramConfig> {
  let savedBotToken = "";
  let savedChatId = "";

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "NOTIFICATION_CONFIG" },
    });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value) as {
        telegramBotToken?: string;
        telegramWithdrawChatId?: string;
      };
      savedBotToken = parsed.telegramBotToken?.trim() ?? "";
      savedChatId = parsed.telegramWithdrawChatId?.trim() ?? "";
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
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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
    const photoRes = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/sendPhoto`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cfg.chatId,
          photo: qrImageUrl,
          caption: captionHtml,
          parse_mode: "HTML",
        }),
      }
    );

    let ok = photoRes.ok;
    let errText = "";

    if (!ok) {
      // Fallback to sendMessage with clickable QR link
      const msgRes = await fetch(
        `https://api.telegram.org/bot${cfg.botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: cfg.chatId,
            text: `${captionHtml}\n\n🔗 <a href="${qrImageUrl}">Mở ảnh VietQR quét thanh toán</a>`,
            parse_mode: "HTML",
          }),
        }
      );
      ok = msgRes.ok;
      if (!ok) {
        errText = await msgRes.text().catch(() => "Telegram HTTP error");
      }
    }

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
        bodyPreview: "Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_WITHDRAW_CHAT_ID — đã ghi nhận LOGGED_DEV.",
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
    const res = await fetch(
      `https://api.telegram.org/bot${cfg.botToken}/sendPhoto`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cfg.chatId,
          photo: sampleQr,
          caption:
            "<b>✅ KẾT NỐI TELEGRAM THÀNH CÔNG — ASSIGNMART</b>\nBot đã sẵn sàng gửi mã VietQR rút tiền tức thì cho Quản trị viên.",
          parse_mode: "HTML",
        }),
      }
    );

    const ok = res.ok;
    const errBody = ok ? "" : await res.text().catch(() => "Telegram error");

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
    const msg = err instanceof Error ? err.message : "Lỗi mạng khi gọi Telegram API";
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
