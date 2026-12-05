import Link from "next/link";
import { AmIcon } from "@/components/icons/AmIcon";
import type {
  MentorDossierDto,
  PlatformPublicStatsDto,
} from "@/modules/orders/dto-mapper";

export interface TrustSidebarProps {
  stats: PlatformPublicStatsDto;
  topMentors: MentorDossierDto[];
}

function formatVndSafe(val: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.trunc(val))}đ`;
}

function getTierLabel(tier: string) {
  switch (tier) {
    case "TIER_3_ELITE":
      return "Ưu tú";
    case "TIER_2_VERIFIED":
      return "Chính thức";
    case "IN_HOUSE_ADMIN":
      return "Đội ngũ sàn";
    default:
      return "Mới tham gia";
  }
}

export function TrustSidebar({ stats, topMentors }: TrustSidebarProps) {
  return (
    <aside className="space-y-4">
      {/* 1. Real-Time Platform Numbers */}
      <section className="subpage-card subpage-card-featured">
        <div>
          <div className="flex items-center gap-2.5">
            <AmIcon name="dual-lock" cushion="md" size={18} />
            <div>
              <span className="subpage-step-badge mb-0">Số liệu thực tế</span>
              <h3 className="mt-1">Ngân sách đang giữ tại sàn</h3>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-[#F3F7FE] p-3.5">
            <div className="text-xs font-medium text-slate-600">
              Tổng tiền bảo vệ hai chiều
            </div>
            <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#0B2559]">
              {formatVndSafe(stats.activeEscrowPoolVnd)}
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-1 border-t border-[#12489B]/15 pt-2 text-[11px] tabular-nums text-slate-600">
              <span>Khách: {formatVndSafe(stats.activeClientEscrowVnd)}</span>
              <span>Cọc làm bài: {formatVndSafe(stats.activeMentorBondVnd)}</span>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-100 text-xs">
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Tỷ lệ giao đúng hẹn</span>
              <strong className="font-mono tabular-nums text-[#059669]">
                {stats.averageOnTimeRate.toFixed(1)}%
              </strong>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Chuyên gia đã duyệt bằng</span>
              <strong className="font-mono tabular-nums text-[#0B2559]">
                {stats.verifiedMentorsCount} người
              </strong>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Đơn đang mở nhận</span>
              <strong className="font-mono tabular-nums text-[#12489B]">
                {stats.openOrdersCount} đơn
              </strong>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-slate-600">Đơn đã hoàn tất</span>
              <strong className="font-mono tabular-nums text-[#0B2559]">
                {stats.settledOrdersCount} đơn
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick Receipt Lookup */}
      <section className="subpage-card">
        <div>
          <div className="flex items-center gap-2.5">
            <AmIcon name="shield-seal" cushion="xs" size={16} />
            <h3>Kiểm tra tiền giữ hộ</h3>
          </div>
          <p>
            Nhập mã đơn (<span className="mono">AM-...</span>) hoặc mã chuyển khoản để kiểm tra
            biên nhận khóa tiền thật.
          </p>
          <form action="/escrow-verify" method="get" className="mt-3 flex gap-2">
            <input
              type="text"
              name="code"
              required
              autoCapitalize="characters"
              autoCorrect="off"
              enterKeyHint="search"
              placeholder="Nhập mã AM-..."
              className="min-w-0 flex-1 rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] px-3 py-2 font-mono text-base text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-xs"
            />
            <button
              type="submit"
              className="v4-btn-solid v4-btn-sm shrink-0 cursor-pointer"
            >
              Tra cứu
            </button>
          </form>
        </div>
      </section>

      {/* 3. Top Rated Helpers */}
      <section className="subpage-card">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AmIcon name="worker-pro" cushion="xs" size={16} />
              <h3>Chuyên gia uy tín</h3>
            </div>
            <Link href="/mentors" className="subpage-inline-link text-xs">
              Xem hết &rarr;
            </Link>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {topMentors.length === 0 ? (
              <p>Chưa có hồ sơ chuyên gia nào được duyệt.</p>
            ) : (
              topMentors.slice(0, 5).map((mentor) => {
                const cleanCode = mentor.publicCode.replace(/^#+/, "");
                return (
                  <Link
                    key={cleanCode}
                    href={`/mentors/${cleanCode}`}
                    className="block py-2.5 transition-colors first:pt-1 last:pb-0 hover:text-[#12489B]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#0B2559]">
                            #{cleanCode}
                          </span>
                          <span className="rounded-md bg-[#E8F1FE] px-1.5 py-0.5 text-[10px] font-bold text-[#12489B]">
                            {getTierLabel(mentor.tier)}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-600">
                          {mentor.verifiedBadgeLabel || mentor.degreeLevel}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="inline-flex items-center gap-0.5 font-mono text-xs font-bold tabular-nums text-amber-700">
                          <AmIcon name="star-solid" cushion="none" size={12} className="text-amber-500" />
                          {mentor.avgRating.toFixed(2)}
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-500">
                          {mentor.completedOrdersCount} bài
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 4. Charter Shortcut */}
      <section className="subpage-card">
        <div>
          <div className="flex items-center gap-2">
            <AmIcon name="doc-clean" cushion="xs" size={16} />
            <h3>Quy tắc bảo vệ hai chiều</h3>
          </div>
          <ul className="subpage-check-list">
            <li>
              <span className="subpage-check-icon">
                <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
              </span>
              <span>Hoàn 100% tiền bài nếu hủy trước khi có người nhận.</span>
            </li>
            <li>
              <span className="subpage-check-icon">
                <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
              </span>
              <span>Người nhận bài đặt cọc cam kết đúng hẹn 10%-20%.</span>
            </li>
            <li>
              <span className="subpage-check-icon">
                <AmIcon name="check-mark" cushion="none" size={11} tone="emerald" />
              </span>
              <span>Tự động xóa tên thật ẩn trong file Word / PDF.</span>
            </li>
          </ul>
        </div>
        <div className="subpage-meta-row">
          <Link href="/khoa-coc-hai-dau" className="subpage-inline-link">
            Tính thử phiếu bảo vệ &rarr;
          </Link>
        </div>
      </section>
    </aside>
  );
}

export default TrustSidebar;
