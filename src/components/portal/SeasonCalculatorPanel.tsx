"use client";

import { useCallback, useEffect, useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";
import { formatVndClient } from "./formatters";
import { IconCushion } from "./PortalHero";

interface ForecastMonth {
  month: number;
  label: string;
  seasonTier: string;
  demandMultiplier: number;
  projectedOrders: number;
  capacityUtilizationPct: number;
  overloadShortfallOrders: number;
  projectedGmvVnd: number;
  projectedPlatformProfitVnd: number;
  requiredLiquidityVnd: number;
}

interface SeasonPlanDto {
  selectedMonth: number;
  seasonTier: string;
  seasonMeta: {
    month: number;
    label: string;
    seasonTier: string;
    demandMultiplier: number;
    demandDrivers: string;
    recommendedSlaHours: number;
    recommendedPlatformFeeBps: number;
    recommendedMentorBondBps: number;
    recommendedInHouseSharePct: number;
  };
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
  forecast12Months: ForecastMonth[];
}

function tierBadge(tier: string) {
  if (tier === "PEAK_OVERLOAD") {
    return {
      label: "Cao điểm quá tải",
      cls: "border-rose-200 bg-rose-50 text-rose-800",
    };
  }
  if (tier === "HIGH_DEMAND") {
    return {
      label: "Nhu cầu tăng cao",
      cls: "border-amber-200 bg-amber-50 text-amber-900",
    };
  }
  if (tier === "LOW_SEASON") {
    return {
      label: "Mùa thấp điểm",
      cls: "border-slate-200 bg-slate-100 text-slate-700",
    };
  }
  return {
    label: "Ổn định cân bằng",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
}

export function SeasonCalculatorPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [plan, setPlan] = useState<SeasonPlanDto | null>(null);

  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [baseMonthlyOrders, setBaseMonthlyOrders] = useState<number>(120);
  const [avgOrderValueVnd, setAvgOrderValueVnd] = useState<number>(1_200_000);
  const [activeVerifiedMentors, setActiveVerifiedMentors] = useState<number>(12);
  const [avgOrdersPerMentor, setAvgOrdersPerMentor] = useState<number>(10);
  const [adminInHouseOrders, setAdminInHouseOrders] = useState<number>(20);
  const [platformFeePct, setPlatformFeePct] = useState<number>(20);
  const [mentorBondPct, setMentorBondPct] = useState<number>(15);

  const recalc = useCallback(
    async (overrides?: Partial<Record<string, number>>) => {
      const payload = {
        month: overrides?.month ?? month,
        baseMonthlyOrders: overrides?.baseMonthlyOrders ?? baseMonthlyOrders,
        avgOrderValueVnd: overrides?.avgOrderValueVnd ?? avgOrderValueVnd,
        activeVerifiedMentors:
          overrides?.activeVerifiedMentors ?? activeVerifiedMentors,
        avgOrdersPerMentorPerMonth:
          overrides?.avgOrdersPerMentor ?? avgOrdersPerMentor,
        adminInHouseCapacityOrders:
          overrides?.adminInHouseOrders ?? adminInHouseOrders,
        platformFeeBps: Math.round(
          (overrides?.platformFeePct ?? platformFeePct) * 100
        ),
        mentorBondBps: Math.round(
          (overrides?.mentorBondPct ?? mentorBondPct) * 100
        ),
      };

      const res = await fetch("/api/admin/season", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.plan) setPlan(json.plan);
      }
    },
    [
      month,
      baseMonthlyOrders,
      avgOrderValueVnd,
      activeVerifiedMentors,
      avgOrdersPerMentor,
      adminInHouseOrders,
      platformFeePct,
      mentorBondPct,
    ]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/season", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.plan) return;
        const p: SeasonPlanDto = json.plan;
        setPlan(p);
        setMonth(p.selectedMonth);
        setAdminInHouseOrders(p.adminInHouseCapacityOrders);
        setAvgOrderValueVnd(
          json.snapshot?.liveMetrics?.avgOrderValueVnd ?? 1_200_000
        );
        setActiveVerifiedMentors(
          Math.max(2, json.snapshot?.liveMetrics?.verifiedMentorsCount ?? 12)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSavePolicy() {
    if (!plan) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch("/api/admin/season", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_policy",
          platformFeeBps: Math.round(platformFeePct * 100),
          mentorBondBps: Math.round(mentorBondPct * 100),
          slaWarningHours: plan.recommendedPolicyPreset.slaWarningHours,
          inHouseTargetSharePct:
            plan.recommendedPolicyPreset.inHouseTargetSharePct,
          note: `Áp dụng từ Mùa Assignment Tháng ${month} (${plan.seasonMeta.label})`,
        }),
      });
      if (res.ok) {
        setSavedNotice(
          `Đã lưu chính sách mùa vụ Tháng ${month} (Phí ${platformFeePct}% · Cọc ${mentorBondPct}%) thành công!`
        );
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !plan) {
    return (
      <div className="am-portal-bezel flex items-center justify-center gap-2 p-10 text-xs font-semibold text-slate-600">
        <AmIcon name="spinner" cushion="none" size={16} className="animate-spin text-[#12489B]" />
        Đang tải mô phỏng mùa vụ Assignment...
      </div>
    );
  }

  const maxOrders = Math.max(
    1,
    ...plan.forecast12Months.map((m) => m.projectedOrders)
  );
  const badge = tierBadge(plan.seasonTier);

  return (
    <div className="space-y-6">
      {/* Top 12-Month Bar Chart */}
      <div className="v4-double-bezel-window space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <IconCushion tone="sapphire" size="xs">
              <AmIcon name="calendar-season" cushion="none" size={14} />
            </IconCushion>
            <div>
              <h2 className="text-base font-bold text-[#0B1528]">
                Biểu đồ dự báo 12 tháng Mùa Assignment Việt Nam
              </h2>
              <p className="text-xs text-slate-500">
                Bấm trực tiếp vào từng tháng (T1-T12) để xem áp lực nhận đơn, thiếu hụt người làm &amp; quỹ dự phòng rút tiền.
              </p>
            </div>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${badge.cls}`}
          >
            {badge.label} (×{plan.seasonMeta.demandMultiplier})
          </span>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
          {plan.forecast12Months.map((item) => {
            const isSelected = item.month === month;
            const heightPct = Math.max(
              18,
              Math.round((item.projectedOrders / maxOrders) * 100)
            );
            const barColor =
              item.seasonTier === "PEAK_OVERLOAD"
                ? "bg-rose-500"
                : item.seasonTier === "HIGH_DEMAND"
                  ? "bg-amber-400"
                  : item.seasonTier === "LOW_SEASON"
                    ? "bg-slate-300"
                    : "bg-[#1D4ED8]";

            return (
              <button
                key={item.month}
                type="button"
                onClick={() => {
                  setMonth(item.month);
                  recalc({ month: item.month });
                }}
                className={`group flex cursor-pointer flex-col items-center rounded-xl border p-2 text-center transition-[border-color,background-color] ${
                  isSelected
                    ? "border-[#1D4ED8] bg-[#EEF2FC] ring-1 ring-[#1D4ED8]"
                    : "border-[#DCE5FA] bg-white hover:bg-[#F3F7FE]"
                }`}
              >
                <span className="font-mono text-[10px] font-bold text-slate-500">
                  {item.projectedOrders}
                </span>
                <div className="mt-1 flex h-24 w-full items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-md ${barColor} transition-[height] duration-200`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 font-mono text-xs font-extrabold ${
                    isSelected ? "text-[#1D4ED8]" : "text-[#06162D]"
                  }`}
                >
                  T{item.month}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#F3F7FE] px-4 py-3 text-xs text-slate-700">
          <strong className="text-[#06162D]">{plan.seasonMeta.label}:</strong>{" "}
          {plan.seasonMeta.demandDrivers}
        </div>
      </div>

      {/* Interactive Controls + Computed Plan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="v4-double-bezel-window space-y-4 lg:col-span-5">
          <div className="text-sm font-bold text-[#06162D]">
            Tham số mô phỏng công suất &amp; biểu phí
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Số đơn nền / tháng bình thường</span>
                <span className="font-mono text-[#1D4ED8]">{baseMonthlyOrders} đơn</span>
              </div>
              <input
                type="range"
                min={20}
                max={600}
                step={10}
                value={baseMonthlyOrders}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setBaseMonthlyOrders(v);
                  recalc({ baseMonthlyOrders: v });
                }}
                className="mt-1 w-full accent-[#1D4ED8]"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700">
                <span>Giá trị trung bình mỗi bài</span>
                <span className="font-mono text-[#1D4ED8]">
                  {formatVndClient(avgOrderValueVnd)}
                </span>
              </div>
              <input
                type="range"
                min={250000}
                max={5000000}
                step={50000}
                value={avgOrderValueVnd}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setAvgOrderValueVnd(v);
                  recalc({ avgOrderValueVnd: v });
                }}
                className="mt-1 w-full accent-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700">
                  Số người làm đã duyệt
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={activeVerifiedMentors}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value));
                    setActiveVerifiedMentors(v);
                    recalc({ activeVerifiedMentors: v });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono font-bold text-[#06162D]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">
                  Đơn tối đa / người / tháng
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={avgOrdersPerMentor}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value));
                    setAvgOrdersPerMentor(v);
                    recalc({ avgOrdersPerMentor: v });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono font-bold text-[#06162D]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Đơn Admin tự làm
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={adminInHouseOrders}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value));
                    setAdminInHouseOrders(v);
                    recalc({ adminInHouseOrders: v });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-2.5 py-2 font-mono font-bold text-[#06162D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Phí sàn (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={platformFeePct}
                  onChange={(e) => {
                    const v = Math.min(50, Math.max(5, Number(e.target.value)));
                    setPlatformFeePct(v);
                    recalc({ platformFeePct: v });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-2.5 py-2 font-mono font-bold text-[#06162D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Cọc giữ chỗ (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={mentorBondPct}
                  onChange={(e) => {
                    const v = Math.min(50, Math.max(5, Number(e.target.value)));
                    setMentorBondPct(v);
                    recalc({ mentorBondPct: v });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-2.5 py-2 font-mono font-bold text-[#06162D]"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSavePolicy}
            className="am-btn-navy w-full"
          >
            {saving ? (
              <AmIcon name="spinner" cushion="none" size={16} className="animate-spin" />
            ) : (
              <AmIcon name="save-disk" cushion="none" size={16} />
            )}
            <span>Lưu chính sách mùa vụ</span>
          </button>

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
              <AmIcon name="check-circle" cushion="none" size={16} className="shrink-0 text-emerald-600" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-7">
          {plan.isOverloaded ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-950">
              <div className="flex items-start gap-2.5">
                <AmIcon name="alert-triangle" cushion="none" size={20} className="mt-0.5 shrink-0 text-rose-600" />
                <div>
                  <div className="text-sm font-extrabold text-rose-900">
                    Cảnh báo quá tải công suất: Vượt tải {plan.capacityUtilizationPct}% (thiếu{" "}
                    {plan.overloadShortfallOrders} đơn/tháng)
                  </div>
                  <p className="mt-1 leading-relaxed">
                    Cần tuyển thêm ít nhất{" "}
                    <strong>{plan.recommendedAdditionalMentors} người làm mới</strong> hoặc phân bổ{" "}
                    <strong>{plan.recommendedInHouseOrders} đơn</strong> cho đội ngũ Admin tự xử lý trực tiếp.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-bold">
                <AmIcon name="shield-check" cushion="none" size={16} className="text-emerald-700" />
                <span>
                  Hệ thống đủ tải ({plan.capacityUtilizationPct}% công suất ·{" "}
                  {plan.projectedOrders}/{plan.totalSystemCapacityOrders} đơn)
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="subpage-card subpage-card-featured">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Tổng lợi nhuận dự kiến của sàn</span>
                <IconCushion tone="emerald" size="xs">
                  <AmIcon name="trending-up" cushion="none" size={14} />
                </IconCushion>
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-emerald-700">
                {formatVndClient(plan.projectedTotalPlatformProfitVnd)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                <div>
                  · Phí trung gian ({plan.recommendedMarketplaceOrders} đơn):{" "}
                  <strong className="font-mono">
                    {formatVndClient(plan.projectedCommissionRevenueVnd)}
                  </strong>
                </div>
                <div>
                  · Admin tự nhận làm ({plan.recommendedInHouseOrders} đơn):{" "}
                  <strong className="font-mono">
                    {formatVndClient(plan.projectedInHouseRevenueVnd)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="subpage-card">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Nhu cầu quỹ dự phòng &amp; dòng tiền</span>
                <IconCushion tone="sapphire" size="xs">
                  <AmIcon name="users-group" cushion="none" size={14} />
                </IconCushion>
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
                {formatVndClient(plan.recommendedWithdrawalBufferVnd)}
              </div>
              <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                <div>
                  • Quỹ dự phòng chi trả rút tiền hàng tuần
                </div>
                <div>
                  • Tiền giữ hộ cao điểm ước tính:{" "}
                  <strong className="font-mono">
                    {formatVndClient(plan.requiredEscrowLiquidityVnd)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="v4-double-bezel-window space-y-2 text-xs">
            <div className="font-bold text-[#06162D]">
              Khuyến nghị điều hành Tháng {month}
            </div>
            <p className="leading-relaxed text-slate-600">
              {plan.recommendedPolicyPreset.summaryAdvice}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
              <span className="rounded-full bg-[#EEF2FC] px-3 py-1 text-[#1D4ED8]">
                Phí sàn đề xuất: {plan.recommendedPolicyPreset.platformFeeBps / 100}%
              </span>
              <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-amber-800">
                Cọc đúng hẹn đề xuất: {plan.recommendedPolicyPreset.mentorBondBps / 100}%
              </span>
              <span className="rounded-full bg-[#ECFDF5] px-3 py-1 text-emerald-800">
                Cảnh báo tiến độ mỗi {plan.recommendedPolicyPreset.slaWarningHours} giờ
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
