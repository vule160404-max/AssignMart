import crypto from "node:crypto";
import { extractPaymentCode } from "../memo-parser";
import type {
  NormalizedPaymentSignal,
  PaymentWebhookAdapter,
} from "../types";
import {
  computeHmacSha256Signature,
  DEFAULT_WEBHOOK_SIGNATURE_HEADER,
  WebhookPayloadError,
} from "./hmac-webhook.adapter";

const SEPAY_TIMESTAMP_WINDOW_MS = 10 * 60 * 1000;

function stripSha256Prefix(value: string): string {
  const trimmed = value.trim();
  if (trimmed.toLowerCase().startsWith("sha256=")) {
    return trimmed.slice(7).trim();
  }
  return trimmed;
}

function timingSafeHexEqual(providedRaw: string, expectedHex: string): boolean {
  const providedHex = stripSha256Prefix(providedRaw).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(providedHex)) {
    return false;
  }
  const providedBuf = Buffer.from(providedHex, "hex");
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), "hex");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseTimestampMs(rawTs: string): number | null {
  const trimmed = rawTs.trim();
  if (!trimmed) return null;
  if (/^\d{10}$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  if (/^\d{13}$/.test(trimmed)) {
    return Number(trimmed);
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function verifyPayPersonalHeaders(
  rawBody: string,
  headers: Headers,
  options: {
    secret?: string;
    apiKey?: string;
    nowMs?: number;
  },
): boolean {
  if (typeof rawBody !== "string") {
    return false;
  }

  const secret = options.secret?.trim() || "";
  const apiKey = options.apiKey?.trim() || "";
  const nowMs = options.nowMs ?? Date.now();

  // 1. X-SePay-Signature: sha256=${hmac(secret, "${ts}.${rawBody}")} with X-SePay-Timestamp
  const sepaySig = headers.get("x-sepay-signature");
  if (sepaySig) {
    if (!secret) return false;
    const rawTs = headers.get("x-sepay-timestamp");
    if (rawTs) {
      const tsMs = parseTimestampMs(rawTs);
      if (tsMs === null || Math.abs(nowMs - tsMs) > SEPAY_TIMESTAMP_WINDOW_MS) {
        return false;
      }
      const expectedTsHex = computeHmacSha256Signature(
        `${rawTs.trim()}.${rawBody}`,
        secret,
      );
      return timingSafeHexEqual(sepaySig, expectedTsHex);
    }
    const expectedBodyHex = computeHmacSha256Signature(rawBody, secret);
    return timingSafeHexEqual(sepaySig, expectedBodyHex);
  }

  // 2. X-Signature: sha256=${hmac(secret, rawBody)}
  const xSignature = headers.get("x-signature");
  if (xSignature) {
    if (!secret) return false;
    const expectedHex = computeHmacSha256Signature(rawBody, secret);
    return timingSafeHexEqual(xSignature, expectedHex);
  }

  // 3. Legacy x-payment-signature
  const legacySig = headers.get(DEFAULT_WEBHOOK_SIGNATURE_HEADER);
  if (legacySig) {
    if (!secret) return false;
    const expectedHex = computeHmacSha256Signature(rawBody, secret);
    return timingSafeHexEqual(legacySig, expectedHex);
  }

  // 4. Authorization: Apikey <key> or Bearer <key>
  const authHeader = headers.get("authorization");
  if (authHeader) {
    if (!apiKey) return false;
    const match = authHeader.trim().match(/^(?:Apikey|Bearer)\s+(.+)$/i);
    if (!match || !match[1]) {
      return false;
    }
    return timingSafeTextEqual(match[1].trim(), apiKey);
  }

  return false;
}

export function isPayPersonalPayload(
  rawBody: string,
  headers?: Headers,
): boolean {
  if (
    headers &&
    (headers.has("x-sepay-signature") ||
      headers.has("x-signature") ||
      headers.has("authorization"))
  ) {
    return true;
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return false;
    }
    const rec = parsed as Record<string, unknown>;
    return (
      "transferType" in rec ||
      "transferAmount" in rec ||
      "transaction_type" in rec ||
      "transaction_date" in rec ||
      ("event_id" in rec && "data" in rec)
    );
  } catch {
    return false;
  }
}

export const payPersonalAdapter: PaymentWebhookAdapter = {
  name: "pay-personal",

  verifySignature(rawBody: string, headers: Headers, secret: string): boolean {
    return verifyPayPersonalHeaders(rawBody, headers, {
      secret,
      apiKey: process.env.PAY_PERSONAL_API_KEY || secret,
    });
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

    const root = parsed as Record<string, unknown>;

    // Unwrap OpenAPI envelope: { event_id, type: 'transaction.created', data: { ... } }
    const isOpenApiEvent =
      root.data &&
      typeof root.data === "object" &&
      !Array.isArray(root.data) &&
      ("event_id" in root || typeof root.type === "string");

    const record = isOpenApiEvent
      ? (root.data as Record<string, unknown>)
      : root;

    const rawExternalId =
      record.id ??
      record.externalTransactionId ??
      record.externalTxId ??
      record.transactionId ??
      record.referenceCode ??
      record.reference_code ??
      root.event_id;

    if (
      typeof rawExternalId !== "string" &&
      typeof rawExternalId !== "number"
    ) {
      throw new WebhookPayloadError("Missing transaction id");
    }
    const externalTransactionId = String(rawExternalId).trim();
    if (!externalTransactionId) {
      throw new WebhookPayloadError("Transaction id cannot be empty");
    }

    const transferTypeRaw =
      typeof record.transferType === "string"
        ? record.transferType.trim().toLowerCase()
        : typeof record.transaction_type === "string"
          ? record.transaction_type.trim().toLowerCase()
          : "";

    const isOutgoing = transferTypeRaw === "out" || transferTypeRaw === "debit";

    const rawAmount =
      record.transferAmount ??
      record.amount ??
      record.amountIn ??
      0;
    const numericAmount =
      typeof rawAmount === "number"
        ? rawAmount
        : typeof rawAmount === "string"
          ? Number(rawAmount)
          : NaN;

    const contentPart =
      typeof record.content === "string" ? record.content.trim() : "";
    const descriptionPart =
      typeof record.description === "string" ? record.description.trim() : "";
    const fallbackPart =
      typeof record.rawDescription === "string"
        ? record.rawDescription.trim()
        : typeof record.memo === "string"
          ? record.memo.trim()
          : "";

    const rawDescription =
      contentPart &&
      descriptionPart &&
      !contentPart.includes(descriptionPart) &&
      !descriptionPart.includes(contentPart)
        ? `${contentPart} | ${descriptionPart}`
        : contentPart || descriptionPart || fallbackPart;

    const rawDate =
      record.transactionDate ??
      record.transaction_date ??
      record.paidAt ??
      record.created_at;
    let paidAt = new Date();
    if (rawDate !== undefined && rawDate !== null && rawDate !== "") {
      const candidate = new Date(String(rawDate));
      if (!Number.isNaN(candidate.getTime())) {
        paidAt = candidate;
      }
    }

    const rawBankCode =
      record.gateway ?? record.bank_code ?? record.bankCode ?? record.bank;
    const bankCode =
      typeof rawBankCode === "string" && rawBankCode.trim()
        ? rawBankCode.trim()
        : undefined;

    const senderName =
      typeof record.sender_name === "string" && record.sender_name.trim()
        ? record.sender_name.trim()
        : undefined;
    const accountNumber =
      typeof (record.accountNumber ?? record.account_number) === "string"
        ? String(record.accountNumber ?? record.account_number).trim()
        : undefined;

    if (isOutgoing || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return {
        externalTransactionId,
        amount: Number.isFinite(numericAmount) ? Math.max(0, Math.round(numericAmount)) : 0,
        rawDescription,
        extractedCode: null,
        paidAt,
        bankCode,
        direction: isOutgoing ? "OUT" : "IN",
        ignored: true,
        ignoreReason: isOutgoing
          ? "OUTGOING_TRANSFER_IGNORED"
          : "NON_POSITIVE_AMOUNT_IGNORED",
        senderName,
        accountNumber,
        provider: "pay-personal",
        rawPayload: parsed,
      };
    }

    const extractedFromMemo = extractPaymentCode(rawDescription);
    const explicitOrderId =
      typeof record.order_id === "string"
        ? extractPaymentCode(record.order_id)
        : typeof record.paymentCode === "string"
          ? extractPaymentCode(record.paymentCode)
          : null;

    return {
      externalTransactionId,
      amount: Math.round(numericAmount),
      rawDescription,
      extractedCode: extractedFromMemo ?? explicitOrderId,
      paidAt,
      bankCode,
      direction: "IN",
      ignored: false,
      senderName,
      accountNumber,
      provider: "pay-personal",
      rawPayload: parsed,
    };
  },
};
