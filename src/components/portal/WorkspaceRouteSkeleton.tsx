export function WorkspaceRouteSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Đang tải không gian làm việc"
      className="am-page-enter flex min-h-[calc(100svh-168px)] w-full flex-1 items-center justify-center px-5 py-12"
    >
      <div className="relative flex w-full max-w-[344px] items-center justify-center">
        {/* Ambient sapphire glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 rounded-full bg-[radial-gradient(circle,rgba(36,71,229,0.085)_0%,rgba(36,71,229,0)_68%)]"
        />

        {/* Double-bezel porcelain stage synchronized with V4 home */}
        <div className="relative w-full rounded-[28px] border border-[#DCE5FA]/90 bg-[#F4F7FF]/90 p-2 shadow-[0_24px_60px_-20px_rgba(36,71,229,0.14),0_4px_16px_-4px_rgba(6,22,45,0.04)] backdrop-blur-sm">
          <div className="flex flex-col items-center rounded-[22px] border border-white bg-white px-7 py-7 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
            {/* Orbital Crystal-Lock Emblem */}
            <div className="relative flex h-[68px] w-[68px] items-center justify-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 68 68"
                fill="none"
                className="am-loader-orbit absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient
                    id="amLoaderSweep"
                    x1="8"
                    y1="8"
                    x2="60"
                    y2="60"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#2447E5" stopOpacity="0.08" />
                    <stop offset="55%" stopColor="#2447E5" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#2447E5" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <circle
                  cx="34"
                  cy="34"
                  r="30"
                  stroke="#E6EEFC"
                  strokeWidth="2.25"
                />
                <circle
                  cx="34"
                  cy="34"
                  r="30"
                  stroke="url(#amLoaderSweep)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray="62 132"
                />
              </svg>

              <div className="am-loader-core relative flex h-[46px] w-[46px] items-center justify-center rounded-[15px] border border-[#2447E5]/14 bg-gradient-to-b from-[#F3F7FF] to-[#E7EFFD] text-[#2447E5] shadow-[0_8px_18px_-6px_rgba(36,71,229,0.24)]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-[22px] w-[22px]"
                >
                  <rect
                    x="5.5"
                    y="10.2"
                    width="13"
                    height="10"
                    rx="3.2"
                    fill="currentColor"
                    fillOpacity="0.15"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  />
                  <path
                    d="M8.5 10.2V7.6C8.5 5.67 10.07 4.1 12 4.1C13.93 4.1 15.5 5.67 15.5 7.6V10.2"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 13.4L10.6 17H13.4L12 13.4Z"
                    fill="currentColor"
                  />
                </svg>
              </div>
            </div>

            {/* Brand micro-pill */}
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#2447E5]/10 bg-[#F4F7FF] px-3 py-0.5 text-[11px] font-extrabold tracking-[-0.01em] text-[#06162D]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#2447E5]"
              />
              <span>
                Assign
                <em className="font-serif font-semibold italic text-[#2447E5]">
                  Mart
                </em>
              </span>
            </div>

            {/* Status copy */}
            <p className="mt-2.5 text-[15px] font-extrabold tracking-[-0.015em] text-[#06162D]">
              Đang tải không gian làm việc
            </p>
            <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-[#64748B]">
              Đồng bộ phiên bảo mật & dữ liệu đơn hàng...
            </p>

            {/* Compositor-only indeterminate sapphire progress track */}
            <div
              aria-hidden="true"
              className="mt-5 h-1 w-40 overflow-hidden rounded-full bg-[#E8EFFD]"
            >
              <div className="am-loader-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#2447E5]/20 via-[#2447E5] to-[#4F6FF6]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
