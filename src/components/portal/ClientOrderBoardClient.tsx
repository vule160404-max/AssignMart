"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Lock,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import {
  ACADEMIC_LEVEL_LABELS,
  formatShortDeadlineVi,
} from "./formatters";
import { PortalPage } from "./PortalHero";
import {
  UnifiedBoardFilterBar,
  UnifiedOrderBoardCard,
} from "./UnifiedOrderBoardCard";
import type {
  CommunityBoardOrderDto,
  ShowcaseGroupKey,
} from "@/modules/community/seed-orders.service";

const GROUP_FILTERS: Array<{ id: "all" | ShowcaseGroupKey; label: string }> = [
  { id: "all", label: "Tất cả chuyên ngành" },
  { id: "slide", label: "Slide & Bài lẻ" },
  { id: "econ", label: "Kinh tế, Tài chính & Quản trị" },
  { id: "tech", label: "SPSS, Stata, Python & Kỹ thuật" },
  { id: "lang", label: "Ngôn ngữ, Essay & NCKH" },
];

const STATUS_FILTERS: Array<{
  key: "ALL" | CommunityBoardOrderDto["boardStatus"];
  label: string;
}> = [
  { key: "ALL", label: "Mọi trạng thái" },
  { key: "open", label: "Đang mở nhận" },
  { key: "working", label: "Đang thực hiện" },
  { key: "review", label: "Chờ xem trước" },
  { key: "settled", label: "Đã nghiệm thu" },
];

function clampPrefillAmount50k(amount: number): number {
  const rounded = Math.round(amount / 50_000) * 50_000;
  return Math.max(200_000, Math.min(6_000_000, rounded));
}

export function ClientOrderBoardClient({
  viewerBadgeLabel,
  isVerifiedContributor,
  orders,
}: {
  viewerBadgeLabel: string;
  isVerifiedContributor: boolean;
  orders: CommunityBoardOrderDto[];
}) {
  const [group, setGroup] = useState<"all" | ShowcaseGroupKey>("all");
  const [status, setStatus] = useState<
    "ALL" | CommunityBoardOrderDto["boardStatus"]
  >("ALL");
  const [query, setQuery] = useState("");
  const [lockedClaimOrder, setLockedClaimOrder] = useState<{
    orderCode: string;
    title: string;
  } | null>(null);

  const groupItems = useMemo(
    () =>
      GROUP_FILTERS.map((g) => ({
        id: g.id,
        label: g.label,
        count:
          g.id === "all"
            ? orders.length
            : orders.filter((o) => o.showcaseGroup === g.id).length,
      })),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return orders.filter((o) => {
      if (group !== "all" && o.showcaseGroup !== group) return false;
      if (status !== "ALL" && o.boardStatus !== status) return false;
      if (q) {
        const hay = `${o.orderCode} ${o.title} ${o.publicSummary} ${o.categoryName} ${o.buyerPublicCode} ${o.buyerUsername ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, group, status, query]);

  const openCount = orders.filter((o) => o.boardStatus === "open").length;
  const activeCount = orders.filter(
    (o) => o.boardStatus === "working" || o.boardStatus === "review"
  ).length;

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Sảnh đơn cộng đồng" }],
        eyebrow: `${viewerBadgeLabel} · ${orders.length} yêu cầu trên sàn`,
        title: "Sảnh đơn trực tiếp,",
        accent: "gọn rõ giá & tiến độ thật.",
        description:
          "Xem nhanh các yêu cầu đang hoạt động trên AssignMart (ẩn danh 2 chiều qua @username và #K-xxxx). Bấm \"Đăng tương tự\" để lấy sẵn khung ngân sách phù hợp.",
        actions: (
          <>
            {isVerifiedContributor ? (
              <Link href="/mentor/market" className="v4-btn-outline v4-btn-sm">
                <UserCheck className="h-3.5 w-3.5" /> Sảnh nhận bài CTV
              </Link>
            ) : (
              <Link href="/mentor/kyc" className="v4-btn-outline v4-btn-sm">
                <UserCheck className="h-3.5 w-3.5" /> Đăng ký làm CTV
              </Link>
            )}
            <Link href="/client/orders/new" className="v4-btn-solid">
              <PlusCircle className="h-4 w-4" /> Đăng bài mới (Phí 0đ)
            </Link>
          </>
        ),
      }}
    >
      {/* Compact Market Pulse Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="subpage-card subpage-card-featured !p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Đang mở tìm cố vấn</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold text-[#06162D]">
            {openCount} đơn
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            100% đã khóa sẵn ngân sách tại sàn
          </div>
        </div>

        <div className="subpage-card !p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Đang hướng dẫn &amp; xem trước</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
              <Lock className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold text-[#06162D]">
            {activeCount} đơn
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Cố vấn khóa cọc 15% cam kết đúng hẹn
          </div>
        </div>

        <div className="subpage-card !p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Khung ngân sách tham khảo</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold text-[#06162D]">
            200k – 2.500k
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Tích lũy chi tiêu lên Cấp 2 (+2%) &amp; Cấp 3 (+4%)
          </div>
        </div>
      </div>

      {/* Unified Compact Filter Bar */}
      <div className="mt-4">
        <UnifiedBoardFilterBar
          query={query}
          onQueryChange={setQuery}
          groups={groupItems}
          activeGroup={group}
          onGroupChange={setGroup}
          statuses={STATUS_FILTERS}
          activeStatus={status}
          onStatusChange={setStatus}
          shownCount={filtered.length}
          totalCount={orders.length}
          hasActiveFilters={group !== "all" || status !== "ALL" || query !== ""}
          onReset={() => {
            setGroup("all");
            setStatus("ALL");
            setQuery("");
          }}
        />
      </div>

      {/* Unified Compact 3-Column Order Grid */}
      <div
        key={`${group}-${status}`}
        className="animate-panel-swap mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3"
      >
        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
            Không tìm thấy yêu cầu nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          filtered.map((item) => {
            const prefillAmt = clampPrefillAmount50k(item.orderAmount);
            return (
              <UnifiedOrderBoardCard
                key={item.id}
                financialMode="board"
                item={{
                  id: item.id,
                  orderCode: item.orderCode,
                  categoryLabel: item.categoryName,
                  levelLabel:
                    ACADEMIC_LEVEL_LABELS[item.academicLevel] ??
                    item.academicLevel,
                  boardStatus: item.boardStatus,
                  statusLabel: item.statusLabelVi,
                  title: item.title,
                  summary: item.publicSummary,
                  authorLabel: item.buyerUsername
                    ? `@${item.buyerUsername} · ${item.buyerPublicCode}`
                    : `Khách ${item.buyerPublicCode}`,
                  authorTierLevel: item.buyerTierLevel,
                  authorTierLabel: item.buyerTierBadgeVi,
                  dueLabel:
                    item.boardStatus === "settled"
                      ? "Hoàn tất đúng hẹn"
                      : `Hạn ${formatShortDeadlineVi(item.deadlineAt)}`,
                  workerAlias: item.workerAlias,
                  deliverables: item.deliverables,
                  orderAmount: item.orderAmount,
                  mentorBondAmount: item.workerStakeVnd,
                }}
                footer={
                  <>
                    <Link
                      href={`/client/orders/new?muc-gia=${prefillAmt}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#2447E5]/20 bg-[#F4F7FF] px-2.5 py-1.5 text-[11.5px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#2447E5] hover:text-white"
                    >
                      <span>Đăng tương tự</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>

                    {item.boardStatus === "open" ? (
                      isVerifiedContributor ? (
                        <Link
                          href={`/mentor/market?q=${encodeURIComponent(item.orderCode)}`}
                          className="v4-btn-solid v4-btn-sm !py-1.5 !px-3 !text-[11.5px]"
                        >
                          <span>Nhận đơn</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-disabled="true"
                          title="Thao tác đang khóa — Yêu cầu đăng ký CTV để nhận đơn"
                          onClick={() =>
                            setLockedClaimOrder({
                              orderCode: item.orderCode,
                              title: item.title,
                            })
                          }
                          className="inline-flex cursor-not-allowed items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11.5px] font-bold text-slate-500 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                        >
                          <Lock className="h-3 w-3 shrink-0" />
                          <span>Nhận đơn</span>
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {item.workerAlias ? `Đã nhận · ${item.workerAlias}` : "Đang xử lý"}
                      </span>
                    )}
                  </>
                }
                footnote={
                  item.boardStatus === "open" && !isVerifiedContributor ? (
                    <div className="flex items-center justify-end gap-1 text-[10.5px] text-amber-800">
                      <Lock className="h-2.5 w-2.5 shrink-0" />
                      <Link
                        href="/mentor/kyc"
                        className="font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Đăng ký CTV để mở khóa nhận đơn
                      </Link>
                    </div>
                  ) : undefined
                }
              />
            );
          })
        )}
      </div>

      {/* Locked Claim Requirement Modal for Non-CTV Client Accounts */}
      {lockedClaimOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="locked-claim-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setLockedClaimOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <h3
                    id="locked-claim-title"
                    className="text-sm font-extrabold text-[#06162D]"
                  >
                    Yêu cầu đăng ký Cộng tác viên để nhận đơn
                  </h3>
                  <p className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                    Đơn #{lockedClaimOrder.orderCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedClaimOrder(null)}
                aria-label="Đóng thông báo"
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950">
              Tài khoản <strong>Khách hàng</strong> hiện đang bị khóa thao tác{" "}
              <strong>Nhận đơn</strong>. Để đặt cọc và nhận thực hiện đơn này,
              bạn cần gửi hồ sơ đăng ký và được Ban Quản Trị xét duyệt trở thành{" "}
              <strong>Cộng tác viên (CTV)</strong>.
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLockedClaimOrder(null)}
                className="v4-btn-outline v4-btn-sm"
              >
                Đóng
              </button>
              <Link href="/mentor/kyc" className="v4-btn-solid v4-btn-sm">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Đăng ký CTV ngay</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </PortalPage>
  );
}
