"use client";

export function BlueVerifiedTick({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "lg"
      ? "h-16 w-16"
      : size === "sm"
        ? "h-4 w-4"
        : "h-5 w-5";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${dims} ${className}`}
      aria-hidden="true"
    >
      {size === "lg" && (
        <>
          <span className="am-blue-tick-pulse pointer-events-none absolute -inset-2 rounded-full bg-[#1D9BF0]/25" />
          <span className="am-blue-tick-pulse-slow pointer-events-none absolute -inset-4 rounded-full bg-[#2447E5]/15" />
        </>
      )}
      {size !== "lg" && (
        <span className="am-blue-tick-pulse pointer-events-none absolute -inset-0.5 rounded-full bg-[#1D9BF0]/30" />
      )}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`am-blue-tick-badge relative z-10 h-full w-full drop-shadow-[0_3px_10px_rgba(29,155,240,0.38)]`}
      >
        <defs>
          <linearGradient
            id={`amBlueTickGrad-${size}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#1D9BF0" />
            <stop offset="100%" stopColor="#2447E5" />
          </linearGradient>
        </defs>
        {/* Official 8-point verified seal starburst */}
        <path
          d="M12 1.75L14.62 3.38L17.7 3.16L18.88 6.02L21.5 7.65L20.84 10.66L22.25 13.42L20.14 15.66L19.86 18.74L16.84 19.44L14.78 21.75L12 20.62L9.22 21.75L7.16 19.44L4.14 18.74L3.86 15.66L1.75 13.42L3.16 10.66L2.5 7.65L5.12 6.02L6.3 3.16L9.38 3.38L12 1.75Z"
          fill={`url(#amBlueTickGrad-${size})`}
        />
        <path
          d="M8.4 12.3L10.85 14.75L15.95 9.35"
          stroke="#FFFFFF"
          strokeWidth={size === "sm" ? 2.4 : 2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="am-blue-tick-check"
        />
      </svg>
    </span>
  );
}

export function VerifiedCtvPill({
  label = "CTV đã xác thực",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-[#BAE6FD] bg-gradient-to-r from-[#EFF8FF] via-[#F0F7FF] to-[#E6F2FF] px-3 py-1.5 text-xs font-extrabold text-[#0B3B8C] shadow-[0_4px_14px_-8px_rgba(29,155,240,0.45)] ${className}`}
    >
      <span className="am-blue-tick-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
      <BlueVerifiedTick size="sm" />
      <span className="relative z-10">{label}</span>
    </span>
  );
}
