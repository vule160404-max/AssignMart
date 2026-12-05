import crypto from "node:crypto";
import { BRAND_CONFIG } from "@/config/brand";

const ALPHANUMERIC_UPPER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomChars(length: number, alphabet: string): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return out;
}

/**
 * Generates an order code like "AM-261204-8392"
 */
export function generateOrderCode(date: Date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const suffix = String(crypto.randomInt(1000, 10000));
  return `${BRAND_CONFIG.codePrefix}-${yy}${mm}${dd}-${suffix}`;
}

/**
 * Generates a bank-memo-safe uppercase alphanumeric payment code:
 * e.g. "AMORD839201AB" or "AMWAL551029CD" (only A-Z and 0-9, no punctuation)
 */
export function generatePaymentCode(kind: "ORDER" | "WALLET"): string {
  const kindTag = kind === "ORDER" ? "ORD" : "WAL";
  const prefix = BRAND_CONFIG.codePrefix.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const token = randomChars(8, ALPHANUMERIC_UPPER);
  return `${prefix}${kindTag}${token}`;
}

/**
 * Generates deterministic anonymous public code:
 * CLIENT -> "K-1024", MENTOR -> "M-018" (or 4+ digits as seq grows)
 */
export function generatePublicAlias(role: "CLIENT" | "MENTOR", seq: number): string {
  const cleanSeq = Math.max(1, Math.floor(seq));
  if (role === "CLIENT") {
    return `K-${String(cleanSeq).padStart(4, "0")}`;
  }
  return `M-${String(cleanSeq).padStart(3, "0")}`;
}

/**
 * Safely converts Prisma BigInt or JS number VNĐ values to JS safe integer numbers
 * so JSON serialization and React props never crash on raw BigInt.
 */
export function toSafeVndNumber(val: bigint | number | null | undefined): number {
  if (val === null || val === undefined) {
    return 0;
  }
  if (typeof val === "number") {
    if (!Number.isFinite(val)) {
      throw new RangeError("Invalid VND number");
    }
    return Math.trunc(val);
  }
  const num = Number(val);
  if (!Number.isSafeInteger(num)) {
    throw new RangeError(`VND BigInt value exceeds Number.MAX_SAFE_INTEGER: ${val.toString()}`);
  }
  return num;
}

/**
 * Formats a VNĐ amount in standard Vietnamese notation, e.g. "850.000đ"
 */
export function formatVnd(val: bigint | number): string {
  const safe = toSafeVndNumber(val);
  return `${new Intl.NumberFormat("vi-VN").format(safe)}đ`;
}
