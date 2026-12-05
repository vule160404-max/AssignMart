import type { Metadata } from "next";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { LegalPoliciesContent } from "@/components/policies/LegalPoliciesContent";

export const metadata: Metadata = {
  title: "Chính sách Bảo mật & Thu thập Dữ liệu Cá nhân (Privacy Policy)",
  description:
    "Chính sách bảo mật thông tin ẩn danh hai chiều, xác thực Google OAuth 2.0, quyền chủ thể dữ liệu theo Nghị định 13/2023/NĐ-CP và chính sách Cookie trên AssignMart.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <SharedSubpageShell
      eyebrow="Bảo vệ Dữ liệu Cá nhân · Nghị định 13/2023/NĐ-CP"
      title="Chính sách Bảo mật &"
      accentTitle="Thu thập Dữ liệu Cá nhân."
      description="AssignMart cam kết thu thập dữ liệu tối thiểu, đăng nhập Google OAuth 2.0 không lưu mật khẩu, ẩn danh hai chiều tuyệt đối và không chia sẻ dữ liệu cho bên thứ ba quảng cáo."
      ctaLabel="Đồng ý & Đăng nhập với Google"
      ctaHref="/login"
      secondaryCtaLabel="Xem Điều khoản Sử dụng"
      secondaryCtaHref="/terms"
    >
      <LegalPoliciesContent highlight="privacy" />
    </SharedSubpageShell>
  );
}
