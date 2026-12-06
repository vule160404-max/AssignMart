import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, CheckCircle2, Clock, Star } from "lucide-react";
import { getTierBondBps, getTierFeeBps } from "@/config/brand";
import { getMentorDossierByCode } from "@/modules/orders/dto-mapper";
import { ensureShowcaseExpertsSeeded } from "@/modules/community/seed-mentors.service";
import { AmIcon } from "@/components/icons/AmIcon";

export const dynamic = "force-dynamic";

interface MentorDossierPageProps {
  params: Promise<{ publicCode: string }>;
}

function formatDateVi(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

function getTierTitle(tier: string): string {
  switch (tier) {
    case "IN_HOUSE_ADMIN":
      return "Đội ngũ chuyên môn của sàn";
    case "TIER_3_ELITE":
      return "Hạng Ưu tú";
    case "TIER_2_VERIFIED":
      return "Hạng Chính thức";
    default:
      return "Hạng Mới tham gia";
  }
}

export default async function MentorDossierPage({
  params,
}: MentorDossierPageProps) {
  await ensureShowcaseExpertsSeeded();
  const { publicCode } = await params;
  const mentor = await getMentorDossierByCode(publicCode);

  if (!mentor) {
    notFound();
  }

  const bondPct = (getTierBondBps(mentor.tier) / 100).toFixed(0);
  const feePct = (getTierFeeBps(mentor.tier) / 100).toFixed(0);
  const cleanCode = mentor.publicCode.replace(/^#+/, "");

  return (
    <div className="subpage-main">
      {/* V4 Subpage Hero */}
      <section className="subpage-hero">
        <div className="wrap">
          <nav className="subpage-breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link href="/mentors">Chuyên gia uy tín</Link>
            <span aria-hidden="true">/</span>
            <span className="mono">#{cleanCode}</span>
          </nav>

          <div className="subpage-hero-inner">
            <div className="flex flex-wrap items-center gap-2">
              <div className="subpage-eyebrow mb-0">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                <span>Đã duyệt bằng cấp · {getTierTitle(mentor.tier)}</span>
              </div>
              <span className="subpage-step-badge mono mb-0 inline-flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {mentor.avgRating.toFixed(2)} / 5.0
              </span>
            </div>

            <h1 className="mt-3">
              Chuyên gia <span className="serif-voice">#{cleanCode}</span>
              {mentor.username && (
                <span className="ml-2.5 align-middle font-mono text-base font-bold text-[#1D4ED8]/80">
                  @{mentor.username}
                </span>
              )}
            </h1>

            <p className="subpage-lead">
              <strong>{mentor.verifiedBadgeLabel || mentor.degreeLevel}</strong> · Gia nhập từ{" "}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDateVi(mentor.memberSince)}
              </span>{" "}
              · Hoàn thành <strong>{mentor.completedOrdersCount} bài</strong> với tỷ lệ đúng hẹn{" "}
              <strong>{mentor.onTimeRate.toFixed(1)}%</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* Metrics + Bio Band */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-6">
          <div className="subpage-grid-4">
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Thành tích</span>
                <h3 className="mono text-2xl font-extrabold text-[#0B2559]">
                  {mentor.completedOrdersCount} bài
                </h3>
                <p>Đã hoàn tất &amp; mở khóa thanh toán</p>
              </div>
            </article>
            <article className="subpage-card subpage-card-featured">
              <div>
                <span className="subpage-step-badge">Đúng hạn</span>
                <h3 className="mono inline-flex items-center gap-1.5 text-2xl font-extrabold text-[#059669]">
                  <Clock className="h-5 w-5" />
                  {mentor.onTimeRate.toFixed(1)}%
                </h3>
                <p>Tỷ lệ bàn giao đúng thời hạn cam kết</p>
              </div>
            </article>
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Cọc trách nhiệm</span>
                <h3 className="mono text-2xl font-extrabold text-[#0B2559]">
                  {mentor.isInHouse ? "Miễn cọc" : `${bondPct}%`}
                </h3>
                <p>Hoàn lại 100% ngay khi hoàn tất bài</p>
              </div>
            </article>
            <article className="subpage-card">
              <div>
                <span className="subpage-step-badge">Phí sàn</span>
                <h3 className="mono text-2xl font-extrabold text-[#12489B]">
                  {mentor.isInHouse ? "0% (Nội bộ)" : `${feePct}%`}
                </h3>
                <p>Chỉ tính trên thù lao sau khi xong</p>
              </div>
            </article>
          </div>

          <div className="subpage-grid-2">
            <article className="subpage-card">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="worker-pro" cushion="xs" size={16} />
                  <h3>Giới thiệu chuyên môn (ẩn danh)</h3>
                </div>
                <p className="mt-3 break-words [overflow-wrap:anywhere]">
                  {mentor.bio ||
                    "Chuyên gia đã được sàn duyệt bằng cấp, cam kết báo tiến độ giữa giờ, giao bài đúng hẹn và giữ kín danh tính hai chiều."}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {mentor.specialties.map((spec) => (
                    <span
                      key={spec}
                      className="rounded-md bg-[#F3F7FE] px-2.5 py-1 text-xs font-semibold text-[#0B2559]"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              </div>
            </article>

            <article className="subpage-card subpage-card-featured">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="shield-seal" cushion="xs" size={16} />
                  <h3>Chứng nhận bảo mật &amp; trách nhiệm</h3>
                </div>
                <ul className="subpage-check-list">
                  <li>
                    <span className="subpage-check-icon">✓</span>
                    <span>
                      Hồ sơ bằng cấp ({mentor.degreeLevel}) được sàn kiểm định và lưu trữ kín, không
                      hiển thị thông tin cá nhân công khai.
                    </span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">✓</span>
                    <span>
                      Mọi đơn do Chuyên gia #{cleanCode} nhận làm đều khóa cọc cam kết đúng hẹn và
                      trao đổi trong phòng hợp tác ẩn danh.
                    </span>
                  </li>
                </ul>
              </div>
            </article>
          </div>

          {/* Order-Linked Reviews */}
          <div className="subpage-card">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3>Nhận xét từ khách đã nhận bài ({mentor.recentReviews.length})</h3>
                <span className="text-xs text-slate-500">
                  100% gắn với mã đơn đã hoàn thành thật
                </span>
              </div>

              {mentor.recentReviews.length === 0 ? (
                <p className="mt-3">Chưa có nhận xét nào được ghi nhận.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {mentor.recentReviews.map((rev, idx) => (
                    <div key={`${rev.orderCode}-${idx}`} className="py-4 first:pt-1 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/orders/${rev.orderCode}`}
                            className="subpage-step-badge mono mb-0 hover:underline"
                          >
                            #{rev.orderCode}
                          </Link>
                          <strong className="text-sm text-[#0B1528] break-words">
                            {rev.orderTitle}
                          </strong>
                          <span className="text-xs text-slate-500">· {rev.categoryName}</span>
                        </div>
                        <span className="mono inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {rev.stars.toFixed(1)}★
                        </span>
                      </div>
                      <p className="mt-2 break-words italic text-[#0B1528]">
                        &ldquo;{rev.publicComment}&rdquo;
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          Chất lượng: <strong>{rev.qualityScore}/5</strong> · Đúng hẹn:{" "}
                          <strong>{rev.timelinessScore}/5</strong> · {formatDateVi(rev.createdAt)}
                        </span>
                        <Link
                          href={`/escrow-verify?code=${encodeURIComponent(rev.orderCode)}`}
                          className="subpage-inline-link text-xs"
                        >
                          Xem biên nhận #{rev.orderCode} &rarr;
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
