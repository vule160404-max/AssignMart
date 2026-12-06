import { prisma } from "@/lib/db";
import { findBank, getBankByCodeOrBin } from "./banks";
import {
  buildPayPersonalQrUrl,
  buildVietQRImageUrl,
  generateVietQRPayload,
  normalizeAccountNumber,
  type VietQRTemplate,
} from "./vietqr";

export interface ShopPaymentConfig {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
  bankCode: string;
  bankBin: string;
  bankName: string;
  bankLogo: string;
  accountNumber: string;
  accountHolder: string;
  source: "system_setting" | "env_default";
}

export interface GeneratedVietQrResult {
  qrImageUrl: string;
  qrPayload: string;
  bankCode: string;
  bankBin: string;
  bankName: string;
  bankLogo: string;
  accountNumber: string;
  accountHolder: string;
  amount?: number;
  addInfo: string;
}

export async function getShopPaymentConfig(): Promise<ShopPaymentConfig> {
  let settingJson: Record<string, unknown> | null = null;

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "PAY_PERSONAL_CONFIG" },
    });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        settingJson = parsed as Record<string, unknown>;
      }
    }
  } catch {
    settingJson = null;
  }

  const pickStr = (key: string, envFallback: string | undefined, def = "") => {
    const fromSetting = settingJson?.[key];
    if (typeof fromSetting === "string" && fromSetting.trim()) {
      return fromSetting.trim();
    }
    if (typeof envFallback === "string" && envFallback.trim()) {
      return envFallback.trim();
    }
    return def;
  };

  const rawBank = pickStr(
    "bankCode",
    process.env.PAY_PERSONAL_SHOP_BANK_CODE,
    "MB",
  );
  const resolvedBank = findBank(rawBank) ?? getBankByCodeOrBin("MB")!;

  const baseUrl = pickStr("baseUrl", process.env.PAY_PERSONAL_BASE_URL, "");
  const apiKey = pickStr("apiKey", process.env.PAY_PERSONAL_API_KEY, "");
  const webhookSecret = pickStr(
    "webhookSecret",
    process.env.PAY_PERSONAL_WEBHOOK_SECRET || process.env.PAYMENT_WEBHOOK_SECRET,
    process.env.NODE_ENV === "production" ? "" : "uniescrow-hmac-secret-2026",
  );
  const accountNumber = normalizeAccountNumber(
    pickStr(
      "accountNumber",
      process.env.PAY_PERSONAL_SHOP_ACCOUNT_NO,
      "0901234567",
    ),
  );
  const accountHolder = pickStr(
    "accountHolder",
    process.env.PAY_PERSONAL_SHOP_ACCOUNT_NAME,
    "ASSIGNMART ESCROW",
  );

  return {
    baseUrl,
    apiKey,
    webhookSecret,
    bankCode: resolvedBank.code,
    bankBin: resolvedBank.bin,
    bankName: resolvedBank.shortName,
    bankLogo: resolvedBank.logo,
    accountNumber,
    accountHolder,
    source: settingJson ? "system_setting" : "env_default",
  };
}

export async function buildDepositQrForTarget(params: {
  amount?: number;
  addInfo: string;
  template?: VietQRTemplate;
}): Promise<GeneratedVietQrResult> {
  const cfg = await getShopPaymentConfig();
  const cleanAmount =
    typeof params.amount === "number" &&
    Number.isFinite(params.amount) &&
    params.amount > 0
      ? Math.round(params.amount)
      : undefined;

  const qrImageUrl = buildPayPersonalQrUrl({
    baseUrl: cfg.baseUrl,
    bankCode: cfg.bankCode,
    accountNumber: cfg.accountNumber,
    accountHolder: cfg.accountHolder,
    amount: cleanAmount,
    addInfo: params.addInfo,
    template: params.template ?? "compact2",
  });

  const qrPayload = generateVietQRPayload({
    bin: cfg.bankBin,
    accountNumber: cfg.accountNumber,
    amount: cleanAmount,
    addInfo: params.addInfo,
  });

  return {
    qrImageUrl,
    qrPayload,
    bankCode: cfg.bankCode,
    bankBin: cfg.bankBin,
    bankName: cfg.bankName,
    bankLogo: cfg.bankLogo,
    accountNumber: cfg.accountNumber,
    accountHolder: cfg.accountHolder,
    amount: cleanAmount,
    addInfo: params.addInfo,
  };
}

export function buildPayoutQrForWithdrawal(params: {
  bankCode?: string | null;
  bankBin?: string | null;
  bankName?: string | null;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  addInfo: string;
  template?: VietQRTemplate;
}): GeneratedVietQrResult {
  const resolved =
    (params.bankBin ? getBankByCodeOrBin(params.bankBin) : undefined) ??
    (params.bankCode ? findBank(params.bankCode) : undefined) ??
    (params.bankName ? findBank(params.bankName) : undefined);

  const bankCode =
    resolved?.code ??
    (params.bankCode || params.bankName || "MB").trim().toUpperCase();
  const bankBin = resolved?.bin ?? (params.bankBin || "").trim();
  const bankName =
    resolved?.shortName ?? (params.bankName || bankCode).trim();
  const bankLogo = resolved?.logo ?? `https://api.vietqr.io/img/${bankCode}.png`;
  const cleanAcc = normalizeAccountNumber(params.accountNumber);
  const cleanAmount = Math.round(params.amount);

  if (!bankBin) {
    throw new Error(
      `Không xác định được mã BIN NAPAS cho ngân hàng "${params.bankCode || params.bankName || ""}".`,
    );
  }

  const qrImageUrl = buildVietQRImageUrl({
    bankCode,
    accountNumber: cleanAcc,
    accountHolder: params.accountHolder,
    amount: cleanAmount,
    addInfo: params.addInfo,
    template: params.template ?? "compact2",
  });

  const qrPayload = generateVietQRPayload({
    bin: bankBin,
    accountNumber: cleanAcc,
    amount: cleanAmount,
    addInfo: params.addInfo,
  });

  return {
    qrImageUrl,
    qrPayload,
    bankCode,
    bankBin,
    bankName,
    bankLogo,
    accountNumber: cleanAcc,
    accountHolder: params.accountHolder.trim(),
    amount: cleanAmount,
    addInfo: params.addInfo,
  };
}
