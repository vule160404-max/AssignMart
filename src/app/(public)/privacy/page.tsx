import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Chính sách Bảo mật & Thu thập Dữ liệu Cá nhân",
  description:
    "Chính sách bảo mật thông tin ẩn danh hai chiều, đăng nhập bằng tài khoản Google chính chủ, quyền chủ thể dữ liệu theo Nghị định 13/2023/NĐ-CP và chính sách Cookie trên AssignMart.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <SharedSubpageShell
      eyebrow="Bảo vệ Dữ liệu Cá nhân · Nghị định 13/2023/NĐ-CP"
      title="Chính sách Bảo mật &"
      accentTitle="Thu thập Dữ liệu Cá nhân."
      description="AssignMart chỉ thu thập dữ liệu tối thiểu cần thiết, bảo vệ ẩn danh hai chiều và không chia sẻ thông tin cá nhân cho bên thứ ba."
      ctaLabel="Đồng ý & Đăng nhập với Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem Điều khoản Sử dụng"
      secondaryCtaHref="/terms"
    >
      <LegalPoliciesContent highlight="privacy" />
    </SharedSubpageShell>
  );
}
