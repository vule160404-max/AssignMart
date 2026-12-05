import Link from "next/link";
import { AmIcon } from "@/components/icons/AmIcon";
import {
  getPlatformPublicStats,
  listForumCategories,
  listLiveActivityEvents,
  listPublicForumOrders,
  listVerifiedMentorDossiers,
} from "@/modules/orders/dto-mapper";
import {
  resolveSafeSubjectGroup,
  SharedSubpageShell,
  SUBJECT_GROUP_GUIDES,
} from "@/components/subpage/SharedSubpageShell";
import { LiveActivityTicker } from "@/components/forum/LiveActivityTicker";
import { OrderForumTable } from "@/components/forum/OrderForumTable";
import { TrustSidebar } from "@/components/forum/TrustSidebar";

export const dynamic = "force-dynamic";

interface MarketplacePageProps {
  searchParams?: Promise<{
    category?: string;
    nhom?: string;
    status?: string;
    q?: string;
  }>;
}

const STATUS_TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "OPEN", label: "Đang mở nhận đơn" },
  { key: "IN_PROGRESS", label: "Đang thực hiện" },
  { key: "COMPLETED", label: "Đã hoàn thành" },
] as const;

const GROUP_TO_CATEGORY_MAP: Record<string, string> = {
  "slide-bai-le": "kinh-te-quan-tri",
  "tieu-luan": "kinh-te-quan-tri",
  "spss-stata-code": "thong-ke-kinh-te-luong",
  "do-an-luan-van": "de-cuong-phuong-phap-nckh",
};

function buildBoardHref(params: {
  category?: string;
  status?: string;
  q?: string;
}): string {
  const sp = new URLSearchParams();
  if (params.category && params.category !== "all") {
    sp.set("category", params.category);
  }
  if (params.status && params.status !== "ALL") {
    sp.set("status", params.status);
  }
  if (params.q && params.q.trim()) {
    sp.set("q", params.q.trim());
  }
  const qs = sp.toString();
  return qs ? `/marketplace?${qs}` : "/marketplace";
}

export default async function MarketplaceBoardPage({
  searchParams,
}: MarketplacePageProps) {
  const sp = searchParams ? await searchParams : {};
  const matchedGroup = resolveSafeSubjectGroup(sp.nhom);
  const mappedCategory = matchedGroup
    ? GROUP_TO_CATEGORY_MAP[matchedGroup.slug]
    : undefined;
  const activeCategory = sp.category?.trim() || mappedCategory || "all";
  const activeStatus = sp.status?.trim().toUpperCase() || "ALL";
  const activeQuery = sp.q?.trim() || "";

  const [orders, categories, liveEvents, stats, topMentors] = await Promise.all([
    listPublicForumOrders({
      categorySlug: activeCategory,
      statusGroup: activeStatus,
      search: activeQuery || undefined,
      limit: 60,
    }),
    listForumCategories(),
    listLiveActivityEvents(15),
    getPlatformPublicStats(),
    listVerifiedMentorDossiers(),
  ]);

  const totalCategoryOrders = categories.reduce(
    (sum, c) => sum + c.publicOrdersCount,
    0
  );

  return (
    <SharedSubpageShell
      eyebrow="Sảnh đơn sẵn ngân sách"
      title="Sảnh đơn học thuật"
      accentTitle="đã giữ đủ 100% tiền tại sàn."
      description="Mỗi đơn hàng xuất hiện bên dưới đều đã được khách đặt bài nạp đủ ngân sách thật vào két trung gian. Chuyên gia chỉ việc chọn đề đúng sở trường, đặt cọc cam kết tiến độ và bắt tay làm bài."
      ctaLabel="Đăng bài lên sảnh (Phí 0đ)"
      ctaHref="/client/orders/new"
      secondaryCtaLabel="Vào chợ chuyên gia"
      secondaryCtaHref="/mentor/market"
    >
      <LiveActivityTicker events={liveEvents} />

      {/* Subject Group Quick Filter Strip */}
      <section
        className="subpage-filter-strip"
        aria-label="Lọc nhanh theo chuyên ngành và trạng thái"
      >
        <div className="wrap space-y-3">
          <form
            action="/marketplace"
            method="get"
            className="flex flex-wrap items-center gap-2"
          >
            {activeCategory !== "all" && (
              <input type="hidden" name="category" value={activeCategory} />
            )}
            {activeStatus !== "ALL" && (
              <input type="hidden" name="status" value={activeStatus} />
            )}
            <div className="relative min-w-[220px] flex-1">
              <AmIcon name="search-lens" cushion="none" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                name="q"
                defaultValue={activeQuery}
                enterKeyHint="search"
                placeholder="Tìm môn học, SPSS, Stata, Python hoặc mã đơn AM-..."
                className="w-full rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] py-2 pl-9 pr-3 text-base text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="submit"
              className="v4-btn-solid v4-btn-sm shrink-0 cursor-pointer"
            >
              Tìm kiếm
            </button>
            {(activeCategory !== "all" ||
              activeStatus !== "ALL" ||
              activeQuery !== "" ||
              matchedGroup !== null) && (
              <Link
                href="/marketplace"
                className="v4-btn-outline v4-btn-sm inline-flex items-center gap-1"
              >
                <AmIcon name="close-x" cushion="none" size={14} />
                <span>Xóa lọc</span>
              </Link>
            )}
          </form>

          {/* Status Pills */}
          <div className="subpage-filter-pills">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.key}
                href={buildBoardHref({
                  category: activeCategory,
                  status: tab.key,
                  q: activeQuery,
                })}
                className={`subpage-pill${activeStatus === tab.key ? " is-active" : ""}`}
              >
                {tab.label}
              </Link>
            ))}
          </div>

          {/* Category Pills */}
          <div className="subpage-filter-pills">
            <Link
              href={buildBoardHref({
                category: "all",
                status: activeStatus,
                q: activeQuery,
              })}
              className={`subpage-pill${activeCategory === "all" ? " is-active" : ""}`}
            >
              Tất cả chuyên ngành ({totalCategoryOrders})
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={buildBoardHref({
                  category: cat.slug,
                  status: activeStatus,
                  q: activeQuery,
                })}
                className={`subpage-pill${activeCategory === cat.slug ? " is-active" : ""}`}
              >
                {cat.name} ({cat.publicOrdersCount})
              </Link>
            ))}
          </div>

          {matchedGroup && (
            <div className="subpage-group-banner" role="status">
              <div>
                <strong>
                  Đang xem gợi ý nhóm: {matchedGroup.title} ({matchedGroup.budgetRange})
                </strong>
                <p>
                  {matchedGroup.summary} · {matchedGroup.stakeNote}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_GROUP_GUIDES.map((g) => (
                  <Link
                    key={g.slug}
                    href={`/sanh-don?nhom=${g.slug}`}
                    className={`subpage-pill${matchedGroup.slug === g.slug ? " is-active" : ""}`}
                  >
                    {g.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Live Board + Trust Sidebar */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-9">
              <OrderForumTable orders={orders} />
            </div>
            <div className="lg:col-span-3">
              <TrustSidebar stats={stats} topMentors={topMentors} />
            </div>
          </div>
        </div>
      </section>
    </SharedSubpageShell>
  );
}
