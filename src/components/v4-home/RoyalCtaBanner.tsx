import Link from "next/link";
import { V4Icon, WatermarkALockSvg } from "./v4-icons";

export function RoyalCtaBanner() {
  return (
    <section
      className="v4-cta-section"
      id="bat-dau-ngay"
      aria-labelledby="v4-royal-cta-heading"
    >
      <div className="v4-wrap">
        <div className="v4-royal-banner">
          <WatermarkALockSvg className="v4-royal-watermark-left" />
          <WatermarkALockSvg className="v4-royal-watermark" />

          <div className="v4-royal-inner">
            <span className="v4-royal-pill">
              BẢO VỆ HAI CHIỀU · NHẬN BÀI TỪ 200.000đ
            </span>

            <h2 id="v4-royal-cta-heading">
              Sẵn sàng hợp tác học thuật đúng hẹn, minh bạch và kín đáo?
            </h2>

            <p className="v4-royal-sub">
              Mở tài khoản ẩn danh miễn phí để gửi đề bài với phí dịch vụ 0đ
              hoặc nhận các đơn đã xác thực sẵn ngân sách phù hợp chuyên môn của
              bạn.
            </p>

            <div className="v4-royal-actions">
              <Link href="/client/orders/new" className="v4-btn-banner-light">
                <span>Bắt đầu đăng bài miễn phí</span>
                <V4Icon name="arrow-right" className="v4-btn-arrow" />
              </Link>
              <Link
                href="/login?vai-tro=nguoi-lam"
                className="v4-btn-banner-ghost"
              >
                <span>Nhận bài làm chuyên gia</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RoyalCtaBanner;
