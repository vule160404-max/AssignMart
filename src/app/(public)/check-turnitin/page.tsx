import type { Metadata } from "next";
import "@/styles/v4-home.css";
import { PlagiarismCheckerSection } from "@/components/v4-home/PlagiarismCheckerSection";

export const metadata: Metadata = {
  title: "Check Turnitin Giả Lập & Kiểm Tra AI Miễn Phí (250 Từ) | AssignMart",
  description:
    "Công cụ giả lập Turnitin quét trùng lặp nguồn mở học thuật và đánh giá văn phong AI trực tiếp. Bản xem trước ngoài trang chủ miễn phí 250 từ (chỉ dán chữ); đăng nhập để mở tab tải file toàn bài & xuất báo cáo PDF.",
  alternates: {
    canonical: "/check-turnitin",
  },
};

export default function PublicCheckTurnitinPage() {
  return (
    <div className="v4-home-root">
      <PlagiarismCheckerSection surface="public-tab" />
    </div>
  );
}
