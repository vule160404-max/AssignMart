"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Lock,
  PlusCircle,
  QrCode,
  TrendingUp,
  XCircle,
  MessageSquareLock,
  ArrowUpRight,
  RefreshCw,
  Loader2,
  Banknote,
  Settings,
  Pencil,
  X,
  Clock,
  ShieldCheck,
} from "lucide-react";
import {
  ENTRY_TYPE_LABELS,
  formatDateTimeVi,
  formatVndClient,
  ORDER_STATUS_META,
  orderProgress,
} from "./formatters";
import { IconCushion, PortalPage, ProgressRing } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";
import { computeClientTierProgress } from "@/lib/member-tiers";
import type { UserBankAccountDto } from "@/lib/auth";

export interface ClientOrderRow {
  id: string;
  orderCode: string;
  paymentCode: string;
  title: string;
  publicSummary?: string;
  privateInstructions?: string;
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
  memberBadgeLabel,
  totalClientSpentVnd = 0,
  initialWallet,
  initialOrders,
  initialLedger,
  bankAccounts = [],
  hasWithdrawalPin = false,
}: {
  publicCode: string;
  memberBadgeLabel?: string;
  totalClientSpentVnd?: number;
  initialWallet: WalletSummaryProps;
  initialOrders: ClientOrderRow[];
  initialLedger: LedgerRow[];
  bankAccounts?: UserBankAccountDto[];
  hasWithdrawalPin?: boolean;
}) {
  const tierProgress = computeClientTierProgress(totalClientSpentVnd);
  const resolvedBadge = memberBadgeLabel || tierProgress.current.badgeVi;
  const router = useRouter();
  const [wallet, setWallet] = useState(initialWallet);
  const [orders, setOrders] = useState(initialOrders);
  const [ledger, setLedger] = useState(initialLedger);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [boostTarget, setBoostTarget] = useState<string | null>(null);
  const [boostAmount, setBoostAmount] = useState("100000");
  const [editingOrder, setEditingOrder] = useState<{
    orderCode: string;
    title: string;
    publicSummary: string;
    privateInstructions: string;
    deadlineAt: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    showTopupCta?: boolean;
  } | null>(null);

  const refreshData = useCallback(async (broadcast = true) => {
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
    if (broadcast) {
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    }
    router.refresh();
  }, [router]);

  useEffect(() => {
    const onWalletSync = () => {
      void refreshData(false);
    };
    window.addEventListener("uniescrow:wallet-sync", onWalletSync);
    return () =>
      window.removeEventListener("uniescrow:wallet-sync", onWalletSync);
  }, [refreshData]);

  async function handleFundFromWallet(orderCode: string) {
    setFeedback(null);
    setBusyCode(`fund-${orderCode}`);
    try {
      const res = await fetch(`/api/orders/${orderCode}/fund`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text:
            data.error ||
            "Số dư ví chưa đủ để khóa cọc. Vui lòng nạp thêm vào ví hoặc quét VietQR.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Đã khóa đủ 100% tiền cọc từ ví cho bài #${orderCode}! Đơn đã chuyển sang Chờ sàn duyệt đăng.`,
      });
      await refreshData(true);
    } finally {
      setBusyCode(null);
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
    if (wallet.availableBalance < amt) {
      setFeedback({
        type: "err",
        text: `Số dư ví không đủ để tăng thêm ${formatVndClient(amt)} (Ví hiện có ${formatVndClient(wallet.availableBalance)}, còn thiếu ${formatVndClient(amt - wallet.availableBalance)}). Vui lòng nạp thêm tiền vào ví.`,
        showTopupCta: true,
      });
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

  function openEditModal(ord: ClientOrderRow) {
    const dt = new Date(ord.deadlineAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    const localDt = Number.isNaN(dt.getTime())
      ? ""
      : `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    setEditingOrder({
      orderCode: ord.orderCode,
      title: ord.title,
      publicSummary: ord.publicSummary ?? "",
      privateInstructions: ord.privateInstructions ?? "",
      deadlineAt: localDt,
    });
    setFeedback(null);
  }

  async function handleSaveEditOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOrder) return;
    setFeedback(null);
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/orders/${editingOrder.orderCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editingOrder.title,
          publicSummary: editingOrder.publicSummary,
          privateInstructions: editingOrder.privateInstructions,
          deadlineAt: editingOrder.deadlineAt
            ? new Date(editingOrder.deadlineAt).toISOString()
            : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể cập nhật nội dung đề bài.",
        });
        return;
      }
      setEditingOrder(null);
      setFeedback({
        type: "ok",
        text: `Đã cập nhật nội dung đề bài #${editingOrder.orderCode}.`,
      });
      await refreshData();
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Khu của khách" }],
        eyebrow: `${resolvedBadge} · #${publicCode}`,
        title: "Đơn đã đăng &",
        accent: "số dư ví.",
        description:
          "Tiền đơn được giữ đến khi bạn xác nhận nhận bài. Hủy trước khi có người nhận được hoàn 100% về ví.",
        actions: (
          <>
            <Link href="/client/sanh-don" className="v4-btn-outline v4-btn-sm">
              <TrendingUp className="h-3.5 w-3.5" /> Khám phá Sảnh đơn
            </Link>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="v4-btn-outline v4-btn-sm"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </button>
            <Link
              href="/#kiem-tra-dao-van"
              className="v4-btn-outline v4-btn-sm"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Check Đạo văn &amp; PDF
            </Link>
            <button
              type="button"
              onClick={() => openSettingsModal("topup")}
              className="v4-btn-outline v4-btn-sm cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" /> Nạp ví
            </button>
            <button
              type="button"
              onClick={() => openSettingsModal("withdraw")}
              className="v4-btn-outline v4-btn-sm cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" /> Cài đặt &amp; Rút tiền
            </button>
            <Link href="/client/orders/new" className="v4-btn-solid">
              <PlusCircle className="h-4 w-4" /> Đăng bài mới
            </Link>
          </>
        ),
      }}
    >
      {/* Client Loyalty Tier & Cashback Banner */}
      <div className="mb-5 rounded-2xl border border-[#DCE5FA] bg-gradient-to-r from-[#F4F7FF] via-white to-[#EEF4FF] p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#2447E5] px-2.5 py-0.5 font-bold text-white">
                {tierProgress.current.badgeVi}
              </span>
              <span className="font-semibold text-[#06162D]">
                Chi tiêu tích lũy đã hoàn tất:{" "}
                <strong className="font-mono text-[#1D4ED8]">
                  {formatVndClient(totalClientSpentVnd)}
                </strong>
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {tierProgress.current.perkSummaryVi}
            </p>
          </div>
          <div className="w-full sm:w-72 space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
              <span>
                {tierProgress.next
                  ? `Tiến trình lên ${tierProgress.next.badgeVi}`
                  : "Đã đạt cấp VIP cao nhất"}
              </span>
              <span className="font-mono text-[#1D4ED8]">
                {tierProgress.progressPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3ECFA]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2447E5] to-[#4F6FF6]"
                style={{ width: `${Math.max(6, tierProgress.progressPct)}%` }}
              />
            </div>
            {tierProgress.next && (
              <div className="text-[10.5px] text-slate-500">
                Còn thiếu{" "}
                <strong className="font-mono text-[#06162D]">
                  {formatVndClient(tierProgress.remainingToNextVnd)}
                </strong>{" "}
                để mở khóa hoàn tiền +{tierProgress.next.cashbackBps / 100}%/đơn
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Wallet Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="subpage-card subpage-card-featured">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tiền trong ví dùng được</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
            {formatVndClient(wallet.availableBalance)}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openSettingsModal("topup")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DCE5FA] bg-[#F3F7FE] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#E5EEFD]"
            >
              <QrCode className="h-3 w-3" />
              <span>Nạp ví</span>
            </button>
            <button
              type="button"
              onClick={() => openSettingsModal("withdraw")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <Wallet className="h-3 w-3" />
              <span>Rút tiền</span>
            </button>
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tiền sàn đang giữ hộ</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
              <Lock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
            {formatVndClient(wallet.lockedClientEscrow)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Chỉ trả cho người làm khi bạn đồng ý nhận bài
          </div>
        </div>

        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">
            Tiền cọc cam kết
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-700">
            {formatVndClient(wallet.lockedMentorBond)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Dành riêng cho Cộng tác viên đã xét duyệt hướng dẫn chi tiết
          </div>
        </div>

        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">
            Khoản đang chờ xử lý
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-slate-700">
            {formatVndClient(wallet.pendingClearance)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Các giao dịch đang trong thời gian chờ kiểm tra
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.showTopupCta && (
            <button
              type="button"
              onClick={() => openSettingsModal("topup")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700"
            >
              <QrCode className="h-3.5 w-3.5" /> Nạp tiền vào ví ngay
            </button>
          )}
        </div>
      )}

      {/* Awaiting Deposit ("Chờ cọc") Summary Callout */}
      {(() => {
        const awaitingDepositOrders = orders.filter(
          (o) => o.status === "DRAFT_UNPAID"
        );
        if (awaitingDepositOrders.length === 0) return null;
        const firstWaiting = awaitingDepositOrders[0];
        return (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Clock className="h-4.5 w-4.5" />
                </div>
                <div className="space-y-1">
                  <div className="font-extrabold text-amber-950">
                    Bạn đang có {awaitingDepositOrders.length} bài ở trạng thái Chờ cọc
                  </div>
                  <p className="leading-relaxed text-amber-900">
                    Các bài Chờ cọc chưa được đăng lên Sảnh đơn vì <strong>số dư ví chưa đủ</strong> để khóa cọc tiền đăng bài. AssignMart chỉ trừ tiền trực tiếp từ <strong>Ví cá nhân</strong> — vui lòng nạp tiền vào ví rồi bấm <strong>Khóa cọc từ ví ngay</strong>.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSettingsModal("topup")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Nạp tiền vào ví ngay
                </button>
                <Link
                  href={`/client/orders/${firstWaiting.orderCode}/pay`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100"
                >
                  Xem đơn #{firstWaiting.orderCode}
                </Link>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Orders List */}
      <div className="board-frame">
        <div className="board-toolbar">
          <h2 className="text-base font-bold text-[#06162D]">
            Danh sách bài đã đăng ({orders.length})
          </h2>
          <span className="rounded-full bg-[#F3F7FE] px-3 py-1 text-xs font-medium text-slate-600">
            Ẩn danh 2 chiều • Bảo vệ hai bên
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Bạn chưa đăng bài nào. Bấm{" "}
            <Link href="/client/orders/new" className="font-bold text-[#2447E5] underline">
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
                    const meta = ORDER_STATUS_META[ord.status] ?? {
                      label: ord.status,
                      className: "border-slate-200 bg-slate-100 text-slate-700",
                    };
                    const canCancel = [
                      "DRAFT_UNPAID",
                      "FUNDED_PENDING_APPROVAL",
                      "PUBLISHED_OPEN",
                    ].includes(ord.status);
                    const canBoost = [
                      "FUNDED_PENDING_APPROVAL",
                      "PUBLISHED_OPEN",
                    ].includes(ord.status);
                    const canWorkspace =
                      ord.status !== "DRAFT_UNPAID" && ord.status !== "SETTLED";
                    const isSettled = ord.status === "SETTLED";
                    const isAwaitingDeposit = ord.status === "DRAFT_UNPAID";
                    const missingInWallet = Math.max(
                      0,
                      ord.orderAmount - wallet.availableBalance
                    );
                    const walletCanFundNow =
                      isAwaitingDeposit &&
                      wallet.availableBalance >= ord.orderAmount &&
                      ord.orderAmount > 0;

                    return (
                      <tr
                        key={ord.id}
                        className={
                          isAwaitingDeposit
                            ? "bg-amber-50/45 hover:bg-amber-50/75"
                            : "hover:bg-[#F3F7FE]/60"
                        }
                      >
                        <td className="px-5 py-3.5 align-top">
                          <div className="font-mono font-bold text-[#06162D]">
                            #{ord.orderCode}
                          </div>
                          {isAwaitingDeposit ? (
                            <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                              <Clock className="h-3 w-3 text-amber-700" />
                              <span>Chờ cọc</span>
                            </span>
                          ) : (
                            <span className="board-status mt-1.5">
                              <ProgressRing {...orderProgress(ord.status)} />
                              <span>{meta.label}</span>
                            </span>
                          )}
                        </td>
                        <td className="max-w-xs px-5 py-3.5 align-top">
                          <div className="font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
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
                          ) : isAwaitingDeposit ? (
                            <span className="font-semibold text-amber-800">
                              Chưa mở sảnh (Chờ cọc)
                            </span>
                          ) : (
                            <span className="text-slate-400">Đang tìm người nhận</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right align-top font-mono tabular-nums">
                          <div className="font-bold text-[#06162D]">
                            {formatVndClient(ord.orderAmount)}
                          </div>
                          {isAwaitingDeposit ? (
                            walletCanFundNow ? (
                              <div className="text-[11px] font-semibold text-emerald-700">
                                Ví đủ tiền — Bấm cọc ngay
                              </div>
                            ) : (
                              <div className="text-[11px] font-semibold text-amber-800">
                                Chờ cọc · Thiếu {formatVndClient(missingInWallet)}
                              </div>
                            )
                          ) : (
                            <div className="text-[11px] text-emerald-700">
                              Đã giữ: {formatVndClient(ord.escrowLockedAmount)}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 align-top font-mono text-[11px] text-slate-600 tabular-nums">
                          {formatDateTimeVi(ord.deadlineAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right align-top">
                          <div className="flex flex-col items-end gap-1.5">
                            {isAwaitingDeposit && walletCanFundNow ? (
                              <button
                                type="button"
                                disabled={busyCode === `fund-${ord.orderCode}`}
                                onClick={() => handleFundFromWallet(ord.orderCode)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-transform duration-150 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                              >
                                {busyCode === `fund-${ord.orderCode}` ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                )}
                                Khóa cọc từ ví ngay
                              </button>
                            ) : isAwaitingDeposit ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openSettingsModal("topup")}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-amber-700 active:scale-[0.98]"
                                >
                                  <QrCode className="h-3.5 w-3.5" /> Nạp ví để cọc
                                </button>
                                <Link
                                  href={`/client/orders/${ord.orderCode}/pay`}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-50"
                                >
                                  Chi tiết cọc
                                </Link>
                              </>
                            ) : null}

                            {canWorkspace && (
                              <Link
                                href={`/workspace/${ord.orderCode}`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] active:translate-y-px"
                              >
                                <MessageSquareLock className="h-3.5 w-3.5" />
                                Phòng làm việc
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            )}

                            {isSettled && (
                              <Link
                                href={`/theo-doi-don?settled=${encodeURIComponent(ord.orderCode)}`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
                              >
                                Xem &amp; tải tệp (7 ngày)
                                <ArrowUpRight className="h-3 w-3" />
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
                                      className="w-24 rounded-lg border border-[#DCE5FA] px-2 py-1 font-mono text-[11px]"
                                    />
                                    <button
                                      type="button"
                                      disabled={busyCode === ord.orderCode}
                                      onClick={() => handleBoostOrder(ord.orderCode)}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white active:scale-[0.98]"
                                    >
                                      {busyCode === ord.orderCode && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      Tăng thêm
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setBoostTarget(ord.orderCode)}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#2447E5] hover:bg-indigo-100 active:scale-[0.98]"
                                  >
                                    <TrendingUp className="h-3 w-3" /> Tăng tiền trả
                                  </button>
                                )}
                              </>
                            )}

                            {canCancel && !ord.mentorAlias && (
                              <button
                                type="button"
                                onClick={() => openEditModal(ord)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#E5EEFD] active:scale-[0.98]"
                              >
                                <Pencil className="h-3 w-3" /> Sửa đề bài
                              </button>
                            )}

                            {canCancel && (
                              <button
                                type="button"
                                disabled={busyCode === ord.orderCode}
                                onClick={() => handleCancelOrder(ord.orderCode)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
                              >
                                {busyCode === ord.orderCode ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <XCircle className="h-3 w-3" />
                                )}
                                Hủy &amp; hoàn 100%
                              </button>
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
                const meta = ORDER_STATUS_META[ord.status] ?? {
                  label: ord.status,
                  className: "border-slate-200 bg-slate-100 text-slate-700",
                };
                const canCancel = [
                  "DRAFT_UNPAID",
                  "FUNDED_PENDING_APPROVAL",
                  "PUBLISHED_OPEN",
                ].includes(ord.status);
                const canWorkspace =
                  ord.status !== "DRAFT_UNPAID" && ord.status !== "SETTLED";
                const isSettled = ord.status === "SETTLED";
                const isAwaitingDeposit = ord.status === "DRAFT_UNPAID";
                const missingInWallet = Math.max(
                  0,
                  ord.orderAmount - wallet.availableBalance
                );
                const walletCanFundNow =
                  isAwaitingDeposit &&
                  wallet.availableBalance >= ord.orderAmount &&
                  ord.orderAmount > 0;

                return (
                  <div
                    key={ord.id}
                    className={`space-y-3 p-4 text-xs ${
                      isAwaitingDeposit ? "bg-amber-50/45" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#06162D]">
                        #{ord.orderCode}
                      </span>
                      {isAwaitingDeposit ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                          <Clock className="h-3 w-3 text-amber-700" />
                          <span>Chờ cọc</span>
                        </span>
                      ) : (
                        <span className="board-status">
                          <ProgressRing {...orderProgress(ord.status)} />
                          <span>{meta.label}</span>
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
                      {ord.title}
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-3 py-2 text-[11px]">
                      <span className="text-slate-600">{ord.categoryName}</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-700">
                        {formatVndClient(ord.orderAmount)}
                      </span>
                    </div>
                    {isAwaitingDeposit && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                        {walletCanFundNow ? (
                          <span>
                            Ví của bạn đã đủ{" "}
                            <strong className="font-mono">
                              {formatVndClient(wallet.availableBalance)}
                            </strong>{" "}
                            — bấm <strong>Khóa cọc từ ví ngay</strong> để sàn duyệt đăng.
                          </span>
                        ) : (
                          <span>
                            Chưa mở sảnh vì ví còn thiếu{" "}
                            <strong className="font-mono">
                              {formatVndClient(missingInWallet)}
                            </strong>{" "}
                            để cọc tiền đăng bài.
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {isAwaitingDeposit && walletCanFundNow ? (
                        <button
                          type="button"
                          disabled={busyCode === `fund-${ord.orderCode}`}
                          onClick={() => handleFundFromWallet(ord.orderCode)}
                          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 font-bold text-white"
                        >
                          {busyCode === `fund-${ord.orderCode}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          Khóa cọc từ ví ngay
                        </button>
                      ) : isAwaitingDeposit ? (
                        <button
                          type="button"
                          onClick={() => openSettingsModal("topup")}
                          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-amber-600 py-2.5 font-bold text-white"
                        >
                          <QrCode className="h-3.5 w-3.5" /> Nạp ví để cọc
                        </button>
                      ) : null}
                      {canWorkspace && (
                        <Link
                          href={`/workspace/${ord.orderCode}`}
                          className="v4-btn-solid v4-btn-sm flex-1"
                        >
                          <MessageSquareLock className="h-3.5 w-3.5" />
                          Phòng làm việc
                        </Link>
                      )}
                      {isSettled && (
                        <Link
                          href={`/theo-doi-don?settled=${encodeURIComponent(ord.orderCode)}`}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-800"
                        >
                          Xem &amp; tải tệp (7 ngày)
                        </Link>
                      )}
                      {canCancel && !ord.mentorAlias && (
                        <button
                          type="button"
                          onClick={() => openEditModal(ord)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] px-3 py-2.5 font-semibold text-[#1D4ED8]"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Sửa đề
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          disabled={busyCode === ord.orderCode}
                          onClick={() => handleCancelOrder(ord.orderCode)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2.5 font-semibold text-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Hủy bài
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Edit Open Order Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#06162D]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEditOrder}
            className="w-full max-w-xl space-y-4 rounded-[22px] border border-[#DCE5FA] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#06162D]">
                  Sửa nội dung đề bài #{editingOrder.orderCode}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Cập nhật yêu cầu trước khi có Cộng tác viên nhận làm.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Đóng"
                className="cursor-pointer rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#06162D]">
                  Tiêu đề bài cần hỗ trợ
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={240}
                  value={editingOrder.title}
                  onChange={(e) =>
                    setEditingOrder((p) => (p ? { ...p, title: e.target.value } : p))
                  }
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#06162D]">
                  Mô tả công khai trên bảng tin
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={editingOrder.publicSummary}
                  onChange={(e) =>
                    setEditingOrder((p) =>
                      p ? { ...p, publicSummary: e.target.value } : p
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#06162D]">
                  Yêu cầu chi tiết riêng tư
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={editingOrder.privateInstructions}
                  onChange={(e) =>
                    setEditingOrder((p) =>
                      p ? { ...p, privateInstructions: e.target.value } : p
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#06162D]">
                  Thời hạn cần nhận bài
                </label>
                <input
                  type="datetime-local"
                  required
                  value={editingOrder.deadlineAt}
                  onChange={(e) =>
                    setEditingOrder((p) =>
                      p ? { ...p, deadlineAt: e.target.value } : p
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="v4-btn-outline v4-btn-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="v4-btn-solid v4-btn-sm disabled:opacity-50"
              >
                {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{savingEdit ? "Đang lưu..." : "Lưu thay đổi"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transaction History */}
      <div className="board-frame">
        <div className="board-toolbar text-sm font-bold text-[#06162D]">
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
                      {e.referenceCode || "—"}
                    </td>
                    <td className="px-5 py-2.5 text-[11px] text-slate-600 break-words [overflow-wrap:anywhere]">
                      {e.note || "—"}
                    </td>
                    <td
                      className={`px-5 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        e.direction === "CREDIT"
                          ? "text-emerald-700"
                          : "text-[#06162D]"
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
