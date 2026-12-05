import { AmIcon } from "@/components/icons/AmIcon";

function formatVndSafe(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

export interface DualEscrowBadgeProps {
  orderAmount: number;
  isClientEscrow100Locked: boolean;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  fulfilledInHouse?: boolean;
  compact?: boolean;
}

export function DualEscrowBadge({
  orderAmount,
  isClientEscrow100Locked,
  mentorBondAmount,
  mentorBondLocked,
  fulfilledInHouse = false,
  compact = false,
}: DualEscrowBadgeProps) {
  if (compact) {
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        {isClientEscrow100Locked ? (
          <span
            title={`Khách đã gửi đủ 100% (${formatVndSafe(orderAmount)}) cho sàn giữ hộ`}
            className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700"
          >
            <AmIcon name="dual-lock" cushion="none" size={12} className="shrink-0" />
            <span>Sàn đã giữ đủ tiền</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            <AmIcon name="clock-guard" cushion="none" size={12} className="shrink-0" />
            <span>Chờ gửi tiền giữ hộ</span>
          </span>
        )}

        {mentorBondLocked ? (
          <span
            title={
              fulfilledInHouse
                ? "Đội ngũ của sàn trực tiếp thực hiện và đảm bảo đúng hẹn"
                : `Người nhận bài đã đặt cọc cam kết đúng hẹn ${formatVndSafe(mentorBondAmount)}`
            }
            className="inline-flex items-center gap-1 rounded-full border border-[#12489B]/20 bg-[#F3F7FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#12489B]"
          >
            <AmIcon name="shield-check" cushion="none" size={12} className="shrink-0" />
            <span>
              {fulfilledInHouse ? "Đội ngũ của sàn" : "Đã đặt cọc cam kết"}
            </span>
          </span>
        ) : (
          <span
            title={`Người nhận bài cần đặt cọc cam kết đúng hẹn ${formatVndSafe(mentorBondAmount)}`}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-[#FAFBFD] px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
          >
            <AmIcon name="shield-alert" cushion="none" size={12} className="shrink-0 text-slate-400" />
            <span className="tabular-nums">
              Cọc cam kết: {formatVndSafe(mentorBondAmount)}
            </span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {/* Đầu 1: Tiền khách gửi sàn giữ hộ */}
      <div
        className={`rounded-xl p-4 ${
          isClientEscrow100Locked ? "bg-emerald-50/70" : "bg-[#F7F8FC]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isClientEscrow100Locked
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-white text-slate-500"
              }`}
            >
              <AmIcon name="dual-lock" cushion="none" size={16} />
            </span>
            <div>
              <div className="text-xs font-medium text-slate-600">Tiền khách gửi giữ hộ</div>
              <div
                className={`text-sm font-bold ${
                  isClientEscrow100Locked ? "text-emerald-900" : "text-slate-800"
                }`}
              >
                {isClientEscrow100Locked
                  ? "Đã gửi đủ 100% tại sàn"
                  : "Đang chờ khách gửi tiền"}
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isClientEscrow100Locked
                ? "bg-emerald-600 text-white"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {isClientEscrow100Locked ? "An toàn" : "Chờ gửi"}
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between border-t border-emerald-200/60 pt-2.5">
          <span className="text-xs text-slate-600">Số tiền sàn đang giữ hộ:</span>
          <span className="font-mono text-sm font-bold tabular-nums text-slate-950">
            {formatVndSafe(orderAmount)}
          </span>
        </div>
      </div>

      {/* Đầu 2: Tiền cọc cam kết đúng hẹn của người làm bài */}
      <div
        className={`rounded-xl p-4 ${
          mentorBondLocked ? "bg-[#F3F7FE]" : "bg-[#FAFBFD]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                mentorBondLocked
                  ? "bg-[#E8F1FE] text-[#12489B]"
                  : "bg-white text-slate-500"
              }`}
            >
              <AmIcon name="shield-check" cushion="none" size={16} />
            </span>
            <div>
              <div className="text-xs font-medium text-slate-600">
                Tiền cọc cam kết đúng hẹn
              </div>
              <div
                className={`text-sm font-bold ${
                  mentorBondLocked ? "text-slate-950" : "text-slate-800"
                }`}
              >
                {fulfilledInHouse
                  ? "Đội ngũ của sàn đảm bảo"
                  : mentorBondLocked
                    ? "Người làm đã đặt cọc giữ chỗ"
                    : "Chờ người nhận bài đặt cọc"}
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              mentorBondLocked
                ? "bg-[#12489B] text-white"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {fulfilledInHouse ? "Nội bộ" : mentorBondLocked ? "Đã đặt cọc" : "Đang mở"}
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between border-t border-slate-200/70 pt-2.5">
          <span className="text-xs text-slate-600">
            {fulfilledInHouse
              ? "Bảo đảm trực tiếp bởi sàn:"
              : mentorBondLocked
                ? "Hoàn lại 100% khi xong bài:"
                : "Mức cọc cần có khi nhận bài:"}
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-slate-950">
            {fulfilledInHouse ? "Miễn cọc" : formatVndSafe(mentorBondAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default DualEscrowBadge;
