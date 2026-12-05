import type { Metadata } from "next";
import Link from "next/link";
import { DualStubVoucher } from "@/components/DualStubVoucher";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { BRAND_CONFIG, formatVnd } from "@/config/brand";

export const metadata: Metadata = {
  title: "Khóa cọc hai đầu từ 200.000đ",
  description:
    "Tính thử phiếu bảo vệ hai chiều từ 200.000đ tới 6.000.000đ trên AssignMart: khách gửi tiền sàn giữ đọc ưng bài mới trả, người nhận đặt cọc 15% cam kết đúng hạn.",
  alternates: {
    canonical: "/khoa-coc-hai-dau",
  },
};

const SAMPLE_TIERS = [200_000, 500_000, 1_200_000, 2_500_000, 6_000_000] as const;

export default function KhoaCocHaiDauPage() {
  return (
    <SharedSubpageShell
      eyebrow="Cơ chế bảo vệ hai chiều"
      title="Khóa cọc hai đầu"
      accentTitle="sòng phẳng từ 200.000đ."
      description="Khách đặt bài gửi 100% học phí vào két sàn giữ hộ, người nhận làm đặt cọc 15% tiền túi cam kết tiến độ. Kéo thanh trượt dưới đây để tính thử từng con số minh bạch trước khi tạo đơn."
      ctaLabel="Đăng bài giữ cọc 0đ phí"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Xem sảnh đơn mẫu"
      secondaryCtaHref="/sanh-don"
    >
      <section className="subpage-sec">
        <div className="wrap subpage-voucher-layout">
          <div>
            <div className="subpage-sec-head">
              <p className="subpage-sec-kicker">Quy trình 3 bước ghép khóa</p>
              <h2>Tiền bài an toàn, tiến độ có người chịu trách nhiệm</h2>
              <p>
                Thay vì chuyển khoản liều qua nhóm chat dễ mất trắng, mỗi đơn
                hàng từ {formatVnd(BRAND_CONFIG.minOrderAmountVnd)} tới{" "}
                {formatVnd(BRAND_CONFIG.maxOrderSliderVnd)} đều được khóa hai
                cuống đối xứng trên cùng một phiếu giao dịch.
              </p>
            </div>

            <div className="subpage-faq-group">
              <article className="subpage-card subpage-card-featured">
                <div>
                  <span className="subpage-step-badge mono">Bước 01</span>
                  <h3>Khách gửi 100% tiền bài vào két sàn (Phí dịch vụ 0đ)</h3>
                  <p>
                    Bạn tự chọn ngân sách phù hợp từ 200.000đ. Khoản tiền này nằm
                    nguyên vẹn tại két trung gian của sàn, chưa chuyển cho người
                    làm cho tới khi bạn đọc duyệt bài hoàn chỉnh.
                  </p>
                </div>
              </article>

              <article className="subpage-card">
                <div>
                  <span className="subpage-step-badge mono">Bước 02</span>
                  <h3>Người nhận bài khóa 15% tiền cọc trách nhiệm</h3>
                  <p>
                    Chuyên gia muốn nhận đề bắt buộc trích 15% giá trị đơn từ ví
                    cá nhân để cam kết giao đúng giờ. Nếu bỏ ngang hoặc trễ hạn,
                    toàn bộ 15% cọc này tự động đền thẳng cho khách.
                  </p>
                </div>
              </article>

              <article className="subpage-card">
                <div>
                  <span className="subpage-step-badge mono">Bước 03</span>
                  <h3>Đọc bản đóng dấu mờ suốt 72 giờ rồi mới mở khóa</h3>
                  <p>
                    Khi ưng ý và bấm duyệt, bạn tải ngay tệp gốc sạch sẽ; người
                    làm nhận thù lao cùng 100% tiền cọc hoàn lại. Quá 72 giờ nếu
                    khách quên bấm và không yêu cầu sửa bài, sàn tự động quyết
                    toán bảo vệ công sức người làm.
                  </p>
                </div>
              </article>
            </div>
          </div>

          <DualStubVoucher />
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">Bảng đối chiếu nhanh</p>
            <h2>Ví dụ mức giữ tiền và tiền đền bù theo từng cỡ đơn</h2>
            <p>
              Mọi con số đều cố định theo công thức công khai ngay từ lúc tạo
              phiếu, không phát sinh phụ phí ẩn lúc bàn giao.
            </p>
          </div>

          <div className="subpage-table-wrap">
            <table className="subpage-table">
              <thead>
                <tr>
                  <th>Giá trị bài làm</th>
                  <th>Khách nạp giữ két (100%)</th>
                  <th>Người làm đặt cọc (15%)</th>
                  <th>Tổng hoàn khách nếu trễ hẹn</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE_TIERS.map((tier) => {
                  const stake = Math.round(tier * BRAND_CONFIG.workerStakeRate);
                  return (
                    <tr key={tier}>
                      <td>
                        <strong>{formatVnd(tier)}</strong>
                      </td>
                      <td>{formatVnd(tier)} (Phí 0đ)</td>
                      <td>{formatVnd(stake)}</td>
                      <td>
                        <strong>{formatVnd(tier + stake)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="subpage-callout" style={{ marginTop: "20px" }}>
            <div className="subpage-callout-copy">
              <strong>Sẵn sàng tạo phiếu bảo vệ cho bài tập của bạn?</strong>
              <p>
                Đăng nhập tài khoản ẩn danh #K-xxxx để tạo đơn thật từ 200.000đ
                hoặc chọn nhận đơn có sẵn tiền với mã #M-xxxx.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login">
              Đăng nhập tạo phiếu ngay
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
