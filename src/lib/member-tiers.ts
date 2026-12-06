/**
 * Unified Tier & Loyalty Progression System for AssignMart
 *
 * Design principles:
 * 1. Tiers NEVER restrict unified account capabilities (every member can post orders
 *    and apply for Contributor KYC; once KYC is VERIFIED, claiming orders unlocks).
 * 2. Badge rule:
 *    - ADMIN -> "Quản trị viên"
 *    - Verified Contributor (`mentorProfile.verificationStatus === "VERIFIED"`) ->
 *      "Cộng tác viên cấp 1" | "Cộng tác viên cấp 2" | "Cộng tác viên cấp 3"
 *    - Non-CTV member ->
 *      "Khách hàng cấp 1" | "Khách hàng cấp 2" | "Khách hàng cấp 3" (based on settled spend)
 * 3. Economic safety:
 *    - Client Tier 1 (`< 2.500.000đ` settled spend): 0đ buyer fee, 0% cashback
 *    - Client Tier 2 (`2.500.000đ – < 8.000.000đ`): +2% automatic wallet cashback on settlement (max 80.000đ/order)
 *    - Client Tier 3 (`>= 8.000.000đ`): +4% automatic wallet cashback on settlement (max 200.000đ/order)
 *    Cashback is funded strictly from the platform's 15%–20% fee (capped at <= 50% of platform fee),
 *    preserving 100% double-entry ledger solvency and healthy platform net margin on every order.
 */

export type TierLevelNumber = 1 | 2 | 3;

export interface ClientTierMeta {
  level: TierLevelNumber;
  code: "CLIENT_TIER_1" | "CLIENT_TIER_2" | "CLIENT_TIER_3";
  badgeVi: string;
  shortVi: string;
  minSpentVnd: number;
  nextThresholdVnd: number | null;
  cashbackBps: number;
  maxCashbackPerOrderVnd: number;
  perkSummaryVi: string;
}

export interface ContributorTierMeta {
  level: TierLevelNumber;
  code: "TIER_1_NOVICE" | "TIER_2_VERIFIED" | "TIER_3_ELITE";
  badgeVi: string;
  bondPct: number;
  feePct: number;
  minCompletedOrders: number;
  nextCompletedOrders: number | null;
  minRating: number;
  minOnTimePct: number;
  perkSummaryVi: string;
}

export const CLIENT_TIER_TABLE: readonly ClientTierMeta[] = [
  {
    level: 1,
    code: "CLIENT_TIER_1",
    badgeVi: "Khách hàng cấp 1",
    shortVi: "KH Cấp 1",
    minSpentVnd: 0,
    nextThresholdVnd: 2_500_000,
    cashbackBps: 0,
    maxCashbackPerOrderVnd: 0,
    perkSummaryVi:
      "Miễn 100% phí đặt bài (0đ) · Kiểm tra bản đóng dấu mờ 72h · Tích lũy 100% chi tiêu lên Cấp 2",
  },
  {
    level: 2,
    code: "CLIENT_TIER_2",
    badgeVi: "Khách hàng cấp 2",
    shortVi: "KH Cấp 2",
    minSpentVnd: 2_500_000,
    nextThresholdVnd: 8_000_000,
    cashbackBps: 200, // 2%
    maxCashbackPerOrderVnd: 80_000,
    perkSummaryVi:
      "Tự động hoàn tiền +2% giá trị đơn về Ví khi nghiệm thu (tối đa 80.000đ/đơn) · Gắn nhãn Đơn Ưu Tiên",
  },
  {
    level: 3,
    code: "CLIENT_TIER_3",
    badgeVi: "Khách hàng cấp 3",
    shortVi: "KH Cấp 3",
    minSpentVnd: 8_000_000,
    nextThresholdVnd: null,
    cashbackBps: 400, // 4%
    maxCashbackPerOrderVnd: 200_000,
    perkSummaryVi:
      "Tự động hoàn tiền +4% giá trị đơn về Ví khi nghiệm thu (tối đa 200.000đ/đơn) · Ưu tiên đẩy đầu Sảnh đơn VIP",
  },
] as const;

export const CONTRIBUTOR_TIER_TABLE: readonly ContributorTierMeta[] = [
  {
    level: 1,
    code: "TIER_1_NOVICE",
    badgeVi: "Cộng tác viên cấp 1",
    bondPct: 20,
    feePct: 20,
    minCompletedOrders: 0,
    nextCompletedOrders: 5,
    minRating: 0,
    minOnTimePct: 0,
    perkSummaryVi:
      "Mở khóa nhận hướng dẫn đơn thực tế · Cọc cam kết 20% · Phí vận hành sàn 20%",
  },
  {
    level: 2,
    code: "TIER_2_VERIFIED",
    badgeVi: "Cộng tác viên cấp 2",
    bondPct: 15,
    feePct: 20,
    minCompletedOrders: 5,
    nextCompletedOrders: 20,
    minRating: 4.5,
    minOnTimePct: 90,
    perkSummaryVi:
      "Ưu đãi giảm cọc cam kết xuống 15% · Phí sàn 20% · Huy hiệu Cố vấn Cấp 2 (≥ 5 đơn, ≥ 4.5★, đúng hẹn ≥ 90%)",
  },
  {
    level: 3,
    code: "TIER_3_ELITE",
    badgeVi: "Cộng tác viên cấp 3",
    bondPct: 10,
    feePct: 15,
    minCompletedOrders: 20,
    nextCompletedOrders: null,
    minRating: 4.85,
    minOnTimePct: 95,
    perkSummaryVi:
      "Đặc quyền giảm cọc chỉ còn 10% & giảm phí sàn xuống 15% (+5% thu nhập ròng/đơn) · Huy hiệu Cố vấn Cấp 3",
  },
] as const;

export function resolveClientTierBySpend(totalSpentVnd: number): ClientTierMeta {
  const safeSpent = Math.max(0, Math.floor(totalSpentVnd || 0));
  if (safeSpent >= CLIENT_TIER_TABLE[2].minSpentVnd) {
    return CLIENT_TIER_TABLE[2];
  }
  if (safeSpent >= CLIENT_TIER_TABLE[1].minSpentVnd) {
    return CLIENT_TIER_TABLE[1];
  }
  return CLIENT_TIER_TABLE[0];
}

export function resolveContributorTierMeta(
  rawTier?: string | null
): ContributorTierMeta {
  if (rawTier === "TIER_3_ELITE" || rawTier === "IN_HOUSE_ADMIN") {
    return CONTRIBUTOR_TIER_TABLE[2];
  }
  if (rawTier === "TIER_2_VERIFIED") {
    return CONTRIBUTOR_TIER_TABLE[1];
  }
  return CONTRIBUTOR_TIER_TABLE[0];
}

export function computeClientLoyaltyCashbackVnd(params: {
  priorSettledSpendVnd: number;
  orderAmountVnd: number;
  platformFeeVnd: number;
}): {
  tier: ClientTierMeta;
  cashbackVnd: number;
} {
  const tier = resolveClientTierBySpend(params.priorSettledSpendVnd);
  if (tier.cashbackBps <= 0 || params.orderAmountVnd <= 0 || params.platformFeeVnd <= 0) {
    return { tier, cashbackVnd: 0 };
  }
  const rawCashback = Math.floor(
    (Math.floor(params.orderAmountVnd) * tier.cashbackBps) / 10_000
  );
  const cappedByTier = Math.min(rawCashback, tier.maxCashbackPerOrderVnd);
  // Never exceed 50% of platform fee so platform net revenue is strictly protected
  const safePlatformCap = Math.floor(params.platformFeeVnd / 2);
  const cashbackVnd = Math.max(0, Math.min(cappedByTier, safePlatformCap));
  return { tier, cashbackVnd };
}

export function getMemberPrimaryBadgeVi(user: {
  role: string;
  totalClientSpentVnd?: number;
  mentorProfile?: {
    verificationStatus?: string | null;
    tier?: string | null;
  } | null;
}): string {
  if (user.role === "ADMIN") {
    return "Quản trị viên";
  }
  if (user.mentorProfile?.verificationStatus === "VERIFIED") {
    return resolveContributorTierMeta(user.mentorProfile.tier).badgeVi;
  }
  return resolveClientTierBySpend(user.totalClientSpentVnd ?? 0).badgeVi;
}

export function computeClientTierProgress(totalSpentVnd: number): {
  current: ClientTierMeta;
  next: ClientTierMeta | null;
  progressPct: number;
  remainingToNextVnd: number;
} {
  const safeSpent = Math.max(0, Math.floor(totalSpentVnd || 0));
  const current = resolveClientTierBySpend(safeSpent);
  if (current.level === 3 || current.nextThresholdVnd === null) {
    return {
      current,
      next: null,
      progressPct: 100,
      remainingToNextVnd: 0,
    };
  }
  const next =
    current.level === 1 ? CLIENT_TIER_TABLE[1] : CLIENT_TIER_TABLE[2];
  const span = Math.max(1, next.minSpentVnd - current.minSpentVnd);
  const gained = Math.max(0, safeSpent - current.minSpentVnd);
  const progressPct = Math.min(100, Math.round((gained / span) * 100));
  const remainingToNextVnd = Math.max(0, next.minSpentVnd - safeSpent);
  return {
    current,
    next,
    progressPct,
    remainingToNextVnd,
  };
}
