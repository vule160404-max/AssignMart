import { BRAND_CONFIG, formatVnd } from "@/config/brand";

export type VoucherRole = "buyer" | "worker";

export function snapSliderAmount(rawVnd: number, prevVnd?: number): number {
  if (typeof rawVnd !== "number" || !Number.isFinite(rawVnd)) {
    return BRAND_CONFIG.defaultOrderVnd;
  }

  const clamped = Math.max(
    BRAND_CONFIG.minOrderAmountVnd,
    Math.min(BRAND_CONFIG.maxOrderSliderVnd, rawVnd)
  );

  if (clamped < 1_000_000) {
    return Math.round(clamped / 50_000) * 50_000;
  }

  if (prevVnd !== undefined && Number.isFinite(prevVnd)) {
    if (clamped < prevVnd) {
      return Math.floor(clamped / 100_000) * 100_000;
    }
    if (clamped > prevVnd) {
      return Math.ceil(clamped / 100_000) * 100_000;
    }
  }

  return Math.round(clamped / 100_000) * 100_000;
}

export interface VoucherBreakdown {
  role: VoucherRole;
  orderAmountVnd: number;
  buyerDepositVnd: number;
  buyerFeeVnd: number;
  workerStakeVnd: number;
  platformFeeVnd: number;
  workerNetPayVnd: number;
  buyerRefundIfLateVnd: number;
  workerTotalPayoutVnd: number;
  amountCaption: string;
  buyerStubHint: string;
  workerStubHint: string;
  outcomeLabel: string;
  outcomeAmountVnd: number;
}

export type VietQrPaymentStatus =
  | "exact"
  | "overpaid"
  | "underpaid"
  | "missing_memo";

export interface VietQrPaymentEvaluation {
  status: VietQrPaymentStatus;
  orderActivated: boolean;
  orderAmountVnd: number;
  paidAmountVnd: number;
  lockedEscrowVnd: number;
  walletCreditVnd: number;
  shortfallVnd: number;
  manualReviewVnd: number;
  message: string;
}

export function calculateVoucherBreakdown(
  amountVnd: number,
  role: VoucherRole
): VoucherBreakdown {
  if (role !== "buyer" && role !== "worker") {
    throw new RangeError("Vai trò tính phiếu chỉ chấp nhận buyer hoặc worker.");
  }
  if (typeof amountVnd !== "number" || !Number.isFinite(amountVnd)) {
    throw new RangeError("Giá trị đơn hàng phải là số hữu hạn hợp lệ.");
  }

  const orderAmountVnd = Math.round(amountVnd);
  if (
    !Number.isSafeInteger(orderAmountVnd) ||
    orderAmountVnd < BRAND_CONFIG.minOrderAmountVnd ||
    orderAmountVnd > Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError(
      `Giá trị đơn hàng sau làm tròn phải từ ${formatVnd(BRAND_CONFIG.minOrderAmountVnd)} trở lên trong giới hạn an toàn.`
    );
  }

  const buyerDepositVnd = orderAmountVnd;
  const buyerFeeVnd = 0;
  const workerStakeVnd = Math.round(orderAmountVnd * BRAND_CONFIG.workerStakeRate);
  const platformFeeVnd = Math.round(orderAmountVnd * BRAND_CONFIG.platformFeeRate);
  const workerNetPayVnd = orderAmountVnd - platformFeeVnd;
  const buyerRefundIfLateVnd = buyerDepositVnd + workerStakeVnd;
  const workerTotalPayoutVnd = workerNetPayVnd + workerStakeVnd;

  if (role === "buyer") {
    return {
      role,
      orderAmountVnd,
      buyerDepositVnd,
      buyerFeeVnd,
      workerStakeVnd,
      platformFeeVnd,
      workerNetPayVnd,
      buyerRefundIfLateVnd,
      workerTotalPayoutVnd,
      amountCaption: "Mức giá bài làm bạn tự đặt",
      buyerStubHint: "Phí đăng bài: 0đ",
      workerStubHint: "Đền khách nếu trễ hẹn",
      outcomeLabel: "Nhận về nếu người làm bỏ bài",
      outcomeAmountVnd: buyerRefundIfLateVnd,
    };
  }

  return {
    role,
    orderAmountVnd,
    buyerDepositVnd,
    buyerFeeVnd,
    workerStakeVnd,
    platformFeeVnd,
    workerNetPayVnd,
    buyerRefundIfLateVnd,
    workerTotalPayoutVnd,
    amountCaption: "Giá khách đã nạp sẵn vào sàn",
    buyerStubHint: `Tiền công thực nhận: ${formatVnd(workerNetPayVnd)}`,
    workerStubHint: "Hoàn đủ 100% khi xong",
    outcomeLabel: "Tổng tiền về ví khi hoàn tất",
    outcomeAmountVnd: workerTotalPayoutVnd,
  };
}

export function evaluateVietQrPayment(
  orderAmountVnd: number,
  paidAmountVnd: number,
  hasValidMemo: boolean
): VietQrPaymentEvaluation {
  if (typeof orderAmountVnd !== "number" || !Number.isFinite(orderAmountVnd)) {
    throw new RangeError("Giá trị đơn hàng phải là số hữu hạn hợp lệ.");
  }
  if (typeof paidAmountVnd !== "number" || !Number.isFinite(paidAmountVnd)) {
    throw new RangeError("Số tiền chuyển khoản phải là số hữu hạn hợp lệ.");
  }
  if (typeof hasValidMemo !== "boolean") {
    throw new TypeError("Cờ kiểm tra nội dung chuyển khoản phải là kiểu boolean.");
  }

  const normalizedOrder = Math.round(orderAmountVnd);
  const normalizedPaid = Math.round(paidAmountVnd);

  if (
    !Number.isSafeInteger(normalizedOrder) ||
    normalizedOrder < BRAND_CONFIG.minOrderAmountVnd ||
    normalizedOrder > Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError(
      `Giá trị đơn hàng phải từ ${formatVnd(BRAND_CONFIG.minOrderAmountVnd)} trở lên trong giới hạn an toàn.`
    );
  }
  if (
    !Number.isSafeInteger(normalizedPaid) ||
    normalizedPaid < 1_000 ||
    normalizedPaid > Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError("Số tiền chuyển khoản phải từ 1.000đ trở lên trong giới hạn an toàn.");
  }

  if (!hasValidMemo) {
    return {
      status: "missing_memo",
      orderActivated: false,
      orderAmountVnd: normalizedOrder,
      paidAmountVnd: normalizedPaid,
      lockedEscrowVnd: 0,
      walletCreditVnd: 0,
      shortfallVnd: normalizedOrder,
      manualReviewVnd: normalizedPaid,
      message:
        "Chuyển khoản thiếu mã đơn, khoản tiền đã vào danh sách chờ hỗ trợ khớp biên lai.",
    };
  }

  if (normalizedPaid === normalizedOrder) {
    return {
      status: "exact",
      orderActivated: true,
      orderAmountVnd: normalizedOrder,
      paidAmountVnd: normalizedPaid,
      lockedEscrowVnd: normalizedOrder,
      walletCreditVnd: 0,
      shortfallVnd: 0,
      manualReviewVnd: 0,
      message: `Đã khóa đủ ${formatVnd(normalizedOrder)} vào két sàn, đơn lên sảnh ngay.`,
    };
  }

  if (normalizedPaid > normalizedOrder) {
    const excessVnd = normalizedPaid - normalizedOrder;
    return {
      status: "overpaid",
      orderActivated: true,
      orderAmountVnd: normalizedOrder,
      paidAmountVnd: normalizedPaid,
      lockedEscrowVnd: normalizedOrder,
      walletCreditVnd: excessVnd,
      shortfallVnd: 0,
      manualReviewVnd: 0,
      message: `Đã khóa đủ ${formatVnd(normalizedOrder)} cho đơn và cộng dư +${formatVnd(excessVnd)} vào Ví cá nhân.`,
    };
  }

  const shortfallVnd = normalizedOrder - normalizedPaid;
  return {
    status: "underpaid",
    orderActivated: false,
    orderAmountVnd: normalizedOrder,
    paidAmountVnd: normalizedPaid,
    lockedEscrowVnd: 0,
    walletCreditVnd: normalizedPaid,
    shortfallVnd,
    manualReviewVnd: 0,
    message: `Còn thiếu ${formatVnd(shortfallVnd)}. Khoản ${formatVnd(normalizedPaid)} đã giữ an toàn trong Ví cá nhân, quét bù ${formatVnd(shortfallVnd)} để kích hoạt đơn.`,
  };
}
