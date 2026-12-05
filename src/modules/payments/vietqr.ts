import { findBank } from "./banks";

export type VietQRTemplate = "compact" | "compact2" | "qr_only" | "print";

export function normalizeAccountNumber(acc: string): string {
  return String(acc || "")
    .trim()
    .replace(/[^A-Za-z0-9]/g, "");
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

function sanitizeAddInfo(addInfo: string): string {
  return addInfo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 99);
}

/**
 * CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF) per EMVCo QR spec.
 */
export function computeCrc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Generates an EMVCo-compliant NAPAS 247 VietQR payload string.
 */
export function generateVietQRPayload(params: {
  bin: string;
  accountNumber: string;
  amount?: number;
  addInfo?: string;
}): string {
  const cleanBin = params.bin.trim();
  const cleanAcc = normalizeAccountNumber(params.accountNumber);
  if (!cleanBin || !cleanAcc) {
    throw new Error("Bank BIN and account number are required for VietQR payload");
  }

  const hasAmount =
    typeof params.amount === "number" &&
    Number.isFinite(params.amount) &&
    params.amount > 0;
  const roundedAmount = hasAmount ? Math.round(params.amount!) : 0;

  const beneficiaryOrg =
    formatTlv("00", cleanBin) + formatTlv("01", cleanAcc);

  const merchantAccountInfo =
    formatTlv("00", "A000000727") +
    formatTlv("01", beneficiaryOrg) +
    formatTlv("02", "QRIBFTTA");

  const parts: string[] = [
    formatTlv("00", "01"),
    formatTlv("01", hasAmount ? "12" : "11"),
    formatTlv("38", merchantAccountInfo),
    formatTlv("53", "704"),
  ];

  if (hasAmount) {
    parts.push(formatTlv("54", String(roundedAmount)));
  }

  parts.push(formatTlv("58", "VN"));

  if (params.addInfo && params.addInfo.trim()) {
    const cleanInfo = sanitizeAddInfo(params.addInfo);
    if (cleanInfo) {
      parts.push(formatTlv("62", formatTlv("08", cleanInfo)));
    }
  }

  const bodyWithCrcHeader = `${parts.join("")}6304`;
  const crc = computeCrc16CcittFalse(bodyWithCrcHeader);
  return `${bodyWithCrcHeader}${crc}`;
}

export function buildVietQRImageUrl(params: {
  bankCode: string;
  accountNumber: string;
  accountHolder?: string;
  amount?: number;
  addInfo?: string;
  template?: VietQRTemplate;
}): string {
  const resolvedBank = findBank(params.bankCode);
  const bankCode = resolvedBank?.code ?? params.bankCode.trim().toUpperCase();
  const acc = normalizeAccountNumber(params.accountNumber);
  const template = params.template ?? "compact2";

  const url = new URL(
    `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(acc)}-${template}.png`,
  );

  if (
    typeof params.amount === "number" &&
    Number.isFinite(params.amount) &&
    params.amount > 0
  ) {
    url.searchParams.set("amount", String(Math.round(params.amount)));
  }

  if (params.addInfo && params.addInfo.trim()) {
    url.searchParams.set("addInfo", sanitizeAddInfo(params.addInfo));
  }

  if (params.accountHolder && params.accountHolder.trim()) {
    url.searchParams.set("accountName", params.accountHolder.trim());
  }

  return url.toString();
}

export function buildPayPersonalQrUrl(params: {
  baseUrl?: string;
  bankCode: string;
  accountNumber: string;
  accountHolder?: string;
  amount?: number;
  addInfo?: string;
  template?: VietQRTemplate;
}): string {
  const baseUrl = params.baseUrl?.trim().replace(/\/+$/, "");
  if (baseUrl) {
    const resolvedBank = findBank(params.bankCode);
    const bankCode = resolvedBank?.code ?? params.bankCode.trim().toUpperCase();
    const acc = normalizeAccountNumber(params.accountNumber);
    const url = new URL(`${baseUrl}/img`);
    url.searchParams.set("bank", bankCode);
    url.searchParams.set("acc", acc);
    if (
      typeof params.amount === "number" &&
      Number.isFinite(params.amount) &&
      params.amount > 0
    ) {
      url.searchParams.set("amount", String(Math.round(params.amount)));
    }
    if (params.addInfo && params.addInfo.trim()) {
      url.searchParams.set("des", sanitizeAddInfo(params.addInfo));
    }
    return url.toString();
  }

  return buildVietQRImageUrl({
    bankCode: params.bankCode,
    accountNumber: params.accountNumber,
    accountHolder: params.accountHolder,
    amount: params.amount,
    addInfo: params.addInfo,
    template: params.template,
  });
}
