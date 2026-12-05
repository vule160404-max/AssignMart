import type { SVGProps } from "react";

export type V4IconName =
  | "dual-lock"
  | "shield-seal"
  | "eye-scan"
  | "bolt-qr"
  | "order-board"
  | "anon-vault"
  | "clock-guard"
  | "slide-200k"
  | "essay-apa"
  | "data-code"
  | "thesis-cap"
  | "banknote"
  | "star-solid"
  | "zero-fee"
  | "auto-release"
  | "arrow-right";

export interface V4IconProps extends SVGProps<SVGSVGElement> {
  name: V4IconName;
}

/**
 * Bo SVG net manh 1.65px Aesthetic Minimal noi bo cho Trang Chinh V4.
 * Hoan toan doc lap, 0 thu vien icon ngoai, 0 ky tu sao van ban hay emoji.
 */
export function V4Icon({ name, ...props }: V4IconProps) {
  if (name === "star-solid") {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        <path
          d="M8 1.5L9.9 5.5L14.3 6.1L11.1 9.2L11.9 13.6L8 11.5L4.1 13.6L4.9 9.2L1.7 6.1L6.1 5.5L8 1.5Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {name === "dual-lock" && (
        <>
          <rect
            x="5.5"
            y="10.2"
            width="13"
            height="10"
            rx="3.2"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M8.5 10.2V7.6C8.5 5.67 10.07 4.1 12 4.1C13.93 4.1 15.5 5.67 15.5 7.6V10.2"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path d="M12 13.4L10.6 17H13.4L12 13.4Z" fill="currentColor" />
        </>
      )}

      {name === "shield-seal" && (
        <>
          <path
            d="M12 3.2L5 6.1V11.6C5 16.1 8 19.8 12 21C16 19.8 19 16.1 19 11.6V6.1L12 3.2Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M12 3.4L5.2 6.2V11.6C5.2 15.9 8.1 19.5 12 20.7V3.4Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path
            d="M9.4 12.1L11.2 13.9L14.8 10.2"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {name === "eye-scan" && (
        <>
          <path
            d="M2.8 12C4.7 8.1 8 6 12 6C16 6 19.3 8.1 21.2 12C19.3 15.9 16 18 12 18C8 18 4.7 15.9 2.8 12Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="12"
            r="2.6"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </>
      )}

      {name === "bolt-qr" && (
        <>
          <path
            d="M4.5 7.5V5.8C4.5 5.1 5.1 4.5 5.8 4.5H7.5M16.5 4.5H18.2C18.9 4.5 19.5 5.1 19.5 5.8V7.5M19.5 16.5V18.2C19.5 18.9 18.9 19.5 18.2 19.5H16.5M7.5 19.5H5.8C5.1 19.5 4.5 18.9 4.5 18.2V16.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M12.8 5.2L7.8 12.6H12L11.2 18.8L16.2 11.4H12L12.8 5.2Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </>
      )}

      {name === "order-board" && (
        <>
          <rect
            x="4.5"
            y="4"
            width="15"
            height="16"
            rx="3"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M8.2 9H15.8M8.2 12.5H13.5M8.2 16H11.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "anon-vault" && (
        <>
          <path
            d="M4.5 7.2C4.5 5.7 5.7 4.5 7.2 4.5H16.8C18.3 4.5 19.5 5.7 19.5 7.2V13.8C19.5 15.3 18.3 16.5 16.8 16.5H9.6L5.6 19.5V16.5"
            fill="currentColor"
            fillOpacity="0.13"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="14.5" cy="10.5" r="1.1" fill="currentColor" />
        </>
      )}

      {name === "clock-guard" && (
        <>
          <circle
            cx="12"
            cy="12.5"
            r="7.8"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M12 8.5V12.5L14.8 14.2"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 2.8H14"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "slide-200k" && (
        <>
          <rect
            x="3.8"
            y="4.8"
            width="16.4"
            height="11.6"
            rx="2.6"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M8.5 13.2V11M12 13.2V9.2M15.5 13.2V7.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M12 16.4V19.5M9.2 19.5H14.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "essay-apa" && (
        <>
          <path
            d="M6.5 3.8H14.2L18.2 7.8V19C18.2 19.8 17.6 20.4 16.8 20.4H6.5C5.7 20.4 5.1 19.8 5.1 19V5.2C5.1 4.4 5.7 3.8 6.5 3.8Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M14 4V8H18"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M8.4 12H15M8.4 15.2H13.2"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "data-code" && (
        <>
          <rect
            x="3.8"
            y="4.5"
            width="16.4"
            height="15"
            rx="3"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M7.5 14.8L10.5 11.6L13.1 13.6L16.5 9.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {name === "thesis-cap" && (
        <>
          <rect
            x="5.5"
            y="3.8"
            width="13"
            height="16.4"
            rx="2.4"
            fill="currentColor"
            fillOpacity="0.13"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M13.2 3.8V10.4L15 9.2L16.8 10.4V3.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M9 15.6H14.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "banknote" && (
        <>
          <rect
            x="3.5"
            y="6.5"
            width="17"
            height="11"
            rx="2.6"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <circle
            cx="12"
            cy="12"
            r="2.3"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M6.5 9.5V14.5M17.5 9.5V14.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "zero-fee" && (
        <>
          <rect
            x="3.8"
            y="6.2"
            width="16.4"
            height="11.6"
            rx="2.8"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <circle
            cx="12"
            cy="12"
            r="2.4"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M7 9.5V14.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeDasharray="1.8 2"
          />
        </>
      )}

      {name === "auto-release" && (
        <>
          <path
            d="M19.5 12A7.5 7.5 0 1 1 17 6.4"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M17.4 3.8V6.8H14.4"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.8 12.1L11.3 13.6L14.3 10.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {name === "arrow-right" && (
        <path
          d="M5 12H19M13 6L19 12L13 18"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/**
 * Cụm 5 ngôi sao hình học thuần SVG (0 ký tự sao văn bản).
 */
export function FiveStarsSvg() {
  return (
    <span className="v4-svg-5stars" aria-hidden="true">
      <V4Icon name="star-solid" />
      <V4Icon name="star-solid" />
      <V4Icon name="star-solid" />
      <V4Icon name="star-solid" />
      <V4Icon name="star-solid" />
    </span>
  );
}

/**
 * Hinh in chim O khoa chu A (A-Keystone Watermark) cho RoyalCtaBanner.
 */
export function WatermarkALockSvg({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M38 50V36C38 23.85 47.85 14 60 14C72.15 14 82 23.85 82 36V50"
        stroke="currentColor"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <rect
        x="24"
        y="46"
        width="72"
        height="60"
        rx="18"
        stroke="currentColor"
        strokeWidth="5"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path
        d="M60 63L50.5 88H57.2L60 80.2L62.8 88H69.5L60 63Z"
        fill="currentColor"
      />
    </svg>
  );
}
