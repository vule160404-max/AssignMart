import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Quy tắc vận hành & Biểu phí cọc AssignMart",
  description:
    "Quy tắc bảo vệ hai chiều, mức cọc cam kết 15% và chính sách hoàn tiền hợp nhất trên AssignMart.",
  alternates: { canonical: "/policies" },
};

export default function RulesAndCharterPage() {
  return (
    <SharedSubpageShell
      eyebrow="Quy định & Pháp lý hợp nhất"
      title="Quy tắc vận hành"
      accentTitle="& Bảo vệ hai chiều."
      description="Toàn bộ quy tắc giữ tiền hộ, mức cọc cam kết 15%, điều khoản sử dụng và chính sách hoàn tiền được hợp nhất tại cùng một trang tra cứu."
      ctaLabel="Đăng nhập với Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem sảnh đơn mẫu"
      secondaryCtaHref="/sanh-don"
    >
      <LegalPoliciesContent highlight="rules" />
    </SharedSubpageShell>
  );
}
