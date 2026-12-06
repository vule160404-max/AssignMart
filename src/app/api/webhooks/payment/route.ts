import { NextResponse } from "next/server";
import {
  hmacWebhookAdapter,
  WebhookPayloadError,
} from "@/modules/payments/adapters/hmac-webhook.adapter";
import {
  isPayPersonalPayload,
  payPersonalAdapter,
  verifyPayPersonalHeaders,
} from "@/modules/payments/adapters/pay-personal.adapter";
import { getShopPaymentConfig } from "@/modules/payments/pay-personal-client";
import {
  PaymentProcessingError,
  processInboundPaymentSignal,
} from "@/modules/payments/webhook-processor";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { recordUserActivity } from "@/modules/activity/activity.service";
import { sendWalletDepositCreditedTelegram } from "@/modules/notifications/telegram.service";

function getLegacyWebhookSecret(): string {
  return process.env.PAYMENT_WEBHOOK_SECRET || "uniescrow-hmac-secret-2026";
}

export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { ok: false, success: false, error: "Unable to read request body" },
      { status: 400 },
    );
  }

  const shopCfg = await getShopPaymentConfig();
  const legacySecret = getLegacyWebhookSecret();

  const isValidPrimary = verifyPayPersonalHeaders(rawBody, request.headers, {
    secret: shopCfg.webhookSecret,
    apiKey: shopCfg.apiKey,
  });

  const isValidLegacyFallback =
    !isValidPrimary &&
    shopCfg.source === "env_default" &&
    legacySecret !== shopCfg.webhookSecret &&
    hmacWebhookAdapter.verifySignature(rawBody, request.headers, legacySecret);

  if (!isValidPrimary && !isValidLegacyFallback) {
    return NextResponse.json(
      { ok: false, success: false, error: "Invalid HMAC webhook signature" },
      { status: 401 },
    );
  }

  let signal;
  try {
    signal = isPayPersonalPayload(rawBody, request.headers)
      ? payPersonalAdapter.parsePayload(rawBody)
      : hmacWebhookAdapter.parsePayload(rawBody);
  } catch (error) {
    if (error instanceof WebhookPayloadError) {
      return NextResponse.json(
        { ok: false, success: false, error: error.message },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { ok: false, success: false, error: "Invalid webhook payload" },
      { status: 400 },
    );
  }

  if (signal.ignored) {
    return NextResponse.json(
      {
        ok: true,
        success: true,
        status: "IGNORED",
        ignored: true,
        reason: signal.ignoreReason || "OUTGOING_TRANSFER_IGNORED",
      },
      { status: 200 },
    );
  }

  try {
    const result = await processInboundPaymentSignal(signal);

    if (
      !result.alreadyProcessed &&
      result.walletTopupUserId &&
      result.creditedWalletAmount > 0
    ) {
      const wallet = await prisma.wallet
        .findUnique({
          where: { userId: result.walletTopupUserId },
          select: { availableBalance: true },
        })
        .catch(() => null);
      const availableBalance = toSafeVndNumber(
        wallet?.availableBalance ?? BigInt(result.creditedWalletAmount),
      );

      await Promise.all([
        recordUserActivity({
          userId: result.walletTopupUserId,
          actionType: "WALLET_DEPOSIT",
          title: `Nạp tiền vào ví +${result.creditedWalletAmount.toLocaleString("vi-VN")}đ`,
          detail: `Nạp ví tự động qua chuyển khoản ngân hàng (${result.walletTopupPublicCode ?? signal.externalTransactionId})`,
          amountVnd: result.creditedWalletAmount,
        }).catch(() => undefined),
        sendWalletDepositCreditedTelegram({
          userId: result.walletTopupUserId,
          amount: result.creditedWalletAmount,
          availableBalance,
          referenceCode: signal.externalTransactionId,
        }).catch(() => undefined),
      ]);
    }

    return NextResponse.json(
      {
        ok: true,
        success: true,
        ...result,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof PaymentProcessingError) {
      return NextResponse.json(
        { ok: false, success: false, error: error.message },
        { status: error.statusCode },
      );
    }
    console.error("[Webhook Payment Error]", error);
    return NextResponse.json(
      { ok: false, success: false, error: "Internal payment processing error" },
      { status: 500 },
    );
  }
}
