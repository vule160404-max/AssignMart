import { describe, expect, it } from "vitest";
import { BRAND_CONFIG } from "@/config/brand";
import {
  formatVnd,
  generateOrderCode,
  generatePaymentCode,
  generatePublicAlias,
  toSafeVndNumber,
} from "@/lib/codes";

describe("src/lib/codes", () => {
  it("generates order code with BRAND_CONFIG prefix and YYMMDD date stamp", () => {
    const fixedDate = new Date(2026, 11, 4); // Dec 4, 2026
    const code = generateOrderCode(fixedDate);
    expect(code).toMatch(new RegExp(`^${BRAND_CONFIG.codePrefix}-261204-\\d{4}$`));
  });

  it("generates uppercase alphanumeric bank-safe payment codes without punctuation", () => {
    const ordCode = generatePaymentCode("ORDER");
    const walCode = generatePaymentCode("WALLET");

    expect(ordCode.startsWith(`${BRAND_CONFIG.codePrefix}ORD`)).toBe(true);
    expect(walCode.startsWith(`${BRAND_CONFIG.codePrefix}WAL`)).toBe(true);
    expect(ordCode).toMatch(/^[A-Z0-9]+$/);
    expect(walCode).toMatch(/^[A-Z0-9]+$/);
  });

  it("generates anonymous public aliases for CLIENT and MENTOR", () => {
    expect(generatePublicAlias("CLIENT", 1024)).toBe("K-1024");
    expect(generatePublicAlias("CLIENT", 7)).toBe("K-0007");
    expect(generatePublicAlias("MENTOR", 18)).toBe("M-018");
    expect(generatePublicAlias("MENTOR", 1)).toBe("M-001");
  });

  it("converts BigInt VND values safely for JSON serialization without crashes", () => {
    expect(toSafeVndNumber(1_850_000n)).toBe(1_850_000);
    expect(toSafeVndNumber(500_000)).toBe(500_000);
    expect(toSafeVndNumber(null)).toBe(0);
    expect(toSafeVndNumber(undefined)).toBe(0);

    const serialized = JSON.stringify({ amount: toSafeVndNumber(2_500_000n) });
    expect(serialized).toBe('{"amount":2500000}');

    expect(() => toSafeVndNumber(BigInt(Number.MAX_SAFE_INTEGER) + 10n)).toThrow(
      RangeError
    );
  });

  it("formats VND currency cleanly in Vietnamese format", () => {
    const formatted = formatVnd(1_250_000n);
    expect(formatted.endsWith("đ")).toBe(true);
    expect(formatted.replace(/\D/g, "")).toBe("1250000");
  });
});
