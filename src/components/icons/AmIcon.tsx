import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { BRAND_CONFIG } from "@/config/brand";

export const AM_ICON_NAMES = [
  "dual-lock",
  "eye-scan",
  "shield-seal",
  "bolt-qr",
  "order-board",
  "anon-vault",
  "clock-guard",
  "buyer-scholar",
  "worker-pro",
  "slide-200k",
  "essay-apa",
  "data-code",
  "thesis-cap",
  "zero-fee",
  "banknote",
  "star-solid",
  "guide-book",
  "doc-clean",
  "auto-release",
  "faq-help",
  "chevron-down",
  "arrow-right",
  "menu-bars",
  "close-x",
] as const;

export type AmIconName = (typeof AM_ICON_NAMES)[number];
export type AmIconCushion = "md" | "xs" | "lg" | "none";
export type AmIconTone = "sapphire" | "emerald" | "amber" | "white";

export interface AmIconProps {
  name: AmIconName;
  size?: number;
  cushion?: AmIconCushion;
  tone?: AmIconTone;
  className?: string;
}

const TONE_CUSHION_STYLES: Record<
  AmIconTone,
  { mdBg: string; xsBg: string; color: string }
> = {
  sapphire: {
    mdBg: "#EEF2FC",
    xsBg: "#F0F4FD",
    color: "#2447E5",
  },
  emerald: {
    mdBg: "#ECFDF5",
    xsBg: "#ECFDF5",
    color: "#059669",
  },
  amber: {
    mdBg: "#FFFBEB",
    xsBg: "#FFFBEB",
    color: "#D97706",
  },
  white: {
    mdBg: "rgba(255, 255, 255, 0.14)",
    xsBg: "rgba(255, 255, 255, 0.16)",
    color: "#FFFFFF",
  },
};

function renderGlyphPaths(name: AmIconName): ReactNode {
  switch (name) {
    case "dual-lock":
      return (
        <>
          <rect
            x="5.5"
            y="10.2"
            width="13"
            height="10"
            rx="3.2"
            fill="currentColor"
            fillOpacity={0.14}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M8.5 10.2V7.6C8.5 5.67 10.07 4.1 12 4.1C13.93 4.1 15.5 5.67 15.5 7.6V10.2"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <path d="M12 13.4L10.6 17H13.4L12 13.4Z" fill="currentColor" />
        </>
      );

    case "eye-scan":
      return (
        <>
          <path
            d="M2.8 12C4.7 8.1 8 6 12 6C16 6 19.3 8.1 21.2 12C19.3 15.9 16 18 12 18C8 18 4.7 15.9 2.8 12Z"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="12"
            r="2.6"
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </>
      );

    case "shield-seal":
      return (
        <>
          <path
            d="M12 3.2L5 6.1V11.6C5 16.1 8 19.8 12 21C16 19.8 19 16.1 19 11.6V6.1L12 3.2Z"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <path
            d="M12 3.4L5.2 6.2V11.6C5.2 15.9 8.1 19.5 12 20.7V3.4Z"
            fill="currentColor"
            fillOpacity={0.15}
          />
          <path
            d="M9.4 12.1L11.2 13.9L14.8 10.2"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case "bolt-qr":
      return (
        <>
          <path
            d="M4.5 7.5V5.8C4.5 5.1 5.1 4.5 5.8 4.5H7.5M16.5 4.5H18.2C18.9 4.5 19.5 5.1 19.5 5.8V7.5M19.5 16.5V18.2C19.5 18.9 18.9 19.5 18.2 19.5H16.5M7.5 19.5H5.8C5.1 19.5 4.5 18.9 4.5 18.2V16.5"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.55}
          />
          <path
            d="M12.8 5.2L7.8 12.6H12L11.2 18.8L16.2 11.4H12L12.8 5.2Z"
            fill="currentColor"
            fillOpacity={0.16}
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </>
      );

    case "order-board":
      return (
        <>
          <rect
            x="4.5"
            y="4"
            width="15"
            height="16"
            rx="3"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M8.2 9H15.8M8.2 12.5H13.5M8.2 16H11.5"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "anon-vault":
      return (
        <>
          <path
            d="M4.5 7.2C4.5 5.7 5.7 4.5 7.2 4.5H16.8C18.3 4.5 19.5 5.7 19.5 7.2V13.8C19.5 15.3 18.3 16.5 16.8 16.5H9.6L5.6 19.5V16.5"
            fill="currentColor"
            fillOpacity={0.13}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="14.5" cy="10.5" r="1.1" fill="currentColor" />
        </>
      );

    case "clock-guard":
      return (
        <>
          <circle
            cx="12"
            cy="12.5"
            r="7.8"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M12 8.5V12.5L14.8 14.2"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 2.8H14"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "buyer-scholar":
      return (
        <>
          <path
            d="M12 4.5L3.5 8.8L12 13.1L20.5 8.8L12 4.5Z"
            fill="currentColor"
            fillOpacity={0.16}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <path
            d="M6.8 10.8V15.4C6.8 17.3 9.1 18.8 12 18.8C14.9 18.8 17.2 17.3 17.2 15.4V10.8"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "worker-pro":
      return (
        <>
          <path
            d="M12 3.8L16.8 13.2L14.3 19.2H9.7L7.2 13.2L12 3.8Z"
            fill="currentColor"
            fillOpacity={0.14}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <path
            d="M12 4.2V11.8"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <circle cx="12" cy="13" r="1.2" fill="currentColor" />
        </>
      );

    case "slide-200k":
      return (
        <>
          <rect
            x="3.8"
            y="4.8"
            width="16.4"
            height="11.6"
            rx="2.6"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M8.5 13.2V11M12 13.2V9.2M15.5 13.2V7.8"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
          />
          <path
            d="M12 16.4V19.5M9.2 19.5H14.8"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "essay-apa":
      return (
        <>
          <path
            d="M6.5 3.8H14.2L18.2 7.8V19C18.2 19.8 17.6 20.4 16.8 20.4H6.5C5.7 20.4 5.1 19.8 5.1 19V5.2C5.1 4.4 5.7 3.8 6.5 3.8Z"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <path
            d="M14 4V8H18"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d="M8.4 12H15M8.4 15.2H13.2"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "data-code":
      return (
        <>
          <rect
            x="3.8"
            y="4.5"
            width="16.4"
            height="15"
            rx="3"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M7.5 14.8L10.5 11.6L13.1 13.6L16.5 9.8"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case "thesis-cap":
      return (
        <>
          <rect
            x="5.5"
            y="3.8"
            width="13"
            height="16.4"
            rx="2.4"
            fill="currentColor"
            fillOpacity={0.13}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M13.2 3.8V10.4L15 9.2L16.8 10.4V3.8"
            stroke="currentColor"
            strokeWidth={1.55}
            strokeLinejoin="round"
          />
          <path
            d="M9 15.6H14.5"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </>
      );

    case "zero-fee":
      return (
        <>
          <rect
            x="3.8"
            y="6.2"
            width="16.4"
            height="11.6"
            rx="2.8"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <circle
            cx="12"
            cy="12"
            r="2.4"
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M7 9.5V14.5"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeDasharray="1.8 2"
          />
        </>
      );

    case "banknote":
      return (
        <>
          <rect
            x="3.5"
            y="6.5"
            width="17"
            height="11"
            rx="2.6"
            fill="currentColor"
            fillOpacity={0.15}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <circle
            cx="12"
            cy="12"
            r="2.3"
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M6.5 9.5V14.5M17.5 9.5V14.5"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </>
      );

    case "star-solid":
      return (
        <path
          d="M12 2.25L14.85 8.25L21.45 9.15L16.65 13.8L17.85 20.4L12 17.25L6.15 20.4L7.35 13.8L2.55 9.15L9.15 8.25L12 2.25Z"
          fill="currentColor"
        />
      );

    case "guide-book":
      return (
        <>
          <path
            d="M12 5.8C10.3 4.7 7.6 4.4 4.8 5V18.2C7.6 17.6 10.3 17.9 12 19C13.7 17.9 16.4 17.6 19.2 18.2V5C16.4 4.4 13.7 4.7 12 5.8Z"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
          <path d="M12 5.8V19" stroke="currentColor" strokeWidth={1.6} />
        </>
      );

    case "doc-clean":
      return (
        <>
          <rect
            x="5.8"
            y="4"
            width="12.4"
            height="16"
            rx="2.4"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M3.5 12H20.5"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
          />
        </>
      );

    case "auto-release":
      return (
        <>
          <circle
            cx="12"
            cy="12"
            r="5.8"
            fill="currentColor"
            fillOpacity={0.12}
          />
          <path
            d="M19.5 12A7.5 7.5 0 1 1 17 6.4"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <path
            d="M17.4 3.8V6.8H14.4"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.8 12.1L11.3 13.6L14.3 10.5"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case "faq-help":
      return (
        <>
          <circle
            cx="12"
            cy="12"
            r="8"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.65}
          />
          <path
            d="M10.2 9.6C10.2 8.6 11 7.8 12 7.8C13 7.8 13.8 8.6 13.8 9.6C13.8 10.5 13.1 11 12.3 11.4C12.1 11.6 12 11.8 12 12.3"
            stroke="currentColor"
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <circle cx="12" cy="15" r="0.9" fill="currentColor" />
        </>
      );

    case "chevron-down":
      return (
        <path
          d="M6 9L12 15L18 9"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case "arrow-right":
      return (
        <path
          d="M5 12H19M13 6L19 12L13 18"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case "menu-bars":
      return (
        <path
          d="M4 7H20M4 12H20M4 17H20"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      );

    case "close-x":
      return (
        <path
          d="M6 6L18 18M18 6L6 18"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      );
  }
}

export function AmIcon({
  name,
  size,
  cushion = "md",
  tone,
  className,
}: AmIconProps) {
  const resolvedSize =
    size ?? (cushion === "xs" ? 14 : cushion === "lg" ? 24 : 20);
  const resolvedTone: AmIconTone = tone ?? "sapphire";

  if (cushion === "none") {
    const bareClasses = [
      "am-ic-svg",
      tone ? `am-ic-tone-${tone}` : "",
      className ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    const bareStyle: CSSProperties | undefined = tone
      ? { color: TONE_CUSHION_STYLES[tone].color }
      : undefined;

    return (
      <svg
        className={bareClasses}
        width={resolvedSize}
        height={resolvedSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        data-am-icon={name}
        style={bareStyle}
      >
        {renderGlyphPaths(name)}
      </svg>
    );
  }

  const palette = TONE_CUSHION_STYLES[resolvedTone];
  const wrapperClasses = [
    "am-ic",
    `am-ic--${cushion}`,
    `am-ic--${resolvedTone}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const cushionStyle: CSSProperties =
    cushion === "xs"
      ? {
          width: 26,
          height: 26,
          borderRadius: 999,
          backgroundColor: palette.xsBg,
          color: palette.color,
        }
      : cushion === "lg"
        ? {
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: palette.mdBg,
            color: palette.color,
          }
        : {
            width: 40,
            height: 40,
            borderRadius: 11,
            backgroundColor: palette.mdBg,
            color: palette.color,
          };

  return (
    <span
      className={wrapperClasses}
      aria-hidden="true"
      data-am-cushion={cushion}
      data-am-tone={resolvedTone}
      style={cushionStyle}
    >
      <svg
        className="am-ic-svg"
        width={resolvedSize}
        height={resolvedSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        data-am-icon={name}
      >
        {renderGlyphPaths(name)}
      </svg>
    </span>
  );
}

export interface AmFiveStarsProps {
  size?: number;
  className?: string;
}

export function AmFiveStars({ size = 11, className }: AmFiveStarsProps) {
  const classes = ["am-five-stars", className ?? ""].filter(Boolean).join(" ");
  return (
    <span
      className={classes}
      aria-hidden="true"
      style={{ color: "#F59E0B" }}
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <svg
          key={index}
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 1.5L9.9 5.5L14.3 6.1L11.1 9.2L11.9 13.6L8 11.5L4.1 13.6L4.9 9.2L1.7 6.1L6.1 5.5L8 1.5Z"
            fill="currentColor"
          />
        </svg>
      ))}
    </span>
  );
}

export interface AssignMartBrandProps {
  href?: string;
  variant?: "light" | "dark";
  className?: string;
}

export function AssignMartBrand({
  href = "/",
  variant = "light",
  className,
}: AssignMartBrandProps) {
  const isDark = variant === "dark";
  const classes = [
    "am-brand-v4",
    isDark ? "am-brand-v4--dark" : "am-brand-v4--light",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Link
      href={href}
      className={classes}
      aria-label={`${BRAND_CONFIG.name} trang chủ`}
    >
      {isDark ? (
        <span className="inline-flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[8px] bg-white p-[2.5px] shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand-logo-transparent.png"
            alt=""
            width={23}
            height={23}
            className="h-[23px] w-[23px] object-contain"
            aria-hidden="true"
          />
        </span>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src="/brand-logo-transparent.png"
          alt=""
          width={28}
          height={28}
          className="am-brand-v4__mark h-[28px] w-[28px] shrink-0 object-contain"
          aria-hidden="true"
        />
      )}
      <span className="am-brand-v4__word" translate="no">
        {BRAND_CONFIG.wordmarkMain}
        <i>{BRAND_CONFIG.wordmarkItalic}</i>
      </span>
    </Link>
  );
}
