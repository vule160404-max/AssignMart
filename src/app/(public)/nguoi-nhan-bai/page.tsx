import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Giải pháp cho Cộng tác viên định hướng phương pháp & hướng dẫn chi tiết",
  description:
    "AssignMart giải quyết nỗi lo lớn nhất của cố vấn học thuật: 100% yêu cầu đã giữ sẵn đủ ngân sách thật, bản hướng dẫn đóng dấu mờ chống sao chép và tự giải ngân sau 72 giờ.",
  alternates: {
    canonical: "/nguoi-nhan-bai",
  },
};

export default function NguoiNhanBaiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Giải pháp cho Cộng tác viên / Cố vấn học thuật (#M-xxxx)"
      title="Hướng dẫn chi tiết đúng chuyên môn,"
      accentTitle="chắc chắn nhận đủ thù lao."
      description="Chấm dứt cảnh thức đêm soạn định hướng phương pháp và hướng dẫn chi tiết xong rồi bị chặn liên lạc, chê bai vô lý để quỵt công. Trên AssignMart, mọi yêu cầu mở nhận đều đã có sẵn ngân sách thật tại sàn."
      ctaLabel="Đăng nhập làm Cộng tác viên"
      ctaHref="/login"
      secondaryCtaLabel="Xem sảnh đơn mẫu"
      secondaryCtaHref="/sanh-don"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">3 vấn đề của cộng tác viên được giải quyết tận gốc</p>
            <h2>Tập trung 100% vào chất lượng bài làm thay vì lo đi đòi tiền</h2>
            <p>
              Từ lúc bạn nhận đơn cho tới lúc rút tiền công về tài khoản ngân hàng,
              mọi quyền lợi của cộng tác viên đều được bảo vệ tự động bằng quy chế rõ ràng.
            </p>
          </div>

          <div className="subpage-grid-3">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 01</span>
                <h3>Sợ soạn hướng dẫn chi tiết xong nhưng người học không trả thù lao</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Đơn chưa nạp đủ 100% ngân
                  sách không bao giờ được mở nhận. Khi bạn nhận đơn, toàn bộ tiền
                  công đã nằm khóa sẵn tại sàn — hoàn toàn không có rủi ro bị bùng.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Rủi ro bị quỵt công</span>
                <strong>0% tuyệt đối</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 02</span>
                <h3>Sợ gửi bài xem thử rồi bị khách lấy mất nội dung</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Tệp bài bạn nộp được sàn tự
                  động đóng dấu mờ chống sao chép. Tệp gốc hoàn chỉnh chỉ mở khóa tải
                  về sau khi khách bấm xác nhận nghiệm thu và tiền công chuyển vào ví bạn.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Bảo vệ chất xám</span>
                <strong>Đóng dấu mờ tự động</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 03</span>
                <h3>Sợ khách nhận bài xong im lặng kéo dài không chịu duyệt</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Quá 72 giờ kể từ khi bạn nộp
                  bài đúng hạn mà khách không bấm yêu cầu chỉnh sửa theo đề gốc, hệ
                  thống tự động hoàn lại 100% tiền cọc 15% cộng đủ tiền công về ví để
                  bạn rút về ngân hàng bằng mã PIN 6 số.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Tự giải ngân khi khách im lặng</span>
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
              <strong>Đăng ký làm Cộng tác viên / Cố vấn học tập ngay hôm nay</strong>
              <p>
                Đăng nhập Google, đặt Username rồi gửi hồ sơ xét duyệt Cộng tác
                viên để nhận các yêu cầu định hướng phương pháp &amp; hướng dẫn
                chi tiết từ 200.000đ đến SPSS, Stata, đồ án chuyên sâu.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login">
              Đăng nhập với Google ngay
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
