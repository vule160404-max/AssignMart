export function WorkspaceRouteSkeleton() {
  return (
    <div
      className="wrap am-page-enter space-y-6 py-8"
      aria-busy="true"
      aria-label="Đang tải nội dung..."
    >
      <div className="rounded-[22px] border border-[#E3ECFA] bg-white p-6 shadow-[0_10px_30px_-18px_rgba(6,22,45,0.08)]">
        <div className="h-3.5 w-32 animate-pulse rounded-full bg-[#EAF0FD]" />
        <div className="mt-3 h-7 w-72 max-w-full animate-pulse rounded-xl bg-[#E3ECFA]" />
        <div className="mt-2.5 h-4 w-96 max-w-full animate-pulse rounded-lg bg-[#F1F5FD]" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="rounded-[20px] border border-[#E3ECFA] bg-white p-5"
          >
            <div className="h-3 w-28 animate-pulse rounded-full bg-[#EEF3FD]" />
            <div className="mt-3 h-6 w-36 animate-pulse rounded-lg bg-[#E3ECFA]" />
            <div className="mt-2 h-3 w-24 animate-pulse rounded-full bg-[#F3F7FE]" />
          </div>
        ))}
      </div>

      <div className="rounded-[22px] border border-[#E3ECFA] bg-white p-6 space-y-4">
        <div className="h-4 w-48 animate-pulse rounded-lg bg-[#E3ECFA]" />
        <div className="h-20 w-full animate-pulse rounded-2xl bg-[#F5F8FF]" />
        <div className="h-20 w-full animate-pulse rounded-2xl bg-[#F5F8FF]" />
      </div>
    </div>
  );
}
