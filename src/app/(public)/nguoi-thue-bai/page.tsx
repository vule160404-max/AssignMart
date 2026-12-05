import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Giải pháp cho Người đặt bài học thuật (Phí 0đ)",
  description:
    "Dành riêng cho sinh viên và học viên đặt bài trên AssignMart: phí dịch vụ 0đ từ 200.000đ, giấu kín trường lớp qua mã #K-xxxx, đọc bản đóng dấu mờ ưng ý mới trả tiền.",
  alternates: {
    canonical: "/nguoi-thue-bai",
  },
};

export default function NguoiThueBaiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Dành cho người đặt bài (#K-xxxx)"
      title="Đặt bài học thuật an tâm"
      accentTitle="phí dịch vụ 0đ, ưng bài mới trả."
      description="Bạn chỉ nạp đúng ngân sách bài làm từ 200.000đ vào két trung gian của sàn. Trường lớp được giấu kín hoàn toàn, chất lượng được kiểm chứng trực tiếp qua rèm soi bản thảo trước khi mở khóa thanh toán."
      ctaLabel="Đăng bài miễn phí ngay"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Xem 4 nhóm môn học"
      secondaryCtaHref="/nhom-mon-hoc"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">3 đặc quyền bảo vệ người thuê</p>
            <h2>Loại bỏ trọn vẹn rủi ro mất cọc, lộ thông tin và bài viết sơ sài</h2>
            <p>
              Mọi khâu từ lúc niêm yết đề bài tới khi tải tệp sạch về máy đều
              được thiết kế ưu tiên sự an toàn của người học.
            </p>
          </div>

          <div className="subpage-grid-3">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Đặc quyền 01</span>
                <h3>Phí dịch vụ 0đ cho mọi quy mô bài</h3>
                <p>
                  Dù bạn đặt chỉnh sửa slide 200.000đ hay khóa luận tốt nghiệp
                  nhiều chương, báo giá đơn bao nhiêu bạn chỉ quét VietQR nạp
                  đúng bấy nhiêu, không thu thêm bất kỳ đồng phụ phí nào.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Phí tạo đơn &amp; giữ két</span>
                <strong>0đ trọn đời</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Đặc quyền 02</span>
                <h3>Bảo mật tuyệt đối trường lớp &amp; tên thật</h3>
                <p>
                  Hệ thống tự cấp bí danh <strong className="mono">#K-xxxx</strong>{" "}
                  khi trao đổi trong phòng làm việc và tự động xóa sạch thông
                  tin tên tác giả lưu ẩn bên trong tệp Word, Excel, PowerPoint
                  trước khi bàn giao.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Định danh hiển thị</span>
                <strong className="mono">#K-xxxx</strong>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Đặc quyền 03</span>
                <h3>Kiểm duyệt bản đóng dấu mờ suốt 72 giờ</h3>
                <p>
                  Đọc kiểm tra trọn vẹn lập luận, công thức tính toán và nguồn
                  trích dẫn ngay trên trình duyệt. Bài sơ sài hoặc chép máy móc
                  từ AI đều bị phát hiện và yêu cầu sửa đúng đề trước khi trả
                  tiền.
                </p>
              </div>
              <div className="subpage-meta-row">
                <span>Thời gian đọc duyệt</span>
                <strong>72 giờ thong thả</strong>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Tạo đơn đầu tiên chỉ mất chưa đầy 60 giây</strong>
              <p>
                Đăng ký tài khoản ẩn danh, nhập yêu cầu đề bài kèm hạn nộp và để
                chuyên gia đặt cọc 15% nhận làm đúng tiến độ.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login?vai-tro=khach">
              Đăng nhập với vai trò Khách đặt bài
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
