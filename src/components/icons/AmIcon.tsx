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
  "user-check",
  "settings-gear",
  "wallet-vault",
  "check-mark",
  "logout-exit",
  "shield-alert",
  "shield-check",
  "shield-plain",
  "arrow-left",
  "arrow-up-right",
  "plus-circle",
  "qr-code",
  "trending-up",
  "x-circle",
  "check-circle",
  "chat-lock",
  "refresh-sync",
  "spinner",
  "copy-clip",
  "alert-triangle",
  "alert-octagon",
  "zap-bolt",
  "briefcase-order",
  "award-medal",
  "file-badge",
  "file-check",
  "send-paper",
  "paperclip",
  "download-tray",
  "upload-tray",
  "unlock-vault",
  "rotate-ccw",
  "eye-off",
  "gavel-scale",
  "landmark-bank",
  "coins-stack",
  "building-floor",
  "sliders-config",
  "code-brackets",
  "search-lens",
  "phone-call",
  "info-circle",
  "calendar-season",
  "users-group",
  "save-disk",
  "bell-alert",
  "flame-urgent",
  "inbox-empty",
  "layout-grid",
  "list-rows",
  "chevron-left",
  "chevron-right",
  "pause-mini",
  "eye-open",
  "badge-check",
] as const;

export type AmIconName = (typeof AM_ICON_NAMES)[number];
export type AmIconCushion = "md" | "xs" | "lg" | "none";
export type AmIconTone = "sapphire" | "oxford" | "navy" | "emerald" | "amber" | "rose" | "slate" | "white";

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
    mdBg: "#E8F1FE",
    xsBg: "#F3F7FE",
    color: "#12489B",
  },
  oxford: {
    mdBg: "#E8F1FE",
    xsBg: "#F3F7FE",
    color: "#12489B",
  },
  navy: {
    mdBg: "#E8F1FE",
    xsBg: "#F3F7FE",
    color: "#0B2559",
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
  rose: {
    mdBg: "#FFF1F2",
    xsBg: "#FFF1F2",
    color: "#DC2626",
  },
  slate: {
    mdBg: "#F1F5F9",
    xsBg: "#F1F5F9",
    color: "#475569",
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

    case "user-check":
      return (
        <>
          <circle cx="9.5" cy="8" r="3.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M3.8 18.8C4.4 15.6 6.7 14 9.5 14C11.4 14 13.1 14.7 14.1 16" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M15.2 12.2L17 14L20.5 10.4" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "settings-gear":
      return (
        <>
          <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M12 3.8V5.6M12 18.4V20.2M5.6 12H3.8M20.2 12H18.4M6.2 6.2L7.5 7.5M16.5 16.5L17.8 17.8M17.8 6.2L16.5 7.5M7.5 16.5L6.2 17.8" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <circle cx="12" cy="12" r="6.4" stroke="currentColor" strokeWidth={1.5} strokeDasharray="3 2.5" />
        </>
      );

    case "wallet-vault":
      return (
        <>
          <rect x="3.5" y="6" width="17" height="12.5" rx="3" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M15 11.2H20.5V14.8H15C14 14.8 13.2 14 13.2 13C13.2 12 14 11.2 15 11.2Z" fill="currentColor" fillOpacity={0.18} stroke="currentColor" strokeWidth={1.55} />
          <circle cx="15.4" cy="13" r="0.8" fill="currentColor" />
        </>
      );

    case "check-mark":
      return (
        <path d="M5.2 12.4L9.8 17L19 7.8" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" />
      );

    case "logout-exit":
      return (
        <>
          <path d="M10 4.5H6.5C5.4 4.5 4.5 5.4 4.5 6.5V17.5C4.5 18.6 5.4 19.5 6.5 19.5H10" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M10.5 12H19.5M16 8.5L19.5 12L16 15.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "shield-alert":
      return (
        <>
          <path d="M12 3.2L5 6.1V11.6C5 16.1 8 19.8 12 21C16 19.8 19 16.1 19 11.6V6.1L12 3.2Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M12 8.2V12.5" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="0.95" fill="currentColor" />
        </>
      );

    case "shield-check":
      return (
        <>
          <path d="M12 3.2L5 6.1V11.6C5 16.1 8 19.8 12 21C16 19.8 19 16.1 19 11.6V6.1L12 3.2Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M9.2 12.2L11.2 14.2L15 10.2" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "shield-plain":
      return (
        <path d="M12 3.2L5 6.1V11.6C5 16.1 8 19.8 12 21C16 19.8 19 16.1 19 11.6V6.1L12 3.2Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
      );

    case "arrow-left":
      return (
        <path d="M19 12H5M11 6L5 12L11 18" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      );

    case "arrow-up-right":
      return (
        <path d="M7 17L17 7M9 7H17V15" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      );

    case "plus-circle":
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M12 8.5V15.5M8.5 12H15.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "qr-code":
      return (
        <>
          <rect x="4.5" y="4.5" width="5.8" height="5.8" rx="1.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <rect x="13.7" y="4.5" width="5.8" height="5.8" rx="1.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <rect x="4.5" y="13.7" width="5.8" height="5.8" rx="1.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M14 14H16.5V16.5H14V14ZM18 14H19.5V15.5M14 18.2H15.8M18 18.2H19.5V19.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "trending-up":
      return (
        <>
          <path d="M4 16.5L9.5 11L13.2 14.5L20 7.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.2 7.5H20V12.3" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "x-circle":
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M9.4 9.4L14.6 14.6M14.6 9.4L9.4 14.6" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "check-circle":
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M8.8 12.2L11 14.4L15.4 9.8" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "chat-lock":
      return (
        <>
          <path d="M4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V14.5C19.5 15.6 18.6 16.5 17.5 16.5H9.5L5.5 19.5V16.5H6.5C5.4 16.5 4.5 15.6 4.5 14.5V6.5Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <rect x="9.6" y="10" width="4.8" height="3.8" rx="1" stroke="currentColor" strokeWidth={1.45} />
          <path d="M10.7 10V8.8C10.7 8.1 11.3 7.5 12 7.5C12.7 7.5 13.3 8.1 13.3 8.8V10" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round" />
        </>
      );

    case "refresh-sync":
      return (
        <>
          <path d="M18.5 9.5C17.4 6.6 14.8 4.8 11.7 4.8C7.8 4.8 4.8 7.8 4.8 11.7" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M5.5 14.5C6.6 17.4 9.2 19.2 12.3 19.2C16.2 19.2 19.2 16.2 19.2 12.3" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M16 9.8H19V6.8M8 14.2H5V17.2" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "spinner":
      return (
        <>
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeOpacity={0.22} strokeWidth={1.85} />
          <path d="M12 4A8 8 0 0 1 20 12" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" />
        </>
      );

    case "copy-clip":
      return (
        <>
          <rect x="9" y="8.5" width="10.5" height="11" rx="2.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M6.5 15.5H6C4.9 15.5 4 14.6 4 13.5V6C4 4.9 4.9 4 6 4H13.5C14.6 4 15.5 4.9 15.5 6V6.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "alert-triangle":
      return (
        <>
          <path d="M12 4L3.8 18.6H20.2L12 4Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M12 9.8V13.6" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="12" cy="16.2" r="0.9" fill="currentColor" />
        </>
      );

    case "alert-octagon":
      return (
        <>
          <path d="M8.5 3.8H15.5L20.2 8.5V15.5L15.5 20.2H8.5L3.8 15.5V8.5L8.5 3.8Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M12 8.5V12.8" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="0.9" fill="currentColor" />
        </>
      );

    case "zap-bolt":
      return (
        <path d="M13 3.5L6.2 13H11.5L10.6 20.5L17.8 11H12.5L13 3.5Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
      );

    case "briefcase-order":
      return (
        <>
          <rect x="4" y="7.5" width="16" height="12" rx="2.8" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M9 7.5V5.8C9 4.9 9.7 4.2 10.6 4.2H13.4C14.3 4.2 15 4.9 15 5.8V7.5" stroke="currentColor" strokeWidth={1.65} />
          <path d="M4.2 12.5H19.8" stroke="currentColor" strokeWidth={1.5} strokeOpacity={0.6} />
        </>
      );

    case "award-medal":
      return (
        <>
          <circle cx="12" cy="9.5" r="5.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M9 14L7.8 20L12 18L16.2 20L15 14" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.2 9.6L11.5 10.9L14 8.2" stroke="currentColor" strokeWidth={1.55} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "file-badge":
      return (
        <>
          <path d="M6.5 4H14L17.5 7.5V19.5C17.5 20.1 17 20.5 16.5 20.5H6.5C5.9 20.5 5.5 20.1 5.5 19.5V5C5.5 4.4 5.9 4 6.5 4Z" fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <circle cx="11.5" cy="12" r="2.6" stroke="currentColor" strokeWidth={1.55} />
          <path d="M10 14.3L9.5 17.5L11.5 16.4L13.5 17.5L13 14.3" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "file-check":
      return (
        <>
          <path d="M6.5 4H14L17.5 7.5V19.5C17.5 20.1 17 20.5 16.5 20.5H6.5C5.9 20.5 5.5 20.1 5.5 19.5V5C5.5 4.4 5.9 4 6.5 4Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M8.8 13.4L10.8 15.4L14.5 11.4" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "send-paper":
      return (
        <path d="M20 4.5L10.5 13.8M20 4.5L14 20L10.5 13.8L4 10.5L20 4.5Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
      );

    case "paperclip":
      return (
        <path d="M16.8 8.2L9.6 15.4C8.4 16.6 6.5 16.6 5.3 15.4C4.1 14.2 4.1 12.3 5.3 11.1L12.7 3.7C14.5 1.9 17.3 1.9 19.1 3.7C20.9 5.5 20.9 8.3 19.1 10.1L11.4 17.8" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
      );

    case "download-tray":
      return (
        <>
          <path d="M12 4.5V14.8M8.2 11.2L12 15L15.8 11.2" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 15.5V17.8C4.5 18.7 5.2 19.5 6.2 19.5H17.8C18.8 19.5 19.5 18.7 19.5 17.8V15.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "upload-tray":
      return (
        <>
          <path d="M12 15V4.8M8.2 8.4L12 4.6L15.8 8.4" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 15.5V17.8C4.5 18.7 5.2 19.5 6.2 19.5H17.8C18.8 19.5 19.5 18.7 19.5 17.8V15.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "unlock-vault":
      return (
        <>
          <rect x="5.5" y="10.2" width="13" height="10" rx="3.2" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M8.5 10.2V7.6C8.5 5.67 10.07 4.1 12 4.1C13.6 4.1 14.9 5.15 15.35 6.6" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <circle cx="12" cy="15.2" r="1.15" fill="currentColor" />
        </>
      );

    case "rotate-ccw":
      return (
        <>
          <path d="M5.2 10.2C6.2 6.8 9.2 4.6 12.7 4.8C16.6 5 19.6 8.3 19.4 12.2C19.2 16.1 15.9 19.1 12 19.1C9.2 19.1 6.7 17.5 5.5 15" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M4.8 6.8V10.6H8.6" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "eye-off":
      return (
        <>
          <path d="M3.2 12C5 8.4 8.2 6.3 12 6.3C15.8 6.3 19 8.4 20.8 12C19 15.6 15.8 17.7 12 17.7C8.2 17.7 5 15.6 3.2 12Z" stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M4.5 19.5L19.5 4.5" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
        </>
      );

    case "gavel-scale":
      return (
        <>
          <path d="M13.5 5.5L18.5 10.5L15.8 13.2L10.8 8.2L13.5 5.5Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M13.2 10.8L6.5 17.5M4.5 19.5H12.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "landmark-bank":
      return (
        <>
          <path d="M4 9.5L12 4.2L20 9.5H4Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M6.5 9.8V16.8M10.2 9.8V16.8M13.8 9.8V16.8M17.5 9.8V16.8" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M4 19.2H20" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "coins-stack":
      return (
        <>
          <ellipse cx="10.5" cy="7.5" rx="5.5" ry="2.4" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M5 7.5V12.2C5 13.5 7.5 14.6 10.5 14.6C13.5 14.6 16 13.5 16 12.2V7.5" stroke="currentColor" strokeWidth={1.65} />
          <path d="M5 12.2V16.8C5 18.1 7.5 19.2 10.5 19.2C13.5 19.2 16 18.1 16 16.8V12.2" stroke="currentColor" strokeWidth={1.65} />
        </>
      );

    case "building-floor":
      return (
        <>
          <rect x="5" y="4.2" width="14" height="15.8" rx="2.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M9 8.5H10.6M13.4 8.5H15M9 12H10.6M13.4 12H15M10.5 20V16.2H13.5V20" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        </>
      );

    case "sliders-config":
      return (
        <>
          <path d="M4.5 7.5H19.5M4.5 12H19.5M4.5 16.5H19.5" stroke="currentColor" strokeWidth={1.55} strokeLinecap="round" />
          <circle cx="9" cy="7.5" r="2" fill="#FFFFFF" stroke="currentColor" strokeWidth={1.65} />
          <circle cx="15" cy="12" r="2" fill="#FFFFFF" stroke="currentColor" strokeWidth={1.65} />
          <circle cx="10.5" cy="16.5" r="2" fill="#FFFFFF" stroke="currentColor" strokeWidth={1.65} />
        </>
      );

    case "code-brackets":
      return (
        <>
          <path d="M8.5 8L4.5 12L8.5 16M15.5 8L19.5 12L15.5 16M13.2 6.5L10.8 17.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "search-lens":
      return (
        <>
          <circle cx="10.8" cy="10.8" r="5.8" fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeWidth={1.65} />
          <path d="M15.2 15.2L19.4 19.4" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
        </>
      );

    case "phone-call":
      return (
        <path d="M6.6 4.5H9.4L10.8 8.2L8.9 9.7C9.9 11.9 11.7 13.7 13.9 14.7L15.4 12.8L19.1 14.2V17C19.1 18.2 18.1 19.1 16.9 19.1C10.3 18.7 4.9 13.3 4.5 6.7C4.5 5.5 5.4 4.5 6.6 4.5Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
      );

    case "info-circle":
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} />
          <path d="M12 11.2V16" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="12" cy="8.2" r="0.95" fill="currentColor" />
        </>
      );

    case "calendar-season":
      return (
        <>
          <rect x="4.5" y="5.5" width="15" height="14" rx="2.5" fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeWidth={1.65} />
          <path d="M8.5 3.8V6.8M15.5 3.8V6.8M4.5 9.8H19.5" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <path d="M8.5 13.5H11.5M13.5 13.5H15.5M8.5 16.2H12.5" stroke="currentColor" strokeWidth={1.55} strokeLinecap="round" />
        </>
      );

    case "users-group":
      return (
        <>
          <circle cx="9.2" cy="8.4" r="3" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <path d="M3.8 18.4C4.4 15.4 6.5 13.8 9.2 13.8C11.9 13.8 14 15.4 14.6 18.4" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
          <circle cx="16.2" cy="9.2" r="2.4" stroke="currentColor" strokeWidth={1.55} />
          <path d="M15.8 14.2C17.8 14.4 19.4 15.7 20 18.2" stroke="currentColor" strokeWidth={1.55} strokeLinecap="round" />
        </>
      );

    case "save-disk":
      return (
        <>
          <path d="M5.5 4.5H16L19.5 8V18.5C19.5 19.1 19.1 19.5 18.5 19.5H5.5C4.9 19.5 4.5 19.1 4.5 18.5V5.5C4.5 4.9 4.9 4.5 5.5 4.5Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M8.5 4.5V9H14.5V4.5M8.5 19.5V13.8H15.5V19.5" stroke="currentColor" strokeWidth={1.55} strokeLinejoin="round" />
        </>
      );

    case "bell-alert":
      return (
        <>
          <path d="M18 8.5C18 5.46 15.31 3 12 3C8.69 3 6 5.46 6 8.5C6 13 4 14.8 4 14.8H20C20 14.8 18 13 18 8.5Z" fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M10.2 18.2C10.6 19 11.25 19.5 12 19.5C12.75 19.5 13.4 19 13.8 18.2" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" />
        </>
      );

    case "flame-urgent":
      return (
        <path
          d="M12.4 3.5C12.4 3.5 17 7.1 17 12.2C17 15.4 14.76 18 12 18C9.24 18 7 15.4 7 12.2C7 10.1 8.1 8.1 9.4 6.8C9.4 8.6 10.5 9.7 11.7 9.7C11.1 7.6 11.5 5.3 12.4 3.5Z"
          fill="currentColor"
          fillOpacity={0.15}
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinejoin="round"
        />
      );

    case "inbox-empty":
      return (
        <>
          <path d="M4.5 13.5L6.6 5.5H17.4L19.5 13.5V18.5C19.5 19.1 19.1 19.5 18.5 19.5H5.5C4.9 19.5 4.5 19.1 4.5 18.5V13.5Z" fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <path d="M4.5 13.5H8.8L10.2 15.6H13.8L15.2 13.5H19.5" stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
        </>
      );

    case "layout-grid":
      return (
        <>
          <rect x="4.5" y="4.5" width="6" height="6" rx="1.4" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <rect x="13.5" y="4.5" width="6" height="6" rx="1.4" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <rect x="4.5" y="13.5" width="6" height="6" rx="1.4" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
          <rect x="13.5" y="13.5" width="6" height="6" rx="1.4" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.65} />
        </>
      );

    case "list-rows":
      return (
        <>
          <path d="M8.5 7H19.5M8.5 12H19.5M8.5 17H19.5" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="5" cy="7" r="1.1" fill="currentColor" />
          <circle cx="5" cy="12" r="1.1" fill="currentColor" />
          <circle cx="5" cy="17" r="1.1" fill="currentColor" />
        </>
      );

    case "chevron-left":
      return (
        <path
          d="M14.5 6.5L9 12L14.5 17.5"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case "chevron-right":
      return (
        <path
          d="M9.5 6.5L15 12L9.5 17.5"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case "pause-mini":
      return (
        <>
          <path d="M9.5 6.5V17.5M14.5 6.5V17.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        </>
      );

    case "eye-open":
      return (
        <>
          <path d="M2.8 12C4.8 8.2 8.1 6.4 12 6.4C15.9 6.4 19.2 8.2 21.2 12C19.2 15.8 15.9 17.6 12 17.6C8.1 17.6 4.8 15.8 2.8 12Z" fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeWidth={1.65} strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth={1.65} />
        </>
      );

    case "badge-check":
      return (
        <>
          <path d="M12 3.2L14.4 4.7L17.2 4.6L18.1 7.3L20.4 8.9L19.6 11.6L20.4 14.3L18.1 15.9L17.2 18.6L14.4 18.5L12 20L9.6 18.5L6.8 18.6L5.9 15.9L3.6 14.3L4.4 11.6L3.6 8.9L5.9 7.3L6.8 4.6L9.6 4.7L12 3.2Z" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.55} strokeLinejoin="round" />
          <path d="M8.8 11.9L10.9 14L15.3 9.6" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
        </>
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
      <svg
        className="am-brand-v4__mark"
        width={26}
        height={26}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M11.5 15V11.2C11.5 7.6 14.4 4.7 18 4.7C21.6 4.7 24.5 7.6 24.5 11.2V15"
          stroke={isDark ? "#93C5FD" : "#06162D"}
          strokeWidth={2.7}
          strokeLinecap="round"
        />
        <rect x="6.5" y="13.5" width="23" height="18.5" rx="5.5" fill="#12489B" />
        <path
          d="M18 19.2L15.2 26.5H17.3L18 24.6L18.7 26.5H20.8L18 19.2Z"
          fill="#FFFFFF"
        />
      </svg>
      <span className="am-brand-v4__word" translate="no">
        {BRAND_CONFIG.wordmarkMain}
        <i>{BRAND_CONFIG.wordmarkItalic}</i>
      </span>
    </Link>
  );
}
