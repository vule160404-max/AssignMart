import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Trung tâm Chính sách, Bảo mật, Hoàn tiền & Miễn trừ Trách nhiệm",
  description:
    "Toàn bộ bộ quy chế pháp lý AssignMart: Điều khoản sử dụng, Chính sách liêm chính học thuật, Chính sách bảo mật & Thu thập dữ liệu theo Nghị định 13/2023/NĐ-CP, Chính sách hoàn tiền và Miễn trừ trách nhiệm.",
  alternates: { canonical: "/policies" },
};

export default function PoliciesPage() {
  return (
    <SharedSubpageShell
      eyebrow="Trung tâm Pháp lý & Tuân thủ"
      title="Bộ Chính sách Pháp lý"
      accentTitle="minh bạch, hợp pháp & bảo vệ toàn diện."
      description="Quy định rõ định vị nền tảng kết nối gia sư/tài liệu tham khảo, bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP, quy chế hoàn tiền và giới hạn trách nhiệm trên AssignMart."
      ctaLabel="Đồng ý & Đăng nhập với Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem câu hỏi thường gặp"
      secondaryCtaHref="/hoi-dap"
    >
      <LegalPoliciesContent highlight="all" />
    </SharedSubpageShell>
  );
}
