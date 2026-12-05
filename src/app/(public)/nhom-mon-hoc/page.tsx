import type { Metadata } from "next";
import Link from "next/link";
import {
  SharedSubpageShell,
  SUBJECT_GROUP_GUIDES,
} from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "4 Nhóm môn học & học phần chủ lực từ 200.000đ",
  description:
    "Khám phá 4 nhóm học phần chủ lực trên AssignMart: Slide & Bài lẻ từ 200.000đ, Tiểu luận học phần, SPSS, Stata & Mã nguồn, cùng Đồ án & Luận văn.",
  alternates: {
    canonical: "/nhom-mon-hoc",
  },
};

const GROUP_DELIVERABLES: Readonly<Record<string, readonly string[]>> = {
  "slide-bai-le": [
    "Căn chỉnh bố cục, biểu đồ và hiệu ứng thuyết trình PowerPoint từ 200.000đ",
    "Giải bài tập Excel tài chính, kế toán quản trị giữ nguyên công thức từng ô",
    "Tóm tắt chương sách, bài tập cá nhân hàng tuần giao nhanh trong 12 - 48 giờ",
  ],
  "tieu-luan": [
    "Tiểu luận Kinh tế vĩ mô, Quản trị học, Thương mại quốc tế, Marketing, Luật",
    "Bài luận tiếng Anh học thuật trích dẫn chuẩn APA 7, Harvard hoặc MLA",
    "Đối chiếu số liệu báo cáo ngành và nguồn tài liệu học thuật rõ ràng",
  ],
  "spss-stata-code": [
    "Làm sạch bộ mẫu khảo sát, kiểm định độ tin cậy, EFA và hồi quy SPSS, Stata, R",
    "Đồ án lập trình Python, SQL, phân tích dữ liệu kèm sổ tay lệnh chạy mượt",
    "Giải thích chi tiết ý nghĩa từng bảng kết quả để dễ dàng bảo vệ trước lớp",
  ],
  "do-an-luan-van": [
    "Tổng quan tài liệu nghiên cứu quốc tế và xây dựng mô hình lý thuyết",
    "Triển khai trọn gói hoặc từng chương khóa luận tốt nghiệp, đồ án cuối khóa",
    "Ngân sách linh hoạt tới 6.000.000đ, giữ kín 100% danh tính trường lớp",
  ],
};

export default function NhomMonHocPage() {
  return (
    <SharedSubpageShell
      eyebrow="Danh mục chuyên môn trên sàn"
      title="4 nhóm học phần chủ lực"
      accentTitle="từ bài lẻ 200.000đ tới khóa luận."
      description="Dù bạn chỉ cần làm đẹp bộ slide thuyết trình sáng mai hay cần chuyên gia đồng hành xử lý mô hình định lượng phức tạp, mọi nhóm môn học đều áp dụng chung chuẩn khóa cọc hai đầu và đọc duyệt 72 giờ."
      ctaLabel="Đăng đề bài theo môn học"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Mở toàn bộ sảnh đơn"
      secondaryCtaHref="/sanh-don"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-grid-2">
            {SUBJECT_GROUP_GUIDES.map((group, idx) => {
              const items = GROUP_DELIVERABLES[group.slug] ?? [];
              return (
                <article
                  key={group.slug}
                  className={`subpage-card${
                    idx === 0 ? " subpage-card-featured" : ""
                  }`}
                >
                  <div>
                    <span className="subpage-step-badge mono">
                      Nhóm 0{idx + 1} · {group.budgetRange}
                    </span>
                    <h3>{group.title}</h3>
                    <p>{group.summary}</p>

                    <ul className="subpage-check-list">
                      {items.map((point) => (
                        <li key={point}>
                          <svg
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            aria-hidden="true"
                            className="subpage-check-icon"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="subpage-meta-row">
                    <span>{group.stakeNote}</span>
                    <Link
                      className="subpage-inline-link"
                      href={`/sanh-don?nhom=${group.slug}`}
                    >
                      <span>Xem đơn trên sảnh</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Môn học của bạn có yêu cầu định dạng riêng của khoa?</strong>
              <p>
                Chỉ cần đính kèm tệp hướng dẫn trình bày ngay khi đăng bài,
                chuyên gia nhận đơn sẽ căn chỉnh chuẩn xác trước khi nộp bản xem
                trước.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login?vai-tro=khach">
              Đăng yêu cầu môn học
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
