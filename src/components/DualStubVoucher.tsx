"use client";

import { useState } from "react";
import Link from "next/link";
import { BRAND_CONFIG, formatOrderCode, formatVnd } from "@/config/brand";
import {
  calculateVoucherBreakdown,
  snapSliderAmount,
  type VoucherRole,
} from "@/lib/escrow-math";

export { snapSliderAmount };

const VOUCHER_PRESETS = [
  { label: "200 nghìn", amountVnd: 200_000 },
  { label: "500 nghìn", amountVnd: 500_000 },
  { label: "1,2 triệu", amountVnd: 1_200_000 },
  { label: "2,5 triệu", amountVnd: 2_500_000 },
] as const;

export function DualStubVoucher() {
  const [role, setRole] = useState<VoucherRole>("buyer");
  const [amountVnd, setAmountVnd] = useState<number>(
    BRAND_CONFIG.defaultOrderVnd
  );

  const breakdown = calculateVoucherBreakdown(amountVnd, role);

  const previewSerialNumber = 8500 + Math.round(amountVnd / 50_000);
  const previewCode = formatOrderCode(previewSerialNumber);

  const loginHref =
    role === "buyer"
      ? `/login?vai-tro=khach&muc-gia=${amountVnd}`
      : `/login?vai-tro=nguoi-lam&muc-gia=${amountVnd}`;

  const loginCtaLabel =
    role === "buyer"
      ? "Đăng nhập để tạo phiếu này"
      : "Đăng nhập để nhận đơn";

  const sliderStep = amountVnd > 1_000_000 ? 100_000 : 50_000;

  return (
    <div className="escrow-voucher" aria-label="Bảng tính thử phiếu khóa cọc hai cuống">
      <div className="voucher-crest">
        <div className="vc-left">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#12489B"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>Phiếu khóa cọc 2 cuống</span>
        </div>
        <span className="vc-serial" id="voucher-serial">
          Mẫu {previewCode}
        </span>
      </div>

      <div className="voucher-top">
        <div className="seg-tabs" role="tablist" aria-label="Chọn góc nhìn tính thử">
          <button
            className={`seg-tab${role === "buyer" ? " active" : ""}`}
            id="mode-buyer"
            role="tab"
            aria-selected={role === "buyer"}
            type="button"
            onClick={() => setRole("buyer")}
          >
            Tôi cần định hướng phương pháp
          </button>
          <button
            className={`seg-tab${role === "worker" ? " active" : ""}`}
            id="mode-worker"
            role="tab"
            aria-selected={role === "worker"}
            type="button"
            onClick={() => setRole("worker")}
          >
            Tôi nhận hướng dẫn chi tiết
          </button>
        </div>

        <div className="amt-row">
          <span className="amt-caption" id="amt-caption">
            {breakdown.amountCaption}
          </span>
          <span className="amt-big" id="calc-main-val">
            {formatVnd(amountVnd)}
          </span>
        </div>

        <input
          className="range-input"
          id="calc-slider"
          type="range"
          min={BRAND_CONFIG.minOrderAmountVnd}
          max={BRAND_CONFIG.maxOrderSliderVnd}
          step={sliderStep}
          value={amountVnd}
          aria-label="Chọn giá trị bài làm"
          onChange={(e) => {
            const raw = Number(e.target.value);
            setAmountVnd((prev) => snapSliderAmount(raw, prev));
          }}
        />

        <div className="preset-row">
          {VOUCHER_PRESETS.map((preset) => (
            <button
              key={preset.amountVnd}
              className={`preset-chip${
                amountVnd === preset.amountVnd ? " active" : ""
              }`}
              type="button"
              onClick={() => setAmountVnd(preset.amountVnd)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="perforation" aria-hidden="true">
        <div className="perf-line" />
        <span className="perf-clasp">Ghép khóa 2 chiều</span>
      </div>

      <div className="voucher-stubs">
        <div className="stubs-two">
          <div className="stub-col">
            <small>Cuống khách thuê (100%)</small>
            <strong id="stub-buyer">{formatVnd(breakdown.buyerDepositVnd)}</strong>
            <span className="sub-hint" id="stub-buyer-hint">
              {breakdown.buyerStubHint}
            </span>
          </div>
          <div className="stub-col">
            <small>Cuống người làm (15%)</small>
            <strong id="stub-worker">{formatVnd(breakdown.workerStakeVnd)}</strong>
            <span className="sub-hint" id="stub-worker-hint">
              {breakdown.workerStubHint}
            </span>
          </div>
        </div>

        <div className="voucher-foot">
          <div className="vf-outcome">
            <span id="sum-label">{breakdown.outcomeLabel}</span>
            <strong id="sum-val">{formatVnd(breakdown.outcomeAmountVnd)}</strong>
          </div>
          <Link className="stamp-btn" id="voucher-login-cta" href={loginHref}>
            <span>{loginCtaLabel}</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
