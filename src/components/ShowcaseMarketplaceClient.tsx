"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Lock, Sparkles, UserCheck, X } from "lucide-react";
import {
  SHOWCASE_CATEGORY_FILTERS,
  SHOWCASE_ORDERS,
  type ShowcaseCategory,
  type ShowcaseOrder,
  type ShowcaseOrderStatus,
} from "@/data/showcase-orders";
import {
  UnifiedBoardFilterBar,
  UnifiedOrderBoardCard,
} from "./portal/UnifiedOrderBoardCard";

const STATUS_FILTERS: Array<{
  key: "ALL" | ShowcaseOrderStatus;
  label: string;
}> = [
  { key: "ALL", label: "Mọi trạng thái" },
  { key: "open", label: "Đang mở nhận" },
  { key: "working", label: "Đang thực hiện" },
  { key: "review", label: "Chờ xem trước" },
];

export function ShowcaseMarketplaceClient({
  initialCategory = "all",
  liveOrders,
  viewerState = "guest",
}: {
  initialCategory?: ShowcaseCategory;
  liveOrders?: readonly ShowcaseOrder[];
  viewerState?: "guest" | "client_locked" | "verified_ctv";
}) {
  const sourceOrders =
    liveOrders && liveOrders.length > 0 ? liveOrders : SHOWCASE_ORDERS;
  const [category, setCategory] = useState<ShowcaseCategory>(initialCategory);
  const [status, setStatus] = useState<"ALL" | ShowcaseOrderStatus>("ALL");
  const [query, setQuery] = useState("");
  const [lockedClaimCode, setLockedClaimCode] = useState<string | null>(null);

  const groupItems = useMemo(
    () =>
      SHOWCASE_CATEGORY_FILTERS.map((cat) => ({
        id: cat.id,
        label: cat.label,
        count:
          cat.id === "all"
            ? sourceOrders.length
            : sourceOrders.filter((o) => o.category === cat.id).length,
      })),
    [sourceOrders]
  );

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return sourceOrders.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (status !== "ALL" && item.status !== status) return false;
      if (q) {
        const hay = `${item.displayCode} ${item.title} ${item.subjectNote} ${item.studentBrief} ${item.categoryLabel} ${item.buyerAlias}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sourceOrders, category, status, query]);

  const openCount = sourceOrders.filter((o) => o.status === "open").length;

  return (
    <>
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-4">
          {/* Unified Compact Filter Bar */}
          <UnifiedBoardFilterBar
            query={query}
            onQueryChange={setQuery}
            groups={groupItems}
            activeGroup={category}
            onGroupChange={setCategory}
            statuses={STATUS_FILTERS}
            activeStatus={status}
            onStatusChange={setStatus}
            shownCount={filteredOrders.length}
            totalCount={sourceOrders.length}
            summaryExtra={`${openCount} đơn đang mở nhận`}
            hasActiveFilters={
              category !== "all" || status !== "ALL" || query !== ""
            }
            onReset={() => {
              setCategory("all");
              setStatus("ALL");
              setQuery("");
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5FA] bg-white px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Sparkles className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>
                Tất cả đơn mở nhận đều <strong>khóa đủ 100% ngân sách</strong> bằng số dư Ví — đồng bộ với Sảnh nhận bài CTV.
              </span>
            </div>
            <Link
              href={viewerState === "guest" ? "/login" : "/client/orders/new"}
              className="inline-flex shrink-0 items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
            >
              <span>
                {viewerState === "guest"
                  ? "Đăng nhập Google để đăng bài hoặc nhận đơn"
                  : "Đăng bài mới (Phí 0đ)"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Unified Compact 3-Column Grid */}
          <div
            key={`${category}-${status}`}
            className="animate-panel-swap grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3"
          >
            {filteredOrders.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
                Không tìm thấy yêu cầu nào khớp với từ khóa &ldquo;{query}&rdquo;. Hãy thử chọn chuyên ngành khác.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <UnifiedOrderBoardCard
                  key={order.codeParam}
                  financialMode="board"
                  item={{
                    id: order.codeParam,
                    orderCode: order.displayCode,
                    categoryLabel: order.categoryLabel,
                    levelLabel: order.levelLabel,
                    boardStatus: order.status,
                    statusLabel: order.statusLabel,
                    title: order.title,
                    summary: order.studentBrief,
                    authorLabel: `Khách ${order.buyerAlias}`,
                    dueLabel: order.dueLabel,
                    timeMeta: order.postedAgo,
                    deliverables: order.deliverables,
                    orderAmount: order.priceVnd,
                    mentorBondAmount: order.workerStakeVnd,
                  }}
                  footer={
                    order.status === "open" ? (
                      <>
                        <Link
                          href="/client/orders/new"
                          className="inline-flex items-center gap-1 rounded-xl border border-[#DCE5FA] bg-[#F4F7FF] px-2.5 py-1.5 text-[11.5px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#2447E5] hover:text-white"
                        >
                          <span>Đăng tương tự</span>
                        </Link>
                        {viewerState === "client_locked" ? (
                          <button
                            type="button"
                            aria-disabled="true"
                            title="Thao tác đang khóa — Yêu cầu đăng ký CTV để nhận đơn"
                            onClick={() => setLockedClaimCode(order.codeParam)}
                            className="inline-flex cursor-not-allowed items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11.5px] font-bold text-slate-500 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                          >
                            <Lock className="h-3 w-3 shrink-0" />
                            <span>Nhận đơn</span>
                          </button>
                        ) : (
                          <Link
                            href={
                              viewerState === "verified_ctv"
                                ? `/mentor/market?q=${encodeURIComponent(order.codeParam)}`
                                : "/login"
                            }
                            className="v4-btn-solid v4-btn-sm !py-1.5 !px-3 !text-[11.5px]"
                          >
                            <span>Nhận đơn</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </>
                    ) : (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {order.workerAlias} đang thực hiện
                      </span>
                    )
                  }
                  footnote={
                    order.status === "open" &&
                    viewerState === "client_locked" ? (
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
              ))
            )}
          </div>

          {lockedClaimCode && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
              onClick={() => setLockedClaimCode(null)}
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
                      <h3 className="text-sm font-extrabold text-[#06162D]">
                        Yêu cầu đăng ký Cộng tác viên để nhận đơn
                      </h3>
                      <p className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                        Đơn #{lockedClaimCode}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLockedClaimCode(null)}
                    aria-label="Đóng thông báo"
                    className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950">
                  Tài khoản <strong>Khách hàng</strong> hiện đang bị khóa thao tác{" "}
                  <strong>Nhận đơn</strong>. Vui lòng gửi hồ sơ đăng ký và chờ Ban Quản Trị xét duyệt{" "}
                  <strong>Cộng tác viên (CTV)</strong> để mở khóa quyền nhận đơn.
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setLockedClaimCode(null)}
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

          {/* Bottom Conversion Strip */}
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Cần đặt bài tập/đồ án ngay hoặc muốn nhận đơn làm thêm?</strong>
              <p>
                Đăng nhập Google trong 15 giây để tạo đơn (phí 0đ cho khách) hoặc gửi hồ sơ xét duyệt CTV vào sảnh nhận bài.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/client/orders/new" className="v4-btn-solid v4-btn-sm">
                Đăng bài ngay (Phí 0đ)
              </Link>
              <Link href="/login" className="v4-btn-outline v4-btn-sm">
                Đăng nhập với Google
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
