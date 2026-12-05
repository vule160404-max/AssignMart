"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import { VietQrBox } from "./VietQrBox";
import {
  ENTRY_TYPE_LABELS,
  formatDateTimeVi,
  formatVndClient,
  TIER_LABELS,
} from "./formatters";
import { OrderStatusRingBadge, PortalPage } from "./PortalHero";
import type { LedgerRow, WalletSummaryProps } from "./ClientDashboardClient";

export interface MentorOrderRow {
  id: string;
  orderCode: string;
  title: string;
  categoryName: string;
  status: string;
  clientAlias: string;
  orderAmount: number;
  platformFeeBps: number;
  estimatedNetPayout: number;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  deadlineAt: string;
  heartbeat50DoneAt: string | null;
  heartbeat80DoneAt: string | null;
}

export function MentorPortalClient({
  publicCode,
  profile,
  initialWallet,
  initialOrders,
  initialLedger,
}: {
  publicCode: string;
  profile: {
    verificationStatus: string;
    tier: string;
    degreeLevel: string;
    verifiedBadgeLabel: string;
    specialties: string[];
    completedOrdersCount: number;
    onTimeRate: number;
    avgRating: number;
    reputationScore: number;
  } | null;
  initialWallet: WalletSummaryProps;
  initialOrders: MentorOrderRow[];
  initialLedger: LedgerRow[];
}) {
  const router = useRouter();
  const [wallet, setWallet] = useState(initialWallet);
  const [ledger, setLedger] = useState(initialLedger);
  const [topupAmount, setTopupAmount] = useState("500000");
  const [topupIntent, setTopupIntent] = useState<{
    paymentCode: string;
    expectedAmount: number;
  } | null>(null);

  const [withdrawAmount, setWithdrawAmount] = useState("200000");
  const [bankName, setBankName] = useState("Vietcombank");
  const [bankAcc, setBankAcc] = useState("0121000888999");
  const [bankHolder, setBankHolder] = useState("NGUYEN VAN CHUYEN GIA");

  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function refreshWallet() {
    const res = await fetch("/api/mentor/withdraw", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.wallet) setWallet(data.wallet);
      if (data.ledger) setLedger(data.ledger);
    }
    window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    router.refresh();
  }

  async function handleCreateTopup() {
    setMsg(null);
    setBusy("topup");
    try {
      const res = await fetch("/api/mentor/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(topupAmount) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không tạo được mã nạp ví." });
        return;
      }
      setTopupIntent({
        paymentCode: data.intent.paymentCode,
        expectedAmount: data.intent.expectedAmount,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSimulateTopupWebhook() {
    if (!topupIntent) return;
    setMsg(null);
    setBusy("sim");
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentCode: topupIntent.paymentCode,
          amount: topupIntent.expectedAmount,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể giả lập báo nhận tiền." });
        return;
      }
      setMsg({
        type: "ok",
        text: `Đã nạp thành công ${formatVndClient(data.creditedWalletAmount)} vào ví của bạn (${topupIntent.paymentCode})!`,
      });
      setTopupIntent(null);
      await refreshWallet();
    } finally {
      setBusy(null);
    }
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy("withdraw");
    try {
      const res = await fetch("/api/mentor/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(withdrawAmount),
          bankName,
          bankAccountNo: bankAcc,
          bankAccountHolder: bankHolder,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể tạo yêu cầu rút tiền." });
        return;
      }
      setMsg({
        type: "ok",
        text: `Đã tạo yêu cầu rút ${formatVndClient(data.withdrawal.amount)} về ${data.withdrawal.bankName}.`,
      });
      await refreshWallet();
    } finally {
      setBusy(null);
    }
  }

  const verStatus = profile?.verificationStatus ?? "PENDING";
  const verLabel =
    verStatus === "VERIFIED"
      ? "Đã duyệt bằng cấp"
      : verStatus === "REJECTED"
        ? "Chưa đạt duyệt bằng cấp"
        : "Đang chờ duyệt bằng cấp";

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Khu người nhận bài" }],
        eyebrow: `#${publicCode} · ${verLabel}`,
        title: "Bàn làm việc &",
        accent: "ví tiền công của bạn.",
        description: `${TIER_LABELS[profile?.tier ?? "TIER_1_NOVICE"]} • Điểm uy tín ${profile?.reputationScore ?? 100} • Giao đúng hẹn ${profile?.onTimeRate ?? 100}%`,
        actions: (
          <>
            <Link href="/settings?tab=withdraw" className="am-btn-soft am-btn-sm">
              <AmIcon name="settings-gear" cushion="none" size={14} /> Cài đặt &amp; Rút tiền
            </Link>
            <Link href="/mentor/kyc" className="am-btn-soft am-btn-sm">
              <AmIcon name="file-badge" cushion="none" size={14} /> Nộp bằng cấp
            </Link>
            <Link href="/mentor/market" className="am-btn-navy">
              <AmIcon name="briefcase-order" cushion="none" size={16} /> Tìm bài đang mở nhận
            </Link>
          </>
        ),
      }}
    >
      {verStatus !== "VERIFIED" && (
        <div className="subpage-callout border-amber-200 bg-amber-50">
          <div className="subpage-callout-copy text-xs text-amber-950">
            <strong>Tài khoản đang ở trạng thái {verLabel}</strong>
            <p>
              Bạn chỉ có thể đặt cọc và nhận làm bài sau khi Quản trị viên duyệt xong bằng cấp.
            </p>
          </div>
          <Link
            href="/mentor/kyc"
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
          >
            Nộp / Cập nhật bằng cấp ngay
          </Link>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Wallet Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="subpage-card subpage-card-featured">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tiền trong ví dùng được</span>
            <AmIcon name="wallet-vault" cushion="xs" tone="emerald" size={14} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#0B1528]">
            {formatVndClient(wallet.availableBalance)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Dùng để đặt cọc nhận bài hoặc rút về ngân hàng
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tiền cọc đang đặt giữ</span>
            <AmIcon name="shield-check" cushion="xs" tone="sapphire" size={14} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#0B1528]">
            {formatVndClient(wallet.lockedMentorBond)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Hoàn lại 100% cùng tiền công khi xong bài
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Số bài đang nhận làm</span>
            <AmIcon name="award-medal" cushion="xs" tone="amber" size={14} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#0B1528]">
            {initialOrders.length} bài
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Đã làm xong: {profile?.completedOrdersCount ?? 0} bài
          </div>
        </div>
      </div>

      {/* Top-up QR + Withdrawal Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="am-portal-bezel space-y-4 lg:col-span-7">
          <div className="text-sm font-bold text-[#0B1528]">
            Nạp thêm tiền vào ví để đặt cọc nhận bài
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="number"
              min={50000}
              step={50000}
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value)}
              className="w-40 rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base font-bold sm:text-xs"
            />
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleCreateTopup}
              className="am-btn-navy am-btn-sm"
            >
              {busy === "topup" && <AmIcon name="spinner" cushion="none" size={14} className="animate-spin" />}
              <span>Tạo mã QR nạp ví</span>
            </button>
          </div>

          {topupIntent && (
            <div className="space-y-3">
              <VietQrBox
                paymentCode={topupIntent.paymentCode}
                amount={topupIntent.expectedAmount}
                title={`Chuyển khoản nạp ví (${topupIntent.paymentCode})`}
              />
              <button
                type="button"
                disabled={busy !== null}
                onClick={handleSimulateTopupWebhook}
                className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-emerald-800 active:scale-[0.98]"
              >
                {busy === "sim" ? (
                  <AmIcon name="spinner" cushion="none" size={16} className="animate-spin" />
                ) : (
                  <AmIcon name="zap-bolt" cushion="none" size={16} />
                )}
                Dùng thử nhanh: Xác nhận ngân hàng đã nhận tiền ({topupIntent.paymentCode})
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={handleWithdraw}
          className="am-portal-bezel space-y-3.5 lg:col-span-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B1528]">
            <AmIcon name="banknote" cushion="xs" tone="emerald" size={14} />
            <span>Rút tiền công về ngân hàng</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Số tiền rút (VNĐ)
              </label>
              <input
                type="number"
                min={50000}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base font-bold sm:text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Ngân hàng
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#0B1528]/14 px-3 py-2 text-base sm:text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Số tài khoản
              </label>
              <input
                type="text"
                value={bankAcc}
                onChange={(e) => setBankAcc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#0B1528]/14 px-3 py-2 font-mono text-base sm:text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Chủ tài khoản
              </label>
              <input
                type="text"
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#0B1528]/14 px-3 py-2 text-base sm:text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy !== null}
            className="am-btn-navy w-full"
          >
            {busy === "withdraw" && <AmIcon name="spinner" cushion="none" size={14} className="animate-spin" />}
            <span>{busy === "withdraw" ? "Đang gửi yêu cầu..." : "Gửi yêu cầu rút tiền"}</span>
          </button>
        </form>
      </div>

      {/* Assigned Orders */}
      <div className="board-frame">
        <div className="board-toolbar text-base font-bold text-[#0B1528]">
          Bài bạn đang nhận làm ({initialOrders.length})
        </div>
        {initialOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Bạn chưa nhận bài nào. Ghé{" "}
            <Link href="/mentor/market" className="font-bold text-[#12489B] underline">
              Tìm bài đang mở nhận
            </Link>{" "}
            để nhận bài mới.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F3F7FE] text-[11px] font-bold text-slate-500">
                    <th className="px-5 py-3">Mã bài &amp; Trạng thái</th>
                    <th className="px-5 py-3">Đề tài &amp; Khách</th>
                    <th className="px-5 py-3 text-right">Thực nhận / Cọc đang giữ</th>
                    <th className="px-5 py-3">Hạn giao bài</th>
                    <th className="px-5 py-3 text-right">Phòng làm việc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {initialOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F3F7FE]/60">
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-[#0B1528]">
                          #{o.orderCode}
                        </div>
                        <OrderStatusRingBadge status={o.status} className="mt-1" />
                      </td>
                      <td className="max-w-md px-5 py-3.5">
                        <div className="font-bold text-[#0B1528] break-words [overflow-wrap:anywhere]">
                          {o.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {o.categoryName} · {o.clientAlias}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                        <div className="font-bold text-emerald-700">
                          +{formatVndClient(o.estimatedNetPayout)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Cọc đang giữ: {formatVndClient(o.mentorBondAmount)}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-slate-600 tabular-nums">
                        {formatDateTimeVi(o.deadlineAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/workspace/${o.orderCode}`}
                          className="am-btn-navy am-btn-sm text-[11px]"
                        >
                          <span>Vào phòng làm việc</span>
                          <AmIcon name="arrow-up-right" cushion="none" size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="divide-y divide-slate-100 md:hidden">
              {initialOrders.map((o) => (
                <div key={o.id} className="space-y-2.5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0B1528]">#{o.orderCode}</span>
                    <OrderStatusRingBadge status={o.status} />
                  </div>
                  <div className="font-bold text-[#0B1528] break-words [overflow-wrap:anywhere]">
                    {o.title}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-3 py-2 font-mono text-[11px] tabular-nums">
                    <span className="font-bold text-emerald-700">
                      Thực nhận: +{formatVndClient(o.estimatedNetPayout)}
                    </span>
                    <span className="text-slate-600">
                      Cọc: {formatVndClient(o.mentorBondAmount)}
                    </span>
                  </div>
                  <Link
                    href={`/workspace/${o.orderCode}`}
                    className="am-btn-navy w-full"
                  >
                    <span>Vào phòng làm việc</span>
                    <AmIcon name="arrow-up-right" cushion="none" size={14} />
                  </Link>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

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
