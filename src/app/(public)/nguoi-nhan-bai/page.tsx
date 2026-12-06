import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Giải pháp cho Cộng tác viên / Cố vấn học tập (#M-xxxx)",
  description:
    "AssignMart giải quyết nỗi lo lớn nhất của cộng tác viên nhận bài: 100% đơn đã giữ sẵn đủ tiền thật, bản xem trước dấu mờ chống chép trộm và tự giải ngân sau 72 giờ.",
  alternates: {
    canonical: "/nguoi-nhan-bai",
  },
};

export default function NguoiNhanBaiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Giải pháp cho Cộng tác viên / Cố vấn học tập (#M-xxxx)"
      title="Làm bài đúng chuyên môn,"
      accentTitle="chắc chắn nhận đủ tiền công."
      description="Chấm dứt cảnh thức đêm hoàn thành bài xong rồi bị khách chặn liên lạc, chê bai vô lý để quỵt công hoặc hẹn trả tiền mãi không thấy. Trên AssignMart, mọi đơn hàng đều đã có sẵn tiền thật tại sàn."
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
                <h3>Sợ nhận bài làm xong nhưng khách không trả tiền</h3>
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
                Đăng nhập Google, chọn vai trò Cộng tác viên và gửi bằng cấp xác
                minh để nhận đơn từ bài tập lẻ 200.000đ đến đồ án, SPSS, luận văn.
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
