import Link from "next/link";
import { ArrowRight, FileCheck2, Lock } from "lucide-react";

export function TurnitinPromoBand() {
  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-turnitin-promo-heading"
      className="border-y border-[#E5E7EB] bg-[#FAFAFB] py-10 md:py-12"
    >
      <div className="v4-wrap">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] md:flex-row md:items-center md:p-7">
          <div className="max-w-2xl">
            <h2
              id="v4-turnitin-promo-heading"
              className="text-xl font-bold tracking-tight text-[#111827] sm:text-2xl"
            >
              Kiểm tra đạo văn nguồn mở &amp; giả lập Turnitin AI.
            </h2>

            <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
              Dán chữ xem thử miễn phí <strong>250 từ</strong> ở tab ngoài (không
              cần đăng nhập), hoặc đăng nhập vào tab{" "}
              <strong className="text-[#111827]">Check Turnitin bên trong</strong>{" "}
              để tải tệp <code className="font-mono text-xs">.docx/.pdf</code>{" "}
              toàn bài và xuất trọn bộ báo cáo PDF với phí{" "}
              <strong className="text-[#111827] tabular-nums">25.000đ/lần</strong>.
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link
              href="/check-turnitin"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E40AF]"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>Mở tab Check Turnitin (250 từ)</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login?redirect=%2Fclient%2Fcheck-turnitin"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] transition hover:bg-[#F3F4F6]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Đăng nhập xuất PDF · 25k</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TurnitinPromoBand;
