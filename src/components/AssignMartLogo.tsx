import { BRAND_CONFIG } from "@/config/brand";

interface AssignMartLogoProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

export function AssignMartLogo({
  size = 28,
  withWordmark = true,
  className,
}: AssignMartLogoProps) {
  const mergedClass = ["brand-logo-wrap", className].filter(Boolean).join(" ");

  return (
    <span className={mergedClass}>
      <svg
        className="brand-logo-svg"
        width={size}
        height={size}
        viewBox="0 0 44 44"
        aria-hidden="true"
      >
        <path
          fill="#12489B"
          d="M14.5 18.5V13.2C14.5 9 17.86 5.6 22 5.6C26.14 5.6 29.5 9 29.5 13.2V18.5H25.5V13.2C25.5 11.27 23.93 9.7 22 9.7C20.07 9.7 18.5 11.27 18.5 13.2V18.5H14.5Z"
        />
        <path
          fill="#0B2559"
          d="M10.2 18.5H33.8C35.3 18.5 36.4 19.9 36 21.4L32.8 35.8C32.4 37.3 31.1 38.4 29.5 38.4H14.5C12.9 38.4 11.6 37.3 11.2 35.8L8 21.4C7.6 19.9 8.7 18.5 10.2 18.5Z"
        />
        <path
          fill="#FFFFFF"
          d="M22 22.2L26.3 33.4H23.3L22 29.7L20.7 33.4H17.7L22 22.2Z"
        />
        <circle fill="#38BDF8" cx="22" cy="24.8" r="2.1" />
      </svg>
      {withWordmark && (
        <span className="brand-word" translate="no">
          {BRAND_CONFIG.wordmarkMain}
          <i>{BRAND_CONFIG.wordmarkItalic}</i>
        </span>
      )}
    </span>
  );
}
