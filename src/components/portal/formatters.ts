export function formatVndClient(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

export function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDeadlineVi(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  DRAFT_UNPAID: {
    label: "Chờ cọc",
    className: "border-amber-300 bg-amber-50 text-amber-900",
  },
  FUNDED_PENDING_APPROVAL: {
    label: "Đã gửi đủ tiền • Chờ sàn duyệt đăng",
    className: "border-indigo-200/80 bg-indigo-50 text-[#3B49DF]",
  },
  PUBLISHED_OPEN: {
    label: "Đang tìm người nhận bài",
    className: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  },
  IN_PROGRESS: {
    label: "Đang làm bài",
    className: "border-indigo-200/80 bg-indigo-50 text-[#3B49DF]",
  },
  SUBMITTED_QA_PENDING: {
    label: "Đang tạo bản xem trước",
    className: "border-indigo-200/80 bg-indigo-50 text-[#3B49DF]",
  },
  DELIVERED_AWAITING_CLIENT: {
    label: "Đã gửi bản xem trước • Chờ khách xem",
    className: "border-teal-200/80 bg-teal-50 text-teal-800",
  },
  REVISION_REQUESTED: {
    label: "Khách nhờ chỉnh sửa thêm",
    className: "border-amber-200/80 bg-amber-50 text-amber-800",
  },
  DISPUTED: {
    label: "Đang chờ sàn phân xử",
    className: "border-rose-200/80 bg-rose-50 text-rose-700",
  },
  COMPLETED_WARRANTY_HOLD: {
    label: "Khách đã đồng ý nhận bài",
    className: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  },
  SETTLED: {
    label: "Đã hoàn tất & chuyển tiền",
    className: "border-emerald-200/80 bg-emerald-50 text-emerald-800",
  },
  REJECTED_REFUNDED: {
    label: "Đã hủy & hoàn đủ 100% tiền",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
  CANCELLED_REFUNDED: {
    label: "Đã hủy & hoàn đủ 100% tiền",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

export const ACADEMIC_LEVEL_LABELS: Record<string, string> = {
  UNDERGRAD: "Đại học",
  MASTER: "Thạc sĩ / Cao học",
  DOCTORAL: "Tiến sĩ / Nghiên cứu",
  OTHER: "Học thuật khác",
};

export const TIER_LABELS: Record<string, string> = {
  TIER_1_NOVICE: "Cộng tác viên cấp 1 (Cọc 20%)",
  TIER_2_VERIFIED: "Cộng tác viên cấp 2 (Cọc 15%)",
  TIER_3_ELITE: "Cộng tác viên cấp 3 (Cọc 10% · Phí 15%)",
  IN_HOUSE_ADMIN: "Đội ngũ chuyên môn của Sàn",
};

export const ENTRY_TYPE_LABELS: Record<string, string> = {
  DEPOSIT_WEBHOOK: "Nạp tiền vào ví",
  LOCK_ORDER_ESCROW: "Gửi tiền sàn giữ hộ cho bài",
  REFUND_ORDER_ESCROW: "Hoàn 100% tiền giữ hộ về ví",
  LOCK_MENTOR_BOND: "Đặt cọc cam kết đúng hẹn",
  RELEASE_MENTOR_BOND: "Hoàn lại 100% tiền cọc cam kết",
  SLASH_MENTOR_BOND: "Thu cọc cam kết do vi phạm hẹn",
  PAYOUT_EARNING: "Nhận tiền công làm bài",
  PLATFORM_FEE: "Phí trung gian của sàn",
  IN_HOUSE_REVENUE: "Thu nhập bài đội ngũ sàn tự làm",
  INCIDENT_FUND: "Quỹ dự phòng bảo vệ giao dịch",
  COMPENSATION_CREDIT: "Tiền đền bù trễ hẹn",
  LOYALTY_CASHBACK: "Hoàn tiền ưu đãi cấp bậc Khách hàng",
  WITHDRAWAL: "Rút tiền về ngân hàng",
  WITHDRAWAL_REQUEST: "Gửi yêu cầu rút tiền về ngân hàng",
  WITHDRAWAL_REFUND: "Hoàn lại tiền lệnh rút bị từ chối",
  WITHDRAWAL_REJECT_REFUND: "Hoàn lại tiền yêu cầu rút bị từ chối",
};

/** Progress ring data for an order status (V4 board status indicator). */
export function orderProgress(status: string): {
  pct: number;
  tone: "royal" | "amber" | "emerald";
  done: boolean;
} {
  switch (status) {
    case "DRAFT_UNPAID":
      return { pct: 8, tone: "amber", done: false };
    case "FUNDED_PENDING_APPROVAL":
      return { pct: 20, tone: "amber", done: false };
    case "PUBLISHED_OPEN":
      return { pct: 100, tone: "emerald", done: true };
    case "IN_PROGRESS":
      return { pct: 50, tone: "royal", done: false };
    case "SUBMITTED_QA_PENDING":
      return { pct: 75, tone: "royal", done: false };
    case "DELIVERED_AWAITING_CLIENT":
      return { pct: 90, tone: "amber", done: false };
    case "REVISION_REQUESTED":
      return { pct: 65, tone: "amber", done: false };
    case "DISPUTED":
      return { pct: 70, tone: "amber", done: false };
    case "COMPLETED_WARRANTY_HOLD":
    case "SETTLED":
      return { pct: 100, tone: "emerald", done: true };
    default:
      return { pct: 0, tone: "royal", done: false };
  }
}