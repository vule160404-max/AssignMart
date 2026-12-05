import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  computeHmacSha256Signature,
  DEFAULT_WEBHOOK_SIGNATURE_HEADER,
  hmacWebhookAdapter,
} from "@/modules/payments/adapters/hmac-webhook.adapter";
import { processInboundPaymentSignal } from "@/modules/payments/webhook-processor";

function getWebhookSecret(): string {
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
  const isProd = process.env.NODE_ENV === "production";
  const simulatorAllowed = isProd
    ? process.env.ALLOW_PAYMENT_SIMULATOR === "true"
    : process.env.ALLOW_PAYMENT_SIMULATOR !== "false";

  if (!simulatorAllowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Tính năng giả lập thanh toán đang tắt trên môi trường vận hành.",
      },
      { status: 403 },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để giả lập thanh toán Webhook." },
      { status: 401 },
    );
  }

  const isDemoAccount =
    user.email.toLowerCase().endsWith("@uniescrow.local") &&
    process.env.ALLOW_PAYMENT_SIMULATOR !== "false";
  const isAdmin = user.role === "ADMIN";

  if (!isAdmin && !isDemoAccount) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Tính năng mô phỏng chỉ dành cho tài khoản demo hoặc Admin. Vui lòng quét mã QR chuyển khoản thật.",
      },
      { status: 403 },
    );
  }

  let body: {
    mode?: string;
    paymentCode?: string;
    publicCode?: string;
    amount?: number | string;
    rawDescription?: string;
    bankCode?: string;
    externalTransactionId?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON không hợp lệ." },
      { status: 400 },
    );
  }

  const numericAmount =
    typeof body.amount === "number"
      ? body.amount
      : typeof body.amount === "string"
        ? Number(body.amount)
        : NaN;

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return NextResponse.json(
      { ok: false, error: "Số tiền thanh toán phải lớn hơn 0 VNĐ." },
      { status: 400 },
    );
  }

  const mode =
    typeof body.mode === "string" ? body.mode.trim().toUpperCase() : "";

  const paymentCode =
    typeof body.paymentCode === "string"
      ? body.paymentCode.trim().toUpperCase()
      : "";

  let rawDescription = "";

  if (mode === "WALLET_TOPUP") {
    const targetPublicCode =
      isAdmin && typeof body.publicCode === "string" && body.publicCode.trim()
        ? body.publicCode.trim()
        : user.publicCode;
    const compactCode = targetPublicCode
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase();
    rawDescription =
      typeof body.rawDescription === "string" && body.rawDescription.trim()
        ? body.rawDescription.trim()
        : `MBVCB.SIM.${Date.now().toString().slice(-6)}.NAPVI ${compactCode}`;
  } else {
    rawDescription =
      typeof body.rawDescription === "string" && body.rawDescription.trim()
        ? body.rawDescription.trim()
        : paymentCode
          ? `MBVCB.SIM.${Date.now().toString().slice(-6)}.${paymentCode} CT tu ${user.publicCode}`
          : "";
  }

  if (!paymentCode && !rawDescription) {
    return NextResponse.json(
      { ok: false, error: "Cần cung cấp paymentCode hoặc rawDescription." },
      { status: 400 },
    );
  }

  if (paymentCode && user.role !== "ADMIN") {
    const intent = await prisma.paymentIntent.findUnique({
      where: { paymentCode },
      select: { userId: true },
    });
    if (intent && intent.userId !== user.id) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Bạn không có quyền giả lập thanh toán cho mã của người dùng khác.",
        },
        { status: 403 },
      );
    }
  }

  const externalTransactionId =
    typeof body.externalTransactionId === "string" &&
    body.externalTransactionId.trim()
      ? body.externalTransactionId.trim()
      : `SIM-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const rawBody = JSON.stringify({
    externalTransactionId,
    amount: Math.round(numericAmount),
    rawDescription,
    paidAt: new Date().toISOString(),
    bankCode: body.bankCode?.trim() || "VCB_SIM",
  });

  const secret = getWebhookSecret();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        error: "Hệ thống chưa cấu hình khóa xác thực thanh toán.",
      },
      { status: 403 },
    );
  }
  const signature = computeHmacSha256Signature(rawBody, secret);
  const headers = new Headers({
    "content-type": "application/json",
    [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: signature,
  });

  if (!hmacWebhookAdapter.verifySignature(rawBody, headers, secret)) {
    return NextResponse.json(
      { ok: false, error: "Simulated HMAC verification failed" },
      { status: 500 },
    );
  }

  const signal = hmacWebhookAdapter.parsePayload(rawBody);
  const result = await processInboundPaymentSignal(signal);

  return NextResponse.json(
    {
      ok: true,
      success: true,
      simulatedExternalTxId: externalTransactionId,
      ...result,
    },
    { status: 200 },
  );
}
