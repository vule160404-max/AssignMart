"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";
import type { LiveActivityEventDto } from "@/modules/orders/dto-mapper";

export interface LiveActivityTickerProps {
  events: LiveActivityEventDto[];
}

function formatRelativeTimeVi(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Vừa xong";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} ngày trước`;
}

export function LiveActivityTicker({ events }: LiveActivityTickerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (events.length <= 1 || paused) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % events.length);
    }, 5200);
    return () => clearInterval(interval);
  }, [events.length, paused]);

  if (events.length === 0) {
    return (
      <div className="live-tape">
        <div className="wrap tape-inner">
          <div className="tape-event">
            <span className="pulse-dot" aria-hidden="true" />
            <span>
              Hoạt động sàn: Mọi đơn hàng đăng lên đều đã được xác nhận giữ đủ 100% tiền tại két
              trung gian.
            </span>
          </div>
        </div>
      </div>
    );
  }

  const current = events[activeIndex % events.length];

  return (
    <div
      className="live-tape"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="wrap tape-inner">
        <div className="tape-event min-w-0 flex-1">
          <span className="pulse-dot shrink-0" aria-hidden="true" />
          <span
            suppressHydrationWarning
            className="shrink-0 font-mono text-[11px] font-semibold text-slate-400"
          >
            {formatRelativeTimeVi(current.createdAt)}
          </span>
          {current.orderCode ? (
            <Link
              href={`/orders/${current.orderCode}`}
              className="truncate text-slate-100 hover:text-sky-300 hover:underline"
            >
              {current.maskedMessage}
            </Link>
          ) : (
            <span className="truncate text-slate-200">{current.maskedMessage}</span>
          )}
        </div>

        <div className="tape-right shrink-0">
          {paused && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <AmIcon name="pause-mini" cushion="none" size={12} />
            </span>
          )}
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {activeIndex + 1}/{events.length}
          </span>
          <button
            type="button"
            className="pause-mini"
            aria-label="Hoạt động trước"
            onClick={() =>
              setActiveIndex((prev) => (prev - 1 + events.length) % events.length)
            }
          >
            <AmIcon name="chevron-left" cushion="none" size={14} />
          </button>
          <button
            type="button"
            className="pause-mini"
            aria-label="Hoạt động tiếp theo"
            onClick={() => setActiveIndex((prev) => (prev + 1) % events.length)}
          >
            <AmIcon name="chevron-right" cushion="none" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default LiveActivityTicker;
