"use client";

import { useState } from "react";
import Link from "next/link";
import { formatVnd } from "@/config/brand";
import {
  filterShowcaseOrders,
  SHOWCASE_CATEGORY_FILTERS,
  SHOWCASE_ORDERS,
  type ShowcaseCategory,
  type ShowcaseOrder,
} from "@/data/showcase-orders";

const RING_CIRCUMFERENCE = 2 * Math.PI * 6;

function LinearStatusIndicator({ order }: { order: ShowcaseOrder }) {
  if (order.status === "open") {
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
          <circle
            cx="8"
            cy="8"
            r="6"
            stroke="#059669"
            strokeWidth="1.6"
          />
          <path
            d="M5.5 8.1L7.2 9.7L10.6 6.3"
            stroke="#059669"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{order.statusLabel}</span>
      </span>
    );
  }

  const clampedPct = Math.max(0, Math.min(100, order.progressPct));
  const dashOffset = Number(
    (RING_CIRCUMFERENCE * (1 - clampedPct / 100)).toFixed(2)
  );
  const strokeColor = order.status === "review" ? "#D97706" : "#12489B";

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
        <circle
          cx="8"
          cy="8"
          r="6"
          stroke="#E2E8F0"
          strokeWidth="1.7"
        />
        <circle
          cx="8"
          cy="8"
          r="6"
          stroke={strokeColor}
          strokeWidth="1.7"
          strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span>{order.statusLabel}</span>
    </span>
  );
}

export function PublicOrderBoard() {
  const [activeCategory, setActiveCategory] = useState<ShowcaseCategory>("all");
  const visibleOrders = filterShowcaseOrders(activeCategory);

  return (
    <section className="sec" id="sanh-don">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-eyebrow">Sảnh đơn tiêu biểu trên sàn</p>
            <h2>Đơn mới đã nạp sẵn tiền</h2>
            <p>
              100% bài niêm yết dưới đây đều đã được khách gửi đủ tiền vào két
              sàn, trải đều từ bài lẻ 200.000đ tới đồ án và luận văn.
            </p>
          </div>
        </div>

        <div className="board-frame">
          <div className="board-toolbar">
            <div
              className="cat-tabs"
              role="tablist"
              aria-label="Lọc đơn mẫu theo ngành học"
            >
              {SHOWCASE_CATEGORY_FILTERS.map((tab) => {
                const count =
                  tab.id === "all"
                    ? SHOWCASE_ORDERS.length
                    : filterShowcaseOrders(tab.id).length;
                const isActive = activeCategory === tab.id;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`cat-tab${isActive ? " active" : ""}`}
                    onClick={() => setActiveCategory(tab.id)}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <span className="board-count-note">
              Đang hiển thị {visibleOrders.length} đơn mẫu
            </span>
          </div>

          <div className="board-head" aria-hidden="true">
            <span>Mã đơn</span>
            <span>Bài cần làm &amp; hạn giao</span>
            <span>Giá gửi két &amp; cọc 15%</span>
            <span>Tiến độ đơn</span>
            <span style={{ textAlign: "right" }}>Nhận bài</span>
          </div>

          <div className="board-rows" role="list">
            {visibleOrders.map((order) => (
              <div
                key={order.codeParam}
                className="board-row"
                role="listitem"
              >
                <div className="board-row-top-mobile">
                  <span className="board-code">{order.displayCode}</span>
                  <div className="board-status-mobile">
                    <LinearStatusIndicator order={order} />
                  </div>
                </div>

                <span className="board-code board-code-desktop">
                  {order.displayCode}
                </span>

                <div className="board-main">
                  <h3 className="board-title">{order.title}</h3>
                  <p className="board-meta">
                    <span>{order.categoryLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{order.subjectNote}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="board-due">{order.dueLabel}</span>
                  </p>
                </div>

                <div className="board-money">
                  <strong className="board-price">
                    {formatVnd(order.priceVnd)}
                  </strong>
                  <span className="board-stake">
                    Cọc 15%: {formatVnd(order.workerStakeVnd)}
                  </span>
                </div>

                <div className="board-status-desktop">
                  <LinearStatusIndicator order={order} />
                </div>

                <div className="board-action">
                  {order.status === "open" ? (
                    <Link
                      className="board-claim-link"
                      href={`/login?vai-tro=nguoi-lam&ma-don=${order.codeParam}`}
                    >
                      <span>Nhận đơn</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  ) : (
                    <span className="board-taken-note">
                      {order.workerAlias} đang nhận
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="board-footer">
            <p className="board-footer-note">
              Đây là bảng niêm yết minh họa trên trang chủ. Đăng nhập tài khoản
              để xem toàn bộ sảnh đơn thời gian thực, đăng bài mới từ 200.000đ
              hoặc đặt cọc nhận đơn.
            </p>
            <div className="board-footer-actions">
              <Link
                className="btn btn-primary btn-sm"
                href="/login"
              >
                Đăng nhập vào sảnh đơn
              </Link>
              <Link
                className="btn btn-secondary btn-sm"
                href="/login?vai-tro=khach"
              >
                Đăng bài miễn phí
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
