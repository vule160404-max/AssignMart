import crypto from "node:crypto";
import { extractPaymentCode } from "../memo-parser";
import type {
  NormalizedPaymentSignal,
  PaymentWebhookAdapter,
} from "../types";

export const DEFAULT_WEBHOOK_SIGNATURE_HEADER = "x-payment-signature";

export class WebhookPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookPayloadError";
  }
}

export function computeHmacSha256Signature(
  rawBody: string,
  secret: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
}

function normalizeSignatureHeader(rawHeader: string): string {
  const trimmed = rawHeader.trim();
  if (trimmed.toLowerCase().startsWith("sha256=")) {
    return trimmed.slice(7).trim();
  }
  return trimmed;
}

export const hmacWebhookAdapter: PaymentWebhookAdapter = {
  name: "hmac-sha256-webhook",

  verifySignature(rawBody: string, headers: Headers, secret: string): boolean {
    if (!secret || typeof rawBody !== "string") {
      return false;
    }

    const headerValue = headers.get(DEFAULT_WEBHOOK_SIGNATURE_HEADER);
    if (!headerValue) {
      return false;
    }

    const providedHex = normalizeSignatureHeader(headerValue).toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(providedHex)) {
      return false;
    }

    const expectedHex = computeHmacSha256Signature(rawBody, secret);

    const providedBuf = Buffer.from(providedHex, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");

    if (providedBuf.length !== expectedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(providedBuf, expectedBuf);
  },

  parsePayload(rawBody: string): NormalizedPaymentSignal {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new WebhookPayloadError("Malformed JSON payload");
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new WebhookPayloadError("Webhook payload must be a JSON object");
    }

    const record = parsed as Record<string, unknown>;

    const rawExternalId =
      record.externalTransactionId ??
      record.externalTxId ??
      record.transactionId ??
      record.id;

    if (
      typeof rawExternalId !== "string" &&
      typeof rawExternalId !== "number"
    ) {
      throw new WebhookPayloadError("Missing externalTransactionId");
    }
    const externalTransactionId = String(rawExternalId).trim();
    if (!externalTransactionId) {
      throw new WebhookPayloadError("externalTransactionId cannot be empty");
    }

    const rawAmount =
      record.amount ?? record.transferAmount ?? record.amountIn;
    const numericAmount =
      typeof rawAmount === "number"
        ? rawAmount
        : typeof rawAmount === "string"
          ? Number(rawAmount)
          : NaN;

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new WebhookPayloadError("amount must be a positive number");
    }
    const amount = Math.round(numericAmount);

    const rawDescriptionValue =
      record.rawDescription ??
      record.description ??
      record.content ??
      record.memo ??
      "";
    const rawDescription =
      typeof rawDescriptionValue === "string"
        ? rawDescriptionValue
        : String(rawDescriptionValue);

    const extractedFromMemo = extractPaymentCode(rawDescription);
    const explicitCode =
      typeof record.extractedCode === "string"
        ? extractPaymentCode(record.extractedCode)
        : typeof record.paymentCode === "string"
          ? extractPaymentCode(record.paymentCode)
          : null;

    const extractedCode = extractedFromMemo ?? explicitCode;

    const rawDate = record.paidAt ?? record.transactionDate ?? record.when;
    let paidAt = new Date();
    if (rawDate !== undefined && rawDate !== null && rawDate !== "") {
      const candidate = new Date(String(rawDate));
      if (Number.isNaN(candidate.getTime())) {
        throw new WebhookPayloadError("Invalid paidAt timestamp");
      }
      paidAt = candidate;
    }

    const rawBankCode = record.bankCode ?? record.gateway ?? record.bank;
    const bankCode =
      typeof rawBankCode === "string" && rawBankCode.trim()
        ? rawBankCode.trim()
        : undefined;

    return {
      externalTransactionId,
      amount,
      rawDescription,
      extractedCode,
      paidAt,
      bankCode,
      rawPayload: parsed,
    };
  },
};
