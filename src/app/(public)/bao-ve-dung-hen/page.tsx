import type { Metadata } from "next";
import Link from "next/link";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { BRAND_CONFIG, formatVnd } from "@/config/brand";

export const metadata: Metadata = {
  title: "Bảo vệ đúng hẹn bằng khoản cọc 15% & mốc 72 giờ",
  description:
    "Cơ chế cam kết đúng giờ hai chiều tại AssignMart: người nhận bài đặt cọc 15%, trễ hẹn hoàn 100% gốc cộng đền 15% cọc cho khách; đúng hạn quá 72 giờ tự động giải ngân.",
  alternates: {
    canonical: "/bao-ve-dung-hen",
  },
};

export default function BaoVeDungHenPage() {
  const examplePrice = 1_000_000;
  const exampleStake = Math.round(examplePrice * BRAND_CONFIG.workerStakeRate);
  const exampleBuyerRefund = examplePrice + exampleStake;
  const exampleWorkerNet =
    Math.round(examplePrice * (1 - BRAND_CONFIG.platformFeeRate)) + exampleStake;

  return (
    <SharedSubpageShell
      eyebrow="Cam kết tiến độ bằng tiền thật"
      title="Bảo vệ đúng hẹn"
      accentTitle="cọc 15% chống bỏ ngang, mở khóa 72 giờ."
      description="Lời hứa suông không giữ được hạn nộp bài lúc nửa đêm. AssignMart ràng buộc trách nhiệm bằng khoản cọc 15% tiền thật từ phía người làm và bảo vệ thù lao người làm bằng đồng hồ tự giải ngân 72 giờ."
      ctaLabel="Đăng bài cam kết đúng hạn"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Nhận đơn uy tín #M-xxxx"
      secondaryCtaHref="/login?vai-tro=nguoi-lam"
    >
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-grid-2">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge mono">
                  Chiều 01 · Khi người làm trễ hẹn
                </span>
                <h3>Tự động hoàn 100% tiền gốc cộng đền 15% tiền cọc cho khách</h3>
                <p>
                  Hệ thống nhắc tiến độ ở mốc 50% và 80% quỹ thời gian. Nếu quá
                  hạn bàn giao mà chuyên gia chưa nộp bài hoặc bỏ ngang giữa
                  chừng, sàn lập tức thu hồi quyền giữ đơn và chuyển toàn bộ
                  tiền gốc cùng khoản cọc 15% vào ví khách đặt bài.
                </p>
                <ul className="subpage-check-list">
                  <li>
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
                    <span>
                      Ví dụ đơn {formatVnd(examplePrice)}: khách nhận về ngay{" "}
                      <strong>{formatVnd(exampleBuyerRefund)}</strong> (gồm{" "}
                      {formatVnd(examplePrice)} gốc + {formatVnd(exampleStake)}{" "}
                      đền bù).
                    </span>
                  </li>
                  <li>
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
                    <span>
                      Khách chủ động dùng số dư này đăng tìm chuyên gia mới hoặc
                      rút ngay về tài khoản ngân hàng.
                    </span>
                  </li>
                </ul>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge mono">
                  Chiều 02 · Khi nộp đúng hạn quá {BRAND_CONFIG.autoReleaseHours} giờ
                </span>
                <h3>
                  Khách quên bấm xác nhận sau {BRAND_CONFIG.autoReleaseHours} giờ
                  tự động giải ngân đủ tiền
                </h3>
                <p>
                  Ngay lúc người làm tải bản hoàn chỉnh lên phòng làm việc đúng
                  hạn, đồng hồ nghiệm thu {BRAND_CONFIG.autoReleaseHours} giờ bắt
                  đầu đếm ngược để khách đọc soi bản đóng dấu mờ. Nếu quá{" "}
                  {BRAND_CONFIG.autoReleaseHours} giờ khách bận thi cử quên bấm
                  duyệt và không gửi yêu cầu sửa bài, sàn tự động quyết toán.
                </p>
                <ul className="subpage-check-list">
                  <li>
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
                    <span>
                      Ví dụ đơn {formatVnd(examplePrice)}: người làm nhận đủ{" "}
                      <strong>{formatVnd(exampleWorkerNet)}</strong> (gồm 80%
                      thù lao ròng + hoàn 100% khoản cọc {formatVnd(exampleStake)}).
                    </span>
                  </li>
                  <li>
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
                    <span>
                      Chấm dứt tình trạng nộp bài xong bị ngâm tiền vô thời hạn.
                    </span>
                  </li>
                </ul>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Tính thử con số cọc 15% cho đúng mức giá bài tập của bạn</strong>
              <p>
                Mở công cụ tính phiếu hai cuống hoặc đăng nhập ngay để bắt đầu
                đơn hàng có cam kết tiến độ rõ ràng.
              </p>
            </div>
            <div className="subpage-footer-cta-btns">
              <Link className="btn btn-secondary" href="/khoa-coc-hai-dau">
                Mở bảng tính cọc
              </Link>
              <Link className="btn btn-primary" href="/login">
                Đăng nhập ngay
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
