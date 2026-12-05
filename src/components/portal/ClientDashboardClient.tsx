"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import {
  ENTRY_TYPE_LABELS,
  formatDateTimeVi,
  formatVndClient,
} from "./formatters";
import { OrderStatusRingBadge, PortalPage } from "./PortalHero";

export interface ClientOrderRow {
  id: string;
  orderCode: string;
  paymentCode: string;
  title: string;
  categoryName: string;
  academicLevel: string;
  status: string;
  orderAmount: number;
  escrowLockedAmount: number;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  fulfilledInHouse: boolean;
  mentorAlias: string | null;
  deadlineAt: string;
  createdAt: string;
  hasReview: boolean;
}

export interface WalletSummaryProps {
  availableBalance: number;
  lockedClientEscrow: number;
  lockedMentorBond: number;
  pendingClearance: number;
}

export interface LedgerRow {
  id: string;
  entryType: string;
  bucket: string;
  direction: string;
  amount: number;
  balanceAfter: number;
  referenceCode: string | null;
  note: string | null;
  createdAt: string;
}

export function ClientDashboardClient({
  publicCode,
  initialWallet,
  initialOrders,
  initialLedger,
}: {
  publicCode: string;
  initialWallet: WalletSummaryProps;
  initialOrders: ClientOrderRow[];
  initialLedger: LedgerRow[];
}) {
  const router = useRouter();
  const [wallet, setWallet] = useState(initialWallet);
  const [orders, setOrders] = useState(initialOrders);
  const [ledger, setLedger] = useState(initialLedger);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [boostTarget, setBoostTarget] = useState<string | null>(null);
  const [boostAmount, setBoostAmount] = useState("100000");
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);
  const [wdAmount, setWdAmount] = useState("100000");
  const [wdBankName, setWdBankName] = useState("Vietcombank");
  const [wdBankAcc, setWdBankAcc] = useState("");
  const [wdBankHolder, setWdBankHolder] = useState("");
  const [wdBusy, setWdBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function refreshData() {
    const [ordersRes, walletRes] = await Promise.all([
      fetch("/api/orders?scope=client", { cache: "no-store" }),
      fetch("/api/mentor/withdraw", { cache: "no-store" }),
    ]);
    if (ordersRes.ok) {
      const d = await ordersRes.json();
      if (d.orders) setOrders(d.orders);
    }
    if (walletRes.ok) {
      const w = await walletRes.json();
      if (w.wallet) setWallet(w.wallet);
      if (w.ledger) setLedger(w.ledger);
    }
    window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    router.refresh();
  }

  async function handleClientWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setWdBusy(true);
    try {
      const res = await fetch("/api/mentor/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(wdAmount),
          bankName: wdBankName,
          bankAccountNo: wdBankAcc,
          bankAccountHolder: wdBankHolder,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không thể tạo lệnh rút tiền." });
        return;
      }
      setWdBankAcc("");
      setFeedback({
        type: "ok",
        text: `Đã tạo yêu cầu rút ${formatVndClient(data.withdrawal.amount)} về ${data.withdrawal.bankName}. Sàn sẽ chuyển khoản cho bạn sớm nhất.`,
      });
      await refreshData();
    } finally {
      setWdBusy(false);
    }
  }

  async function handleCancelOrder(orderCode: string) {
    setFeedback(null);
    setBusyCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: "Khách hàng chủ động hủy đơn trước khi có người nhận làm.",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không thể hủy bài." });
        return;
      }
      setConfirmCancelCode(null);
      setFeedback({
        type: "ok",
        text: `Đã hủy đơn #${orderCode} và hoàn ${formatVndClient(data.result?.refundedAmount ?? 0)} về ví của bạn.`,
      });
      await refreshData();
    } finally {
      setBusyCode(null);
    }
  }

  async function handleBoostOrder(orderCode: string) {
    setFeedback(null);
    const amt = Number(boostAmount);
    if (!Number.isFinite(amt) || amt < 20000) {
      setFeedback({ type: "err", text: "Số tiền tăng thêm tối thiểu là 20.000đ." });
      return;
    }
    setBusyCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/boost`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additionalAmount: amt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể tăng ngân sách.",
        });
        return;
      }
      setBoostTarget(null);
      setFeedback({
        type: "ok",
        text: `Đã tăng tiền trả cho đơn #${orderCode} lên ${formatVndClient(data.order?.orderAmount ?? 0)}.`,
      });
      await refreshData();
    } finally {
      setBusyCode(null);
    }
  }

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Khu của khách" }],
        eyebrow: `Khách #${publicCode}`,
        title: "Bài của bạn,",
        accent: "tiền luôn được giữ an toàn.",
        description:
          "Sàn giữ hộ tiền của bạn cho tới khi bạn đồng ý nhận bài. Hoàn lại 100% về ví ngay nếu hủy trước khi có người nhận làm.",
        actions: (
          <>
            <button
              type="button"
              onClick={refreshData}
              className="am-btn-soft am-btn-sm"
            >
              <AmIcon name="refresh-sync" cushion="none" size={14} /> Làm mới
            </button>
            <Link
              href="/settings?tab=withdraw"
              className="am-btn-soft am-btn-sm"
            >
              <AmIcon name="settings-gear" cushion="none" size={14} /> Cài đặt &amp; Rút tiền
            </Link>
            <Link href="/client/orders/new" className="am-btn-navy">
              <AmIcon name="plus-circle" cushion="none" size={16} /> Đăng bài mới
            </Link>
          </>
        ),
      }}
    >

      {/* Dual-Stub Inspired Escrow Wallet Overview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="escrow-voucher lg:col-span-12">
          <div className="voucher-crest">
            <div className="vc-left">
              <AmIcon name="dual-lock" cushion="none" size={14} className="text-[#12489B]" />
              <span>Ví ký quỹ hai cuống · Khách #{publicCode}</span>
            </div>
            <span className="vc-serial">Bảo chứng 100%</span>
          </div>

          <div className="voucher-stubs">
            <div className="stubs-two">
              <div className="stub-col">
                <small>Cuống 1 · Tiền trong ví dùng được</small>
                <strong className="font-mono tabular-nums text-[#059669]">
                  {formatVndClient(wallet.availableBalance)}
                </strong>
                <span className="sub-hint">Dùng gửi bài mới hoặc rút về ngân hàng</span>
              </div>
              <div className="stub-col">
                <small>Cuống 2 · Tiền sàn đang giữ hộ</small>
                <strong className="font-mono tabular-nums text-[#12489B]">
                  {formatVndClient(wallet.lockedClientEscrow)}
                </strong>
                <span className="sub-hint">Chỉ trả người làm khi bạn bấm nhận bài</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Orders List */}
      <div className="board-frame">
        <div className="board-toolbar">
          <h2 className="text-base font-bold text-[#0B1528]">
            Danh sách bài đã đăng ({orders.length})
          </h2>
          <span className="rounded-full bg-[#F3F7FE] px-3 py-1 text-xs font-medium text-slate-600">
            Ẩn danh 2 chiều · Bảo vệ hai bên
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Bạn chưa đăng bài nào. Bấm{" "}
            <Link href="/client/orders/new" className="font-bold text-[#12489B] underline">
              Đăng bài mới
            </Link>{" "}
            để nhờ hỗ trợ ngay.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F3F7FE] text-[11px] font-bold text-slate-500">
                    <th className="px-5 py-3">Mã bài &amp; Trạng thái</th>
                    <th className="px-5 py-3">Tiêu đề &amp; Chuyên ngành</th>
                    <th className="px-5 py-3">Người nhận bài</th>
                    <th className="px-5 py-3 text-right">Chi phí / Đang giữ hộ</th>
                    <th className="px-5 py-3">Hạn cần nhận</th>
                    <th className="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => {
                    const canCancel = [
                      "DRAFT_UNPAID",
                      "FUNDED_PENDING_APPROVAL",
                      "PUBLISHED_OPEN",
                    ].includes(ord.status);
                    const canBoost = [
                      "FUNDED_PENDING_APPROVAL",
                      "PUBLISHED_OPEN",
                    ].includes(ord.status);
                    const canWorkspace = ord.status !== "DRAFT_UNPAID";

                    return (
                      <tr key={ord.id} className="hover:bg-[#F3F7FE]/60">
                        <td className="px-5 py-3.5 align-top">
                          <div className="font-mono font-bold text-[#0B1528]">
                            #{ord.orderCode}
                          </div>
                          <OrderStatusRingBadge status={ord.status} className="mt-1.5" />
                          <div className="mt-1 font-mono text-[10px] text-slate-400">
                            Mã CK: {ord.paymentCode}
                          </div>
                        </td>
                        <td className="max-w-xs px-5 py-3.5 align-top">
                          <div className="font-bold text-[#0B1528] break-words [overflow-wrap:anywhere]">
                            {ord.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {ord.categoryName}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 align-top">
                          {ord.mentorAlias ? (
                            <span className="font-medium text-slate-800">
                              {ord.mentorAlias}
                            </span>
                          ) : (
                            <span className="text-slate-400">Đang tìm người nhận</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right align-top font-mono tabular-nums">
                          <div className="font-bold text-[#0B1528]">
                            {formatVndClient(ord.orderAmount)}
                          </div>
                          <div className="text-[11px] text-emerald-700">
                            Đã giữ: {formatVndClient(ord.escrowLockedAmount)}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 align-top font-mono text-[11px] text-slate-600 tabular-nums">
                          {formatDateTimeVi(ord.deadlineAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right align-top">
                          <div className="flex flex-col items-end gap-1.5">
                            {ord.status === "DRAFT_UNPAID" && (
                              <Link
                                href={`/client/orders/${ord.orderCode}/pay`}
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-amber-700 active:scale-[0.975]"
                              >
                                <AmIcon name="qr-code" cushion="none" size={14} /> Gửi tiền giữ hộ
                              </Link>
                            )}

                            {canWorkspace && (
                              <Link
                                href={`/workspace/${ord.orderCode}`}
                                className="am-btn-navy am-btn-sm text-[11px]"
                              >
                                <AmIcon name="chat-lock" cushion="none" size={14} />
                                <span>Phòng làm việc kín</span>
                                <AmIcon name="arrow-up-right" cushion="none" size={12} />
                              </Link>
                            )}

                            {canBoost && (
                              <>
                                {boostTarget === ord.orderCode ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      min={20000}
                                      step={50000}
                                      value={boostAmount}
                                      onChange={(e) => setBoostAmount(e.target.value)}
                                      className="w-24 rounded-lg border border-[#0B1528]/14 px-2 py-1 font-mono text-[11px]"
                                    />
                                    <button
                                      type="button"
                                      disabled={busyCode === ord.orderCode}
                                      onClick={() => handleBoostOrder(ord.orderCode)}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white active:scale-[0.98]"
                                    >
                                      {busyCode === ord.orderCode && (
                                        <AmIcon name="spinner" cushion="none" size={12} className="animate-spin" />
                                      )}
                                      Tăng thêm
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setBoostTarget(ord.orderCode)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#12489B]/25 bg-[#F3F7FE] px-2.5 py-1 text-[11px] font-semibold text-[#12489B] hover:bg-[#E8F1FE] active:scale-[0.98]"
                                  >
                                    <AmIcon name="trending-up" cushion="none" size={12} /> Tăng tiền trả
                                  </button>
                                )}
                              </>
                            )}

                            {canCancel && (
                              confirmCancelCode === ord.orderCode ? (
                                <div className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px]">
                                  <button
                                    type="button"
                                    disabled={busyCode === ord.orderCode}
                                    onClick={() => handleCancelOrder(ord.orderCode)}
                                    className="cursor-pointer font-bold text-rose-700 hover:underline disabled:opacity-50"
                                  >
                                    Xác nhận hủy
                                  </button>
                                  <span className="text-slate-400">|</span>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelCode(null)}
                                    className="cursor-pointer font-semibold text-slate-600 hover:underline"
                                  >
                                    Giữ lại
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyCode === ord.orderCode}
                                  onClick={() => setConfirmCancelCode(ord.orderCode)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
                                >
                                  {busyCode === ord.orderCode ? (
                                    <AmIcon name="spinner" cushion="none" size={12} className="animate-spin" />
                                  ) : (
                                    <AmIcon name="x-circle" cushion="none" size={12} />
                                  )}
                                  Hủy &amp; hoàn 100%
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="divide-y divide-slate-100 md:hidden">
              {orders.map((ord) => {
                const canCancel = [
                  "DRAFT_UNPAID",
                  "FUNDED_PENDING_APPROVAL",
                  "PUBLISHED_OPEN",
                ].includes(ord.status);
                const canWorkspace = ord.status !== "DRAFT_UNPAID";
                const canBoost = [
                  "FUNDED_PENDING_APPROVAL",
                  "PUBLISHED_OPEN",
                ].includes(ord.status);

                return (
                  <div key={ord.id} className="space-y-3 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0B1528]">
                        #{ord.orderCode}
                      </span>
                      <OrderStatusRingBadge status={ord.status} />
                    </div>
                    <div className="font-bold text-[#0B1528] break-words [overflow-wrap:anywhere]">
                      {ord.title}
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-3 py-2 text-[11px]">
                      <span className="text-slate-600">{ord.categoryName}</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-700">
                        {formatVndClient(ord.orderAmount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ord.status === "DRAFT_UNPAID" && (
                        <Link
                          href={`/client/orders/${ord.orderCode}/pay`}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2.5 font-bold text-white"
                        >
                          <AmIcon name="qr-code" cushion="none" size={14} /> Gửi tiền giữ hộ
                        </Link>
                      )}
                      {canWorkspace && (
                        <Link
                          href={`/workspace/${ord.orderCode}`}
                          className="am-btn-navy flex-1"
                        >
                          <AmIcon name="chat-lock" cushion="none" size={14} />
                          <span>Phòng làm việc</span>
                        </Link>
                      )}
                      {canBoost && (
                        boostTarget === ord.orderCode ? (
                          <div className="flex w-full items-center gap-1.5">
                            <input
                              type="number"
                              min={20000}
                              step={50000}
                              value={boostAmount}
                              onChange={(e) => setBoostAmount(e.target.value)}
                              className="min-h-[44px] flex-1 rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base sm:text-xs"
                            />
                            <button
                              type="button"
                              disabled={busyCode === ord.orderCode}
                              onClick={() => handleBoostOrder(ord.orderCode)}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-700 px-3.5 py-2 font-bold text-white"
                            >
                              Xác nhận
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBoostTarget(ord.orderCode)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#12489B]/25 bg-[#F3F7FE] px-3 py-2.5 font-semibold text-[#12489B]"
                          >
                            <AmIcon name="trending-up" cushion="none" size={14} /> Tăng tiền bài
                          </button>
                        )
                      )}
                      {canCancel && (
                        confirmCancelCode === ord.orderCode ? (
                          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5">
                            <span className="font-semibold text-rose-800">Xác nhận hủy đơn?</span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busyCode === ord.orderCode}
                                onClick={() => handleCancelOrder(ord.orderCode)}
                                className="rounded-lg bg-rose-700 px-3 py-1.5 font-bold text-white"
                              >
                                Hủy ngay
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelCode(null)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
                              >
                                Giữ lại
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyCode === ord.orderCode}
                            onClick={() => setConfirmCancelCode(ord.orderCode)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2.5 font-semibold text-rose-700"
                          >
                            <AmIcon name="x-circle" cushion="none" size={14} /> Hủy bài
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Client Wallet Withdrawal Form */}
      <form
        onSubmit={handleClientWithdraw}
        className="am-portal-bezel"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-[#0B1528]">
          <div className="flex items-center gap-2.5">
            <AmIcon name="banknote" cushion="xs" tone="emerald" size={14} />
            <span>Rút tiền hoàn trả / số dư ví về ngân hàng</span>
          </div>
          <Link
            href="/settings?tab=withdraw"
            className="text-xs font-semibold text-[#12489B] hover:underline"
          >
            Chọn 42 ngân hàng NAPAS &amp; xem trạng thái &rarr;
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="number"
            min={50000}
            required
            value={wdAmount}
            onChange={(e) => setWdAmount(e.target.value)}
            placeholder="Số tiền (VNĐ)"
            className="rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base font-bold sm:text-xs"
          />
          <input
            type="text"
            required
            value={wdBankName}
            onChange={(e) => setWdBankName(e.target.value)}
            placeholder="Ngân hàng (VD: VCB)"
            className="rounded-xl border border-[#0B1528]/14 px-3 py-2 text-base sm:text-xs"
          />
          <input
            type="text"
            required
            value={wdBankAcc}
            onChange={(e) => setWdBankAcc(e.target.value)}
            placeholder="Số tài khoản nhận"
            className="rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base sm:text-xs"
          />
          <input
            type="text"
            required
            value={wdBankHolder}
            onChange={(e) => setWdBankHolder(e.target.value)}
            placeholder="Tên chủ TK (KHÔNG DẤU)"
            className="rounded-xl border border-[#0B1528]/14 px-3 py-2 text-base sm:text-xs"
          />
          <button
            type="submit"
            disabled={wdBusy}
            className="am-btn-navy"
          >
            {wdBusy ? "Đang gửi..." : "Gửi yêu cầu rút"}
          </button>
        </div>
      </form>

      {/* Transaction History */}
      <div className="board-frame">
        <div className="board-toolbar text-sm font-bold text-[#0B1528]">
          Lịch sử thu chi ví ({ledger.length})
        </div>
        {ledger.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Chưa có giao dịch nào phát sinh.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F3F7FE] text-[11px] font-bold text-slate-500">
                  <th className="px-5 py-2.5">Thời gian</th>
                  <th className="px-5 py-2.5">Nội dung giao dịch</th>
                  <th className="px-5 py-2.5">Mã tham chiếu</th>
                  <th className="px-5 py-2.5">Chi tiết</th>
                  <th className="px-5 py-2.5 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((e) => (
                  <tr key={e.id}>
                    <td className="px-5 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTimeVi(e.createdAt)}
                    </td>
                    <td className="px-5 py-2.5 text-[11px] font-semibold text-slate-800">
                      {ENTRY_TYPE_LABELS[e.entryType] ?? e.entryType}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-[11px] text-slate-500">
                      {e.referenceCode || "-"}
                    </td>
                    <td className="px-5 py-2.5 text-[11px] text-slate-600 break-words [overflow-wrap:anywhere]">
                      {e.note || "-"}
                    </td>
                    <td
                      className={`px-5 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        e.direction === "CREDIT"
                          ? "text-emerald-700"
                          : "text-[#0B1528]"
                      }`}
                    >
                      {e.direction === "CREDIT" ? "+" : "-"}
                      {formatVndClient(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalPage>
  );
}
