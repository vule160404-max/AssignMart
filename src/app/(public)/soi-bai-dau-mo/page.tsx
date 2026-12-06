import type { Metadata } from "next";
import Link from "next/link";
import { SecurityVaultSection } from "@/components/SecurityVaultSection";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Soi bài đóng dấu mờ trước khi trả tiền",
  description:
    "Trải nghiệm rèm soi bản thảo đóng dấu mờ trên AssignMart: đọc kiểm tra trọn vẹn lập luận, bảng biểu và công thức suốt 72 giờ trước khi mở khóa giải ngân.",
  alternates: {
    canonical: "/soi-bai-dau-mo",
  },
};

export default function SoiBaiDauMoPage() {
  return (
    <SharedSubpageShell
      eyebrow="Kiểm duyệt chất lượng trực quan"
      title="Soi trọn bản thảo"
      accentTitle="ưng ý mới mở khóa trả tiền."
      description="Không còn cảnh chuyển tiền xong mới nhận tệp sơ sài hoặc sai đề. Tại AssignMart, bạn được đọc kiểm tra toàn bộ các chương, bảng số liệu và trích dẫn qua lớp dấu mờ bảo vệ ngay trên trình duyệt trước khi quyết định giải ngân."
      ctaLabel="Đăng bài có quyền soi trước"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Tìm hiểu khóa cọc 2 đầu"
      secondaryCtaHref="/khoa-coc-hai-dau"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">Bảo vệ công bằng cho cả hai phía</p>
            <h2>Vì sao rèm dấu mờ vừa chống bài ẩu vừa chống tải trộm?</h2>
            <p>
              Cơ chế xem trước hai lớp giải quyết dứt điểm nỗi sợ lớn nhất của cả
              người học tìm định hướng phương pháp lẫn cố vấn soạn hướng dẫn chi tiết.
            </p>
          </div>

          <div className="subpage-grid-3">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">01 · Đọc trọn 100%</span>
                <h3>Kiểm tra từng lập luận và bảng kết quả</h3>
                <p>
                  Khách đặt bài xem rõ toàn bộ cấu trúc chương mục, hệ số kiểm
                  định thống kê và danh mục tài liệu tham khảo để đối chiếu sát
                  sao với đề bài gốc.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">02 · Chống sao chép</span>
                <h3>Khóa bôi đen và phủ dấu chìm khi chưa duyệt</h3>
                <p>
                  Khi đơn chưa giải ngân, bản xem trước được phủ lớp dấu mờ bảo
                  vệ chất xám để không ai có thể tải trộm tệp sạch rồi từ chối
                  thanh toán.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">03 · Tải bản sạch</span>
                <h3>Bấm duyệt mở ngay tệp gốc sạch thông tin ẩn</h3>
                <p>
                  Ngay khoảnh khắc bạn bấm xác nhận ưng bài, hệ thống mở khóa
                  tệp Word, Excel, PowerPoint hoặc mã nguồn sạch 100% tên tác giả
                  lưu ẩn để bạn tải về máy.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <SecurityVaultSection />

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Bạn có trọn 72 giờ để kiểm tra và yêu cầu chỉnh sửa đúng đề</strong>
              <p>
                Nếu phát hiện phần nào thiếu ý so với đề bài ban đầu, bạn bấm
                yêu cầu bổ sung ngay trong phòng làm việc để tạm dừng đồng hồ
                nghiệm thu cho tới khi hoàn thiện.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login?vai-tro=khach">
              Tạo tài khoản đặt bài ngay
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
