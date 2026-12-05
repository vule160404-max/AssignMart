"use client";

import { useState } from "react";
import Link from "next/link";
import { AmIcon } from "@/components/icons/AmIcon";
import type { PublicOrderCardDto } from "@/modules/orders/dto-mapper";
import { CountdownBadge } from "./CountdownBadge";

export interface OrderForumTableProps {
  orders: PublicOrderCardDto[];
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 6;

function formatVndSafe(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

function getAcademicLevelLabel(level: string): string {
  switch (level) {
    case "UNDERGRAD":
      return "Đại học";
    case "MASTER":
      return "Thạc sĩ";
    case "DOCTORAL":
      return "Tiến sĩ";
    default:
      return "Học thuật";
  }
}

function getStatusMeta(status: string, reviewStars: number | null) {
  switch (status) {
    case "PUBLISHED_OPEN":
      return {
        label: "Đang mở nhận đơn",
        ringMode: "open" as const,
        pct: 100,
        color: "#059669",
      };
    case "IN_PROGRESS":
    case "SUBMITTED_QA_PENDING":
      return {
        label: "Đang thực hiện",
        ringMode: "progress" as const,
        pct: 58,
        color: "#12489B",
      };
    case "DELIVERED_AWAITING_CLIENT":
      return {
        label: "Chờ khách xem bài",
        ringMode: "progress" as const,
        pct: 85,
        color: "#D97706",
      };
    case "REVISION_REQUESTED":
      return {
        label: "Đang chỉnh sửa thêm",
        ringMode: "progress" as const,
        pct: 72,
        color: "#D97706",
      };
    case "COMPLETED_WARRANTY_HOLD":
      return {
        label: "Đang bảo hành 48 giờ",
        ringMode: "open" as const,
        pct: 100,
        color: "#059669",
      };
    case "SETTLED":
      return {
        label: reviewStars ? `Hoàn thành · ${reviewStars.toFixed(1)} sao` : "Đã hoàn thành",
        ringMode: "open" as const,
        pct: 100,
        color: "#059669",
      };
    default:
      return {
        label: "Đang xử lý",
        ringMode: "progress" as const,
        pct: 40,
        color: "#64748B",
      };
  }
}

function LinearStatusIndicator({
  status,
  reviewStars,
}: {
  status: string;
  reviewStars: number | null;
}) {
  const meta = getStatusMeta(status, reviewStars);

  if (meta.ringMode === "open") {
    return (
      <span className="board-status">
        <svg
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="board-ring-icon"
        >
          <circle cx="8" cy="8" r="6" stroke="#059669" strokeWidth="1.6" />
          <path
            d="M5.5 8.1L7.2 9.7L10.6 6.3"
            stroke="#059669"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{meta.label}</span>
      </span>
    );
  }

  const dashOffset = Number(
    (RING_CIRCUMFERENCE * (1 - meta.pct / 100)).toFixed(2)
  );

  return (
    <span className="board-status">
      <svg
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="board-ring-svg"
      >
        <circle cx="8" cy="8" r="6" stroke="#E2E8F0" strokeWidth="1.7" />
        <circle
          cx="8"
          cy="8"
          r="6"
          stroke={meta.color}
          strokeWidth="1.7"
          strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span>{meta.label}</span>
    </span>
  );
}

export function OrderForumTable({ orders }: OrderForumTableProps) {
  const [viewMode, setViewMode] = useState<"list" | "cards">("list");

  if (orders.length === 0) {
    return (
      <div className="subpage-card items-center py-12 text-center">
        <AmIcon name="inbox-empty" cushion="none" size={32} className="text-slate-400" />
        <div>
          <h3>Chưa tìm thấy đơn nào khớp bộ lọc</h3>
          <p>
            Hãy thử bỏ bộ lọc nhóm môn học, đổi từ khóa hoặc đăng bài mới lên sảnh để nhận hỗ trợ
            ngay.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link href="/marketplace" className="v4-btn-outline v4-btn-sm">
            Xem tất cả đơn
          </Link>
          <Link href="/client/orders/new" className="v4-btn-solid v4-btn-sm">
            <span>Đăng bài mới</span>
            <span className="v4-btn-arrow" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Count + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="board-count-note">
          Đang hiển thị <strong className="text-[#0B2559]">{orders.length}</strong> đơn đã giữ đủ
          ngân sách trên sàn
        </span>

        <div
          role="group"
          aria-label="Chọn kiểu hiển thị sảnh đơn"
          className="inline-flex items-center gap-1 rounded-xl border border-[#0B1528]/14 bg-white p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              viewMode === "cards"
                ? "bg-[#E8F1FE] text-[#12489B]"
                : "text-slate-600 hover:bg-[#FAFBFD] hover:text-[#0B2559]"
            }`}
          >
            <AmIcon name="layout-grid" cushion="none" size={14} className="shrink-0" />
            <span>Xem dạng thẻ</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              viewMode === "list"
                ? "bg-[#E8F1FE] text-[#12489B]"
                : "text-slate-600 hover:bg-[#FAFBFD] hover:text-[#0B2559]"
            }`}
          >
            <AmIcon name="list-rows" cushion="none" size={14} className="shrink-0" />
            <span>Xem danh sách gọn</span>
          </button>
        </div>
      </div>

      {viewMode === "list" ? (
        /* V4 Signature .board-frame Table with SVG Status Rings */
        <div className="board-frame">
          <div className="board-head" aria-hidden="true">
            <span>Mã đơn</span>
            <span>Bài cần làm &amp; hạn giao</span>
            <span>Giá gửi két &amp; cọc</span>
            <span>Tiến độ đơn</span>
            <span style={{ textAlign: "right" }}>Chi tiết</span>
          </div>

          <div className="board-rows" role="list">
            {orders.map((order) => {
              const isInHouse = order.mentorBondAmount === 0 && order.mentorBondLocked;
              return (
                <div key={order.id} className="board-row" role="listitem">
                  <div className="board-row-top-mobile">
                    <Link
                      href={`/orders/${order.orderCode}`}
                      className="board-code hover:underline"
                    >
                      #{order.orderCode}
                    </Link>
                    <div className="board-status-mobile">
                      <LinearStatusIndicator
                        status={order.status}
                        reviewStars={order.reviewStars}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/orders/${order.orderCode}`}
                    className="board-code board-code-desktop hover:text-[#12489B] hover:underline"
                  >
                    #{order.orderCode}
                  </Link>

                  <div className="board-main min-w-0">
                    <Link
                      href={`/orders/${order.orderCode}`}
                      title={order.title}
                      className="board-title block break-words [overflow-wrap:anywhere] hover:text-[#12489B]"
                    >
                      {order.title}
                    </Link>
                    <p className="board-meta">
                      <Link
                        href={`/marketplace?category=${encodeURIComponent(order.categorySlug)}`}
                        className="font-semibold text-[#12489B] hover:underline"
                      >
                        {order.categoryName}
                      </Link>
                      <span aria-hidden="true"> · </span>
                      <span>{getAcademicLevelLabel(order.academicLevel)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{order.clientAlias}</span>
                      {order.isUrgent && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-red-700">
                            <AmIcon name="flame-urgent" cushion="none" size={12} className="shrink-0" />
                            Gấp &lt; 24g
                          </span>
                        </>
                      )}
                      {order.reviewStars !== null && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                            <AmIcon name="star-solid" cushion="none" size={12} className="text-amber-500" />
                            {order.reviewStars.toFixed(1)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="board-money">
                    <strong className="board-price tabular-nums">
                      {formatVndSafe(order.orderAmount)}
                    </strong>
                    <span className="board-stake tabular-nums">
                      {isInHouse
                        ? "Đội ngũ sàn"
                        : `Cọc cam kết: ${formatVndSafe(order.mentorBondAmount)}`}
                    </span>
                  </div>

                  <div className="board-status-desktop flex flex-col gap-1">
                    <LinearStatusIndicator
                      status={order.status}
                      reviewStars={order.reviewStars}
                    />
                    <CountdownBadge
                      deadlineAt={order.deadlineAt}
                      status={order.status}
                      compact
                    />
                  </div>

                  <div className="board-action">
                    <Link
                      className="board-claim-link"
                      href={`/orders/${order.orderCode}`}
                    >
                      <span>{order.status === "PUBLISHED_OPEN" ? "Xem & nhận" : "Xem đơn"}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="board-footer">
            <p className="board-footer-note">
              100% đơn niêm yết trên sảnh đều đã nạp đủ ngân sách thật vào két trung gian của sàn.
            </p>
            <div className="board-footer-actions">
              <Link className="v4-btn-solid v4-btn-sm" href="/client/orders/new">
                <span>Đăng bài mới (Phí 0đ)</span>
              </Link>
              <Link className="v4-btn-outline v4-btn-sm" href="/mentor/market">
                Vào chợ chuyên gia
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* V4 Card View (.subpage-grid-2 + .subpage-card) */
        <div className="subpage-grid-2">
          {orders.map((order) => {
            const isInHouse = order.mentorBondAmount === 0 && order.mentorBondLocked;
            return (
              <article
                key={order.id}
                className="subpage-card transition-[border-color,box-shadow] duration-150 hover:border-[#12489B]/35"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/orders/${order.orderCode}`}
                      className="font-mono text-xs font-bold text-[#0B2559] hover:underline"
                    >
                      #{order.orderCode}
                    </Link>
                    <LinearStatusIndicator
                      status={order.status}
                      reviewStars={order.reviewStars}
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/marketplace?category=${encodeURIComponent(order.categorySlug)}`}
                      className="subpage-step-badge mb-0"
                    >
                      {order.categoryName}
                    </Link>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {getAcademicLevelLabel(order.academicLevel)}
                    </span>
                    {order.isClientEscrow100Locked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <AmIcon name="check-circle" cushion="none" size={12} className="shrink-0" />
                        Sàn giữ đủ tiền
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/orders/${order.orderCode}`}
                    title={order.title}
                    className="mt-2.5 block break-words [overflow-wrap:anywhere] text-[16px] font-bold leading-snug text-[#0B1528] hover:text-[#12489B]"
                  >
                    {order.title}
                  </Link>
                  <p className="line-clamp-2 break-words [overflow-wrap:anywhere]">
                    {order.publicSummary}
                  </p>
                </div>

                <div>
                  <div className="my-3 grid grid-cols-3 gap-2 border-y border-dashed border-[#0B1528]/14 py-3 tabular-nums">
                    <div>
                      <div className="text-[11px] text-slate-500">Ngân sách</div>
                      <strong className="font-mono text-sm font-extrabold text-[#0B2559]">
                        {formatVndSafe(order.orderAmount)}
                      </strong>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Cọc cam kết</div>
                      <strong className="font-mono text-xs font-bold text-slate-800">
                        {isInHouse ? "Miễn cọc" : formatVndSafe(order.mentorBondAmount)}
                      </strong>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Hạn giao</div>
                      <CountdownBadge
                        deadlineAt={order.deadlineAt}
                        status={order.status}
                        compact
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <AmIcon name="shield-check" cushion="none" size={14} className="text-[#12489B]" />
                      {order.clientAlias}
                    </span>
                    <Link
                      href={`/orders/${order.orderCode}`}
                      className="board-claim-link"
                    >
                      <span>Xem chi tiết</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default OrderForumTable;
