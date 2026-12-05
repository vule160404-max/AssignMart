import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Điều khoản Sử dụng, Hoàn tiền & Miễn trừ Trách nhiệm (Terms of Service)",
  description:
    "Điều khoản sử dụng dịch vụ tư vấn học thuật tham khảo, chính sách liêm chính học thuật, cơ chế hoàn tiền & phân xử tranh chấp và tuyên bố miễn trừ trách nhiệm của AssignMart.",
  alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
  return (
    <SharedSubpageShell
      eyebrow="Điều khoản & Quy chế Giao dịch"
      title="Điều khoản Sử dụng,"
      accentTitle="Hoàn tiền & Miễn trừ Trách nhiệm."
      description="Toàn bộ quy định về phạm vi tài liệu tham khảo hợp pháp, cơ chế tạm ứng bảo vệ giao dịch, quy trình hoàn tiền 100% và giới hạn trách nhiệm trên AssignMart."
      ctaLabel="Đồng ý & Đăng nhập với Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem Chính sách Bảo mật"
      secondaryCtaHref="/privacy"
    >
      <LegalPoliciesContent highlight="terms" />
    </SharedSubpageShell>
  );
}
