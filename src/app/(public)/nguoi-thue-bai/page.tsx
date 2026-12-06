import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Giải pháp cho Người học đặt định hướng phương pháp (Phí 0đ)",
  description:
    "AssignMart giải quyết dứt điểm 3 nỗi lo khi tìm định hướng phương pháp và hướng dẫn chi tiết: chuyển tiền xong bị bùng, nhận tài liệu sơ sài và lộ thông tin cá nhân.",
  alternates: {
    canonical: "/nguoi-thue-bai",
  },
};

export default function NguoiThueBaiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Giải pháp cho Người học tìm định hướng phương pháp (#K-xxxx)"
      title="Hết lo mất cọc, lộ thông tin"
      accentTitle="xem kỹ bản hướng dẫn mới trả tiền."
      description="Khi tìm định hướng phương pháp hay hướng dẫn chi tiết tự phát trên nhóm chat, người học thường gặp cảnh chuyển cọc xong bị chặn, nhận tài liệu sơ sài sát giờ nộp hoặc bị lộ tên trường. AssignMart loại bỏ cả 3 rủi ro đó với phí đặt yêu cầu 0đ."
      ctaLabel="Đăng bài miễn phí ngay"
      ctaHref="/client/orders/new"
      secondaryCtaLabel="Xem sảnh đơn mẫu"
      secondaryCtaHref="/sanh-don"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">3 vấn đề lớn được giải quyết dứt điểm</p>
            <h2>So sánh cảnh giao dịch tự phát và cách AssignMart bảo vệ bạn</h2>
            <p>
              Mọi khoản tiền và tệp bài làm đều đi qua quy trình giữ hộ minh bạch,
              đơn giản và dễ theo dõi từ lúc đăng bài tới khi tải tệp sạch về máy.
            </p>
          </div>

          <div className="subpage-grid-3">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 01</span>
                <h3>Sợ chuyển cọc trước rồi bị chặn hoặc bỏ ngang</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Tiền bạn nạp được giữ an toàn
                  tại sàn (phí dịch vụ 0đ), chỉ giải ngân khi bạn bấm duyệt bài.
                  Người nhận bài phải đặt cọc 15% cam kết: nếu trễ hạn hoặc bỏ dở,
                  bạn nhận lại 100% tiền gốc cộng tiền đền bù ngay về ví.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Phí đặt bài cho khách</span>
                <strong>0đ trọn đời</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 02</span>
                <h3>Sợ nhận bản hướng dẫn sơ sài, sai phương pháp hoặc chép AI</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Cộng tác viên nộp bản xem
                  trước có dấu mờ ngay trên web. Bạn có trọn 72 giờ đọc kiểm tra từng
                  bảng số liệu, lập luận và yêu cầu chỉnh sửa miễn phí nếu chưa khớp
                  đề gốc rồi mới mở khóa thanh toán.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Thời gian kiểm tra bài</span>
                <strong>72 giờ + 48 giờ bảo hành</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Vấn đề 03</span>
                <h3>Sợ lộ tên thật, số điện thoại và thông tin trường lớp</h3>
                <p>
                  <strong>Cách sàn giải quyết:</strong> Hai bên chỉ trao đổi qua mã
                  ẩn danh <strong className="mono">#K-xxxx</strong> và Username tự
                  đặt. Phòng chat tự chặn SĐT/Zalo và hệ thống tự xóa tên tác giả ẩn
                  trong tệp Word, PowerPoint, PDF trước khi giao.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Bảo mật danh tính</span>
                <strong>Ẩn danh 2 chiều 100%</strong>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Đăng bài đầu tiên chỉ mất chưa đầy 60 giây</strong>
              <p>
                Đăng nhập 1 chạm bằng Google, đặt Username định danh duy nhất và
                theo dõi toàn bộ tiến độ định hướng phương pháp mốc 50% – 80% ngay trên web lẫn Telegram.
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
