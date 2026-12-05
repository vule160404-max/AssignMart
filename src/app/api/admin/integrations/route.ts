import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { findBank } from "@/modules/payments/banks";
import { getShopPaymentConfig } from "@/modules/payments/pay-personal-client";
import { generateGoogleAppsScriptBridgeCode } from "@/modules/payments/gas-bridge-template";
import { normalizeAccountNumber } from "@/modules/payments/vietqr";
import {
  getTelegramNotificationConfig,
  sendTelegramTestAlert,
} from "@/modules/notifications/telegram.service";
import { apiErrorResponse } from "@/components/portal/api-error";

async function readNotificationSettings() {
  let saved: Record<string, string> = {};
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: "NOTIFICATION_CONFIG" },
    });
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        saved = parsed as Record<string, string>;
      }
    }
  } catch {
    saved = {};
  }

  const tg = await getTelegramNotificationConfig();
  return {
    telegramBotToken: saved.telegramBotToken ?? tg.botToken ?? "",
    telegramWithdrawChatId: saved.telegramWithdrawChatId ?? tg.chatId ?? "",
    resendApiKey:
      saved.resendApiKey ?? (process.env.RESEND_API_KEY ?? "").trim(),
    emailFrom: saved.emailFrom ?? (process.env.EMAIL_FROM ?? "").trim(),
    emailWebhookUrl:
      saved.emailWebhookUrl ?? (process.env.EMAIL_WEBHOOK_URL ?? "").trim(),
  };
}

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const [payPersonalConfig, notificationConfig, recentNotifications] =
      await Promise.all([
        getShopPaymentConfig(),
        readNotificationSettings(),
        prisma.notificationLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
      ]);

    const googleOAuthConfigured = Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim()
    );

    const origin =
      (process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "") ||
      new URL(request.url).origin;

    const gasBridgeScript = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: origin,
      webhookSecret: payPersonalConfig.webhookSecret,
      shopBankCode: payPersonalConfig.bankCode,
      shopAccountNumber: payPersonalConfig.accountNumber,
      shopAccountHolder: payPersonalConfig.accountHolder,
    });

    return NextResponse.json({
      ok: true,
      payPersonalConfig,
      notificationConfig,
      googleOAuthConfigured,
      gasBridgeScript,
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
      const bankInput = String(pc.bankCode || "MB").trim();
      const bank = findBank(bankInput);
      if (!bank) {
        return NextResponse.json(
          {
            ok: false,
            error: "Mã ngân hàng nhận tiền của sàn không thuộc 42 ngân hàng NAPAS.",
          },
          { status: 400 }
        );
      }

      const payload = {
        baseUrl: typeof pc.baseUrl === "string" ? pc.baseUrl.trim() : "",
        apiKey: typeof pc.apiKey === "string" ? pc.apiKey.trim() : "",
        webhookSecret:
          typeof pc.webhookSecret === "string" ? pc.webhookSecret.trim() : "",
        bankCode: bank.code,
        accountNumber: normalizeAccountNumber(
          String(pc.accountNumber || "0901234567")
        ),
        accountHolder: String(pc.accountHolder || "ASSIGNMART ESCROW")
          .trim()
          .toUpperCase(),
      };

      await prisma.systemSetting.upsert({
        where: { key: "PAY_PERSONAL_CONFIG" },
        update: {
          value: JSON.stringify(payload),
          description: "Cấu hình Pay-Personal & Tài khoản ngân hàng nhận tiền sàn",
        },
        create: {
          key: "PAY_PERSONAL_CONFIG",
          value: JSON.stringify(payload),
          description: "Cấu hình Pay-Personal & Tài khoản ngân hàng nhận tiền sàn",
        },
      });
    }

    if (
      body.notificationConfig &&
      typeof body.notificationConfig === "object"
    ) {
      const nc = body.notificationConfig as Record<string, unknown>;
      const payload = {
        telegramBotToken:
          typeof nc.telegramBotToken === "string"
            ? nc.telegramBotToken.trim()
            : "",
        telegramWithdrawChatId:
          typeof nc.telegramWithdrawChatId === "string"
            ? nc.telegramWithdrawChatId.trim()
            : "",
        resendApiKey:
          typeof nc.resendApiKey === "string" ? nc.resendApiKey.trim() : "",
        emailFrom:
          typeof nc.emailFrom === "string" ? nc.emailFrom.trim() : "",
        emailWebhookUrl:
          typeof nc.emailWebhookUrl === "string"
            ? nc.emailWebhookUrl.trim()
            : "",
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
    }

    const [payPersonalConfig, notificationConfig] = await Promise.all([
      getShopPaymentConfig(),
      readNotificationSettings(),
    ]);

    const origin =
      (process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "") ||
      new URL(request.url).origin;

    const gasBridgeScript = generateGoogleAppsScriptBridgeCode({
      assignMartBaseUrl: origin,
      webhookSecret: payPersonalConfig.webhookSecret,
      shopBankCode: payPersonalConfig.bankCode,
      shopAccountNumber: payPersonalConfig.accountNumber,
      shopAccountHolder: payPersonalConfig.accountHolder,
    });

    return NextResponse.json({
      ok: true,
      payPersonalConfig,
      notificationConfig,
      gasBridgeScript,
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
      const result = await sendTelegramTestAlert({
        botToken:
          typeof body.telegramBotToken === "string"
            ? body.telegramBotToken
            : undefined,
        chatId:
          typeof body.telegramWithdrawChatId === "string"
            ? body.telegramWithdrawChatId
            : undefined,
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

    return NextResponse.json(
      { ok: false, error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
