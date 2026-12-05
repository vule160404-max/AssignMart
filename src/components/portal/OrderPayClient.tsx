"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Wallet,
  Zap,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { VietQrBox } from "./VietQrBox";
import { formatVndClient, ORDER_STATUS_META, orderProgress } from "./formatters";
import { PortalPage, ProgressRing } from "./PortalHero";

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
  const [simAmount, setSimAmount] = useState(
    String(initial.remainingShortfall || initial.orderAmount)
  );
  const [simOpen, setSimOpen] = useState(true);
  const [busy, setBusy] = useState<"wallet" | "webhook" | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const pollOrderStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${state.orderCode}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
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
        let shortfallChanged = false;
        setState((prev) => {
          transitioned = prev.status !== data.order.status;
          shortfallChanged = prev.remainingShortfall !== nextShortfall;
          return {
            ...prev,
            status: data.order.status,
            orderAmount: data.order.orderAmount,
            escrowLockedAmount: data.order.escrowLockedAmount,
            receivedAmount: nextReceived,
            remainingShortfall: nextShortfall,
            walletAvailableBalance:
              typeof data.walletAvailableBalance === "number"
                ? data.walletAvailableBalance
                : prev.walletAvailableBalance,
          };
        });
        if (shortfallChanged) {
          setSimAmount(String(nextShortfall));
        }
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
    if (state.status !== "DRAFT_UNPAID") return;
    const timer = setInterval(pollOrderStatus, 2000);
    return () => clearInterval(timer);
  }, [state.status, pollOrderStatus]);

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
          text: data.error || "Thanh toán bằng số dư ví thất bại.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: "Đã gửi đủ 100% tiền từ ví của bạn nhờ sàn giữ hộ! Bài đang chờ sàn duyệt để đăng lên bảng tin.",
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      await pollOrderStatus();
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleSimulateWebhook() {
    setFeedback(null);
    const amount = Number(simAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ type: "err", text: "Số tiền nhập vào phải lớn hơn 0." });
      return;
    }
    setBusy("webhook");
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentCode: state.paymentCode,
          amount,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể giả lập báo nhận tiền.",
        });
        return;
      }

      if (data.status === "MATCHED" || data.status === "OVERPAID") {
        setFeedback({
          type: "ok",
          text:
            data.status === "OVERPAID"
              ? "Ngân hàng đã báo nhận đủ tiền (phần tiền chuyển dư đã tự động cất vào ví của bạn)!"
              : `Ngân hàng đã tự động nhận khớp mã ${state.paymentCode} và giữ hộ đủ 100% tiền bài!`,
        });
      } else if (data.status === "UNDERPAID") {
        setFeedback({
          type: "warn",
          text: `Đã nhận ${formatVndClient(amount)} vào ví (chuyển thiếu). Bạn cần chuyển thêm ${formatVndClient(data.remainingShortfall)} để đủ 100% tiền bài.`,
        });
      }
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
  const paidTowardOrder = Math.max(
    0,
    state.orderAmount - state.remainingShortfall
  );
  const progressPct =
    state.orderAmount > 0
      ? Math.min(100, Math.round((paidTowardOrder / state.orderAmount) * 100))
      : 0;

  return (
    <PortalPage
      className="space-y-5"
      hero={{
        crumbs: [
          { label: "Khu của khách", href: "/client" },
          { label: `Gửi tiền giữ hộ #${state.orderCode}` },
        ],
        eyebrow: isFunded
          ? "Sàn đã nhận đủ tiền"
          : "Đang tự động chờ ngân hàng báo tiền vào...",
        title: "Gửi tiền nhờ sàn",
        accent: "giữ hộ an toàn.",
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
      {/* Partial-Payment Progress Bar */}
      {!isFunded && (paidTowardOrder > 0 || state.receivedAmount > 0) && (
        <div className="v4-double-bezel-window">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#06162D]">
              Tiến độ gửi tiền từng phần
            </span>
            <span className="font-mono font-bold tabular-nums text-[#2447E5]">
              Bạn đã chuyển {formatVndClient(paidTowardOrder)} / Tổng{" "}
              {formatVndClient(state.orderAmount)} ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#2447E5] transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-amber-800">
            Còn thiếu{" "}
            <span className="font-mono tabular-nums">
              {formatVndClient(state.remainingShortfall)}
            </span>{" "}
            nữa là đủ 100% tiền giữ hộ.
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
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-700" />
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
          <div className="lg:col-span-7">
            <VietQrBox
              orderCode={state.orderCode}
              paymentCode={state.paymentCode}
              amount={state.remainingShortfall || state.orderAmount}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            {/* Pay with Wallet */}
            <div className="v4-double-bezel-window">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                  <Wallet className="h-4 w-4 text-emerald-700" />
                  <span>Trả nhanh từ số dư ví</span>
                </div>
                <button
                  type="button"
                  onClick={pollOrderStatus}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  title="Kiểm tra trạng thái thanh toán"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 space-y-2 rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-600">Tiền hiện có trong ví:</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-700">
                    {formatVndClient(state.walletAvailableBalance)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-200/80 pt-2">
                  <span className="text-slate-600">Tổng tiền cần giữ hộ:</span>
                  <span className="font-mono font-extrabold tabular-nums text-[#06162D]">
                    {formatVndClient(state.orderAmount)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy !== null}
                onClick={handlePayWithWallet}
                className="mt-3.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-3 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 active:translate-y-px"
              >
                {busy === "wallet" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {busy === "wallet"
                  ? "Đang gửi tiền giữ hộ..."
                  : "Thanh toán bằng Số dư Ví"}
              </button>
            </div>

            {/* Collapsible Demo Helper Drawer */}
            <div className="overflow-hidden rounded-2xl border border-amber-200/90 bg-amber-50/70">
              <button
                type="button"
                onClick={() => setSimOpen((p) => !p)}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100/50"
              >
                <span className="inline-flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-600" />
                  <span>Dùng thử nhanh: Giả lập ngân hàng báo đã nhận tiền</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-amber-800 transition-transform duration-200 ${
                    simOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {simOpen && (
                <div className="border-t border-amber-200/80 p-4 pt-3">
                  <p className="text-[11px] leading-relaxed text-amber-900">
                    Bấm nút dưới đây để mô phỏng ngân hàng vừa báo nhận chuyển khoản có ghi mã{" "}
                    <strong className="font-mono">{state.paymentCode}</strong>:
                  </p>
                  <div className="mt-3">
                    <label className="block text-[11px] font-bold text-amber-950">
                      Số tiền chuyển vào (VNĐ)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={simAmount}
                      onChange={(e) => setSimAmount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] sm:text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleSimulateWebhook}
                    className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-emerald-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy === "webhook" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                    {busy === "webhook"
                      ? "Đang xác nhận tiền..."
                      : "Xác nhận ngân hàng đã nhận tiền"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PortalPage>
  );
}
