import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findBank } from "@/modules/payments/banks";
import { generateGoogleAppsScriptBridgeCode } from "@/modules/payments/gas-bridge-template";
import {
  getShopPaymentConfig,
  type ShopPaymentConfig,
} from "@/modules/payments/pay-personal-client";
import { normalizeAccountNumber } from "@/modules/payments/vietqr";
import {
  getTelegramNotificationConfig,
  registerTelegramBotWebhook,
  resolveTelegramBotUsername,
  sendTelegramTestAlert,
} from "@/modules/notifications/telegram.service";
import { resolveR2Config } from "@/modules/storage/r2-storage.service";
import { apiErrorResponse } from "@/components/portal/api-error";

const GAS_SECRET_PLACEHOLDER =
  "DIEN_PAY_PERSONAL_WEBHOOK_SECRET_TREN_VERCEL_VAO_DAY";

async function readSavedJsonSetting(
  key: string
): Promise<Record<string, string>> {
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
    }
  } catch {
    // Ignore malformed JSON
  }
  return {};
}

async function readNotificationSettingsServerOnly() {
  const saved = await readSavedJsonSetting("NOTIFICATION_CONFIG");
  const [tg, botUsername] = await Promise.all([
    getTelegramNotificationConfig(),
    resolveTelegramBotUsername(),
  ]);
  return {
    telegramBotToken: saved.telegramBotToken ?? tg.botToken ?? "",
    telegramWithdrawChatId: saved.telegramWithdrawChatId ?? tg.chatId ?? "",
    telegramBotUsername: botUsername ?? "",
    resendApiKey:
      saved.resendApiKey ?? (process.env.RESEND_API_KEY ?? "").trim(),
    emailFrom: saved.emailFrom ?? (process.env.EMAIL_FROM ?? "").trim(),
    emailWebhookUrl:
      saved.emailWebhookUrl ?? (process.env.EMAIL_WEBHOOK_URL ?? "").trim(),
  };
}

/**
 * NEVER return secret keys (`webhookSecret`, `apiKey`, `telegramBotToken`, `resendApiKey`)
 * to the browser/frontend. Return only public fields + boolean presence indicators.
 */
function sanitizePayPersonalForClient(cfg: ShopPaymentConfig) {
  const hasCustomSecret = Boolean(
    cfg.webhookSecret &&
      cfg.webhookSecret.trim() !== "" &&
      cfg.webhookSecret !== "uniescrow-hmac-secret-2026"
  );
  return {
    baseUrl: cfg.baseUrl,
    bankCode: cfg.bankCode,
    bankBin: cfg.bankBin,
    bankName: cfg.bankName,
    bankLogo: cfg.bankLogo,
    accountNumber: cfg.accountNumber,
    accountHolder: cfg.accountHolder,
    source: cfg.source,
    hasApiKey: Boolean(cfg.apiKey && cfg.apiKey.trim() !== ""),
    hasWebhookSecret: hasCustomSecret,
  };
}

function sanitizeNotificationsForClient(
  nc: Awaited<ReturnType<typeof readNotificationSettingsServerOnly>>
) {
  return {
    telegramWithdrawChatId: nc.telegramWithdrawChatId,
    telegramBotUsername: nc.telegramBotUsername,
    emailFrom: nc.emailFrom,
    emailWebhookUrl: nc.emailWebhookUrl,
    hasTelegramBotToken: Boolean(
      nc.telegramBotToken && nc.telegramBotToken.trim() !== ""
    ),
    hasResendApiKey: Boolean(nc.resendApiKey && nc.resendApiKey.trim() !== ""),
  };
}

function buildSafeClientGasScript(
  request: Request,
  payPersonalConfig: ShopPaymentConfig
): string {
  const origin =
    (process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "") ||
    new URL(request.url).origin;
  return generateGoogleAppsScriptBridgeCode({
    assignMartBaseUrl: origin,
    webhookSecret: GAS_SECRET_PLACEHOLDER,
    shopBankCode: payPersonalConfig.bankCode,
    shopAccountNumber: payPersonalConfig.accountNumber,
    shopAccountHolder: payPersonalConfig.accountHolder,
  });
}

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const [payPersonalConfig, notificationConfig, recentNotifications] =
      await Promise.all([
        getShopPaymentConfig(),
        readNotificationSettingsServerOnly(),
        prisma.notificationLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
      ]);

    const googleOAuthConfigured = Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
    const r2Cfg = resolveR2Config();

    return NextResponse.json({
      ok: true,
      payPersonalConfig: sanitizePayPersonalForClient(payPersonalConfig),
      notificationConfig: sanitizeNotificationsForClient(notificationConfig),
      googleOAuthConfigured,
      r2StorageStatus: {
        configured: Boolean(r2Cfg),
        bucket: r2Cfg?.bucket ?? "",
      },
      gasBridgeScript: buildSafeClientGasScript(request, payPersonalConfig),
      recentNotifications: recentNotifications.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function PUT(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu cấu hình kết nối không hợp lệ." },
        { status: 400 }
      );
    }

    if (body.payPersonalConfig && typeof body.payPersonalConfig === "object") {
      const pc = body.payPersonalConfig as Record<string, unknown>;
      const existingPay = await readSavedJsonSetting("PAY_PERSONAL_CONFIG");
      const bankInput = String(pc.bankCode || existingPay.bankCode || "MB").trim();
      const bank = findBank(bankInput);
      if (!bank) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Mã ngân hàng nhận tiền của sàn không thuộc 42 ngân hàng NAPAS.",
          },
          { status: 400 }
        );
      }

      const incomingApiKey =
        typeof pc.apiKey === "string" ? pc.apiKey.trim() : "";
      const incomingSecret =
        typeof pc.webhookSecret === "string" ? pc.webhookSecret.trim() : "";

      const payload = {
        baseUrl: typeof pc.baseUrl === "string" ? pc.baseUrl.trim() : "",
        apiKey: incomingApiKey || existingPay.apiKey || "",
        webhookSecret: incomingSecret || existingPay.webhookSecret || "",
        bankCode: bank.code,
        accountNumber: normalizeAccountNumber(
          String(pc.accountNumber || existingPay.accountNumber || "")
        ),
        accountHolder: String(
          pc.accountHolder || existingPay.accountHolder || "ASSIGNMART"
        )
          .trim()
          .toUpperCase(),
      };

      await prisma.systemSetting.upsert({
        where: { key: "PAY_PERSONAL_CONFIG" },
        update: {
          value: JSON.stringify(payload),
          description:
            "Cấu hình cầu nối thanh toán & Tài khoản ngân hàng nhận tiền sàn",
        },
        create: {
          key: "PAY_PERSONAL_CONFIG",
          value: JSON.stringify(payload),
          description:
            "Cấu hình cầu nối thanh toán & Tài khoản ngân hàng nhận tiền sàn",
        },
      });
    }

    if (
      body.notificationConfig &&
      typeof body.notificationConfig === "object"
    ) {
      const nc = body.notificationConfig as Record<string, unknown>;
      const existingNotif = await readSavedJsonSetting("NOTIFICATION_CONFIG");

      const incomingTgToken =
        typeof nc.telegramBotToken === "string"
          ? nc.telegramBotToken.trim()
          : "";
      const incomingResendKey =
        typeof nc.resendApiKey === "string" ? nc.resendApiKey.trim() : "";

      const effectiveTgToken =
        incomingTgToken || existingNotif.telegramBotToken || "";

      const payload = {
        telegramBotToken: effectiveTgToken,
        telegramWithdrawChatId:
          typeof nc.telegramWithdrawChatId === "string"
            ? nc.telegramWithdrawChatId.trim()
            : existingNotif.telegramWithdrawChatId || "",
        telegramBotUsername: existingNotif.telegramBotUsername || "",
        resendApiKey: incomingResendKey || existingNotif.resendApiKey || "",
        emailFrom:
          typeof nc.emailFrom === "string"
            ? nc.emailFrom.trim()
            : existingNotif.emailFrom || "",
        emailWebhookUrl:
          typeof nc.emailWebhookUrl === "string"
            ? nc.emailWebhookUrl.trim()
            : existingNotif.emailWebhookUrl || "",
      };

      await prisma.systemSetting.upsert({
        where: { key: "NOTIFICATION_CONFIG" },
        update: {
          value: JSON.stringify(payload),
          description: "Cấu hình Telegram Bot rút tiền & Email thông báo đơn",
        },
        create: {
          key: "NOTIFICATION_CONFIG",
          value: JSON.stringify(payload),
          description: "Cấu hình Telegram Bot rút tiền & Email thông báo đơn",
        },
      });

      // Automatically resolve bot username & register customer webhook on HTTPS
      if (effectiveTgToken) {
        const origin =
          (process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "") ||
          new URL(request.url).origin;
        await registerTelegramBotWebhook({
          appBaseUrl: origin,
          botToken: effectiveTgToken,
        }).catch(() => undefined);
      }
    }

    const [payPersonalConfig, notificationConfig] = await Promise.all([
      getShopPaymentConfig(),
      readNotificationSettingsServerOnly(),
    ]);

    return NextResponse.json({
      ok: true,
      payPersonalConfig: sanitizePayPersonalForClient(payPersonalConfig),
      notificationConfig: sanitizeNotificationsForClient(notificationConfig),
      gasBridgeScript: buildSafeClientGasScript(request, payPersonalConfig),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const body = await request.json().catch(() => null);
    if (body?.action === "test_telegram") {
      const overrideToken =
        typeof body.telegramBotToken === "string" &&
        body.telegramBotToken.trim() !== ""
          ? body.telegramBotToken.trim()
          : undefined;
      const overrideChatId =
        typeof body.telegramWithdrawChatId === "string" &&
        body.telegramWithdrawChatId.trim() !== ""
          ? body.telegramWithdrawChatId.trim()
          : undefined;

      const result = await sendTelegramTestAlert({
        botToken: overrideToken,
        chatId: overrideChatId,
      });

      const recentNotifications = await prisma.notificationLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      });

      return NextResponse.json({
        ok: result.ok,
        result,
        recentNotifications: recentNotifications.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
        })),
      });
    }

    if (body?.action === "register_telegram_webhook") {
      const origin =
        (process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "") ||
        new URL(request.url).origin;
      const result = await registerTelegramBotWebhook({ appBaseUrl: origin });
      return NextResponse.json({
        ok: result.ok,
        result,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
