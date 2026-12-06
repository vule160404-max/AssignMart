import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { FAQ_ITEMS } from "@/data/part4-content";

export const metadata: Metadata = {
  title: "Trung tâm câu hỏi thường gặp (Hỏi đáp A-Z)",
  description:
    "Giải đáp trọn bộ câu hỏi thường gặp khi giao dịch trên AssignMart: đặt bài từ 200.000đ, quét VietQR, soi bản thảo đóng dấu mờ, hoàn cọc 15% và giải ngân 72 giờ.",
  alternates: {
    canonical: "/hoi-dap",
  },
};

const EXTRA_FAQ_GROUPS = [
  {
    kicker: "Nhóm 01 · Đặt bài & Thanh toán giữ tiền",
    heading: "Tạo đơn từ 200.000đ và nạp tiền VietQR",
    items: [
      FAQ_ITEMS[0],
      FAQ_ITEMS[1],
      FAQ_ITEMS[4],
      {
        id: "withdraw-unused-balance",
        question: "Đơn đăng lên chưa có người nhận mà tôi đổi ý thì rút tiền về được không?",
        answer:
          "Hoàn toàn được. Khi chưa có chuyên gia nào đặt cọc 15% khóa nhận đơn, bạn có thể bấm hủy đơn bất cứ lúc nào để 100% số tiền quay về ví cá nhân và rút thẳng về tài khoản ngân hàng nội địa.",
      },
    ],
  },
  {
    kicker: "Nhóm 02 · Kiểm duyệt bài & Cam kết tiến độ",
    heading: "Soi bản đóng dấu mờ, sửa bài và xử lý trễ hẹn",
    items: [
      FAQ_ITEMS[2],
      FAQ_ITEMS[3],
      {
        id: "revision-pause-clock",
        question: "Khi tôi bấm yêu cầu chỉnh sửa bài thì đồng hồ 72 giờ có chạy tiếp không?",
        answer:
          "Ngay khi bạn gửi yêu cầu chỉnh sửa hợp lệ theo đề bài gốc trong vòng 72 giờ, đồng hồ tự động mở khóa sẽ tạm dừng để người làm cập nhật bản mới, đảm bảo bạn không bao giờ bị ép giải ngân khi bài chưa đạt yêu cầu.",
      },
    ],
  },
  {
    kicker: "Nhóm 03 · Chuyên gia nhận đơn & Quyền riêng tư",
    heading: "Cọc trách nhiệm 15%, tự mở khóa 72 giờ và bảo mật #K-xxxx",
    items: [
      {
        id: "worker-stake-return",
        question: "Khoản cọc 15% của người nhận bài được hoàn trả vào lúc nào?",
        answer:
          "100% khoản cọc 15% được cộng trả về ví của người nhận bài ngay cùng lúc với tiền thù lao (khi khách bấm duyệt mở khóa bản sạch hoặc khi đồng hồ nghiệm thu 72 giờ tự động quyết toán).",
      },
      {
        id: "hidden-author-cleanup",
        question: "Làm sao đảm bảo tệp Word hay Excel tải về không còn lưu tên máy tính của người làm?",
        answer:
          "Trước khi đưa tệp vào kho bàn giao cho khách đặt bài, hệ thống tự động làm sạch toàn bộ thuộc tính tên tác giả và tên thiết bị lưu ẩn bên trong tệp .docx, .xlsx, .pptx và .pdf.",
      },
      {
        id: "both-roles-one-account",
        question:
          "Một tài khoản có thể vừa đặt định hướng phương pháp môn này vừa nhận hướng dẫn chi tiết môn sở trường khác không?",
        answer:
          "Có. AssignMart dùng cơ chế Tài khoản Thành viên Hợp nhất: trên cùng một tài khoản và một ví tiền, bạn có thể đăng yêu cầu tìm cố vấn bất cứ lúc nào và sau khi hoàn tất xét duyệt Cộng tác viên sẽ mở thêm quyền nhận hướng dẫn chi tiết các môn đúng sở trường của bạn.",
      },
    ],
  },
] as const;

export default function HoiDapPage() {
  return (
    <SharedSubpageShell
      eyebrow="Trung tâm hỗ trợ & Giải đáp"
      title="Hỏi thẳng, đáp gọn"
      accentTitle="mọi tình huống thực tế trên sàn."
      description="Tổng hợp đầy đủ các thắc mắc sát sườn nhất được chia theo 3 nhóm chủ đề: tạo đơn và nạp VietQR, soi bản đóng dấu mờ chống bài ẩu, cùng quy chế hoàn cọc cho hai vai trò."
      ctaLabel="Đăng nhập bắt đầu ngay"
      ctaHref="/login"
      secondaryCtaLabel="Xem quy tắc khóa cọc"
      secondaryCtaHref="/khoa-coc-hai-dau"
    >
      {EXTRA_FAQ_GROUPS.map((group, groupIdx) => (
        <section
          key={group.kicker}
          className={`subpage-sec${groupIdx % 2 === 1 ? " subpage-sec-alt" : ""}`}
        >
          <div className="wrap">
            <div className="subpage-sec-head">
              <p className="subpage-sec-kicker">{group.kicker}</p>
              <h2>{group.heading}</h2>
            </div>

            <div className="subpage-faq-group">
              {group.items.map((item, itemIdx) => (
                <details
                  key={item.id}
                  className="subpage-faq-details"
                  open={itemIdx === 0}
                >
                  <summary>
                    <span>{item.question}</span>
                    <span className="mono" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Đã nắm rõ cơ chế bảo vệ hai đầu?</strong>
              <p>
                Tạo tài khoản ẩn danh trong 30 giây để đăng bài miễn phí từ
                200.000đ hoặc chọn nhận đơn phù hợp trên sảnh.
              </p>
            </div>
            <div className="subpage-footer-cta-btns">
              <Link className="btn btn-primary" href="/login?vai-tro=khach">
                Đăng bài tìm người làm
              </Link>
              <Link
                className="btn btn-secondary"
                href="/login?vai-tro=nguoi-lam"
              >
                Nhận bài kiếm thu nhập
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
