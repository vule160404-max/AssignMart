"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Wallet } from "lucide-react";

const MIN_BUDGET = 200_000;
const MAX_BUDGET = 10_000_000;
const STEP_BUDGET = 100_000;
const PRESETS = [500_000, 1_000_000, 2_000_000, 5_000_000];

function formatVndClient(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

export function ProtectionCalculator() {
  const [budget, setBudget] = useState<number>(1_000_000);

  // Standard Chính thức tier: 15% on-time deposit (min 50.000đ), 20% platform fee
  const mentorDeposit = Math.max(50_000, Math.round(budget * 0.15));
  const platformFee = Math.round(budget * 0.2);
  const mentorNetPayout = budget - platformFee;
  const sliderPct = ((budget - MIN_BUDGET) / (MAX_BUDGET - MIN_BUDGET)) * 100;

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="overflow-hidden rounded-3xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left 5 cols: Explanation + Interactive Slider */}
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Tính thử mức bảo vệ tiền cho bài của bạn
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Kéo thanh bên dưới để xem ngay số tiền sàn giữ hộ, khoản cọc người làm phải đặt trước
              và số tiền họ thực lĩnh khi giao bài đúng hẹn.
            </p>

            {/* Slider Control */}
            <div className="mt-6 rounded-2xl bg-[#F7F8FC] p-5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="budget-slider"
                  className="text-xs font-semibold text-slate-600"
                >
                  Ngân sách bạn dự kiến cho bài
                </label>
                <span className="font-mono text-2xl font-extrabold tabular-nums text-[#3B49DF]">
                  {formatVndClient(budget)}
                </span>
              </div>

              <input
                id="budget-slider"
                type="range"
                min={MIN_BUDGET}
                max={MAX_BUDGET}
                step={STEP_BUDGET}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #3B49DF 0%, #3B49DF ${sliderPct}%, #E2E8F0 ${sliderPct}%, #E2E8F0 100%)`,
                }}
                className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full accent-[#3B49DF]"
              />

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-400">
                <span>200.000đ</span>
                <span>10.000.000đ</span>
              </div>

              {/* Quick Preset Chips */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {PRESETS.map((amount) => {
                  const active = budget === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => setBudget(amount)}
                      className={`cursor-pointer select-none rounded-full border px-3 py-1 font-mono text-xs font-semibold tabular-nums transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
                        active
                          ? "border-[#3B49DF] bg-[#3B49DF] text-white"
                          : "border-[#E4E7F1] bg-white text-slate-600 hover:border-slate-300 hover:text-slate-950"
                      }`}
                    >
                      {formatVndClient(amount)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 7 cols: Live Transparent 3-Row Breakdown + Direct CTAs */}
          <div className="space-y-4 lg:col-span-7">
            <div className="divide-y divide-slate-100 rounded-2xl bg-[#F7F8FC] px-5 py-2">
              {/* Row 1 */}
              <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Lock className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-950">
                      Tiền bạn gửi sàn giữ hộ
                    </div>
                    <div className="text-xs text-slate-500">
                      Hoàn 100% nếu hủy khi chưa có ai nhận bài
                    </div>
                  </div>
                </div>
                <div className="font-mono text-xl font-extrabold tabular-nums text-emerald-700 sm:text-right">
                  {formatVndClient(budget)}
                </div>
              </div>

              {/* Row 2 */}
              <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#3B49DF]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-950">
                      Tiền cọc người nhận phải đặt (mức Chính thức 15%)
                    </div>
                    <div className="text-xs text-slate-500">
                      Dùng bồi thường ngay nếu họ bỏ bài sát giờ
                    </div>
                  </div>
                </div>
                <div className="font-mono text-xl font-extrabold tabular-nums text-[#3B49DF] sm:text-right">
                  {formatVndClient(mentorDeposit)}
                </div>
              </div>

              {/* Row 3 */}
              <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-950">
                      Người nhận thực lĩnh khi xong bài
                    </div>
                    <div className="text-xs text-slate-500">
                      + hoàn lại đủ{" "}
                      <strong className="font-mono text-slate-700">
                        {formatVndClient(mentorDeposit)}
                      </strong>{" "}
                      tiền cọc cam kết đúng hẹn
                    </div>
                  </div>
                </div>
                <div className="font-mono text-xl font-extrabold tabular-nums text-slate-950 sm:text-right">
                  {formatVndClient(mentorNetPayout)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/client/orders/new"
                className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl bg-[#3B49DF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-[#2F3BC4] active:scale-[0.98]"
              >
                <span>Đăng bài với mức giá này</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl border border-[#E4E7F1] bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-[transform,background-color] duration-150 hover:bg-[#F7F8FC] active:scale-[0.98]"
              >
                <span>Xem các bài đang mở</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProtectionCalculator;
