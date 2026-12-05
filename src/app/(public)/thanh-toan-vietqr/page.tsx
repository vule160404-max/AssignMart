import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { formatOrderCode, formatVietQrMemo, formatVnd } from "@/config/brand";

export const metadata: Metadata = {
  title: "Thanh toán VietQR khớp đơn tự động 1 giây",
  description:
    "Minh họa quy trình quét mã VietQR khớp đơn tự động trong 1 giây tại AssignMart: tạo mã nội dung AMxxxx, ngân hàng báo có, gắn tích xanh lên sảnh và đối soát tự động.",
  alternates: {
    canonical: "/thanh-toan-vietqr",
  },
};

export default function ThanhToanVietQrPage() {
  const sampleCode = formatOrderCode(8524);
  const sampleMemo = formatVietQrMemo(8524);
  const sampleAmount = formatVnd(550_000);

  return (
    <SharedSubpageShell
      eyebrow="Cổng giữ tiền tự động 24/7"
      title="Quét mã VietQR"
      accentTitle="nổi tiền khớp đơn trong 1 giây."
      description="Không cần chụp màn hình biên lai gửi quản trị viên hay chờ đợi duyệt tay qua đêm. Hệ thống tự động gắn mã đơn riêng biệt cho từng giao dịch chuyển khoản ngân hàng nội địa suốt 24/7."
      ctaLabel="Đăng nhập để tạo đơn & nạp tiền"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Tính thử phiếu giữ cọc"
      secondaryCtaHref="/khoa-coc-hai-dau"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">Chu trình 4 trạng thái liên hoàn</p>
            <h2>Từ lúc mở ứng dụng ngân hàng tới khi đơn sáng tích xanh trên sảnh</h2>
            <p>
              Ví dụ minh họa cho đơn tiểu luận {sampleCode} với ngân sách{" "}
              {sampleAmount} và nội dung chuyển khoản định danh{" "}
              <strong className="mono">{sampleMemo}</strong>.
            </p>
          </div>

          <div className="subpage-grid-4">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Trạng thái 01</span>
                <h3>Tạo mã nội dung AMxxxx</h3>
                <p>
                  Ngay khi lưu đề bài nháp, hệ thống cấp mã chuyển khoản riêng
                  kiểu <strong className="mono">AMxxxx</strong> (ví dụ{" "}
                  <strong className="mono">{sampleMemo}</strong>) điền sẵn cả số
                  tiền lẫn nội dung trên mã quét.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Nội dung tự điền</span>
                <strong className="mono">{sampleMemo}</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Trạng thái 02</span>
                <h3>Ngân hàng báo có tức thì</h3>
                <p>
                  Bạn mở ứng dụng ngân hàng bất kỳ quét mã và xác nhận chuyển{" "}
                  {sampleAmount}. Tín hiệu báo có được ghi nhận tự động trong 1
                  giây kể cả lúc 2 giờ sáng hay ngày nghỉ lễ.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Tốc độ ghi nhận</span>
                <strong>~1 giây (24/7)</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Trạng thái 03</span>
                <h3>Gắn tích xanh lên sảnh đơn</h3>
                <p>
                  Đơn {sampleCode} lập tức bật huy hiệu tích xanh xác thực đã
                  giữ đủ 100% tiền tại két sàn và mở cho chuyên gia đặt cọc 15%
                  nhận làm ngay.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Hiển thị sảnh</span>
                <strong>Đã giữ đủ tiền</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Trạng thái 04</span>
                <h3>Đối soát tự động an toàn</h3>
                <p>
                  Lỡ chuyển dư tiền được cộng thẳng vào ví cá nhân; chuyển thiếu
                  báo rõ phần chênh lệch cần bù; quên ghi mã{" "}
                  <strong className="mono">AMxxxx</strong> có công cụ tra cứu mã
                  ngân hàng để khớp lại.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Thất lạc giao dịch</span>
                <strong>0% rủi ro</strong>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>
                Lưu ý quan trọng: Thao tác nạp tiền thật chỉ thực hiện sau khi
                đăng nhập
              </strong>
              <p>
                Trang công khai này không hiển thị số tài khoản nhận tiền để
                tránh nhầm lẫn chuyển khoản khi chưa có mã đơn. Mọi thao tác tạo
                mã VietQR cá nhân hóa và nạp tiền thật đều thực hiện bên trong
                khu vực tài khoản sau khi truy cập /login.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login">
              Đi tới cổng đăng nhập
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
