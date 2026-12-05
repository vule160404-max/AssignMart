"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  EyeOff,
  Wallet,
  GraduationCap,
  Clock,
  CheckCircle2,
  FileCheck2,
} from "lucide-react";

type RoleMode = "client" | "mentor";

export function RoleStoryTabs() {
  const [role, setRole] = useState<RoleMode>("client");

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          Bạn đến sàn với vai trò nào?
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          Chọn đúng vai trò của bạn để xem cách sàn bảo vệ tiền bạc, tiến độ và quyền riêng tư từ
          lúc bắt đầu đến khi xong bài.
        </p>

        {/* GPU-Accelerated Segmented Toggle */}
        <div
          role="tablist"
          aria-label="Chọn vai trò sử dụng"
          className="relative mx-auto mt-6 grid max-w-md grid-cols-2 rounded-2xl border border-[#E4E7F1] bg-white p-1.5 shadow-xs"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 w-[calc(50%-6px)] rounded-xl bg-[#3B49DF] shadow-xs transition-transform duration-200 ease-[var(--ease-out)]"
            style={{
              transform: `translate3d(${role === "client" ? 0 : 100}%, 0, 0)`,
            }}
          />
          <button
            type="button"
            role="tab"
            aria-selected={role === "client"}
            onClick={() => setRole("client")}
            className={`relative z-10 min-h-[42px] cursor-pointer select-none rounded-xl px-3 py-2 text-xs font-bold transition-colors duration-150 sm:text-sm ${
              role === "client"
                ? "text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Dành cho Khách gửi bài
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === "mentor"}
            onClick={() => setRole("mentor")}
            className={`relative z-10 min-h-[42px] cursor-pointer select-none rounded-xl px-3 py-2 text-xs font-bold transition-colors duration-150 sm:text-sm ${
              role === "mentor"
                ? "text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Dành cho Người nhận bài
          </button>
        </div>
      </div>

      {/* Crossfading 3-Card Story Grid */}
      <div
        key={role}
        role="tabpanel"
        className="animate-panel-swap mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3"
      >
        {role === "client" ? (
          <>
            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Lock className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  Tiền luôn ở sàn cho đến khi bạn ưng ý
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Bạn chủ động đặt mức chi phí phù hợp. Nếu chưa có ai nhận mà bạn muốn hủy, sàn
                  hoàn đủ 100% tiền về ví ngay lập tức.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>Trạng thái tiền bài</span>
                  <span className="text-emerald-700">Hoàn 100% nếu hủy</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full w-full rounded-full bg-emerald-500" />
                </div>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#3B49DF]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  Không sợ người làm bỏ dở sát hạn nộp
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Người nhận bài phải đặt tiền cọc cam kết đúng hẹn và báo tiến độ giữa giờ. Nếu họ
                  trễ hẹn vô lý, tiền cọc được chia bồi thường ngay cho bạn.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">Bồi thường nếu bỏ hẹn</span>
                  <span className="font-mono font-bold text-[#3B49DF]">50% tiền cọc + hoàn gốc</span>
                </div>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                  <EyeOff className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  Giấu tên tuyệt đối &amp; xóa tên ẩn trong file
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Mọi trao đổi dùng mã giấu tên. File Word / PDF gửi lên được tự động xóa tên máy
                  tính và tác giả ẩn trước khi chuyển sang bên kia.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-700">
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  <span>Tự động xóa tên thật ẩn trong Word / PDF</span>
                </div>
              </div>
            </article>
          </>
        ) : (
          <>
            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Wallet className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  100% bài trên sảnh đã có sẵn tiền trong sàn
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Không bao giờ gặp cảnh làm xong rồi khách biến mất. Tiền đã nằm sẵn tại sàn trước
                  khi bạn bấm nhận, xong bài nhận công và hoàn cọc đủ 100%.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>Tiền công + hoàn cọc</span>
                  <span className="text-emerald-700">Tự động về ví</span>
                </div>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#3B49DF]">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  Làm càng uy tín, cọc càng thấp &amp; phí càng giảm
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Chỉ cần gửi bằng cấp để sàn duyệt một lần (giữ kín hoàn toàn). Hoàn thành bài đúng
                  hẹn giúp lên hạng Ưu tú với phí sàn ưu đãi chỉ 15%.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold">Hạng Ưu tú</span>
                  <span className="font-mono font-bold text-[#3B49DF]">Cọc 10% • Phí 15%</span>
                </div>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-[#E4E7F1] bg-white p-6 shadow-[var(--shadow-card)]">
              <div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                  <Clock className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  Bảo vệ công sức bằng bản xem trước có chữ mờ
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Khi giao bài, khách chỉ xem trước bản có chữ mờ bảo vệ. File gốc chỉ mở khóa khi
                  khách đồng ý nhận bài hoặc tự động mở sau 72 giờ không phản hồi.
                </p>
              </div>
              <div className="mt-5 rounded-xl bg-[#F7F8FC] p-3.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Tự động xác nhận sau 72 giờ nếu khách im lặng</span>
                </div>
              </div>
            </article>
          </>
        )}
      </div>

      {/* Tailored Action Row */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {role === "client" ? (
          <>
            <Link
              href="/client/orders/new"
              className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl bg-[#3B49DF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-[#2F3BC4] active:scale-[0.98]"
            >
              <span>Đăng bài nhờ hỗ trợ ngay</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              href="/marketplace"
              className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl border border-[#E4E7F1] bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-[transform,background-color] duration-150 hover:bg-[#F7F8FC] active:scale-[0.98]"
            >
              <span>Xem các bài đang mở trên sảnh</span>
            </Link>
          </>
        ) : (
          <>
            <Link
              href="/mentor/market"
              className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl bg-[#3B49DF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-[#2F3BC4] active:scale-[0.98]"
            >
              <span>Xem danh sách bài có thể nhận</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              href="/mentor/kyc"
              className="inline-flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-xl border border-[#E4E7F1] bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-[transform,background-color] duration-150 hover:bg-[#F7F8FC] active:scale-[0.98]"
            >
              <span>Nộp bằng cấp để nhận bài</span>
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

export default RoleStoryTabs;
