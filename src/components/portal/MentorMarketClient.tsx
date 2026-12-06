"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, Briefcase, AlertTriangle, Loader2, Paperclip, Download } from "lucide-react";
import {
  ACADEMIC_LEVEL_LABELS,
  formatDateTimeVi,
  formatVndClient,
  TIER_LABELS,
} from "./formatters";
import { PortalPage } from "./PortalHero";

export interface MarketOrderItem {
  id: string;
  orderCode: string;
  title: string;
  publicSummary: string;
  privateInstructions: string | null;
  promptFiles?: Array<{
    id: string;
    sanitizedFilename: string;
    byteSize: number;
  }>;
  categoryName: string;
  academicLevel: string;
  clientAlias: string;
  orderAmount: number;
  feeBps: number;
  platformFeeAmount: number;
  estimatedNetPayout: number;
  requiredMentorBond: number;
  deadlineAt: string;
  isOwnOrder: boolean;
}

export function MentorMarketClient({
  isVerified,
  tier,
  walletAvailable,
  initialOrders,
}: {
  isVerified: boolean;
  tier: string;
  walletAvailable: number;
  initialOrders: MarketOrderItem[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [claimingCode, setClaimingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleClaim(orderCode: string) {
    setError(null);
    setClaimingCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/claim`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể nhận bài này.");
        const refresh = await fetch("/api/orders?scope=market", {
          cache: "no-store",
        });
        if (refresh.ok) {
          const rd = await refresh.json();
          if (rd.orders) setOrders(rd.orders);
        }
        return;
      }

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(`/workspace/${orderCode}`);
      router.refresh();
    } finally {
      setClaimingCode(null);
    }
  }

  return (
    <PortalPage
      hero={{
        crumbs: [
          { label: "Khu người nhận bài", href: "/mentor" },
          { label: "Bài đang mở nhận" },
        ],
        eyebrow: `${TIER_LABELS[tier] ?? tier} · ${orders.length} bài sẵn sàng`,
        title: "Sảnh nhận bài",
        accent: "đã có tiền giữ hộ sẵn.",
        description:
          "100% tiền của khách đã được sàn giữ hộ. Đặt cọc cam kết đúng hẹn để nhận bài và mở phòng trao đổi kín ngay.",
        actions: (
          <div className="subpage-card subpage-card-featured min-w-[200px] text-right">
            <div className="text-[11px] font-semibold text-slate-500">
              Tiền trong ví dùng được
            </div>
            <div className="font-mono text-xl font-extrabold tabular-nums text-emerald-700">
              {formatVndClient(walletAvailable)}
            </div>
          </div>
        ),
      }}
    >

      {!isVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Tài khoản chưa được duyệt bằng cấp: Yêu cầu chi tiết đang tạm ẩn và chưa thể đặt cọc nhận bài.
            </span>
          </div>
          <Link
            href="/mentor/kyc"
            className="shrink-0 rounded-xl bg-amber-700 px-3.5 py-2 font-bold text-white hover:bg-amber-800"
          >
            Xem hồ sơ bằng cấp
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="subpage-card p-10 text-center text-sm text-slate-500">
          Hiện chưa có bài nào đang mở nhận làm. Vui lòng quay lại sau nhé!
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((o) => {
            const hasEnoughBalance = walletAvailable >= o.requiredMentorBond;
            return (
              <div
                key={o.id}
                className="v4-double-bezel-window transition-[border-color,box-shadow] duration-200 hover:border-[#2447E5]/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#2447E5]">
                        #{o.orderCode}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Lock className="h-3 w-3" /> Sàn đã giữ đủ tiền
                      </span>
                      <span className="rounded-full bg-[#F3F7FE] px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {o.categoryName} •{" "}
                        {ACADEMIC_LEVEL_LABELS[o.academicLevel] ?? o.academicLevel}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold text-[#06162D] break-words [overflow-wrap:anywhere]">
                      {o.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-500">
                      {o.clientAlias} • Hạn giao bài:{" "}
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {formatDateTimeVi(o.deadlineAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Acquire-style 3-Metric Divider Row */}
                <div className="my-4 grid grid-cols-1 gap-3 border-y border-slate-100 py-3.5 text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Khách trả
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#06162D]">
                      {formatVndClient(o.orderAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Tiền bạn thực nhận (sau phí sàn {o.feeBps / 100}%)
                    </div>
                    <div className="mt-0.5 font-mono text-base font-extrabold text-emerald-700">
                      {formatVndClient(o.estimatedNetPayout)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Tiền cọc cam kết đúng hẹn (hoàn 100% khi xong)
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-amber-800">
                      {formatVndClient(o.requiredMentorBond)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="space-y-2.5 text-xs lg:col-span-8">
                    <div>
                      <span className="font-bold text-slate-800">Mô tả ngắn: </span>
                      <span className="text-slate-600">{o.publicSummary}</span>
                    </div>
                    <div className="rounded-xl bg-[#F3F7FE] p-3.5">
                      <div className="text-[11px] font-bold text-slate-700">
                        Yêu cầu chi tiết (chỉ mở cho người đã duyệt bằng cấp)
                      </div>
                      {o.privateInstructions ? (
                        <div className="mt-1 space-y-2">
                          <p className="whitespace-pre-wrap text-xs text-slate-800 break-words [overflow-wrap:anywhere]">
                            {o.privateInstructions}
                          </p>
                          {(o.promptFiles?.length ?? 0) > 0 && (
                            <div className="border-t border-[#DCE5FA] pt-2">
                              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8]">
                                <Paperclip className="h-3 w-3" />
                                <span>Tệp đề bài đính kèm ({o.promptFiles!.length})</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {o.promptFiles!.map((f) => (
                                  <a
                                    key={f.id}
                                    href={`/api/orders/${o.orderCode}/files/${f.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#06162D] hover:border-[#2447E5] hover:text-[#2447E5]"
                                  >
                                    <Download className="h-3 w-3 shrink-0 text-[#2447E5]" />
                                    <span className="max-w-[200px] truncate">{f.sanitizedFilename}</span>
                                    <span className="text-[10px] text-slate-400">
                                      ({Math.max(1, Math.round(f.byteSize / 1024))} KB)
                                    </span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs italic text-slate-500">
                          Nội dung đang khóa — cần được duyệt bằng cấp để xem trước khi nhận bài.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col justify-end gap-2 lg:col-span-4">
                    <button
                      type="button"
                      disabled={
                        !isVerified ||
                        !hasEnoughBalance ||
                        o.isOwnOrder ||
                        claimingCode === o.orderCode
                      }
                      onClick={() => handleClaim(o.orderCode)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-3 text-xs font-extrabold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 active:translate-y-px"
                    >
                      {claimingCode === o.orderCode ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      {claimingCode === o.orderCode
                        ? "Đang đặt cọc & mở phòng..."
                        : `Đặt cọc & Nhận làm bài này`}
                    </button>

                    {!hasEnoughBalance && isVerified && (
                      <Link
                        href="/mentor"
                        className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-amber-800 underline"
                      >
                        <Briefcase className="h-3 w-3" /> Số dư ví chưa đủ cọc — Nạp ví ngay
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PortalPage>
  );
}
