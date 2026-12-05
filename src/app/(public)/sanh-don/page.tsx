import type { Metadata } from "next";
import MarketplaceBoardPage from "@/app/(public)/marketplace/page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sảnh đơn công khai đã nạp sẵn tiền",
  description:
    "Khám phá sảnh đơn học thuật công khai trên AssignMart: 100% bài tập từ 200.000đ, tiểu luận, chạy dữ liệu SPSS, Stata tới đồ án đều đã nạp đủ tiền vào két sàn.",
  alternates: {
    canonical: "/sanh-don",
  },
};

export default MarketplaceBoardPage;
