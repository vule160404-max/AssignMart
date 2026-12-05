import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  calculateAssignmentSeasonPlan,
  getSeasonSnapshotFromDb,
  saveSeasonPolicyPreset,
} from "@/modules/season/season-calculator";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const snapshot = await getSeasonSnapshotFromDb();
    const { searchParams } = new URL(request.url);

    const numParam = (name: string) => {
      const v = searchParams.get(name);
      if (v === null || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };

    const plan = calculateAssignmentSeasonPlan({
      month: numParam("month") ?? snapshot.currentMonth,
      baseMonthlyOrders:
        numParam("baseMonthlyOrders") ??
        snapshot.defaultPlan.projectedOrders /
          Math.max(0.25, snapshot.defaultPlan.seasonMeta.demandMultiplier),
      avgOrderValueVnd:
        numParam("avgOrderValueVnd") ?? snapshot.liveMetrics.avgOrderValueVnd,
      activeVerifiedMentors:
        numParam("activeVerifiedMentors") ??
        Math.max(2, snapshot.liveMetrics.verifiedMentorsCount),
      avgOrdersPerMentorPerMonth: numParam("avgOrdersPerMentorPerMonth") ?? 10,
      adminInHouseCapacityOrders: numParam("adminInHouseCapacityOrders") ?? 20,
      platformFeeBps: numParam("platformFeeBps"),
      mentorBondBps: numParam("mentorBondBps"),
    });

    return NextResponse.json({
      ok: true,
      snapshot,
      plan,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu tính toán mùa vụ không hợp lệ." },
        { status: 400 }
      );
    }

    if (body.action === "save_policy") {
      const savedPolicy = await saveSeasonPolicyPreset(admin.id, {
        platformFeeBps: Number(body.platformFeeBps ?? 2000),
        mentorBondBps: Number(body.mentorBondBps ?? 1500),
        slaWarningHours:
          body.slaWarningHours !== undefined
            ? Number(body.slaWarningHours)
            : undefined,
        inHouseTargetSharePct:
          body.inHouseTargetSharePct !== undefined
            ? Number(body.inHouseTargetSharePct)
            : undefined,
        note: typeof body.note === "string" ? body.note : undefined,
      });

      return NextResponse.json({ ok: true, savedPolicy });
    }

    const plan = calculateAssignmentSeasonPlan({
      month: body.month !== undefined ? Number(body.month) : undefined,
      baseMonthlyOrders:
        body.baseMonthlyOrders !== undefined
          ? Number(body.baseMonthlyOrders)
          : undefined,
      avgOrderValueVnd:
        body.avgOrderValueVnd !== undefined
          ? Number(body.avgOrderValueVnd)
          : undefined,
      activeVerifiedMentors:
        body.activeVerifiedMentors !== undefined
          ? Number(body.activeVerifiedMentors)
          : undefined,
      avgOrdersPerMentorPerMonth:
        body.avgOrdersPerMentorPerMonth !== undefined
          ? Number(body.avgOrdersPerMentorPerMonth)
          : undefined,
      adminInHouseCapacityOrders:
        body.adminInHouseCapacityOrders !== undefined
          ? Number(body.adminInHouseCapacityOrders)
          : undefined,
      platformFeeBps:
        body.platformFeeBps !== undefined
          ? Number(body.platformFeeBps)
          : undefined,
      mentorBondBps:
        body.mentorBondBps !== undefined
          ? Number(body.mentorBondBps)
          : undefined,
    });

    return NextResponse.json({ ok: true, plan });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
