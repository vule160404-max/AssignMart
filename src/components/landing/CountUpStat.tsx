"use client";

import { useEffect, useRef, useState } from "react";

export interface CountUpStatProps {
  value: number;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  className?: string;
}

function formatNumberVi(val: number, decimals: number): string {
  if (decimals > 0) {
    return val.toFixed(decimals);
  }
  return new Intl.NumberFormat("vi-VN").format(Math.round(val));
}

export function CountUpStat({
  value,
  suffix = "",
  decimals = 0,
  durationMs = 850,
  className = "",
}: CountUpStatProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [displayValue, setDisplayValue] = useState<number>(value);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || hasAnimatedRef.current) return;

    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      hasAnimatedRef.current = true;
      setDisplayValue(value);
      return;
    }

    let frameId = 0;

    const startAnimation = () => {
      hasAnimatedRef.current = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Cubic ease-out: 1 - (1 - t)^3
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(value * eased);

        if (progress < 1) {
          frameId = requestAnimationFrame(tick);
        } else {
          setDisplayValue(value);
        }
      };

      setDisplayValue(0);
      frameId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAnimatedRef.current) {
            observer.disconnect();
            startAnimation();
            break;
          }
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatNumberVi(displayValue, decimals)}
      {suffix}
    </span>
  );
}

export default CountUpStat;
