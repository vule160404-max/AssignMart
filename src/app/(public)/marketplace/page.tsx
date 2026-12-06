import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { ShowcaseMarketplaceClient } from "@/components/ShowcaseMarketplaceClient";
import type { ShowcaseCategory } from "@/data/showcase-orders";

export const metadata: Metadata = {
  title: "Sảnh đơn mẫu — Yêu cầu bài tập, SPSS, Python & Đồ án",
  description:
    "Tham khảo các yêu cầu bài tập, tiểu luận, chạy SPSS/Stata/Python và đồ án tiêu biểu trên AssignMart với ngân sách giữ hộ minh bạch từ 200.000đ.",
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

export default async function MarketplaceBoardPage({
  searchParams,
}: {
  searchParams?: Promise<{ nhom?: string; category?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const initialCategory = resolveInitialCategory(sp.nhom || sp.category);

  return (
    <SharedSubpageShell
      eyebrow="Sảnh đơn tiêu biểu trên AssignMart"
      title="Khám phá các yêu cầu bài làm"
      accentTitle="đã giữ đủ 100% ngân sách."
      description="Tham khảo các dạng bài tập, tiểu luận, xử lý dữ liệu SPSS/Stata/Python và đồ án phổ biến trên sàn. Đăng nhập Google để đăng bài miễn phí hoặc nhận đơn thực tế trong khu làm việc."
      ctaLabel="Đăng bài ngay (Phí 0đ)"
      ctaHref="/client/orders/new"
      secondaryCtaLabel="Đăng nhập vào sàn"
      secondaryCtaHref="/login"
    >
      <ShowcaseMarketplaceClient initialCategory={initialCategory} />
    </SharedSubpageShell>
  );
}
