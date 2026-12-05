"use client";

import Link from "next/link";
import { BRAND_CONFIG, formatVnd } from "@/config/brand";
import { DualStubVoucher } from "@/components/DualStubVoucher";
import { useLiveMetrics } from "@/components/LiveMetricsProvider";

export function HeroSection() {
  const { state, flashDirection } = useLiveMetrics();

  const rollFlashClass =
    flashDirection === "up"
      ? " flash-up"
      : flashDirection === "down"
      ? " flash-down"
      : "";

  return (
    <section className="hero-sec">
      <div className="wrap hero-grid">
        <div>
          <div className="live-counter-bar" aria-live="polite">
            <span className="pulse-dot" aria-hidden="true" />
            <span>
              Sàn đang giữ{" "}
              <strong className={`num-roll${rollFlashClass}`} id="live-pool-vnd">
                {formatVnd(state.totalPoolVnd)}
              </strong>{" "}
              của{" "}
              <strong className={`num-roll${rollFlashClass}`} id="live-order-cnt">
                {state.activeOrders}
              </strong>{" "}
              đơn đang làm
            </span>
          </div>

          <h1>
            Chợ Assignment <span className="serif-voice">khóa cọc hai đầu.</span>
          </h1>
          <p className="hero-lead">
            Khách gửi tiền sàn giữ, đọc ưng bài mới trả. Người nhận đặt cọc 15%
            giữ chữ tín, trễ hẹn đền ngay cho khách.
          </p>

          <div className="hero-btns">
            <Link className="btn btn-primary" href="/login?vai-tro=khach">
              Đăng bài tìm người làm
            </Link>
            <Link
              className="btn btn-secondary"
              href="/login?vai-tro=nguoi-lam"
            >
              Nhận bài kiếm thu nhập
            </Link>
          </div>

          <div className="hero-facts">
            <div className="fact-item">
              <strong>Từ 200k</strong>
              <span>Nhận từ bài lẻ, làm slide tới luận văn</span>
            </div>
            <div className="fact-item">
              <strong>1 giây</strong>
              <span>Quét mã VietQR nổi tiền khớp đơn ngay</span>
            </div>
            <div className="fact-item">
              <strong>{BRAND_CONFIG.autoReleaseHours} giờ</strong>
              <span>Đọc kiểm tra bài kỹ rồi mới trả tiền</span>
            </div>
          </div>
        </div>

        <DualStubVoucher />
      </div>
    </section>
  );
}
