import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Điều khoản bảo vệ hai chiều & Tiêu chí đối soát",
  description:
    "Quy tắc vận hành trên AssignMart: điều khoản khóa cọc hai chiều từ 200.000đ, tiêu chí đối soát theo đề bài gốc và chính sách bảo mật danh tính #K-xxxx, #M-xxxx.",
  alternates: {
    canonical: "/dieu-khoan",
  },
};

export default function DieuKhoanPage() {
  return (
    <SharedSubpageShell
      eyebrow="Quy chế vận hành minh bạch"
      title="Điều khoản &amp; đối soát"
      accentTitle="rõ ràng từng quyền lợi hai bên."
      description="Bộ quy tắc ngắn gọn, dễ hiểu giúp cả người đặt bài (#K-xxxx) và người nhận làm (#M-xxxx) nắm chắc tiêu chuẩn bàn giao, thời hạn nghiệm thu và cơ chế bảo vệ tài chính."
      ctaLabel="Đồng ý & Đăng nhập"
      ctaHref="/login"
      secondaryCtaLabel="Xem biểu phí sàn"
      secondaryCtaHref="/bieu-phi"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-grid-2">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Điều 01</span>
                <h3>Quy tắc bảo vệ tài chính hai chiều</h3>
                <p>
                  Khách đặt bài nạp đủ 100% giá trị đơn (tối thiểu 200.000đ, phí
                  dịch vụ 0đ) vào két sàn trước khi đơn mở nhận. Người nhận bài
                  khóa khoản cọc trách nhiệm bằng 15% giá trị đơn.
                </p>
                <p>
                  Nếu người nhận trễ hạn hoặc tự ý hủy ngang sau khi đã khóa
                  đơn, hệ thống hoàn trả 100% tiền gốc cộng 15% tiền cọc đền bù
                  vào ví khách. Nếu nộp bài đúng hạn và sau 72 giờ khách không
                  bấm yêu cầu sửa theo đề gốc, đơn tự động quyết toán cho người
                  làm.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Điều 02</span>
                <h3>Tiêu chí đối soát chất lượng theo đề bài gốc</h3>
                <p>
                  Mọi yêu cầu chỉnh sửa hoặc khiếu nại chất lượng đều được đối
                  soát khách quan dựa trên nội dung đề bài gốc và thỏa thuận đã
                  ghi nhận trong phòng làm việc của đơn #AM-xxxx.
                </p>
                <p>
                  Khách có quyền yêu cầu hoàn thiện miễn phí các phần thiếu hụt
                  so với đề ban đầu trong suốt 72 giờ soi bản đóng dấu mờ. Các
                  yêu cầu phát sinh thêm chương mục mới ngoài đề gốc cần được hai
                  bên thống nhất tạo phụ lục riêng.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Điều 03</span>
                <h3>Chính sách bảo mật danh tính &amp; phòng chat</h3>
                <p>
                  Thành viên giao tiếp hoàn toàn qua mã ẩn danh #K-xxxx và
                  #M-xxxx. Hệ thống nghiêm cấm hành vi trao đổi số điện thoại,
                  tài khoản mạng xã hội, hộp thư cá nhân hoặc đường dẫn ngoài
                  sàn nhằm lách quy trình bảo vệ.
                </p>
                <p>
                  Cố tình gửi thông tin liên hệ riêng chạm ngưỡng 3/3 lần cảnh
                  báo sẽ bị tạm khóa quyền nhắn tin 15 phút; mọi giao dịch tự ý
                  chuyển ra ngoài sàn sẽ không thuộc phạm vi bảo lãnh tiền cọc.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Điều 04</span>
                <h3>Chuẩn mực sử dụng tài liệu tham khảo hợp pháp</h3>
                <p>
                  Sản phẩm bàn giao qua AssignMart đóng vai trò tài liệu tham
                  khảo học thuật, hướng dẫn xử lý dữ liệu thống kê, gợi ý cấu
                  trúc lập luận và chuẩn hóa hình thức trình bày phục vụ nghiên
                  cứu, ôn tập hợp pháp.
                </p>
                <p>
                  Sàn từ chối mọi yêu cầu thi hộ trực tuyến, làm giả giấy tờ
                  hành chính hoặc vi phạm pháp luật hiện hành của Việt Nam.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Cần giải đáp thêm về tình huống cụ thể?</strong>
              <p>
                Tra cứu nhanh trung tâm câu hỏi thường gặp hoặc đăng nhập tài
                khoản để nhận hỗ trợ trực tiếp trên từng mã đơn.
              </p>
            </div>
            <div className="subpage-footer-cta-btns">
              <Link className="btn btn-secondary" href="/policies">
                Xem đầy đủ 8 Chính sách Pháp lý
              </Link>
              <Link className="btn btn-primary" href="/login">
                Đăng nhập với Google
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
