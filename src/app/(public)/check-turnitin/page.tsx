import type { Metadata } from "next";
import "@/styles/v4-home.css";
import { PlagiarismCheckerSection } from "@/components/v4-home/PlagiarismCheckerSection";

export const metadata: Metadata = {
  title: "Check Đạo Văn & Kiểm Tra AI Chuẩn Turnitin (250 Từ Miễn Phí)",
  description:
    "Kiểm tra AI thật bằng Neural Transformer TMR-RoBERTa kết hợp đối chiếu đạo văn 3 tầng trên 16+ kho học thuật, luận văn & nguồn mở toàn cầu (độ chính xác tiệm cận Turnitin, không dùng kho bài nội bộ trường đại học). Xem trước 250 từ miễn phí; xuất báo cáo PDF toàn bài 25.000đ/lần.",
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
