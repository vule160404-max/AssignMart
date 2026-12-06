import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { ShowcaseMarketplaceClient } from "@/components/ShowcaseMarketplaceClient";
import type { ShowcaseCategory, ShowcaseOrder } from "@/data/showcase-orders";
import { listCommunityBoardOrders } from "@/modules/community/seed-orders.service";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sảnh đơn cộng đồng — Yêu cầu bài tập, SPSS, Python & Luận văn",
  description:
    "Tham khảo các yêu cầu định hướng phương pháp, tiểu luận, chạy SPSS/Stata/Python và đồ án trên AssignMart với ngân sách giữ hộ minh bạch từ 200.000đ.",
  alternates: { canonical: "/sanh-don" },
};

function resolveInitialCategory(nhom?: string): ShowcaseCategory {
  if (!nhom) return "all";
  const v = nhom.trim().toLowerCase();
  if (v === "slide" || v === "slide-bai-le") return "slide";
  if (v === "tieu-luan" || v === "econ") return "econ";
  if (v === "spss-code" || v === "spss-stata-code" || v === "tech") return "tech";
  if (v === "do-an-luan-van" || v === "lang") return "lang";
  return "all";
}

function formatPostedAgoVi(iso: string): string {
  const mins = Math.max(2, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

function formatDueLabelVi(iso: string, boardStatus: string): string {
  if (boardStatus === "settled") return "Đã nghiệm thu đúng hẹn";
  const hrs = Math.max(6, Math.ceil((new Date(iso).getTime() - Date.now()) / 3_600_000));
  if (hrs < 48) return `Hạn giao: Còn ${hrs} giờ`;
  return `Hạn giao: Còn ${Math.ceil(hrs / 24)} ngày`;
}

export default async function MarketplaceBoardPage({
  searchParams,
}: {
  searchParams?: Promise<{ nhom?: string; category?: string }>;
}) {
  const [sp, liveCommunityOrders, viewer] = await Promise.all([
    searchParams ? searchParams : Promise.resolve({} as { nhom?: string; category?: string }),
    listCommunityBoardOrders(48).catch(() => []),
    getCurrentUser().catch(() => null),
  ]);
  const viewerState: "guest" | "client_locked" | "verified_ctv" = !viewer
    ? "guest"
    : viewer.role === "ADMIN" ||
        viewer.mentorProfile?.verificationStatus === "VERIFIED"
      ? "verified_ctv"
      : "client_locked";
  const initialCategory = resolveInitialCategory(sp.nhom || sp.category);

  const mappedLiveOrders: ShowcaseOrder[] = liveCommunityOrders.map((item) => ({
    codeParam: item.orderCode,
    displayCode: `#${item.orderCode}`,
    title: item.title,
    subjectNote: item.categoryName,
    studentBrief: item.publicSummary,
    levelLabel:
      item.academicLevel === "MASTER"
        ? "Thạc sĩ / Cao học"
        : item.academicLevel === "DOCTORAL"
          ? "Tiến sĩ / NCKH"
          : "Đại học",
    deliverables: item.deliverables,
    postedAgo: formatPostedAgoVi(item.createdAt),
    category: item.showcaseGroup,
    categoryLabel: item.categoryName,
    dueLabel: formatDueLabelVi(item.deadlineAt, item.boardStatus),
    priceVnd: item.orderAmount,
    workerStakeVnd: item.workerStakeVnd,
    status:
      item.boardStatus === "open"
        ? "open"
        : item.boardStatus === "review"
          ? "review"
          : "working",
    statusLabel: item.statusLabelVi,
    progressPct: item.progressPct,
    buyerAlias: `${item.buyerUsername ? `${item.buyerUsername} · ` : ""}${item.buyerPublicCode} (${item.buyerTierBadgeVi})`,
    workerAlias: item.boardStatus === "open" ? undefined : (item.workerAlias ?? undefined),
  }));

  return (
    <SharedSubpageShell
      eyebrow="Sảnh đơn cộng đồng trên AssignMart"
      title="Khám phá các yêu cầu hướng dẫn"
      accentTitle="đã giữ đủ 100% ngân sách."
      description="Tham khảo các yêu cầu định hướng phương pháp, tiểu luận, xử lý dữ liệu SPSS/Stata/Python và đồ án trên sàn. Đăng nhập Google để đăng bài miễn phí hoặc nhận đơn trong khu làm việc."
      ctaLabel="Đăng bài ngay (Phí 0đ)"
      ctaHref="/client/orders/new"
      secondaryCtaLabel="Đăng nhập vào sàn"
      secondaryCtaHref="/login"
    >
      <ShowcaseMarketplaceClient
        initialCategory={initialCategory}
        liveOrders={mappedLiveOrders.length > 0 ? mappedLiveOrders : undefined}
        viewerState={viewerState}
      />
    </SharedSubpageShell>
  );
}
