"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Search,
  Clock,
  ShieldCheck,
  FileText,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Lock,
  UserCheck,
  X,
} from "lucide-react";
import { formatVnd } from "@/config/brand";
import {
  SHOWCASE_CATEGORY_FILTERS,
  SHOWCASE_ORDERS,
  type ShowcaseCategory,
  type ShowcaseOrder,
  type ShowcaseOrderStatus,
} from "@/data/showcase-orders";

const STATUS_FILTERS: Array<{
  key: "ALL" | ShowcaseOrderStatus;
  label: string;
}> = [
  { key: "ALL", label: "Tất cả trạng thái" },
  { key: "open", label: "Đang mở nhận" },
  { key: "working", label: "Đang thực hiện" },
  { key: "review", label: "Chờ khách xem trước" },
];

function StatusPill({ order }: { order: ShowcaseOrder }) {
  if (order.status === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        <span>{order.statusLabel}</span>
      </span>
    );
  }
  if (order.status === "review") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        <span>{order.statusLabel}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFD0FA] bg-[#EEF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
      <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
      <span>{order.statusLabel}</span>
    </span>
  );
}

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

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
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
      {/* Filter Toolbar */}
      <section
        className="subpage-filter-strip"
        aria-label="Tìm kiếm và lọc đơn mẫu theo chuyên ngành"
      >
        <div className="wrap space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[230px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm đề tài: SPSS, Stata, Python, Marketing, Excel, Slide, Essay..."
                className="w-full rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] py-2.5 pl-10 pr-9 text-sm text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {(category !== "all" || status !== "ALL" || query !== "") && (
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  setStatus("ALL");
                  setQuery("");
                }}
                className="v4-btn-outline v4-btn-sm cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Đặt lại lọc</span>
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div
            className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Lọc theo nhóm môn học"
          >
            {SHOWCASE_CATEGORY_FILTERS.map((cat) => {
              const count =
                cat.id === "all"
                  ? sourceOrders.length
                  : sourceOrders.filter((o) => o.category === cat.id).length;
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[background-color,border-color,color] duration-150 ${
                    active
                      ? "bg-[#1D4ED8] text-white shadow-[0_2px_0_#1532B5]"
                      : "border border-[#DCE5FA] bg-white text-slate-700 hover:bg-[#F3F7FE]"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#F3F7FE] text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map((st) => {
                const active = status === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStatus(st.key)}
                    className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#06162D] text-white"
                        : "bg-[#F3F7FE] text-slate-600 hover:bg-[#E8F1FE] hover:text-[#1D4ED8]"
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-medium text-slate-500">
              Hiển thị <strong>{filteredOrders.length}</strong> /{" "}
              {sourceOrders.length} yêu cầu ({openCount} đơn đang mở nhận)
            </span>
          </div>
        </div>
      </section>

      {/* Main Showcase Grid */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5FA] bg-white px-5 py-3.5 text-xs">
            <div className="flex items-center gap-2.5 text-slate-700">
              <Sparkles className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>
                Đây là các <strong>yêu cầu bài tập tiêu biểu</strong> giúp bạn hình dung mức ngân sách, hạn nộp và quy trình bảo vệ hai chiều trên sàn.
              </span>
            </div>
            <Link
              href="/login"
              className="inline-flex shrink-0 items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
            >
              <span>Đăng nhập Google để đăng bài hoặc nhận đơn thật</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div
            key={`${category}-${status}`}
            className="animate-panel-swap grid grid-cols-1 gap-4 lg:grid-cols-2"
          >
            {filteredOrders.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
                Không tìm thấy yêu cầu mẫu nào khớp với từ khóa &ldquo;{query}&rdquo;. Hãy thử chọn danh mục khác.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <article
                  key={order.codeParam}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_8px_24px_-16px_rgba(6,22,45,0.12)] transition-[border-color,box-shadow] duration-150 hover:border-[#BFD0FA] hover:shadow-[0_14px_34px_-16px_rgba(29,78,216,0.18)]"
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#1D4ED8]">
                          {order.displayCode}
                        </span>
                        <span className="rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[11px] font-semibold text-[#0B2559]">
                          {order.categoryLabel}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {order.levelLabel}
                        </span>
                      </div>
                      <StatusPill order={order} />
                    </div>

                    {/* Title & Realistic Student Snippet */}
                    <div>
                      <h3 className="text-[15.5px] font-extrabold leading-snug text-[#06162D]">
                        {order.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {order.studentBrief}
                      </p>
                    </div>

                    {/* Deliverables */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {order.deliverables.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-medium text-slate-700"
                        >
                          <FileText className="h-3 w-3 text-[#1D4ED8]" />
                          <span>{d}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Bottom Financial & CTA Bar */}
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-lg font-extrabold tabular-nums text-[#06162D]">
                          {formatVnd(order.priceVnd)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Cọc 15%: {formatVnd(order.workerStakeVnd)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0B2559]">
                          <Clock className="h-3 w-3 text-[#1D4ED8]" />
                          {order.dueLabel}
                        </span>
                        <span>·</span>
                        <span>Khách {order.buyerAlias}</span>
                        <span>·</span>
                        <span>{order.postedAgo}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {order.status === "open" ? (
                        <>
                          <Link
                            href="/client/orders/new"
                            className="rounded-lg border border-[#DCE5FA] bg-white px-3 py-1.5 text-xs font-semibold text-[#06162D] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                          >
                            Đăng bài tương tự
                          </Link>
                          {viewerState === "client_locked" ? (
                            <button
                              type="button"
                              aria-disabled="true"
                              title="Thao tác đang khóa — Yêu cầu đăng ký CTV để nhận đơn"
                              onClick={() => setLockedClaimCode(order.codeParam)}
                              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                            >
                              <Lock className="h-3.5 w-3.5 shrink-0" />
                              <span>Nhận đơn</span>
                            </button>
                          ) : (
                            <Link
                              href={
                                viewerState === "verified_ctv"
                                  ? "/mentor/market"
                                  : "/login"
                              }
                              className="v4-btn-solid v4-btn-sm"
                            >
                              <span>Nhận đơn</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </>
                      ) : (
                        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                          {order.workerAlias} đang thực hiện
                        </span>
                      )}
                    </div>
                  </div>
                  {order.status === "open" && viewerState === "client_locked" && (
                    <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-amber-800">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>
                        Khóa thao tác nhận đơn —{" "}
                        <Link
                          href="/mentor/kyc"
                          className="font-bold text-[#1D4ED8] underline hover:text-[#1532B5]"
                        >
                          Đăng ký CTV để nhận đơn
                        </Link>
                      </span>
                    </div>
                  )}
                </article>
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
                  <strong>Nhận đơn</strong>. Vui lòng gửi hồ sơ đăng ký và chờ duyệt{" "}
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
                Đăng nhập Google trong 15 giây để tạo đơn (phí 0đ cho khách) hoặc xác minh bằng cấp vào sảnh nhận bài nội bộ của cộng tác viên.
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
