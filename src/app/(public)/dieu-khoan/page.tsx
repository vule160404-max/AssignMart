import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Điều khoản & Quy chế vận hành AssignMart",
  description:
    "Quy tắc giữ tiền hai chiều, điều khoản sử dụng, chính sách bảo mật và hoàn tiền hợp nhất tại AssignMart.",
  alternates: { canonical: "/policies" },
};

export default function DieuKhoanPage() {
  return (
    <SharedSubpageShell
      eyebrow="Quy định & Pháp lý hợp nhất"
      title="Quy tắc, Điều khoản"
      accentTitle="& Chính sách AssignMart."
      description="Toàn bộ quy tắc khóa cọc hai chiều, điều khoản sử dụng, bảo mật và hoàn tiền được hợp nhất gọn gàng để cả khách hàng và cộng tác viên dễ dàng tra cứu."
      ctaLabel="Đồng ý & Đăng nhập Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem biểu phí sàn"
      secondaryCtaHref="/bieu-phi"
    >
      <LegalPoliciesContent highlight="terms" />
    </SharedSubpageShell>
  );
}
