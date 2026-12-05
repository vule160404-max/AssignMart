"use client";

import { useEffect, useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";

export interface CountdownBadgeProps {
  deadlineAt: string;
  status: string;
  compact?: boolean;
}

const TERMINAL_STATUSES = new Set([
  "SETTLED",
  "COMPLETED_WARRANTY_HOLD",
  "CANCELLED_REFUNDED",
  "REJECTED_REFUNDED",
]);

function computeTimeParts(deadlineIso: string, nowMs: number) {
  const targetMs = new Date(deadlineIso).getTime();
  const diffMs = targetMs - nowMs;
  const isOverdue = diffMs <= 0;
  const absMs = Math.abs(diffMs);

  const totalSeconds = Math.floor(absMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const isUrgent = !isOverdue && diffMs <= 24 * 60 * 60 * 1000;

  let label: string;
  if (isOverdue) {
    if (days > 0) {
      label = `Trễ ${days} ngày ${hours}g`;
    } else if (hours > 0) {
      label = `Trễ ${hours}g ${minutes}p`;
    } else {
      label = `Trễ ${Math.max(1, minutes)} phút`;
    }
  } else if (days > 0) {
    label = `Còn ${days} ngày ${hours}g`;
  } else if (hours > 0) {
    label = `Còn ${hours}g ${String(minutes).padStart(2, "0")}p`;
  } else {
    label = `Còn ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return { label, isUrgent, isOverdue };
}

function formatDateVi(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm} lúc ${hh}:${min}`;
}

export function CountdownBadge({
  deadlineAt,
  status,
  compact = false,
}: CountdownBadgeProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (TERMINAL_STATUSES.has(status)) {
      return;
    }
    const diffMs = new Date(deadlineAt).getTime() - Date.now();
    const intervalMs = diffMs > 0 && diffMs < 60 * 60 * 1000 ? 1000 : 30_000;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => clearInterval(timer);
  }, [deadlineAt, status]);

  if (TERMINAL_STATUSES.has(status)) {
    return (
      <div className="inline-flex flex-col items-start">
        <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          <AmIcon name="check-circle" cushion="none" size={12} className="shrink-0" />
          <span>Đã hoàn thành</span>
        </span>
        {!compact && (
          <span className="mt-0.5 whitespace-nowrap text-[11px] tabular-nums text-slate-400">
            {formatDateVi(deadlineAt)}
          </span>
        )}
      </div>
    );
  }

  const { label, isUrgent, isOverdue } = computeTimeParts(deadlineAt, nowMs);

  const badgeStyle = isOverdue
    ? "border-rose-200/80 bg-rose-50 text-rose-700"
    : isUrgent
      ? "border-rose-200/80 bg-rose-50 text-rose-700"
      : "border-[#E4E7F1] bg-[#F7F8FC] text-slate-700";

  return (
    <div className="inline-flex flex-col items-start">
      <span
        className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${badgeStyle}`}
      >
        {isOverdue || isUrgent ? (
          <AmIcon name="alert-triangle" cushion="none" size={12} className="shrink-0" />
        ) : (
          <AmIcon name="clock-guard" cushion="none" size={12} className="shrink-0 text-slate-400" />
        )}
        <span>{label}</span>
      </span>
      {!compact && (
        <span className="mt-0.5 whitespace-nowrap text-[11px] tabular-nums text-slate-400">
          {formatDateVi(deadlineAt)}
        </span>
      )}
    </div>
  );
}

export default CountdownBadge;
