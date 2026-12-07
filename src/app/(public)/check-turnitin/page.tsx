import type { Metadata } from "next";
import "@/styles/v4-home.css";
import { PlagiarismCheckerSection } from "@/components/v4-home/PlagiarismCheckerSection";

export const metadata: Metadata = {
  title: "Check Turnitin Giả Lập & Kiểm Tra AI (250 Từ Miễn Phí)",
  description:
    "Giả lập Turnitin AI độ chính xác khoảng 80% kết hợp đối chiếu đạo văn nguồn mở. Xem trước miễn phí 250 từ ngoài trang chủ; đăng nhập để tải tệp toàn bài & xuất báo cáo PDF (25.000đ/lần).",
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
