import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Cẩm nang 5 quy tắc đặt bài và bàn giao điểm cao",
  description:
    "Bỏ túi 5 quy tắc vàng khi đặt bài và nghiệm thu học thuật trên AssignMart giúp bảo mật danh tính tuyệt đối, tránh phải sửa đi sửa lại và đạt kết quả cao.",
  alternates: {
    canonical: "/cam-nang",
  },
};

const HANDBOOK_RULES = [
  {
    step: "Quy tắc 01",
    title: "Ghi rõ đề bài gốc, thang điểm và chuẩn trích dẫn ngay từ đầu",
    detail:
      "Nêu cụ thể giới hạn số từ (ví dụ 2.200 từ), chuẩn trích dẫn bắt buộc (APA 7, Harvard, IEEE), phần mềm sử dụng (SPSS 26, Stata 18, Python) và thời hạn mong muốn nhận bản nháp trước giờ nộp chính thức ít nhất 12 giờ.",
  },
  {
    step: "Quy tắc 02",
    title: "Che thông tin cá nhân trên tệp đề bài đính kèm",
    detail:
      "Trước khi tải ảnh chụp đề cương hoặc bảng câu hỏi lên sàn, bạn nên xóa tên thật, mã số sinh viên và tên lớp học phần để giữ trọn vẹn tính riêng tư song hành cùng bí danh #K-xxxx.",
  },
  {
    step: "Quy tắc 03",
    title: "Chỉ trao đổi trong phòng làm việc ẩn danh của sàn",
    detail:
      "Mọi thỏa thuận về dàn ý, biến số và yêu cầu chỉnh sửa lưu trên phòng chat ẩn danh đều là căn cứ bảo vệ tiền cọc của bạn. Tuyệt đối không chuyển sang nhắn tin riêng bên ngoài làm mất quyền bảo lãnh hai chiều.",
  },
  {
    step: "Quy tắc 04",
    title: "Soi kỹ lập luận, công thức ô tính trên bản đóng dấu mờ suốt 72 giờ",
    detail:
      "Khi người làm nộp bài, hãy dành thời gian kiểm tra đối chiếu từng mục với thang chấm điểm gốc, kiểm tra văn phong tự nhiên và yêu cầu điều chỉnh ngay nếu có chi tiết chưa khớp đề bài.",
  },
  {
    step: "Quy tắc 05",
    title: "Làm chủ nội dung tham khảo trước khi thuyết trình hoặc nộp bài",
    detail:
      "Sau khi mở khóa tải tệp sạch đã xóa thông tin tác giả lưu ẩn, bạn nên đọc hiểu trọn vẹn phương pháp tính toán, rà soát lại lời văn theo phong cách cá nhân để tự tin phản biện câu hỏi trên lớp.",
  },
] as const;

export default function CamNangPage() {
  return (
    <SharedSubpageShell
      eyebrow="Kinh nghiệm thực chiến học thuật"
      title="Cẩm nang 5 quy tắc"
      accentTitle="đặt bài an toàn, nghiệm thu điểm tốt."
      description="Một đề bài rõ ràng ngay từ phút đầu giúp chuyên gia báo đúng tiến độ, hạn chế tối đa việc sửa lại sát giờ và phát huy trọn vẹn sức mạnh bảo vệ của phiếu khóa cọc hai đầu."
      ctaLabel="Áp dụng đăng bài ngay"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Xem câu hỏi thường gặp"
      secondaryCtaHref="/hoi-dap"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-faq-group">
            {HANDBOOK_RULES.map((rule, idx) => (
              <article
                key={rule.step}
                className={`subpage-card${
                  idx === 0 ? " subpage-card-featured" : ""
                }`}
              >
                <div>
                  <span className="subpage-step-badge mono">{rule.step}</span>
                  <h3>{rule.title}</h3>
                  <p>{rule.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Kiểm tra thử mức cọc và phí 0đ cho bài tập sắp tới</strong>
              <p>
                Tính nhanh giá trị khóa hai chiều từ 200.000đ hoặc vào thẳng
                cổng đăng nhập để tạo đơn bảo mật.
              </p>
            </div>
            <div className="subpage-footer-cta-btns">
              <Link className="btn btn-secondary" href="/khoa-coc-hai-dau">
                Tính thử mức cọc
              </Link>
              <Link className="btn btn-primary" href="/login?vai-tro=khach">
                Tạo đơn miễn phí
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
