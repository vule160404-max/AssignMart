import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Giải pháp cho Chuyên gia nhận bài (#M-xxxx)",
  description:
    "Nhận làm bài học thuật văn minh trên AssignMart: 100% đơn từ 200.000đ đã nạp sẵn đủ tiền vào két sàn, hoàn 100% cọc 15% khi giao đúng hạn và tự mở khóa sau 72 giờ.",
  alternates: {
    canonical: "/nguoi-nhan-bai",
  },
};

export default function NguoiNhanBaiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Dành cho chuyên gia thực hiện (#M-xxxx)"
      title="Nhận bài kiếm thu nhập"
      accentTitle="trên những đơn đã giữ sẵn tiền thật."
      description="Chấm dứt hoàn toàn cảnh thức trắng đêm hoàn thành bài tập rồi bị khách chặn liên lạc quỵt công. Trên AssignMart, bạn chỉ làm những đơn từ 200.000đ đã nạp đủ 100% ngân sách vào két sàn và được bảo vệ bằng mốc tự giải ngân 72 giờ."
      ctaLabel="Đăng ký nhận bài (#M-xxxx)"
      ctaHref="/login?vai-tro=nguoi-lam"
      secondaryCtaLabel="Xem sảnh đơn đang mở"
      secondaryCtaHref="/sanh-don"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">3 cam kết bảo vệ chất xám</p>
            <h2>Làm đúng đề, giao đúng giờ là chắc chắn nhận đủ thù lao</h2>
            <p>
              Cơ chế khóa tiền trước và tự động quyết toán giúp người làm bài
              tập trung tối đa vào chuyên môn thay vì lo đòi nợ.
            </p>
          </div>

          <div className="subpage-grid-3">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Bảo vệ 01</span>
                <h3>Chỉ niêm yết đơn đã nạp đủ tiền từ 200.000đ</h3>
                <p>
                  Đơn chưa quét VietQR nạp đủ 100% học phí sẽ không bao giờ xuất
                  hiện trên sảnh công khai. Khi bạn bấm nhận bài, tiền công của
                  đơn đó đã nằm sẵn an toàn trong két sàn.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Rủi ro bị bùng tiền</span>
                <strong>0% tuyệt đối</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Bảo vệ 02</span>
                <h3>Cọc uy tín 15% được hoàn lại nguyên vẹn 100%</h3>
                <p>
                  Khoản cọc 15% chỉ đóng vai trò giữ chữ tín tiến độ. Ngay khi
                  đơn hàng nghiệm thu hoàn tất, 100% tiền cọc này cộng cùng 80%
                  thù lao ròng được trả thẳng về ví cá nhân của bạn.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Hoàn trả tiền cọc</span>
                <strong>100% khi xong đơn</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Bảo vệ 03</span>
                <h3>Tự động mở khóa thù lao sau mốc 72 giờ</h3>
                <p>
                  Bản thảo bạn nộp được sàn tự phủ dấu mờ chống sao chép trộm.
                  Quá 72 giờ kể từ lúc nộp đúng hạn mà khách quên bấm duyệt và
                  không gửi yêu cầu sửa bài, hệ thống tự động giải ngân đủ tiền.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Mốc tự quyết toán</span>
                <strong>Sau 72 giờ</strong>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Chọn đơn đúng chuyên ngành của bạn ngay hôm nay</strong>
              <p>
                Tạo tài khoản nhận bí danh #M-xxxx miễn phí để mở quyền nhận đơn
                từ chỉnh sửa slide lẻ 200.000đ, chạy SPSS, Stata tới đồ án chuyên
                sâu.
              </p>
            </div>
            <Link
              className="btn btn-primary"
              href="/login?vai-tro=nguoi-lam"
            >
              Đăng nhập nhận đơn ngay
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
