import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { runScheduledOrderSweep } from "@/modules/orders/heartbeat.service";
import { verifyPayPersonalHeaders } from "@/modules/payments/adapters/pay-personal.adapter";
import { getShopPaymentConfig } from "@/modules/payments/pay-personal-client";
import { apiErrorResponse } from "@/components/portal/api-error";

function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function isCronAuthorized(
  request: Request,
  rawBody: string
): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() || "";

  if (cronSecret && (safeEqual(bearer, cronSecret) || safeEqual(headerSecret, cronSecret))) {
    return true;
  }

  // Allow signed HMAC calls from Google Apps Script using the same WEBHOOK_SECRET
  const hasHmacHeader = Boolean(
    request.headers.get("x-signature") ||
      request.headers.get("x-sepay-signature")
  );
  if (hasHmacHeader) {
    const shopCfg = await getShopPaymentConfig();
    if (
      verifyPayPersonalHeaders(rawBody, request.headers, {
        secret: shopCfg.webhookSecret,
      })
    ) {
      return true;
    }
  }

  // Local development convenience when CRON_SECRET is not configured
  if (!cronSecret && process.env.NODE_ENV !== "production") {
    return true;
  }

  return false;
}

async function handleCronSweep(request: Request) {
  try {
    const rawBody =
      request.method === "POST" ? await request.text().catch(() => "") : "";
    const authorized = await isCronAuthorized(request, rawBody);
    if (!authorized) {
      return NextResponse.json(
        { ok: false, error: "Không có quyền kích hoạt tác vụ định kỳ." },
        { status: 401 }
      );
    }

    const result = await runScheduledOrderSweep();
    return NextResponse.json({
      ok: true,
      ranAt: new Date().toISOString(),
      ...result,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function GET(request: Request) {
  return handleCronSweep(request);
}

export async function POST(request: Request) {
  return handleCronSweep(request);
}
