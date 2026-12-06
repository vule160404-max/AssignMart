"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface SlidingTabItem<T extends string> {
  key: T;
  label: string;
  badge?: number;
  badgeTone?: "default" | "danger";
}

export function SlidingTabBar<T extends string>({
  items,
  activeKey,
  onSelect,
  ariaLabel,
  className = "",
}: {
  items: ReadonlyArray<SlidingTabItem<T>>;
  activeKey: T;
  onSelect: (key: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    ready: boolean;
    animate: boolean;
  }>({ left: 0, width: 0, ready: false, animate: false });

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeBtn = btnRefs.current[activeKey];
    if (!container || !activeBtn) return;
    setIndicator((prev) => ({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
      animate: prev.ready,
    }));
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    const onLangChange = () => measure();
    window.addEventListener("assignmart:lang-changed", onLangChange);
    if (!container || typeof ResizeObserver === "undefined") {
      return () =>
        window.removeEventListener("assignmart:lang-changed", onLangChange);
    }
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => {
      ro.disconnect();
      window.removeEventListener("assignmart:lang-changed", onLangChange);
    };
  }, [measure, items.length]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar relative inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#DCE5FA] bg-[#F3F7FE] p-1 ${className}`}
    >
      {/* Hardware-accelerated sliding active pill */}
      <span
        aria-hidden="true"
        className="am-tab-slider pointer-events-none absolute bottom-1 top-1 left-0 rounded-full bg-[#1D4ED8] shadow-[0_2px_8px_rgba(29,78,216,0.28)]"
        style={{
          width: `${indicator.width}px`,
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          opacity: indicator.ready ? 1 : 0,
          transition: indicator.animate ? undefined : "none",
        }}
      />

      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            ref={(el) => {
              btnRefs.current[item.key] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(item.key)}
            className={`relative z-10 inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              active ? "text-white" : "text-slate-700 hover:text-[#0B2559]"
            }`}
          >
            <span>{item.label}</span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums transition-colors duration-150 ${
                  active
                    ? "bg-white/20 text-white"
                    : item.badgeTone === "danger"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-white text-[#1D4ED8]"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
