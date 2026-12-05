import { describe, it, expect } from "vitest";
import { prisma } from "@/lib/db";
import {
  VN_ACADEMIC_SEASON_CALENDAR,
  calculateAssignmentSeasonPlan,
  getSeasonSnapshotFromDb,
  saveSeasonPolicyPreset,
} from "@/modules/season/season-calculator";

describe("Assignment Season Calculator (Vietnamese Academic Calendar & Liquidity Planner)", () => {
  it("(i-1) classifies Month 5 & Month 12 as PEAK_OVERLOAD vs Month 2 (Tết) as LOW_SEASON", () => {
    expect(VN_ACADEMIC_SEASON_CALENDAR).toHaveLength(12);

    const mayPlan = calculateAssignmentSeasonPlan({
      month: 5,
      baseMonthlyOrders: 120,
      avgOrderValueVnd: 1_500_000,
      activeVerifiedMentors: 10,
      avgOrdersPerMentorPerMonth: 10,
      adminInHouseCapacityOrders: 20,
    });

    const decPlan = calculateAssignmentSeasonPlan({
      month: 12,
      baseMonthlyOrders: 120,
      avgOrderValueVnd: 1_500_000,
      activeVerifiedMentors: 10,
      avgOrdersPerMentorPerMonth: 10,
      adminInHouseCapacityOrders: 20,
    });

    const tetFebPlan = calculateAssignmentSeasonPlan({
      month: 2,
      baseMonthlyOrders: 120,
      avgOrderValueVnd: 1_500_000,
      activeVerifiedMentors: 10,
      avgOrdersPerMentorPerMonth: 10,
      adminInHouseCapacityOrders: 20,
    });

    expect(mayPlan.seasonTier).toBe("PEAK_OVERLOAD");
    expect(mayPlan.isOverloaded).toBe(true);
    expect(mayPlan.overloadShortfallOrders).toBeGreaterThan(0);
    expect(mayPlan.recommendedAdditionalMentors).toBeGreaterThan(0);

    expect(decPlan.seasonTier).toBe("PEAK_OVERLOAD");
    expect(decPlan.projectedOrders).toBeGreaterThan(mayPlan.projectedOrders);

    expect(tetFebPlan.seasonTier).toBe("LOW_SEASON");
    expect(tetFebPlan.isOverloaded).toBe(false);
    expect(tetFebPlan.overloadShortfallOrders).toBe(0);
    expect(tetFebPlan.projectedOrders).toBeLessThan(mayPlan.projectedOrders);
  });

  it("(i-2) computes positive commission + in-house profit, escrow liquidity, withdrawal buffer, and 12-month forecast", () => {
    const plan = calculateAssignmentSeasonPlan({
      month: 11,
      baseMonthlyOrders: 100,
      avgOrderValueVnd: 1_200_000,
      activeVerifiedMentors: 12,
      avgOrdersPerMentorPerMonth: 10,
      adminInHouseCapacityOrders: 25,
      platformFeeBps: 2000,
      mentorBondBps: 1500,
    });

    expect(plan.projectedGrossGmvVnd).toBe(plan.projectedOrders * 1_200_000);
    expect(plan.projectedCommissionRevenueVnd).toBeGreaterThan(0);
    expect(plan.projectedInHouseRevenueVnd).toBeGreaterThan(0);
    expect(plan.projectedTotalPlatformProfitVnd).toBe(
      plan.projectedCommissionRevenueVnd + plan.projectedInHouseRevenueVnd
    );
    expect(plan.requiredEscrowLiquidityVnd).toBeGreaterThan(0);
    expect(plan.recommendedWithdrawalBufferVnd).toBeGreaterThan(0);
    expect(plan.forecast12Months).toHaveLength(12);
  });

  it("(i-3) saves season policy preset into SystemSetting and loads live snapshot from DB", async () => {
    const saved = await saveSeasonPolicyPreset("admin-season-test", {
      platformFeeBps: 2200,
      mentorBondBps: 1800,
      slaWarningHours: 24,
      inHouseTargetSharePct: 32,
      note: "Chính sách cao điểm bảo vệ khóa luận tháng 5",
    });

    expect(saved.platformFeeBps).toBe(2200);
    expect(saved.mentorBondBps).toBe(1800);

    const row = await prisma.systemSetting.findUnique({
      where: { key: "SEASON_POLICY_PRESET" },
    });
    expect(row).not.toBeNull();

    const snapshot = await getSeasonSnapshotFromDb();
    expect(snapshot.calendar).toHaveLength(12);
    expect(snapshot.savedPolicy).toMatchObject({
      platformFeeBps: 2200,
      mentorBondBps: 1800,
      slaWarningHours: 24,
      inHouseTargetSharePct: 32,
    });
  });
});
