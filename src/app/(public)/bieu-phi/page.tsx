import type { Metadata } from "next";
import { ComparisonSection } from "@/components/ComparisonSection";
import { PricingBenefitsSection } from "@/components/PricingBenefitsSection";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const metadata: Metadata = {
  title: "Biểu phí minh bạch (0đ phí khách đặt bài)",
  description:
    "Bảng biểu phí rõ ràng trên AssignMart: 0đ phí dịch vụ cho khách đặt bài từ 200.000đ, người nhận bài hưởng 80% thù lao và hoàn 100% khoản cọc 15% khi hoàn tất đơn.",
  alternates: {
    canonical: "/bieu-phi",
  },
};

export default function BieuPhiPage() {
  return (
    <SharedSubpageShell
      eyebrow="Chính sách tài chính rõ ràng"
      title="Biểu phí minh bạch"
      accentTitle="0đ phụ phí cho người đặt bài."
      description="Không phí duy trì tài khoản, không phí ẩn lúc quét mã nạp tiền. Người đặt bài trả đúng 100% giá trị niêm yết của đơn; phí vận hành hệ thống 20% chỉ khấu trừ từ phía chuyên gia khi đơn hàng đã nghiệm thu thành công."
      ctaLabel="Đăng bài 0đ phí dịch vụ"
      ctaHref="/login?vai-tro=khach"
      secondaryCtaLabel="Đăng ký nhận bài"
      secondaryCtaHref="/login?vai-tro=nguoi-lam"
    >
      <PricingBenefitsSection />
      <ComparisonSection />
    </SharedSubpageShell>
  );
}
