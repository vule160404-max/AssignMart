"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ShieldCheck,
  Briefcase,
  ArrowUpRight,
  ArrowDownToLine,
  FileBadge2,
  QrCode,
  Settings,
} from "lucide-react";
import {
  ENTRY_TYPE_LABELS,
  formatDateTimeVi,
  formatVndClient,
  ORDER_STATUS_META,
  orderProgress,
  TIER_LABELS,
} from "./formatters";
import { IconCushion, PortalPage, ProgressRing } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";
import { BlueVerifiedTick } from "./VerifiedCtvBadge";
import type { LedgerRow, WalletSummaryProps } from "./ClientDashboardClient";
import type { UserBankAccountDto } from "@/lib/auth";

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
  bankAccounts?: UserBankAccountDto[];
  hasWithdrawalPin?: boolean;
  initialWallet: WalletSummaryProps;
  initialOrders: MentorOrderRow[];
  initialLedger: LedgerRow[];
}) {
  const router = useRouter();
  const [wallet, setWallet] = useState(initialWallet);
  const [ledger, setLedger] = useState(initialLedger);

  const refreshWallet = useCallback(async (broadcast = true) => {
    const res = await fetch("/api/mentor/withdraw", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.wallet) setWallet(data.wallet);
      if (data.ledger) setLedger(data.ledger);
    }
    if (broadcast) {
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    }
    router.refresh();
  }, [router]);

  useEffect(() => {
    const onWalletSync = () => {
      void refreshWallet(false);
    };
    window.addEventListener("uniescrow:wallet-sync", onWalletSync);
    return () =>
      window.removeEventListener("uniescrow:wallet-sync", onWalletSync);
  }, [refreshWallet]);

  const verStatus = profile?.verificationStatus ?? "NONE";
  const verLabel =
    verStatus === "VERIFIED"
      ? "CTV đã xác thực"
      : verStatus === "REJECTED"
        ? "Chưa đạt duyệt CTV"
        : verStatus === "PENDING"
          ? "Đang chờ duyệt"
          : "Chưa đăng ký CTV";

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Khu người nhận bài" }],
        eyebrow: `#${publicCode} · ${verLabel}`,
        title: "Đơn nhận làm &",
        accent: "ví của bạn.",
        description: `${TIER_LABELS[profile?.tier ?? "TIER_1_NOVICE"]} • Uy tín ${profile?.reputationScore ?? 100} • Đúng hẹn ${profile?.onTimeRate ?? 100}%`,
        actions: (
          <>
            <button
              type="button"
              onClick={() => openSettingsModal("withdraw")}
              className="v4-btn-outline v4-btn-sm cursor-pointer"
            >
              <Settings className="h-4 w-4" /> Cài đặt &amp; Rút tiền
            </button>
            <Link href="/mentor/kyc" className="v4-btn-outline v4-btn-sm">
              {verStatus === "VERIFIED" ? (
                <>
                  <BlueVerifiedTick size="sm" />
                  <span className="text-[#0B3B8C]">CTV đã xác thực</span>
                </>
              ) : verStatus === "PENDING" ? (
                <>
                  <FileBadge2 className="h-4 w-4 text-amber-600" />
                  <span className="text-amber-800">Đang chờ duyệt</span>
                </>
              ) : (
                <>
                  <FileBadge2 className="h-4 w-4" /> Nộp hồ sơ CTV
                </>
              )}
            </Link>
            <Link href="/mentor/market" className="v4-btn-solid">
              <Briefcase className="h-4 w-4" /> Tìm bài đang mở nhận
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
              Bạn chỉ có thể đặt cọc và nhận hướng dẫn chi tiết sau khi Quản trị viên duyệt xong hồ sơ Cộng tác viên.
            </p>
          </div>
          <Link
            href="/mentor/kyc"
            className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
          >
            {verStatus === "PENDING" ? "Xem trạng thái hồ sơ" : "Nộp hồ sơ CTV ngay"}
          </Link>
        </div>
      )}

      {/* Wallet Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="subpage-card subpage-card-featured">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Số dư ví khả dụng</span>
            <IconCushion tone="emerald" size="xs">
              <Wallet className="h-3.5 w-3.5" />
            </IconCushion>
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
              <ArrowDownToLine className="h-3 w-3" />
              <span>Rút tiền</span>
            </button>
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Cọc đúng hạn đang giữ</span>
            <IconCushion tone="sapphire" size="xs">
              <ShieldCheck className="h-3.5 w-3.5" />
            </IconCushion>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
            {formatVndClient(wallet.lockedMentorBond)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Hoàn 100% cùng tiền công khi xong bài
          </div>
        </div>

        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">
            Số bài đang nhận làm
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
            {initialOrders.length} bài
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Đã hoàn thành: {profile?.completedOrdersCount ?? 0} bài
          </div>
        </div>
      </div>

      {/* Assigned Orders */}
      <div className="board-frame">
        <div className="board-toolbar text-base font-bold text-[#06162D]">
          Bài bạn đang nhận làm ({initialOrders.length})
        </div>
        {initialOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Bạn chưa nhận bài nào. Ghé{" "}
            <Link href="/mentor/market" className="font-bold text-[#2447E5] underline">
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
                  {initialOrders.map((o) => {
                    const meta = ORDER_STATUS_META[o.status] ?? {
                      label: o.status,
                      className: "border-slate-200 bg-slate-100 text-slate-700",
                    };
                    return (
                      <tr key={o.id} className="hover:bg-[#F3F7FE]/60">
                        <td className="px-5 py-3.5">
                          <div className="font-mono font-bold text-[#06162D]">
                            #{o.orderCode}
                          </div>
                          <span className="board-status mt-1">
                            <ProgressRing {...orderProgress(o.status)} />
                            <span>{meta.label}</span>
                          </span>
                        </td>
                        <td className="max-w-md px-5 py-3.5">
                          <div className="font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
                            {o.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {o.categoryName} • {o.clientAlias}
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
                          {o.status === "SETTLED" ? (
                            <Link
                              href={`/theo-doi-don?settled=${encodeURIComponent(o.orderCode)}`}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              Đã hoàn tất · Xem tệp
                            </Link>
                          ) : (
                            <Link
                              href={`/workspace/${o.orderCode}`}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] active:translate-y-px"
                            >
                              Vào phòng làm việc <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="divide-y divide-slate-100 md:hidden">
              {initialOrders.map((o) => {
                const meta = ORDER_STATUS_META[o.status] ?? {
                  label: o.status,
                  className: "border-slate-200 bg-slate-100 text-slate-700",
                };
                return (
                  <div key={o.id} className="space-y-2.5 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">#{o.orderCode}</span>
                      <span className="board-status">
                        <ProgressRing {...orderProgress(o.status)} />
                        <span>{meta.label}</span>
                      </span>
                    </div>
                    <div className="font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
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
                    {o.status === "SETTLED" ? (
                      <Link
                        href={`/theo-doi-don?settled=${encodeURIComponent(o.orderCode)}`}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 font-bold text-emerald-800"
                      >
                        Đã hoàn tất · Xem tệp
                      </Link>
                    ) : (
                      <Link
                        href={`/workspace/${o.orderCode}`}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#2447E5] py-2.5 font-bold text-white"
                      >
                        Vào phòng làm việc <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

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
