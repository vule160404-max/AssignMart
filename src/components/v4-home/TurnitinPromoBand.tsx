import Link from "next/link";
import { ArrowRight, FileCheck2, Lock, Sparkles } from "lucide-react";

export function TurnitinPromoBand() {
  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-turnitin-promo-heading"
      className="v4-sec-soft border-y border-[#E5EAF5] py-10 md:py-12"
    >
      <div className="v4-wrap">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[22px] border border-[#DCE5FA] bg-white p-6 shadow-[0_0_0_4px_#EEF3FD,0_14px_34px_rgba(6,22,45,0.05)] md:flex-row md:items-center md:p-7">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2447E5]/20 bg-[#EEF2FC] px-3 py-1 text-[11px] font-extrabold tracking-wide text-[#2447E5]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>CÔNG CỤ GIẢ LẬP TURNITIN &amp; KIỂM TRA AI</span>
            </div>

            <h2
              id="v4-turnitin-promo-heading"
              className="mt-2.5 text-xl font-extrabold tracking-tight text-[#06162D] sm:text-2xl"
            >
              Kiểm tra đạo văn nguồn mở &amp; văn phong AI ngay trên tab riêng.
            </h2>

            <p className="mt-1.5 text-sm leading-relaxed text-[#5C6884]">
              Dán chữ xem thử miễn phí <strong>250 từ</strong> ở tab ngoài (không
              cần đăng nhập), hoặc đăng nhập vào tab{" "}
              <strong className="text-[#06162D]">Check Turnitin bên trong</strong>{" "}
              để tải tệp <code className="font-mono text-xs">.docx/.pdf</code>{" "}
              toàn bài và xuất trọn bộ 2 báo cáo PDF miễn phí 1 lần.
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link
              href="/check-turnitin"
              className="v4-btn-solid justify-center px-5 py-2.5 text-sm"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>Mở tab Check Turnitin (250 từ)</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login?redirect=%2Fclient%2Fcheck-turnitin"
              className="v4-btn-outline justify-center px-4 py-2.5 text-sm"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Đăng nhập check full PDF</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TurnitinPromoBand;
