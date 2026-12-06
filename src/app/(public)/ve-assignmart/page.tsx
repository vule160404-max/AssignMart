import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Về AssignMart & Chuẩn mực vận hành",
  description:
    "Tìm hiểu câu chuyện hình thành và chuẩn mực vận hành của AssignMart với tuyên ngôn Tri thức đúng hẹn, giá trị trao tay cùng cơ chế khóa cọc hai đầu sòng phẳng.",
  alternates: {
    canonical: "/ve-assignmart",
  },
};

export default function VeAssignMartPage() {
  return (
    <SharedSubpageShell
      eyebrow="Câu chuyện & Chuẩn mực vận hành"
      title="Xây dựng chuẩn mực mới"
      accentTitle="cho hợp tác học thuật minh bạch."
      description="AssignMart ra đời để xóa bỏ cảnh chuyển khoản mù mờ qua hội nhóm tự phát, nơi người học dễ mất cọc sát giờ nộp còn người làm chân chính lại thường xuyên bị bùng tiền công."
      ctaLabel="Tham gia sàn ngay"
      ctaHref="/login"
      secondaryCtaLabel="Xem điều khoản bảo vệ"
      secondaryCtaHref="/dieu-khoan"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-manifesto">
            <p className="subpage-manifesto-quote">
              &quot;Tri thức đúng hẹn, giá trị trao tay.&quot;
            </p>
            <p>
              Tuyên ngôn vận hành xuyên suốt mọi tính năng của AssignMart: mỗi
              đề bài được gửi gắm từ 200.000đ đều phải có chữ tín bảo chứng bằng
              cọc thật, và mỗi giờ lao động chất xám đúng hạn đều phải được đền
              đáp xứng đáng, đúng lúc.
            </p>
          </div>

          <div className="subpage-grid-3" style={{ marginTop: "24px" }}>
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Trụ cột 01</span>
                <h3>Sòng phẳng hai chiều bằng con số thực</h3>
                <p>
                  Không đứng về riêng một phía nào: két sàn giữ 100% tiền bài
                  của khách để chống làm ẩu, đồng thời khóa 15% cọc trách nhiệm
                  của người nhận và đặt mốc tự mở khóa 72 giờ để chống ngâm tiền.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Trụ cột 02</span>
                <h3>Tôn trọng tuyệt đối quyền riêng tư</h3>
                <p>
                  Danh tính thành viên được tách biệt hoàn toàn khỏi phòng trao
                  đổi qua hệ thống mã #K-xxxx và #M-xxxx, đi kèm quy trình làm
                  sạch thông tin tác giả lưu ẩn trong từng tệp tài liệu.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Trụ cột 03</span>
                <h3>Hỗ trợ tham khảo học thuật văn minh</h3>
                <p>
                  Khuyến khích người học sử dụng tài liệu tham khảo, bảng kiểm
                  định số liệu và hướng dẫn giải bài để nắm vững phương pháp
                  nghiên cứu hợp pháp, nói không với sao chép máy móc vô nghĩa.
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
              <strong>Đồng hành cùng cộng đồng học thuật trên khắp Việt Nam</strong>
              <p>
                Trải nghiệm ngay sảnh đơn minh bạch hoặc tạo tài khoản ẩn danh
                để bắt đầu đơn hàng đầu tiên từ 200.000đ. Hotline hỗ trợ trực
                tiếp:{" "}
                <a
                  href="tel:+84334438325"
                  className="font-mono font-bold text-[#1D4ED8] hover:underline"
                >
                  0334438325
                </a>{" "}
                hoặc{" "}
                <a
                  href="tel:+84916045202"
                  className="font-mono font-bold text-[#1D4ED8] hover:underline"
                >
                  0916045202
                </a>
                .
              </p>
            </div>
            <div className="subpage-footer-cta-btns">
              <Link className="btn btn-secondary" href="/sanh-don">
                Khám phá sảnh đơn
              </Link>
              <Link className="btn btn-primary" href="/login">
                Tạo tài khoản ngay
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
