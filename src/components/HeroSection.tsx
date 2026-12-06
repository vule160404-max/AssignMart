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
            Định hướng phương pháp <span className="serif-voice">&amp; hướng dẫn chi tiết.</span>
          </h1>
          <p className="hero-lead">
            Người học gửi ngân sách sàn giữ, kiểm tra kỹ bản hướng dẫn mới trả. Cố vấn đặt cọc 15%
            cam kết đúng hẹn, trễ hạn đền ngay cho người học.
          </p>

          <div className="hero-btns">
            <Link className="btn btn-primary" href="/login">
              Đăng yêu cầu định hướng
            </Link>
            <Link
              className="btn btn-secondary"
              href="/mentor/kyc"
            >
              Đăng ký Cố vấn hướng dẫn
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
