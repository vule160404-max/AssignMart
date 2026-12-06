"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Wallet,
  Clock,
  ArrowRight,
  RefreshCw,
  Loader2,
  ShieldCheck,
  QrCode,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { formatVndClient, ORDER_STATUS_META, orderProgress } from "./formatters";
import { PortalPage, ProgressRing } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";

interface OrderPayState {
  orderCode: string;
  paymentCode: string;
  title: string;
  status: string;
  orderAmount: number;
  escrowLockedAmount: number;
  receivedAmount: number;
  remainingShortfall: number;
  walletAvailableBalance: number;
}

export function OrderPayClient({ initial }: { initial: OrderPayState }) {
  const router = useRouter();
  const [state, setState] = useState<OrderPayState>(initial);
  const [busy, setBusy] = useState<"wallet" | "refresh" | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const pollOrderStatus = useCallback(async () => {
    try {
      const [orderRes, meRes] = await Promise.all([
        fetch(`/api/orders/${state.orderCode}`, { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      const meData = meRes.ok ? await meRes.json().catch(() => null) : null;
      const liveWalletBalance =
        typeof meData?.user?.availableBalance === "number"
          ? meData.user.availableBalance
          : null;

      if (!orderRes.ok) {
        if (liveWalletBalance !== null) {
          setState((prev) => ({
            ...prev,
            walletAvailableBalance: liveWalletBalance,
          }));
        }
        return;
      }

      const data = await orderRes.json();
      if (data.mode === "workspace" && data.order) {
        const nextShortfall =
          typeof data.paymentIntent?.remainingShortfall === "number"
            ? data.paymentIntent.remainingShortfall
            : Math.max(0, data.order.orderAmount - data.order.escrowLockedAmount);
        const nextReceived =
          typeof data.paymentIntent?.receivedAmount === "number"
            ? data.paymentIntent.receivedAmount
            : 0;
        let transitioned = false;
        setState((prev) => {
          transitioned = prev.status !== data.order.status;
          return {
            ...prev,
            status: data.order.status,
            orderAmount: data.order.orderAmount,
            escrowLockedAmount: data.order.escrowLockedAmount,
            receivedAmount: nextReceived,
            remainingShortfall: nextShortfall,
            walletAvailableBalance:
              liveWalletBalance !== null
                ? liveWalletBalance
                : typeof data.walletAvailableBalance === "number"
                  ? data.walletAvailableBalance
                  : prev.walletAvailableBalance,
          };
        });
        if (transitioned) {
          window.dispatchEvent(new Event("uniescrow:wallet-sync"));
          router.refresh();
        }
      }
    } catch {
      // Ignore silent polling errors
    }
  }, [state.orderCode, router]);

  useEffect(() => {
    const onWalletSync = () => {
      void pollOrderStatus();
    };
    window.addEventListener("uniescrow:wallet-sync", onWalletSync);
    return () =>
      window.removeEventListener("uniescrow:wallet-sync", onWalletSync);
  }, [pollOrderStatus]);

  async function handleRefreshBalance() {
    setBusy("refresh");
    try {
      await pollOrderStatus();
    } finally {
      setBusy(null);
    }
  }

  async function handlePayWithWallet() {
    setFeedback(null);
    setBusy("wallet");
    try {
      const res = await fetch(`/api/orders/${state.orderCode}/fund`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text:
            data.error ||
            "Số dư ví không đủ để khóa cọc. Vui lòng nạp thêm tiền vào ví.",
        });
        await pollOrderStatus();
        return;
      }
      setFeedback({
        type: "ok",
        text: "Đã khóa đủ 100% tiền cọc từ số dư Ví! Bài đang chờ Sàn duyệt để đăng lên Sảnh đơn.",
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      await pollOrderStatus();
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const isFunded = state.status !== "DRAFT_UNPAID";
  const statusMeta = ORDER_STATUS_META[state.status] ?? {
    label: state.status,
    className: "border-slate-200 bg-slate-100 text-slate-800",
  };
  const orderNeededTotal = Math.max(
    0,
    state.orderAmount - state.escrowLockedAmount
  );
  const hasEnoughWalletToFund =
    state.walletAvailableBalance >= orderNeededTotal && orderNeededTotal > 0;
  const walletMissingVnd = Math.max(
    0,
    orderNeededTotal - state.walletAvailableBalance
  );

  return (
    <PortalPage
      className="space-y-5"
      hero={{
        crumbs: [
          { label: "Khu của khách", href: "/client" },
          { label: `Khóa cọc đơn #${state.orderCode}` },
        ],
        eyebrow: isFunded
          ? "Sàn đã khóa đủ 100% tiền cọc"
          : "Trạng thái: Chờ cọc · Thanh toán 100% từ Số dư Ví",
        title: isFunded ? "Đã khóa cọc" : "Bài đang ở trạng thái",
        accent: isFunded ? "an toàn tại sàn." : "Chờ cọc tiền đăng bài.",
        description: state.title,
        actions: (
          <div className="text-right">
            <span className="board-status">
              <ProgressRing {...orderProgress(state.status)} />
              <span>{statusMeta.label}</span>
            </span>
            <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
              {formatVndClient(state.orderAmount)}
            </div>
          </div>
        ),
      }}
    >
      {/* Explicit "Chờ cọc" / Insufficient Wallet Warning Banner */}
      {!isFunded && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 ${
            hasEnoughWalletToFund
              ? "border-emerald-200 bg-emerald-50/85 text-emerald-950"
              : "border-amber-300 bg-amber-50/90 text-amber-950"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  hasEnoughWalletToFund
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-500 text-white"
                }`}
              >
                {hasEnoughWalletToFund ? (
                  <Wallet className="h-4.5 w-4.5" />
                ) : (
                  <AlertTriangle className="h-4.5 w-4.5" />
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                      hasEnoughWalletToFund
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-amber-200/80 text-amber-950"
                    }`}
                  >
                    {hasEnoughWalletToFund
                      ? "Trạng thái: Chờ cọc · Đủ số dư"
                      : "Số dư ví không đủ · Trạng thái: Chờ cọc"}
                  </span>
                  <span className="font-mono text-xs font-bold">
                    #{state.orderCode}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">
                  {hasEnoughWalletToFund ? (
                    <>
                      Ví của bạn hiện có{" "}
                      <strong className="font-mono tabular-nums">
                        {formatVndClient(state.walletAvailableBalance)}
                      </strong>{" "}
                      — đã đủ 100% cọc tiền đăng bài! Bấm{" "}
                      <strong>Khóa cọc ngay bằng Số dư Ví</strong> để gửi bài đi duyệt.
                    </>
                  ) : (
                    <>
                      <strong>Số dư ví không đủ, vui lòng nạp thêm vào ví.</strong>{" "}
                      Mọi giao dịch đăng bài và nhận bài trên AssignMart chỉ trừ trực tiếp từ{" "}
                      <strong>Ví cá nhân</strong> (không chuyển khoản lẻ theo đơn). Ví hiện có{" "}
                      <strong className="font-mono tabular-nums">
                        {formatVndClient(state.walletAvailableBalance)}
                      </strong>
                      , còn thiếu{" "}
                      <strong className="font-mono tabular-nums">
                        {formatVndClient(walletMissingVnd)}
                      </strong>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            <Link
              href="/client"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/90 bg-white px-3.5 py-2 text-xs font-bold text-[#06162D] transition-colors hover:bg-amber-100/60"
            >
              Để sau · Xem ở Đơn tôi đăng
            </Link>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.type === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {isFunded ? (
        <div className="am-success-card rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-[#EEF5FF] p-6 shadow-[0_18px_40px_-20px_rgba(5,150,105,0.28)]">
          <div className="flex items-start gap-4">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <span
                aria-hidden="true"
                className="am-success-halo pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400/70 bg-emerald-400/15"
              />
              <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.65)]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-emerald-950">
                Sàn đã nhận đủ 100% tiền giữ hộ!
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-emerald-900">
                Số tiền{" "}
                <strong className="font-mono tabular-nums">
                  {formatVndClient(state.orderAmount)}
                </strong>{" "}
                đang được sàn giữ an toàn. Người làm bài chỉ nhận được tiền sau khi hoàn thành và bạn bấm Đồng ý nhận bài.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  href={`/workspace/${state.orderCode}`}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] active:translate-y-px"
                >
                  Vào phòng làm việc kín{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/client"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800 transition-transform duration-150 hover:bg-emerald-50 active:scale-[0.98]"
                >
                  Về danh sách bài của bạn
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Wallet-Only Escrow Summary */}
          <div className="v4-double-bezel-window space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#06162D]">
                <Lock className="h-4 w-4 text-[#2447E5]" />
                <span>Phiếu khóa cọc từ Ví AssignMart</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                <Clock className="h-3 w-3" />
                Chờ cọc
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Đề tài bài đăng</div>
                <div className="mt-0.5 text-sm font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
                  {state.title}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F3F7FE] p-3">
                  <div className="text-[10.5px] text-slate-500">Mã đơn hàng</div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-[#06162D]">
                    #{state.orderCode}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F3F7FE] p-3">
                  <div className="text-[10.5px] text-slate-500">
                    Số tiền cọc giữ hộ (100%)
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#2447E5]">
                    {formatVndClient(orderNeededTotal)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 text-xs leading-relaxed text-slate-600 space-y-2">
              <div className="font-bold text-[#06162D]">
                Cơ chế Ví duy nhất trên AssignMart:
              </div>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Bạn <strong>chỉ cần nạp tiền vào Ví cá nhân</strong> — không cần chuyển khoản lẻ từng đơn hàng.
                </li>
                <li>
                  Số tiền khóa cọc được sàn giữ hộ an toàn, chỉ trả cho CTV khi bạn đồng ý nhận bài.
                </li>
                <li>
                  Nếu hủy đơn trước khi có người nhận làm, <strong>hoàn ngay 100%</strong> về số dư Ví khả dụng.
                </li>
              </ul>
            </div>
          </div>

          {/* Right: Wallet Action Card */}
          <div className="space-y-4 lg:col-span-5">
            <div className="v4-double-bezel-window">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                  <Wallet className="h-4 w-4 text-emerald-700" />
                  <span>Khóa cọc từ Số dư Ví</span>
                </div>
                <button
                  type="button"
                  disabled={busy === "refresh"}
                  onClick={handleRefreshBalance}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  title="Cập nhật số dư ví"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${busy === "refresh" ? "animate-spin" : ""}`}
                  />
                  <span>Cập nhật</span>
                </button>
              </div>

              <div className="mt-3 space-y-2 rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-600">Tiền hiện có trong ví:</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      hasEnoughWalletToFund ? "text-emerald-700" : "text-amber-800"
                    }`}
                  >
                    {formatVndClient(state.walletAvailableBalance)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-200/80 pt-2">
                  <span className="text-slate-600">Tổng tiền cọc đăng bài:</span>
                  <span className="font-mono font-extrabold tabular-nums text-[#06162D]">
                    {formatVndClient(orderNeededTotal)}
                  </span>
                </div>
                {!hasEnoughWalletToFund && (
                  <div className="flex items-baseline justify-between border-t border-amber-200/80 pt-2 text-amber-900">
                    <span className="font-semibold">Còn thiếu trong ví:</span>
                    <span className="font-mono font-extrabold tabular-nums">
                      {formatVndClient(walletMissingVnd)}
                    </span>
                  </div>
                )}
              </div>

              {hasEnoughWalletToFund ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handlePayWithWallet}
                  className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 border border-emerald-600 shadow-[0_3px_0_#047857] px-4 py-3 text-xs font-bold text-white transition-transform duration-150 hover:bg-emerald-700 hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 active:translate-y-px"
                >
                  {busy === "wallet" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  {busy === "wallet"
                    ? "Đang khóa cọc từ ví..."
                    : "Khóa cọc ngay bằng Số dư Ví"}
                </button>
              ) : (
                <div className="mt-4 space-y-2.5">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] font-semibold text-amber-950">
                    Số dư ví không đủ — vui lòng nạp thêm tối thiểu{" "}
                    <span className="font-mono font-extrabold">
                      {formatVndClient(walletMissingVnd)}
                    </span>{" "}
                    vào ví.
                  </div>
                  <button
                    type="button"
                    onClick={() => openSettingsModal("topup")}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-600 border border-amber-600 shadow-[0_3px_0_#B45309] px-4 py-3 text-xs font-bold text-white transition-transform duration-150 hover:bg-amber-700 hover:-translate-y-px active:scale-[0.98] active:translate-y-px"
                  >
                    <QrCode className="h-4 w-4" />
                    Nạp tiền vào ví ngay
                  </button>
                  <p className="text-center text-[11px] leading-relaxed text-slate-500">
                    Ngay khi tiền vào ví, màn hình này sẽ tự cập nhật để bạn bấm khóa cọc 1 chạm.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PortalPage>
  );
}
