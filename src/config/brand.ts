/**
 * Single source of truth for brand + marketplace economics.
 *
 * Two families of fields live here:
 *  1. AssignMart V4 presentation fields (name, wordmark, slogan, display prefixes,
 *     slider bounds, rates as decimals) used by the landing page & subpages.
 *  2. Backend ledger fields (codePrefix, *Bps tables, bond floor, warranty/auto-accept
 *     windows) used by the order engine, dual-escrow ledger, seed and tests.
 *
 * NOTE: `codePrefix` ("UE") is the prefix of REAL order / payment codes stored in the
 * database (UE-YYMMDD-XXXX, UEORD..., UEWAL...). `orderPrefix` / `orderDisplayPrefix`
 * ("AM") are presentation-only prefixes for showcase/demo numbers. For live DB codes,
 * render `#${order.orderCode}` instead of calling `formatOrderCode`.
 */
export const BRAND_CONFIG = {
  // ---- AssignMart V4 presentation ----
  name: "AssignMart",
  appName: "AssignMart",
  wordmarkMain: "Assign",
  wordmarkItalic: "Mart",
  tagline: "Không lo scam, kiểm tra kỹ nội dung mới trả phí.",
  slogan: "Không lo scam, kiểm tra kỹ nội dung mới trả phí.",
  sloganLead: "Không lo scam,",
  sloganAccent: "kiểm tra kỹ nội dung mới trả phí.",
  heroSubtitle:
    "Hết cảnh chuyển cọc trên mạng bị chặn nick hay sát giờ nhận bài do AI viết. Tiền khóa an toàn tại sàn, đọc kiểm tra kỹ trên web đạt chuẩn mới thanh toán.",
  orderPrefix: "AM",
  orderDisplayPrefix: "#AM-",
  buyerPrefix: "#K-",
  workerPrefix: "#M-",
  workerStakeRate: 0.15,
  platformFeeRate: 0.2,
  autoReleaseHours: 72,
  minOrderAmountVnd: 200_000,
  maxOrderSliderVnd: 6_000_000,
  defaultOrderVnd: 1_000_000,
  contactEmail: "vule160404@gmail.com",
  contactPhones: ["0334438325", "0916045202"] as const,
  contactPhonesDisplay: ["0334.438.325", "0916.045.202"] as const,
  contactPhonesE164: ["+84334438325", "+84916045202"] as const,

  // ---- Backend ledger / order engine (do not change: DB codes + tests depend on these) ----
  codePrefix: "UE",
  defaultPlatformFeeBps: 2000,
  tierFeeBps: {
    TIER_1_NOVICE: 2000,
    TIER_2_VERIFIED: 2000,
    TIER_3_ELITE: 1500,
    IN_HOUSE_ADMIN: 0,
  },
  tierBondBps: {
    TIER_1_NOVICE: 2000,
    TIER_2_VERIFIED: 1500,
    TIER_3_ELITE: 1000,
    IN_HOUSE_ADMIN: 0,
  },
  minMentorBondVnd: 50000,
  warrantyHours: 48,
  autoAcceptHours: 72,
} as const;

export type BrandConfig = typeof BRAND_CONFIG;

export type MentorTier = keyof typeof BRAND_CONFIG.tierBondBps;

// ---------------------------------------------------------------------------
// AssignMart V4 presentation helpers
// ---------------------------------------------------------------------------

function normalizeOrderDigits(rawCode: number | string): string {
  const cleaned = String(rawCode)
    .trim()
    .replace(/^#/, "")
    .replace(new RegExp(`^${BRAND_CONFIG.orderPrefix}-?`, "i"), "");
  return cleaned;
}

export function formatOrderCode(rawCode: number | string): string {
  return `${BRAND_CONFIG.orderDisplayPrefix}${normalizeOrderDigits(rawCode)}`;
}

export function formatVietQrMemo(rawCode: number | string): string {
  return `${BRAND_CONFIG.orderPrefix}${normalizeOrderDigits(rawCode)}`;
}

/**
 * Formats a VNĐ amount as "1.250.000đ". Accepts JS numbers or Prisma BigInt values.
 * Throws RangeError on non-finite input or values beyond Number.MAX_SAFE_INTEGER.
 */
export function formatVnd(amountVnd: number | bigint): string {
  let numeric: number;
  if (typeof amountVnd === "bigint") {
    const max = BigInt(Number.MAX_SAFE_INTEGER);
    if (amountVnd > max || amountVnd < -max) {
      throw new RangeError("Số tiền VNĐ không hợp lệ hoặc vượt ngưỡng an toàn.");
    }
    numeric = Number(amountVnd);
  } else {
    numeric = amountVnd;
  }
  if (
    typeof numeric !== "number" ||
    !Number.isFinite(numeric) ||
    Math.abs(Math.round(numeric)) > Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError("Số tiền VNĐ không hợp lệ hoặc vượt ngưỡng an toàn.");
  }
  const rounded = Math.round(numeric);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${digits}đ`;
}

export function formatAvgTicketLabel(avgVnd: number): string {
  if (avgVnd >= 1_000_000) {
    const millions = (avgVnd / 1_000_000).toFixed(2).replace(".", ",");
    return `Trung bình ~${millions} triệu/đơn`;
  }
  const thousands = Math.round(avgVnd / 1_000);
  return `Trung bình ~${thousands} nghìn/đơn`;
}

/**
 * Xác thực nghiêm ngặt tham số muc-gia từ URL query:
 * chỉ chấp nhận chuỗi số nguyên thập phân thuần 6-8 chữ số (không hex, không số khoa học, không số lẻ),
 * nằm trong [minOrderAmountVnd, maxOrderSliderVnd] và chia hết cho 50.000đ.
 */
export function parseValidOrderPriceParam(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^[1-9]\d{5,7}$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < BRAND_CONFIG.minOrderAmountVnd ||
    parsed > BRAND_CONFIG.maxOrderSliderVnd ||
    parsed % 50_000 !== 0
  ) {
    return null;
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// Backend ledger helpers (tier fee / bond resolution)
// ---------------------------------------------------------------------------

export function getTierBondBps(tier: string, customBondBps?: number | null): number {
  if (typeof customBondBps === "number" && customBondBps >= 0) {
    return customBondBps;
  }
  if (tier in BRAND_CONFIG.tierBondBps) {
    return BRAND_CONFIG.tierBondBps[tier as MentorTier];
  }
  return BRAND_CONFIG.tierBondBps.TIER_1_NOVICE;
}

export function getTierFeeBps(tier: string, customFeeBps?: number | null): number {
  if (typeof customFeeBps === "number" && customFeeBps >= 0) {
    return customFeeBps;
  }
  if (tier in BRAND_CONFIG.tierFeeBps) {
    return BRAND_CONFIG.tierFeeBps[tier as MentorTier];
  }
  return BRAND_CONFIG.defaultPlatformFeeBps;
}

export function calculateRequiredMentorBond(
  orderAmount: bigint | number,
  tier: string,
  customBondBps?: number | null
): bigint {
  if (tier === "IN_HOUSE_ADMIN") {
    return 0n;
  }
  if (typeof orderAmount === "number" && !Number.isFinite(orderAmount)) {
    throw new RangeError("Invalid orderAmount for mentor bond calculation");
  }
  const amountBig = typeof orderAmount === "bigint" ? orderAmount : BigInt(Math.round(orderAmount));
  const bps = BigInt(getTierBondBps(tier, customBondBps));
  if (bps === 0n) {
    return 0n;
  }
  const rawBond = (amountBig * bps) / 10000n;
  const minBond = BigInt(BRAND_CONFIG.minMentorBondVnd);
  return rawBond < minBond ? minBond : rawBond;
}
