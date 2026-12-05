import { BRAND_CONFIG } from "@/config/brand";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";

export type SeasonTier =
  | "PEAK_OVERLOAD"
  | "HIGH_DEMAND"
  | "BALANCED"
  | "LOW_SEASON";

export interface AcademicSeasonMonthMeta {
  month: number; // 1..12
  label: string;
  seasonTier: SeasonTier;
  demandMultiplier: number;
  demandDrivers: string;
  recommendedSlaHours: number;
  recommendedPlatformFeeBps: number;
  recommendedMentorBondBps: number;
  recommendedInHouseSharePct: number;
}

export const VN_ACADEMIC_SEASON_CALENDAR: readonly AcademicSeasonMonthMeta[] = [
  {
    month: 1,
    label: "Tháng 1 — Thi kết thúc Học kỳ I",
    seasonTier: "HIGH_DEMAND",
    demandMultiplier: 1.35,
    demandDrivers: "Tiểu luận cuối kỳ I, bài tập lớn lập trình & báo cáo thống kê.",
    recommendedSlaHours: 36,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1500,
    recommendedInHouseSharePct: 22,
  },
  {
    month: 2,
    label: "Tháng 2 — Kỳ nghỉ Tết Nguyên Đán (Thấp điểm)",
    seasonTier: "LOW_SEASON",
    demandMultiplier: 0.55,
    demandDrivers: "Nghỉ Tết Âm lịch; chủ yếu các đơn đề cương cao học & bài báo quốc tế dài hạn.",
    recommendedSlaHours: 72,
    recommendedPlatformFeeBps: 1800,
    recommendedMentorBondBps: 1200,
    recommendedInHouseSharePct: 15,
  },
  {
    month: 3,
    label: "Tháng 3 — Khởi động Học kỳ II & Giao đề tài Khóa luận",
    seasonTier: "BALANCED",
    demandMultiplier: 0.95,
    demandDrivers: "Đăng ký đề cương khóa luận tốt nghiệp, thu thập bảng hỏi khảo sát.",
    recommendedSlaHours: 48,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1500,
    recommendedInHouseSharePct: 18,
  },
  {
    month: 4,
    label: "Tháng 4 — Giữa kỳ II & Chạy mô hình số liệu Khóa luận",
    seasonTier: "HIGH_DEMAND",
    demandMultiplier: 1.45,
    demandDrivers: "Xử lý số liệu SPSS/Stata/Python, kiểm định giữa kỳ II, nộp bản thảo lần 1.",
    recommendedSlaHours: 36,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1600,
    recommendedInHouseSharePct: 25,
  },
  {
    month: 5,
    label: "Tháng 5 — Cao điểm Bảo vệ Khóa luận & Thi cuối kỳ II",
    seasonTier: "PEAK_OVERLOAD",
    demandMultiplier: 1.85,
    demandDrivers: "Đỉnh điểm nộp khóa luận đại học, luận văn thạc sĩ đợt xuân & thi kết thúc HK2.",
    recommendedSlaHours: 24,
    recommendedPlatformFeeBps: 2200,
    recommendedMentorBondBps: 1800,
    recommendedInHouseSharePct: 32,
  },
  {
    month: 6,
    label: "Tháng 6 — Hoàn thiện Bảo vệ Tốt nghiệp & Mở đầu Học kỳ Hè",
    seasonTier: "HIGH_DEMAND",
    demandMultiplier: 1.25,
    demandDrivers: "Chỉnh sửa sau phản biện hội đồng, slide bảo vệ & học phần hè.",
    recommendedSlaHours: 36,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1500,
    recommendedInHouseSharePct: 20,
  },
  {
    month: 7,
    label: "Tháng 7 — Học kỳ Hè (Ổn định thấp)",
    seasonTier: "LOW_SEASON",
    demandMultiplier: 0.7,
    demandDrivers: "Học kỳ phụ mùa hè, ôn tập cải thiện điểm & chuẩn bị hồ sơ du học.",
    recommendedSlaHours: 60,
    recommendedPlatformFeeBps: 1800,
    recommendedMentorBondBps: 1200,
    recommendedInHouseSharePct: 15,
  },
  {
    month: 8,
    label: "Tháng 8 — Chuẩn bị Năm học mới & Đợt bảo vệ Luận văn Thu",
    seasonTier: "LOW_SEASON",
    demandMultiplier: 0.75,
    demandDrivers: "Hoàn tất luận văn cao học đợt thu & hiệu đính bài báo Scopus/ISI.",
    recommendedSlaHours: 60,
    recommendedPlatformFeeBps: 1800,
    recommendedMentorBondBps: 1300,
    recommendedInHouseSharePct: 15,
  },
  {
    month: 9,
    label: "Tháng 9 — Khai giảng Học kỳ I",
    seasonTier: "BALANCED",
    demandMultiplier: 0.9,
    demandDrivers: "Bài tập nhóm đầu kỳ, thuyết trình slide & thiết kế đề cương môn học.",
    recommendedSlaHours: 48,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1500,
    recommendedInHouseSharePct: 18,
  },
  {
    month: 10,
    label: "Tháng 10 — Giữa Học kỳ I",
    seasonTier: "BALANCED",
    demandMultiplier: 1.15,
    demandDrivers: "Tiểu luận giữa kỳ, dự án môn học CNTT & phân tích tài chính doanh nghiệp.",
    recommendedSlaHours: 48,
    recommendedPlatformFeeBps: 2000,
    recommendedMentorBondBps: 1500,
    recommendedInHouseSharePct: 20,
  },
  {
    month: 11,
    label: "Tháng 11 — Tăng tốc Đồ án & Tiểu luận Học kỳ I",
    seasonTier: "HIGH_DEMAND",
    demandMultiplier: 1.5,
    demandDrivers: "Đồ án môn học, chạy thực nghiệm Machine Learning & báo cáo kinh tế lượng.",
    recommendedSlaHours: 32,
    recommendedPlatformFeeBps: 2100,
    recommendedMentorBondBps: 1600,
    recommendedInHouseSharePct: 26,
  },
  {
    month: 12,
    label: "Tháng 12 — Đỉnh điểm Thi Cuối Kỳ I & Bảo vệ Cuối Năm",
    seasonTier: "PEAK_OVERLOAD",
    demandMultiplier: 1.95,
    demandDrivers: "Đỉnh cao nhất năm: dồn hạn nộp tiểu luận cuối kỳ I, đồ án & luận văn đợt cuối năm.",
    recommendedSlaHours: 24,
    recommendedPlatformFeeBps: 2200,
    recommendedMentorBondBps: 1800,
    recommendedInHouseSharePct: 35,
  },
] as const;

export interface SeasonCalculatorInput {
  month?: number; // 1..12
  baseMonthlyOrders?: number;
  avgOrderValueVnd?: number;
  activeVerifiedMentors?: number;
  avgOrdersPerMentorPerMonth?: number;
  adminInHouseCapacityOrders?: number;
  platformFeeBps?: number;
  mentorBondBps?: number;
}

export interface MonthlyForecastItem {
  month: number;
  label: string;
  seasonTier: SeasonTier;
  demandMultiplier: number;
  projectedOrders: number;
  capacityUtilizationPct: number;
  overloadShortfallOrders: number;
  projectedGmvVnd: number;
  projectedPlatformProfitVnd: number;
  requiredLiquidityVnd: number;
}

export interface SeasonPlanResult {
  selectedMonth: number;
  seasonTier: SeasonTier;
  seasonMeta: AcademicSeasonMonthMeta;
  projectedOrders: number;
  mentorNetworkCapacityOrders: number;
  adminInHouseCapacityOrders: number;
  totalSystemCapacityOrders: number;
  capacityUtilizationPct: number;
  isOverloaded: boolean;
  overloadShortfallOrders: number;
  recommendedAdditionalMentors: number;
  recommendedInHouseOrders: number;
  recommendedMarketplaceOrders: number;
  projectedGrossGmvVnd: number;
  projectedCommissionRevenueVnd: number;
  projectedInHouseRevenueVnd: number;
  projectedTotalPlatformProfitVnd: number;
  requiredEscrowLiquidityVnd: number;
  recommendedWithdrawalBufferVnd: number;
  recommendedPolicyPreset: {
    platformFeeBps: number;
    mentorBondBps: number;
    slaWarningHours: number;
    inHouseTargetSharePct: number;
    summaryAdvice: string;
  };
  forecast12Months: MonthlyForecastItem[];
}

export function calculateAssignmentSeasonPlan(
  input: SeasonCalculatorInput = {}
): SeasonPlanResult {
  const rawMonth = Math.round(input.month ?? new Date().getMonth() + 1);
  const selectedMonth = Math.min(12, Math.max(1, rawMonth));
  const seasonMeta =
    VN_ACADEMIC_SEASON_CALENDAR.find((m) => m.month === selectedMonth) ??
    VN_ACADEMIC_SEASON_CALENDAR[0];

  const baseMonthlyOrders = Math.max(1, Math.round(input.baseMonthlyOrders ?? 120));
  const avgOrderValueVnd = Math.max(
    BRAND_CONFIG.minOrderAmountVnd,
    Math.round(input.avgOrderValueVnd ?? 1_200_000)
  );
  const activeVerifiedMentors = Math.max(
    1,
    Math.round(input.activeVerifiedMentors ?? 12)
  );
  const avgOrdersPerMentorPerMonth = Math.max(
    1,
    Math.round(input.avgOrdersPerMentorPerMonth ?? 10)
  );
  const adminInHouseCapacityOrders = Math.max(
    0,
    Math.round(input.adminInHouseCapacityOrders ?? 25)
  );
  const platformFeeBps = Math.min(
    5000,
    Math.max(500, Math.round(input.platformFeeBps ?? seasonMeta.recommendedPlatformFeeBps))
  );
  const mentorBondBps = Math.min(
    5000,
    Math.max(500, Math.round(input.mentorBondBps ?? seasonMeta.recommendedMentorBondBps))
  );

  const mentorNetworkCapacityOrders =
    activeVerifiedMentors * avgOrdersPerMentorPerMonth;
  const totalSystemCapacityOrders =
    mentorNetworkCapacityOrders + adminInHouseCapacityOrders;

  const computeForMonth = (meta: AcademicSeasonMonthMeta) => {
    const projectedOrders = Math.max(
      1,
      Math.round(baseMonthlyOrders * meta.demandMultiplier)
    );
    const capacityUtilizationPct =
      Math.round((projectedOrders / Math.max(1, totalSystemCapacityOrders)) * 1000) /
      10;
    const overloadShortfallOrders = Math.max(
      0,
      projectedOrders - totalSystemCapacityOrders
    );

    const desiredInHouse = Math.round(
      (projectedOrders * meta.recommendedInHouseSharePct) / 100
    );
    const recommendedInHouseOrders = Math.min(
      adminInHouseCapacityOrders,
      Math.min(projectedOrders, desiredInHouse)
    );
    const recommendedMarketplaceOrders = Math.max(
      0,
      projectedOrders - recommendedInHouseOrders
    );

    const projectedGrossGmvVnd = projectedOrders * avgOrderValueVnd;
    const marketplaceGmv = recommendedMarketplaceOrders * avgOrderValueVnd;
    const projectedCommissionRevenueVnd = Math.round(
      (marketplaceGmv * platformFeeBps) / 10000
    );
    const projectedInHouseRevenueVnd =
      recommendedInHouseOrders * avgOrderValueVnd;
    const projectedTotalPlatformProfitVnd =
      projectedCommissionRevenueVnd + projectedInHouseRevenueVnd;

    // Active rolling escrow pool (~35% of monthly GMV + active mentor bonds)
    const activeOrderFloat = Math.round(projectedGrossGmvVnd * 0.35);
    const activeBondFloat = Math.round(
      (marketplaceGmv * 0.35 * mentorBondBps) / 10000
    );
    const requiredEscrowLiquidityVnd = activeOrderFloat + activeBondFloat;
    const recommendedWithdrawalBufferVnd = Math.round(projectedGrossGmvVnd * 0.25);

    return {
      projectedOrders,
      capacityUtilizationPct,
      overloadShortfallOrders,
      recommendedInHouseOrders,
      recommendedMarketplaceOrders,
      projectedGrossGmvVnd,
      projectedCommissionRevenueVnd,
      projectedInHouseRevenueVnd,
      projectedTotalPlatformProfitVnd,
      requiredEscrowLiquidityVnd,
      recommendedWithdrawalBufferVnd,
    };
  };

  const current = computeForMonth(seasonMeta);
  const isOverloaded =
    current.overloadShortfallOrders > 0 || current.capacityUtilizationPct > 95;

  // Dynamic effective tier combines calendar season with real capacity load
  let effectiveTier: SeasonTier = seasonMeta.seasonTier;
  if (seasonMeta.demandMultiplier <= 0.75 && !isOverloaded) {
    effectiveTier = "LOW_SEASON";
  } else if (isOverloaded || seasonMeta.seasonTier === "PEAK_OVERLOAD") {
    effectiveTier = "PEAK_OVERLOAD";
  }

  const recommendedAdditionalMentors =
    current.overloadShortfallOrders > 0
      ? Math.ceil(current.overloadShortfallOrders / avgOrdersPerMentorPerMonth)
      : current.capacityUtilizationPct > 85
        ? Math.max(2, Math.ceil((current.projectedOrders * 0.15) / avgOrdersPerMentorPerMonth))
        : 0;

  const summaryAdvice =
    effectiveTier === "PEAK_OVERLOAD"
      ? `Mùa cao điểm (${seasonMeta.label}): Công suất đạt ${current.capacityUtilizationPct}%. Khuyến nghị tuyển duyệt thêm ít nhất ${recommendedAdditionalMentors} Chuyên gia, nâng cọc cam kết lên ${mentorBondBps / 100}% và ưu tiên Ban Chuyên Môn tự nhận ${current.recommendedInHouseOrders} đơn giá trị cao.`
      : effectiveTier === "LOW_SEASON"
        ? `Mùa thấp điểm (${seasonMeta.label}): Nhu cầu chỉ bằng ${Math.round(seasonMeta.demandMultiplier * 100)}% trung bình. Khuyến nghị giảm nhẹ cọc nhận bài còn ${mentorBondBps / 100}% để khuyến khích nhận đơn nhanh và tập trung mảng đề cương/bài báo quốc tế.`
        : `Giai đoạn vận hành (${seasonMeta.label}): Công suất hệ thống ${current.capacityUtilizationPct}%. Duy trì cọc ${mentorBondBps / 100}% và quỹ đệm thanh khoản rút tiền tối thiểu ${current.recommendedWithdrawalBufferVnd.toLocaleString("vi-VN")}đ.`;

  const forecast12Months: MonthlyForecastItem[] =
    VN_ACADEMIC_SEASON_CALENDAR.map((m) => {
      const stats = computeForMonth(m);
      return {
        month: m.month,
        label: m.label,
        seasonTier: m.seasonTier,
        demandMultiplier: m.demandMultiplier,
        projectedOrders: stats.projectedOrders,
        capacityUtilizationPct: stats.capacityUtilizationPct,
        overloadShortfallOrders: stats.overloadShortfallOrders,
        projectedGmvVnd: stats.projectedGrossGmvVnd,
        projectedPlatformProfitVnd: stats.projectedTotalPlatformProfitVnd,
        requiredLiquidityVnd: stats.requiredEscrowLiquidityVnd,
      };
    });

  return {
    selectedMonth,
    seasonTier: effectiveTier,
    seasonMeta,
    projectedOrders: current.projectedOrders,
    mentorNetworkCapacityOrders,
    adminInHouseCapacityOrders,
    totalSystemCapacityOrders,
    capacityUtilizationPct: current.capacityUtilizationPct,
    isOverloaded,
    overloadShortfallOrders: current.overloadShortfallOrders,
    recommendedAdditionalMentors,
    recommendedInHouseOrders: current.recommendedInHouseOrders,
    recommendedMarketplaceOrders: current.recommendedMarketplaceOrders,
    projectedGrossGmvVnd: current.projectedGrossGmvVnd,
    projectedCommissionRevenueVnd: current.projectedCommissionRevenueVnd,
    projectedInHouseRevenueVnd: current.projectedInHouseRevenueVnd,
    projectedTotalPlatformProfitVnd: current.projectedTotalPlatformProfitVnd,
    requiredEscrowLiquidityVnd: current.requiredEscrowLiquidityVnd,
    recommendedWithdrawalBufferVnd: current.recommendedWithdrawalBufferVnd,
    recommendedPolicyPreset: {
      platformFeeBps,
      mentorBondBps,
      slaWarningHours: seasonMeta.recommendedSlaHours,
      inHouseTargetSharePct: seasonMeta.recommendedInHouseSharePct,
      summaryAdvice,
    },
    forecast12Months,
  };
}

export async function getSeasonSnapshotFromDb() {
  const [
    totalOrdersCount,
    openOrdersCount,
    inProgressCount,
    verifiedMentorsCount,
    avgOrderAgg,
    walletAgg,
    savedPresetRow,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: "PUBLISHED_OPEN" } }),
    prisma.order.count({
      where: {
        status: {
          in: [
            "IN_PROGRESS",
            "SUBMITTED_QA_PENDING",
            "DELIVERED_AWAITING_CLIENT",
            "REVISION_REQUESTED",
          ],
        },
      },
    }),
    prisma.mentorProfile.count({
      where: { verificationStatus: "VERIFIED", isInHouse: false },
    }),
    prisma.order.aggregate({
      _avg: { orderAmount: true },
    }),
    prisma.wallet.aggregate({
      _sum: {
        lockedClientEscrow: true,
        lockedMentorBond: true,
        availableBalance: true,
      },
    }),
    prisma.systemSetting.findUnique({
      where: { key: "SEASON_POLICY_PRESET" },
    }),
  ]);

  const avgOrderValueVnd =
    avgOrderAgg._avg.orderAmount !== null
      ? Math.round(Number(avgOrderAgg._avg.orderAmount))
      : 1_350_000;

  let savedPolicy: Record<string, unknown> | null = null;
  if (savedPresetRow?.value) {
    try {
      savedPolicy = JSON.parse(savedPresetRow.value) as Record<string, unknown>;
    } catch {
      savedPolicy = null;
    }
  }

  const currentMonth = new Date().getMonth() + 1;
  const activeMentors = Math.max(2, verifiedMentorsCount);
  const baseOrdersEstimate = Math.max(60, totalOrdersCount * 10);

  const defaultPlan = calculateAssignmentSeasonPlan({
    month: currentMonth,
    baseMonthlyOrders: baseOrdersEstimate,
    avgOrderValueVnd,
    activeVerifiedMentors: activeMentors,
    avgOrdersPerMentorPerMonth: 10,
    adminInHouseCapacityOrders: 20,
  });

  return {
    currentMonth,
    liveMetrics: {
      totalOrdersCount,
      openOrdersCount,
      inProgressCount,
      verifiedMentorsCount,
      avgOrderValueVnd,
      currentEscrowHoldingVnd: toSafeVndNumber(
        (walletAgg._sum.lockedClientEscrow ?? 0n) +
          (walletAgg._sum.lockedMentorBond ?? 0n)
      ),
      currentUserPayableVnd: toSafeVndNumber(
        walletAgg._sum.availableBalance ?? 0n
      ),
    },
    savedPolicy,
    defaultPlan,
    calendar: VN_ACADEMIC_SEASON_CALENDAR,
  };
}

export async function saveSeasonPolicyPreset(
  adminUserId: string,
  policy: {
    platformFeeBps: number;
    mentorBondBps: number;
    slaWarningHours?: number;
    inHouseTargetSharePct?: number;
    note?: string;
  }
) {
  const payload = {
    platformFeeBps: Math.round(policy.platformFeeBps),
    mentorBondBps: Math.round(policy.mentorBondBps),
    slaWarningHours: Math.round(policy.slaWarningHours ?? 36),
    inHouseTargetSharePct: Math.round(policy.inHouseTargetSharePct ?? 20),
    note: policy.note ?? "",
    updatedBy: adminUserId,
    updatedAt: new Date().toISOString(),
  };

  await prisma.systemSetting.upsert({
    where: { key: "SEASON_POLICY_PRESET" },
    update: {
      value: JSON.stringify(payload),
      description: "Cấu hình chính sách mùa vụ học thuật từ Season Calculator",
    },
    create: {
      key: "SEASON_POLICY_PRESET",
      value: JSON.stringify(payload),
      description: "Cấu hình chính sách mùa vụ học thuật từ Season Calculator",
    },
  });

  return payload;
}
