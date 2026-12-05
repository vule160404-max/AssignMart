import Link from "next/link";
import { BRAND_CONFIG } from "@/config/brand";
import { formatVnd } from "@/lib/codes";
import { AmIcon } from "@/components/icons/AmIcon";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export default function RulesAndCharterPage() {
  const tierRows = [
    {
      name: "Mới tham gia",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      note: `Tối thiểu ${formatVnd(BRAND_CONFIG.minMentorBondVnd)} mỗi bài. Dành cho người vừa được sàn duyệt bằng cấp.`,
    },
    {
      name: "Chính thức",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      note: "Đã hoàn thành tốt nhiều bài đúng hẹn và nhận đánh giá cao từ khách.",
    },
    {
      name: "Ưu tú",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      note: "Hạng cao nhất: giảm phí vận hành sàn và giảm mức cọc cam kết.",
    },
    {
      name: "Đội ngũ của sàn",
      bondPct: "Miễn cọc",
      feePct: "0%",
      note: "Bài do đội ngũ chuyên môn trực thuộc sàn trực tiếp làm và đảm bảo đúng hẹn.",
    },
  ];

  return (
    <SharedSubpageShell
      eyebrow="Quy định bảo vệ hai chiều"
      title="Quy tắc bảo vệ"
      accentTitle="rõ ràng từ đầu."
      description={`Mọi quy định tại ${BRAND_CONFIG.name} được thiết kế sòng phẳng để khách đặt bài không sợ mất tiền oan, còn người làm bài giỏi không sợ làm xong mà bị quỵt công.`}
      ctaLabel="Vào sảnh tìm bài"
      ctaHref="/marketplace"
      secondaryCtaLabel="Tính thử phiếu 2 cuống"
      secondaryCtaHref="/khoa-coc-hai-dau"
    >
      {/* 4 Key Numbers */}
      <section className="subpage-sec">
        <div className="wrap">
          <div className="subpage-grid-4">
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge">Sàn giữ tiền hộ</span>
                <h3 className="mono text-2xl font-extrabold text-[#059669]">100%</h3>
                <p>Khách gửi đủ vào két sàn, hoàn 100% nếu hủy trước khi có người nhận.</p>
              </div>
            </article>
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Cọc cam kết tối thiểu</span>
                <h3 className="mono text-2xl font-extrabold text-[#0B2559]">
                  {formatVnd(BRAND_CONFIG.minMentorBondVnd)}
                </h3>
                <p>Người làm đặt cọc giữ chữ tín, hoàn 100% cùng thù lao khi xong bài.</p>
              </div>
            </article>
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Bảo hành chỉnh sửa</span>
                <h3 className="mono text-2xl font-extrabold text-[#12489B]">
                  {BRAND_CONFIG.warrantyHours} giờ
                </h3>
                <p>Hỗ trợ chỉnh sửa kỹ thuật sau khi khách đồng ý nhận bài.</p>
              </div>
            </article>
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Thời gian đọc duyệt</span>
                <h3 className="mono text-2xl font-extrabold text-amber-700">
                  {BRAND_CONFIG.autoAcceptHours} giờ
                </h3>
                <p>Khách có trọn 72 giờ đọc bản dấu mờ trước khi hệ thống tự mở khóa.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Dual Protection Rules */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-6">
          <div className="subpage-sec-head">
            <p className="subpage-sec-kicker">Bảo vệ tài chính &amp; tiến độ</p>
            <h2>Tiền của bạn được giữ như thế nào?</h2>
          </div>

          <div className="subpage-grid-2">
            <article className="subpage-card subpage-card-featured">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="buyer-scholar" cushion="md" size={18} />
                  <h3>Đối với khách đặt bài (#K-xxxx)</h3>
                </div>
                <ul className="subpage-check-list">
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Đặt mức giá mong muốn, gửi đủ 100% vào két sàn (phí dịch vụ 0đ).
                    </span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Hủy đơn trước khi có chuyên gia nhận hoặc sàn từ chối duyệt: hoàn 100% ngay về
                      ví.
                    </span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Nếu người làm bỏ dở hoặc trễ hạn: nhận lại 100% tiền gốc cộng 50% tiền cọc
                      phạt bồi thường.
                    </span>
                  </li>
                </ul>
              </div>
            </article>

            <article className="subpage-card">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="worker-pro" cushion="md" size={18} />
                  <h3>Đối với chuyên gia nhận bài (#M-xxxx)</h3>
                </div>
                <ul className="subpage-check-list">
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Chỉ nhận đơn đã có sẵn 100% tiền trong két sàn, không lo bị quỵt công.
                    </span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Nộp bài có bản xem trước đóng dấu mờ bảo vệ chất xám; bản gốc chỉ mở khi khách
                      đồng ý nhận bài.
                    </span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">
                      <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
                    </span>
                    <span>
                      Nhận lại 100% tiền cọc cam kết cùng thù lao ngay sau khi hoàn tất.
                    </span>
                  </li>
                </ul>
              </div>
            </article>
          </div>

          {/* Tier Fee Table */}
          <div className="subpage-table-wrap">
            <table className="subpage-table">
              <thead>
                <tr>
                  <th>Cấp độ chuyên gia</th>
                  <th>Cọc cam kết đúng hẹn</th>
                  <th>Phí vận hành sàn</th>
                  <th>Giải thích</th>
                </tr>
              </thead>
              <tbody>
                {tierRows.map((row) => (
                  <tr key={row.name}>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    <td className="mono font-bold">{row.bondPct}</td>
                    <td className="mono font-bold text-[#12489B]">{row.feePct}</td>
                    <td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Privacy Rules */}
          <div className="subpage-callout">
            <div className="subpage-callout-copy">
              <strong>Bảo mật ẩn danh 2 chiều &amp; tự động xóa tên thật ẩn trong file</strong>
              <p>
                Phòng chat tự động chặn SĐT, Zalo, email và ảnh chứa mã QR cá nhân để bảo vệ cả hai
                bên. Mọi tệp Word / PDF tải lên đều được xóa sạch tên tác giả ẩn và đổi tên chuẩn
                theo mã đơn.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/escrow-verify" className="v4-btn-outline v4-btn-sm">
                Kiểm tra tiền giữ hộ
              </Link>
              <Link href="/marketplace" className="v4-btn-solid v4-btn-sm">
                Vào sảnh đơn &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
