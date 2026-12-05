import Link from "next/link";
import type { ReactNode } from "react";
import { ORDER_STATUS_META, orderProgress } from "./formatters";

export interface PortalHeroProps {
  /** Breadcrumb trailing items after "Trang chủ". Last item is the current page. */
  crumbs: Array<{ label: string; href?: string }>;
  /** Small pill above the headline (plain sentence-case, never uppercase). */
  eyebrow: string;
  title: string;
  /** Italic serif accent appended to the headline (Newsreader). */
  accent?: string;
  description?: string;
  /** Right-aligned / wrapped action buttons. */
  actions?: ReactNode;
  /** Optional strip rendered under the description (badges, metrics). */
  footer?: ReactNode;
}

export function PortalHero({
  crumbs,
  eyebrow,
  title,
  accent,
  description,
  actions,
  footer,
}: PortalHeroProps) {
  return (
    <section className="subpage-hero">
      <div className="wrap">
        <nav className="subpage-breadcrumb" aria-label="Đường dẫn trang">
          <Link href="/">Trang chủ</Link>
          {crumbs.map((c, idx) => (
            <span key={`${c.label}-${idx}`} className="contents">
              <span aria-hidden="true">/</span>
              {c.href && idx < crumbs.length - 1 ? (
                <Link href={c.href}>{c.label}</Link>
              ) : (
                <span>{c.label}</span>
              )}
            </span>
          ))}
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0 max-w-[820px] flex-1 basis-[420px]">
            <div className="subpage-eyebrow">
              <span className="subpage-eyebrow-dot" aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>
            <h1>
              {title}
              {accent ? (
                <>
                  {" "}
                  <span className="serif-voice">{accent}</span>
                </>
              ) : null}
            </h1>
            {description ? <p className="subpage-lead">{description}</p> : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
          ) : null}
        </div>

        {footer ? <div className="mt-6">{footer}</div> : null}
      </div>
    </section>
  );
}

/** Hero band + padded content wrapper used by every portal screen. */
export function PortalPage({
  hero,
  children,
  className = "space-y-6",
}: {
  hero: PortalHeroProps;
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      <PortalHero {...hero} />
      <div className={`wrap py-8 sm:py-10 ${className}`}>{children}</div>
    </>
  );
}

/** V4 cushion for bespoke AmIcon / inline SVG: soft Oxford Sapphire rounded square. */
export function IconCushion({
  children,
  tone = "sapphire",
  size = "md",
}: {
  children: ReactNode;
  tone?: "sapphire" | "navy" | "emerald" | "amber" | "rose" | "slate";
  size?: "xs" | "md";
}) {
  const tones: Record<string, string> = {
    sapphire: "bg-[#E8F1FE] text-[#12489B]",
    navy: "bg-[#F3F7FE] text-[#0B2559]",
    emerald: "bg-[#ECFDF5] text-[#059669]",
    amber: "bg-[#FFFBEB] text-[#D97706]",
    rose: "bg-[#FFF1F2] text-[#DC2626]",
    slate: "bg-[#F1F5F9] text-[#475569]",
  };
  const dims = size === "xs" ? "h-7 w-7 rounded-full" : "h-10 w-10 rounded-[11px]";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${tones[tone]}`}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

/** Tiny progress ring (Linear.app 15px SVG status indicator). */
export function ProgressRing({
  pct,
  tone = "royal",
  done = false,
}: {
  pct: number;
  tone?: "royal" | "amber" | "emerald";
  done?: boolean;
}) {
  const c = 2 * Math.PI * 6;
  const clamped = Math.max(0, Math.min(100, pct));
  const color =
    tone === "amber" ? "#D97706" : tone === "emerald" ? "#059669" : "#12489B";
  if (done) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
        <circle cx="8" cy="8" r="6" stroke="#059669" strokeWidth="1.6" />
        <path
          d="M5.5 8.1L7.2 9.7L10.6 6.3"
          stroke="#059669"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0 -rotate-90"
    >
      <circle cx="8" cy="8" r="6" stroke="#E2E8F0" strokeWidth="1.7" />
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke={color}
        strokeWidth="1.7"
        strokeDasharray={c.toFixed(2)}
        strokeDashoffset={Number((c * (1 - clamped / 100)).toFixed(2))}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Linear-style 15px SVG status ring + clean typographic label (no boxy pill borders). */
export function OrderStatusRingBadge({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  const meta = ORDER_STATUS_META[status];
  const progress = orderProgress(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[-0.01em] text-[#0B1528] ${className}`.trim()}
    >
      <ProgressRing {...progress} />
      <span className={meta?.className ?? "text-[#334155]"}>
        {meta?.label ?? status}
      </span>
    </span>
  );
}
