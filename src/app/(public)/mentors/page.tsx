import Link from "next/link";
import { CheckCircle2, Search, Star } from "lucide-react";
import { listVerifiedMentorDossiers } from "@/modules/orders/dto-mapper";
import { ensureShowcaseExpertsSeeded } from "@/modules/community/seed-mentors.service";
import { AmIcon } from "@/components/icons/AmIcon";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const dynamic = "force-dynamic";

interface MentorsPageProps {
  searchParams: Promise<{
    tier?: string;
    field?: string;
    q?: string;
  }>;
}

const FIELD_FILTERS = [
  { key: "ALL", label: "Tất cả ngành", keywords: "" },
  { key: "stat", label: "Thống kê & Kinh tế lượng", keywords: "stata|spss|smartpls|r studio|r /|kinh tế lượng|gmm|arima" },
  { key: "biz", label: "Kinh tế & Quản trị", keywords: "marketing|imc|chuỗi cung ứng|logistics|nhân sự|qtkd" },
  { key: "fin", label: "Tài chính - Kế toán", keywords: "dcf|bctc|kiểm toán|ifrs|ngân hàng|basel|var|cfa" },
  { key: "tech", label: "CNTT, AI & Dữ liệu", keywords: "python|pytorch|machine learning|sql|power bi|nlp|c++" },
  { key: "eng", label: "Kỹ thuật & Mô phỏng", keywords: "matlab|simulink|plc|autocad|solidworks|cơ khí|điều khiển" },
  { key: "lang", label: "Ngôn ngữ & Bài báo ISI", keywords: "ielts|proofreading|scopus|turnitin|dịch thuật|essay" },
  { key: "nckh", label: "Đề cương & NCKH", keywords: "đề cương|literature review|bảng hỏi|nvivo|latex" },
] as const;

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
  await ensureShowcaseExpertsSeeded();

  const sp = await searchParams;
  const activeTier = sp.tier?.trim().toUpperCase() || "ALL";
  const activeField = sp.field?.trim().toLowerCase() || "all";
  const activeQuery = sp.q?.trim() || "";
  const matchedField =
    FIELD_FILTERS.find((f) => f.key.toLowerCase() === activeField) ??
    FIELD_FILTERS[0];

  const mentorsByField = await listVerifiedMentorDossiers({
    tier: activeTier,
    specialty: matchedField.keywords || undefined,
  });

  const mentors = activeQuery
    ? mentorsByField.filter((m) => {
        const q = activeQuery.toLowerCase();
        const hay = `${m.specialties.join(" ")} ${m.verifiedBadgeLabel} ${m.degreeLevel} ${m.bio} ${m.username ?? ""} ${m.publicCode}`.toLowerCase();
        return hay.includes(q);
      })
    : mentorsByField;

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
        <div className="wrap space-y-3">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="subpage-filter-pills">
              {TIER_FILTERS.map((t) => {
                const active = activeTier === t.key;
                const qs = new URLSearchParams();
                if (t.key !== "ALL") qs.set("tier", t.key);
                if (matchedField.key !== "ALL") qs.set("field", matchedField.key);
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
              {matchedField.key !== "ALL" && (
                <input type="hidden" name="field" value={matchedField.key} />
              )}
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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

          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            {FIELD_FILTERS.map((f) => {
              const active = matchedField.key === f.key;
              const qs = new URLSearchParams();
              if (activeTier !== "ALL") qs.set("tier", activeTier);
              if (f.key !== "ALL") qs.set("field", f.key);
              if (activeQuery) qs.set("q", activeQuery);
              const href = qs.toString() ? `/mentors?${qs.toString()}` : "/mentors";
              return (
                <Link
                  key={f.key}
                  href={href}
                  className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                    active
                      ? "border-[#12489B] bg-[#EEF4FF] text-[#12489B]"
                      : "border-slate-200 bg-white text-slate-600 hover:border-[#12489B]/40 hover:text-[#0B2559]"
                  }`}
                >
                  {f.label}
                </Link>
              );
            })}
          </div>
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
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <Link
                              href={`/mentors/${cleanCode}`}
                              className="mono block whitespace-nowrap text-sm font-extrabold text-[#0B2559] hover:text-[#12489B] hover:underline"
                            >
                              Chuyên gia #{cleanCode}
                            </Link>
                            {mentor.username && (
                              <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]/80">
                                @{mentor.username}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs font-medium text-slate-600">
                            {mentor.verifiedBadgeLabel || mentor.degreeLevel}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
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
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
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
