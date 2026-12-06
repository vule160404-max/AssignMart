"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { ACADEMIC_LEVEL_LABELS, formatVndClient } from "./formatters";
import { PortalPage } from "./PortalHero";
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
  { key: "open", label: "Đang tìm cố vấn" },
  { key: "working", label: "Đang hướng dẫn" },
  { key: "review", label: "Chờ kiểm tra bản xem trước" },
  { key: "settled", label: "Đã nghiệm thu" },
];

function formatRelativeVi(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  return `${days} ngày trước`;
}

function formatRemainingDueVi(iso: string, status: CommunityBoardOrderDto["boardStatus"]): string {
  if (status === "settled") return "Đã hoàn tất đúng hẹn";
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return "Đang rà soát nghiệm thu";
  const hrs = Math.ceil(diffMs / 3_600_000);
  if (hrs < 48) return `Hạn: Còn ${hrs} giờ`;
  return `Hạn: Còn ${Math.ceil(hrs / 24)} ngày`;
}

function clampPrefillAmount50k(amount: number): number {
  const rounded = Math.round(amount / 50_000) * 50_000;
  return Math.max(200_000, Math.min(6_000_000, rounded));
}

function TierBadge({ level, label }: { level: 1 | 2 | 3; label: string }) {
  if (level === 3) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-900">
        ★ {label}
      </span>
    );
  }
  if (level === 2) {
    return (
      <span className="inline-flex items-center rounded-full border border-[#BFD0FA] bg-[#EEF3FF] px-2 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
      {label}
    </span>
  );
}

function BoardStatusPill({ item }: { item: CommunityBoardOrderDto }) {
  if (item.boardStatus === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        <span>{item.statusLabelVi}</span>
      </span>
    );
  }
  if (item.boardStatus === "review") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        <span>{item.statusLabelVi}</span>
      </span>
    );
  }
  if (item.boardStatus === "settled") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
        <CheckCircle2 className="h-3.5 w-3.5 text-slate-600" />
        <span>{item.statusLabelVi}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFD0FA] bg-[#EEF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
      <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
      <span>{item.statusLabelVi}</span>
    </span>
  );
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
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
        accent: "tham khảo giá & tiến độ thật.",
        description:
          "Xem các yêu cầu định hướng phương pháp & hướng dẫn chi tiết đang hoạt động trên AssignMart (ẩn danh 2 chiều qua @username và #K-xxxx). Bấm \"Đăng yêu cầu tương tự\" để lấy sẵn khung ngân sách phù hợp.",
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
      {/* Market Pulse Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="subpage-card subpage-card-featured">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Đang mở tìm cố vấn</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#06162D]">
            {openCount} đơn
          </div>
          <div className="mt-1 text-xs text-slate-500">
            100% đã khóa sẵn ngân sách an toàn tại sàn
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Đang hướng dẫn &amp; xem trước</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
              <Lock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#06162D]">
            {activeCount} đơn
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Cố vấn đặt cọc 15% cam kết đúng tiến độ
          </div>
        </div>

        <div className="subpage-card">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Khung ngân sách tham khảo</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-mono text-xl font-extrabold text-[#06162D]">
            200k – 2.500k
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Tự động tích lũy chi tiêu lên Cấp 2 (+2%) &amp; Cấp 3 (+4%)
          </div>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="mt-5 rounded-2xl border border-[#DCE5FA] bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[230px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo môn học: SPSS, Stata, Python, Marketing, Slide, Essay, @username..."
              className="w-full rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] py-2.5 pl-10 pr-9 text-xs text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:bg-white focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {(group !== "all" || status !== "ALL" || query !== "") && (
            <button
              type="button"
              onClick={() => {
                setGroup("all");
                setStatus("ALL");
                setQuery("");
              }}
              className="v4-btn-outline v4-btn-sm"
            >
              <X className="h-3.5 w-3.5" /> Đặt lại lọc
            </button>
          )}
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {GROUP_FILTERS.map((g) => {
            const count =
              g.id === "all"
                ? orders.length
                : orders.filter((o) => o.showcaseGroup === g.id).length;
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroup(g.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#2447E5] text-white shadow-[0_2px_0_#1532B5]"
                    : "border border-[#DCE5FA] bg-[#FAFBFD] text-slate-700 hover:bg-[#EEF4FF]"
                }`}
              >
                <span>{g.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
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
                      : "bg-[#F3F7FE] text-slate-600 hover:bg-[#E6EFFD] hover:text-[#1D4ED8]"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-500">
            Hiển thị <strong>{filtered.length}</strong> / {orders.length} yêu cầu
          </span>
        </div>
      </div>

      {/* Live Community Order Grid */}
      <div
        key={`${group}-${status}`}
        className="animate-panel-swap mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2"
      >
        {filtered.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
            Không tìm thấy yêu cầu nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          filtered.map((item) => {
            const prefillAmt = clampPrefillAmount50k(item.orderAmount);
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_8px_24px_-16px_rgba(6,22,45,0.10)] transition-[border-color,box-shadow] duration-150 hover:border-[#BFD0FA] hover:shadow-[0_14px_34px_-16px_rgba(36,71,229,0.16)]"
              >
                <div className="space-y-3">
                  {/* Top Metadata & Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-[#1D4ED8]">
                        #{item.orderCode}
                      </span>
                      <span className="rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[11px] font-semibold text-[#0B2559]">
                        {item.categoryName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {ACADEMIC_LEVEL_LABELS[item.academicLevel] ??
                          item.academicLevel}
                      </span>
                    </div>
                    <BoardStatusPill item={item} />
                  </div>

                  {/* Author Identity Row */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#06162D]">
                      {item.buyerUsername
                        ? `${item.buyerUsername} · ${item.buyerPublicCode}`
                        : `Khách ${item.buyerPublicCode}`}
                    </span>
                    <TierBadge
                      level={item.buyerTierLevel}
                      label={item.buyerTierBadgeVi}
                    />
                    <span className="text-[11px] text-slate-400">
                      · {formatRelativeVi(item.createdAt)}
                    </span>
                  </div>

                  {/* Title & Natural Brief */}
                  <div>
                    <h3 className="text-[15px] font-extrabold leading-snug text-[#06162D]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {item.publicSummary}
                    </p>
                  </div>

                  {/* Deliverables */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.deliverables.map((d) => (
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

                {/* Bottom Financial & Action Bar */}
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-lg font-extrabold tabular-nums text-[#06162D]">
                        {formatVndClient(item.orderAmount)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Cọc CTV 15%: {formatVndClient(item.workerStakeVnd)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B2559]">
                        <Clock className="h-3 w-3 text-[#1D4ED8]" />
                        {formatRemainingDueVi(item.deadlineAt, item.boardStatus)}
                      </span>
                      {item.workerAlias && (
                        <>
                          <span>·</span>
                          <span>Cố vấn {item.workerAlias}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/client/orders/new?muc-gia=${prefillAmt}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#2447E5]/20 bg-[#F4F7FF] px-3 py-1.5 text-xs font-bold text-[#1D4ED8] transition-colors hover:bg-[#2447E5] hover:text-white"
                    >
                      <span>Đăng yêu cầu tương tự</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {item.boardStatus === "open" &&
                      (isVerifiedContributor ? (
                        <Link
                          href="/mentor/market"
                          className="v4-btn-solid v4-btn-sm"
                        >
                          <span>Nhận đơn</span>
                          <ArrowRight className="h-3.5 w-3.5" />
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
                          className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                        >
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>Nhận đơn</span>
                        </button>
                      ))}
                  </div>
                </div>
                {item.boardStatus === "open" && !isVerifiedContributor && (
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
              bạn cần gửi hồ sơ đăng ký và được Ban Quản Trị xác duyệt trở thành{" "}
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
              <Link
                href="/mentor/kyc"
                className="v4-btn-solid v4-btn-sm"
              >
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
