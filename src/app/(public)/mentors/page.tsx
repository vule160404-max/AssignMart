import Link from "next/link";
import { listVerifiedMentorDossiers } from "@/modules/orders/dto-mapper";
import { AmIcon } from "@/components/icons/AmIcon";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const dynamic = "force-dynamic";

interface MentorsPageProps {
  searchParams: Promise<{
    tier?: string;
    q?: string;
  }>;
}

const TIER_FILTERS = [
  { key: "ALL", label: "Tất cả bậc" },
  { key: "IN_HOUSE_ADMIN", label: "Đội ngũ của sàn" },
  { key: "TIER_3_ELITE", label: "Hạng Ưu tú" },
  { key: "TIER_2_VERIFIED", label: "Chính thức" },
  { key: "TIER_1_NOVICE", label: "Mới tham gia" },
] as const;

function getTierLabel(tier: string) {
  switch (tier) {
    case "IN_HOUSE_ADMIN":
      return "Đội ngũ của sàn";
    case "TIER_3_ELITE":
      return "Hạng Ưu tú";
    case "TIER_2_VERIFIED":
      return "Chính thức";
    default:
      return "Mới tham gia";
  }
}

export default async function MentorsDirectoryPage({
  searchParams,
}: MentorsPageProps) {
  const sp = await searchParams;
  const activeTier = sp.tier?.trim().toUpperCase() || "ALL";
  const activeQuery = sp.q?.trim() || "";

  const mentors = await listVerifiedMentorDossiers({
    tier: activeTier,
    specialty: activeQuery || undefined,
  });

  return (
    <SharedSubpageShell
      eyebrow="Chuyên gia thực hiện (#M-xxxx)"
      title="Đội ngũ chuyên gia"
      accentTitle="đã duyệt bằng cấp."
      description="100% chuyên gia hiển thị đều đã được sàn đối chiếu bằng cấp, bảng điểm và bài mẫu chuyên ngành. Mọi điểm đánh giá sao đều đến từ khách đã nhận bài thật."
      ctaLabel="Nộp bằng cấp nhận bài"
      ctaHref="/mentor/kyc"
      secondaryCtaLabel="Xem sảnh đơn sẵn tiền"
      secondaryCtaHref="/marketplace"
    >
      {/* Filter Strip */}
      <section className="subpage-filter-strip">
        <div className="wrap flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="subpage-filter-pills">
            {TIER_FILTERS.map((t) => {
              const active = activeTier === t.key;
              const qs = new URLSearchParams();
              if (t.key !== "ALL") qs.set("tier", t.key);
              if (activeQuery) qs.set("q", activeQuery);
              const href = qs.toString() ? `/mentors?${qs.toString()}` : "/mentors";
              return (
                <Link
                  key={t.key}
                  href={href}
                  className={`subpage-pill${active ? " is-active" : ""}`}
                >
                  {t.label}
                </Link>
              );
            })}
          </div>

          <form action="/mentors" method="get" className="flex items-center gap-2">
            {activeTier !== "ALL" && (
              <input type="hidden" name="tier" value={activeTier} />
            )}
            <div className="relative flex-1 sm:w-64">
              <AmIcon name="search-lens" cushion="none" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                name="q"
                defaultValue={activeQuery}
                enterKeyHint="search"
                placeholder="Tìm môn học: Stata, SPSS, Python..."
                className="w-full rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] py-2 pl-9 pr-3 text-base text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>
            <button type="submit" className="v4-btn-solid v4-btn-sm shrink-0 cursor-pointer">
              Tìm
            </button>
          </form>
        </div>
      </section>

      {/* V4 3-Col Mentor Cards */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          {mentors.length === 0 ? (
            <div className="subpage-card items-center py-12 text-center">
              <h3>Không tìm thấy chuyên gia phù hợp</h3>
              <p>Hãy thử chọn tất cả bậc hoặc đổi từ khóa chuyên ngành.</p>
              <Link href="/mentors" className="v4-btn-outline v4-btn-sm">
                Xem toàn bộ chuyên gia
              </Link>
            </div>
          ) : (
            <div className="subpage-grid-3">
              {mentors.map((mentor) => {
                const cleanCode = mentor.publicCode.replace(/^#+/, "");
                const visibleSpecs = mentor.specialties.slice(0, 6);
                const extraSpecs = Math.max(
                  0,
                  mentor.specialties.length - visibleSpecs.length
                );

                return (
                  <article
                    key={cleanCode}
                    className={`subpage-card${
                      mentor.tier === "TIER_3_ELITE" || mentor.isInHouse
                        ? " subpage-card-featured"
                        : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-start gap-3">
                        <AmIcon name="worker-pro" cushion="md" size={18} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/mentors/${cleanCode}`}
                            className="mono block whitespace-nowrap text-sm font-extrabold text-[#0B2559] hover:text-[#12489B] hover:underline"
                          >
                            Chuyên gia #{cleanCode}
                          </Link>
                          <div className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs font-medium text-slate-600">
                            {mentor.verifiedBadgeLabel || mentor.degreeLevel}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                          <AmIcon name="check-circle" cushion="none" size={12} className="shrink-0" />
                          Đã duyệt bằng cấp
                        </span>
                        <span className="subpage-step-badge mb-0">
                          {getTierLabel(mentor.tier)}
                        </span>
                      </div>

                      {mentor.bio && (
                        <p className="mt-2.5 line-clamp-2 break-words [overflow-wrap:anywhere]">
                          {mentor.bio}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {visibleSpecs.map((spec) => (
                          <span
                            key={spec}
                            className="max-w-full truncate rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[11px] font-medium text-[#0B2559]"
                            title={spec}
                          >
                            {spec}
                          </span>
                        ))}
                        {extraSpecs > 0 && (
                          <span className="mono rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                            +{extraSpecs}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="my-3 grid grid-cols-3 gap-2 border-y border-dashed border-[#0B1528]/14 py-3 tabular-nums">
                        <div>
                          <div className="text-[11px] text-slate-500">Đã xong</div>
                          <strong className="mono text-sm text-[#0B2559]">
                            {mentor.completedOrdersCount} bài
                          </strong>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Đúng hẹn</div>
                          <strong className="mono text-sm text-[#059669]">
                            {mentor.onTimeRate.toFixed(1)}%
                          </strong>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Đánh giá</div>
                          <strong className="mono inline-flex items-center gap-0.5 text-sm text-amber-700">
                            <AmIcon name="star-solid" cushion="none" size={14} className="text-amber-500" />
                            {mentor.avgRating.toFixed(2)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          {mentor.recentReviews.length} nhận xét thật
                        </span>
                        <Link
                          href={`/mentors/${cleanCode}`}
                          className="subpage-inline-link"
                        >
                          Xem hồ sơ &rarr;
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </SharedSubpageShell>
  );
}
