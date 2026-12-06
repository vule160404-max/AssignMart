import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import {
  LegalPoliciesContent,
  type PolicyHighlight,
} from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Quy tắc, Điều khoản & Chính sách AssignMart",
  description:
    "Trọn bộ quy tắc vận hành, biểu phí cọc, điều khoản sử dụng, chính sách liêm chính học thuật, bảo mật dữ liệu, hoàn tiền và miễn trừ trách nhiệm trên AssignMart.",
  alternates: { canonical: "/policies" },
};

function resolveHighlight(raw: string | undefined): PolicyHighlight {
  if (
    raw === "rules" ||
    raw === "terms" ||
    raw === "privacy" ||
    raw === "dispute" ||
    raw === "refund"
  ) {
    return raw;
  }
  return "all";
}

export default async function PoliciesPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  return (
    <SharedSubpageShell
      eyebrow="Quy định & Pháp lý hợp nhất"
      title="Quy tắc, Điều khoản"
      accentTitle="& Chính sách AssignMart."
      description="Gộp trọn bộ quy chế khóa cọc 2 chiều, điều khoản sử dụng, bảo mật dữ liệu theo Nghị định 13/2023/NĐ-CP, chính sách hoàn tiền và miễn trừ trách nhiệm tại một nơi duy nhất."
      ctaLabel="Đồng ý & Đăng nhập Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem câu hỏi thường gặp"
      secondaryCtaHref="/hoi-dap"
    >
      <LegalPoliciesContent highlight={resolveHighlight(sp.tab)} />
    </SharedSubpageShell>
  );
}
