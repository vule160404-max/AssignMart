import type { Metadata } from "next";
import Link from "next/link";
import { SecurityVaultSection } from "@/components/SecurityVaultSection";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Phòng hợp tác ẩn danh #K-xxxx & #M-xxxx",
  description:
    "Trải nghiệm phòng làm việc ẩn danh trên AssignMart: giấu kín tên thật và trường lớp qua mã #K-xxxx và #M-xxxx, tự động chặn lộ số điện thoại, Zalo, email riêng.",
  alternates: {
    canonical: "/phong-an-danh",
  },
};

export default function PhongAnDanhPage() {
  return (
    <SharedSubpageShell
      eyebrow="Quyền riêng tư học thuật"
      title="Phòng hợp tác ẩn danh"
      accentTitle="kín tên thật, sạch dấu vết tệp."
      description="Mọi cuộc trao đổi đề bài và nộp bản thảo trên AssignMart đều diễn ra qua cặp bí danh #K-xxxx và #M-xxxx. Bộ lọc 4 lớp tự động che thông tin liên hệ riêng mà không bao giờ chặn nhầm số liệu học thuật."
      ctaLabel="Nhận mã ẩn danh #K-xxxx"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Đăng ký mã #M-xxxx"
      secondaryCtaHref="/login?vai-tro=nguoi-lam"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">4 lớp lá chắn tự động</p>
            <h2>Bảo vệ tuyệt đối danh tính trường lớp và tiền cọc hai đầu</h2>
            <p>
              Giao dịch ngoài luồng là nguyên nhân số một khiến người thuê bị ép
              giá thêm hoặc làm lộ thông tin trường lớp. Phòng làm việc của sàn
              ngăn chặn rủi ro này ngay từ khung gõ tin nhắn.
            </p>
          </div>

          <div className="subpage-grid-4">
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Lớp 01</span>
                <h3>Chặn số điện thoại chèn ký tự</h3>
                <p>
                  Tự động che mọi đầu số di động nội địa và quốc tế kể cả khi cố
                  tình chèn dấu chấm, khoảng trắng, gạch chéo hoặc ký tự tàng
                  hình.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Lớp 02</span>
                <h3>Nhận diện số đánh vần bằng chữ</h3>
                <p>
                  Phát hiện chuỗi đọc số điện thoại bằng tiếng Việt có dấu lẫn
                  không dấu, nhưng cho phép 100% số từ, mẫu khảo sát và mốc năm
                  nghiên cứu đi qua mượt mà.
                </p>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">Lớp 03</span>
                <h3>Khóa liên kết và hộp thư ngoài sàn</h3>
                <p>
                  Ngăn chuyển hướng sang ứng dụng nhắn tin cá nhân, hộp thư điện
                  tử riêng hoặc đường dẫn lưu trữ bên ngoài không qua kiểm duyệt.
                </p>
              </div>
            </article>

            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">Lớp 04</span>
                <h3>Quét ảnh mã vạch &amp; làm sạch tệp</h3>
                <p>
                  Từ chối ảnh chụp mã liên hệ cá nhân và tự động xóa sạch tên
                  tác giả lưu ẩn bên trong thuộc tính tệp Word, Excel, PDF trước
                  khi giao cho khách.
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
              <strong>Tự gõ thử bất kỳ câu nhắn nào ngay tại hộp thử nghiệm phía trên</strong>
              <p>
                Khi đăng nhập thật, hệ thống cấp ngay bí danh cố định để bạn yên
                tâm trao đổi tài liệu học tập mà không lộ tên trường hay số điện
                thoại cá nhân.
              </p>
            </div>
            <Link className="btn btn-primary" href="/login">
              Mở phòng làm việc ẩn danh
            </Link>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
