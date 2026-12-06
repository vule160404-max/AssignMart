"use client";

import type { CSSProperties } from "react";
import {
  CheckCircle2,
  Loader2,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { formatVndClient } from "./formatters";

const CONFETTI_SPARKS: Array<{
  tx: string;
  ty: string;
  rot: string;
  delay: string;
  color: string;
  size: string;
}> = [
  { tx: "-44px", ty: "-34px", rot: "-95deg", delay: "30ms", color: "#10B981", size: "h-2 w-2 rounded-full" },
  { tx: "46px", ty: "-32px", rot: "110deg", delay: "50ms", color: "#2447E5", size: "h-2 w-2 rounded-sm" },
  { tx: "-56px", ty: "2px", rot: "-140deg", delay: "70ms", color: "#F59E0B", size: "h-1.5 w-3 rounded-full" },
  { tx: "58px", ty: "6px", rot: "130deg", delay: "40ms", color: "#10B981", size: "h-1.5 w-3 rounded-full" },
  { tx: "-32px", ty: "-48px", rot: "80deg", delay: "90ms", color: "#34D399", size: "h-2 w-1.5 rounded-sm" },
  { tx: "30px", ty: "-50px", rot: "-75deg", delay: "60ms", color: "#60A5FA", size: "h-2 w-2 rounded-full" },
  { tx: "-36px", ty: "28px", rot: "-120deg", delay: "100ms", color: "#2447E5", size: "h-1.5 w-1.5 rounded-full" },
  { tx: "38px", ty: "26px", rot: "145deg", delay: "80ms", color: "#F59E0B", size: "h-1.5 w-2 rounded-sm" },
];

export function TopupSuccessCelebration({
  creditedVnd,
  newBalance,
  referenceCode,
  title = "Nạp tiền vào ví thành công!",
  subtitle = "Số dư đã được cộng tự động và sẵn sàng dùng ngay cho mọi giao dịch trên AssignMart.",
  onTopupMore,
  onDone,
  doneLabel = "Hoàn tất",
  compact = false,
}: {
  creditedVnd: number;
  newBalance: number;
  referenceCode?: string | null;
  title?: string;
  subtitle?: string;
  onTopupMore?: () => void;
  onDone?: () => void;
  doneLabel?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`am-success-card relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-[#EEF5FF] text-center shadow-[0_18px_40px_-20px_rgba(5,150,105,0.28)] ${
        compact ? "p-5" : "p-6 sm:p-7"
      }`}
    >
      {/* Animated Check Medallion + Confetti Burst */}
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="am-success-halo pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400/70 bg-emerald-400/15"
        />
        <span
          aria-hidden="true"
          className="am-success-halo pointer-events-none absolute inset-1 rounded-full bg-emerald-300/25"
          style={{ animationDelay: "420ms" }}
        />

        {CONFETTI_SPARKS.map((s, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className={`am-confetti-spark pointer-events-none absolute left-1/2 top-1/2 ${s.size}`}
            style={
              {
                backgroundColor: s.color,
                "--tx": s.tx,
                "--ty": s.ty,
                "--rot": s.rot,
                "--delay": s.delay,
              } as CSSProperties
            }
          />
        ))}

        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.65)]">
          <svg
            viewBox="0 0 28 28"
            fill="none"
            className="h-7 w-7"
            aria-hidden="true"
          >
            <path
              d="M6.5 14.5L11.8 19.8L21.5 9.2"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="am-check-stroke"
            />
          </svg>
        </div>
      </div>

      <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/80 px-3 py-0.5 text-[11px] font-bold text-emerald-900">
        <Sparkles className="h-3 w-3 text-emerald-700" />
        <span>Giao dịch đã đối soát thành công</span>
      </div>

      <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#06162D]">
        {title}
      </h3>

      <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-emerald-700 sm:text-3xl">
        +{formatVndClient(creditedVnd)}
      </div>

      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
        {subtitle}
      </p>

      <div className="mx-auto mt-4 flex max-w-sm flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-xl border border-emerald-200/80 bg-white/90 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Số dư mới:</span>
          <strong className="font-mono text-sm font-extrabold tabular-nums text-[#06162D]">
            {formatVndClient(newBalance)}
          </strong>
        </div>
        {referenceCode && (
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <span>· Mã GD:</span>
            <span className="font-mono font-semibold text-slate-700">
              {referenceCode.slice(0, 18)}
            </span>
          </div>
        )}
      </div>

      {(onTopupMore || onDone) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {onTopupMore && (
            <button
              type="button"
              onClick={onTopupMore}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE5FA] bg-white px-4 py-2 text-xs font-bold text-[#06162D] transition-colors hover:bg-[#F3F7FE] active:scale-[0.98]"
            >
              <PlusCircle className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Nạp thêm tiền</span>
            </button>
          )}
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-[0_3px_0_#047857] transition-transform hover:bg-emerald-700 hover:-translate-y-px active:scale-[0.98] active:translate-y-px"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{doneLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function TransactionCheckActionBar({
  checking,
  onCheckNow,
  statusNotice,
  autoPollingLabel = "Tự động kiểm tra tiền vào mỗi 4 giây",
  buttonLabel = "Tôi đã chuyển khoản — Kiểm tra giao dịch ngay",
}: {
  checking: boolean;
  onCheckNow: () => void;
  statusNotice: { type: "info" | "warn" | "ok" | "err"; text: string } | null;
  autoPollingLabel?: string;
  buttonLabel?: string;
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#12489B]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          {autoPollingLabel}
        </span>
        <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
          <ShieldCheck className="h-3 w-3 text-emerald-600" />
          Cộng ví tự động 24/7
        </span>
      </div>

      <button
        type="button"
        disabled={checking}
        onClick={onCheckNow}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
      >
        {checking ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" />
        )}
        <span>
          {checking ? "Đang kiểm tra giao dịch ngân hàng..." : buttonLabel}
        </span>
      </button>

      {statusNotice && (
        <div
          className={`rounded-lg border px-3 py-2 text-[11.5px] font-medium leading-relaxed ${
            statusNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : statusNotice.type === "err"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : statusNotice.type === "warn"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-[#DCE5FA] bg-white text-slate-700"
          }`}
        >
          {statusNotice.text}
        </div>
      )}
    </div>
  );
}
