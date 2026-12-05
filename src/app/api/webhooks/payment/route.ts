import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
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

function getLegacyWebhookSecret(): string {
  const envSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (envSecret) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    return "";
  }
  return "uniescrow-hmac-secret-2026";
}

export async function POST(request: Request) {
  const rl = checkRateLimit({
    scope: "webhook:payment",
    key: getClientIp(request),
    limit: process.env.NODE_ENV === "test" ? 300 : 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, success: false, error: "Too many webhook requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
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

  if (!shopCfg.webhookSecret && !legacySecret) {
    return NextResponse.json(
      { ok: false, success: false, error: "Webhook secret is not configured" },
      { status: 401 },
    );
  }

  const isValidPrimary = Boolean(shopCfg.webhookSecret) && verifyPayPersonalHeaders(rawBody, request.headers, {
    secret: shopCfg.webhookSecret,
    apiKey: shopCfg.apiKey,
  });

  const isValidLegacyFallback =
    !isValidPrimary &&
    Boolean(legacySecret) &&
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
