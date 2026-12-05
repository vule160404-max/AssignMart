"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Lock,
  ShieldCheck,
  Star,
  FileCheck2,
  Clock,
  EyeOff,
  ArrowRight,
  FileText,
} from "lucide-react";

const STAGE_TABS = [
  { id: 0, shortLabel: "1. Gửi đề & giữ tiền" },
  { id: 1, shortLabel: "2. Đặt cọc nhận bài" },
  { id: 2, shortLabel: "3. Xem trước & trả tiền" },
] as const;

export function HeroInteractiveStage() {
  const [activeTab, setActiveTab] = useState<number>(0);
  const [paused, setPaused] = useState(false);
  const [userLocked, setUserLocked] = useState(false);

  useEffect(() => {
    if (paused || userLocked) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveTab((prev) => (prev + 1) % STAGE_TABS.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [paused, userLocked]);

  function handleTabSelect(idx: number) {
    setActiveTab(idx);
    setUserLocked(true);
  }

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Floating Ambient Trust Pill — Top Right (hidden < sm so mobile stays spacious) */}
      <div className="animate-float-slow pointer-events-none absolute -top-4 right-3 z-20 hidden items-center gap-1.5 rounded-full border border-emerald-200/90 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-[var(--shadow-card-hover)] sm:inline-flex">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span>Tự động chặn gửi SĐT / Zalo riêng</span>
      </div>

      {/* Main Acquire-Style Floating Product Mockup Card */}
      <div className="overflow-hidden rounded-3xl border border-[#E4E7F1] bg-white p-4 shadow-[var(--shadow-card-hover)] sm:p-5">
        {/* Segmented 3-Step Tab Bar with GPU translateX Sliding Pill */}
        <div
          role="tablist"
          aria-label="Mô phỏng 3 bước bảo vệ bài làm"
          className="relative grid grid-cols-3 rounded-2xl bg-[#F7F8FC] p-1"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-xl bg-white shadow-xs transition-transform duration-200 ease-[var(--ease-out)]"
            style={{ transform: `translate3d(${activeTab * 100}%, 0, 0)` }}
          />
          {STAGE_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleTabSelect(tab.id)}
                className={`relative z-10 cursor-pointer select-none rounded-xl px-2 py-2 text-center text-[11px] font-semibold transition-colors duration-150 sm:text-xs ${
                  isSelected
                    ? "text-[#3B49DF]"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Crossfading Stage Panel */}
        <div
          key={activeTab}
          role="tabpanel"
          className="animate-panel-swap mt-4 min-h-[296px] rounded-2xl bg-[#F7F8FC] p-4 sm:p-5"
        >
          {activeTab === 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    Kinh tế lượng • Thạc sĩ
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    #UE-261204-8392
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>Sàn đang giữ đủ 850.000đ</span>
                </span>
              </div>

              <div>
                <div className="text-base font-bold leading-snug text-slate-950">
                  Phân tích dữ liệu Stata / SPSS mô hình hồi quy bảng cho luận văn
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Đề bài gốc và file số liệu đã được khóa riêng — chỉ mở cho người làm đã duyệt
                  bằng cấp.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 border-y border-slate-200/80 py-3.5 tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-500">Chi phí trọn gói</div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-slate-950">
                    850.000đ
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Tiền sàn giữ hộ</div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-emerald-700">
                    100% an toàn
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Hủy trước khi nhận</div>
                  <div className="mt-0.5 text-xs font-bold text-[#3B49DF]">
                    Hoàn đủ 100%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <EyeOff className="h-3.5 w-3.5 text-[#3B49DF]" />
                  <span>Khách hàng #K-1024 • Giấu tên thật</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  <span>Đã xác nhận tiền vào sàn</span>
                </span>
              </div>
            </div>
          )}

          {activeTab === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] font-mono text-xs font-extrabold text-[#3B49DF]">
                    M18
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-950">
                      Chuyên gia #M-018 • Tiến sĩ
                    </div>
                    <div className="inline-flex items-center gap-1 text-xs text-amber-700">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                      <span className="font-mono font-bold">4.96</span>
                      <span className="text-slate-500">• 47 bài xong đúng hẹn</span>
                    </div>
                  </div>
                </div>
                <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Đã duyệt bằng cấp
                </span>
              </div>

              <div className="rounded-xl bg-white p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <ShieldCheck className="h-4 w-4 text-[#3B49DF]" />
                    <span>Tiền cọc cam kết đúng hẹn đã khóa</span>
                  </span>
                  <span className="font-mono text-sm font-extrabold tabular-nums text-[#3B49DF]">
                    127.500đ
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Hoàn lại 100% khi giao bài đúng hẹn. Nếu bỏ dở sát giờ, tiền cọc dùng để bồi
                  thường ngay cho khách.
                </p>
              </div>

              {/* Clean 2-step Progress Check-in */}
              <div className="space-y-2 border-t border-slate-200/80 pt-3">
                <div className="text-[11px] font-semibold text-slate-600">
                  Báo tiến độ giữa giờ trong phòng trao đổi kín
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-emerald-50/90 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                      <span>Giữa giờ 50%</span>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <div className="mt-1 text-[11px] text-emerald-700">
                      Đã gửi kết quả chạy sơ bộ
                    </div>
                  </div>
                  <div className="rounded-xl bg-white p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Gần xong 80%</span>
                      <Clock className="h-3.5 w-3.5 text-[#3B49DF]" />
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Đang hoàn thiện bảng phân tích
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Đã xóa sạch tên thật ẩn trong Word / PDF</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  UE-261204_XemTruoc.pdf
                </span>
              </div>

              {/* Clean Watermarked Preview Mockup */}
              <div className="relative overflow-hidden rounded-xl bg-white p-4">
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="-rotate-12 select-none font-mono text-xs font-extrabold uppercase tracking-widest text-slate-300/80">
                    BẢN XEM TRƯỚC BẢO VỆ • #UE-261204
                  </span>
                </div>
                <div className="relative space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <FileText className="h-4 w-4 text-[#3B49DF]" />
                    <span>Bản xem trước đầy đủ nội dung &amp; bảng số liệu</span>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <div className="h-2 w-11/12 rounded-full bg-slate-200/90" />
                    <div className="h-2 w-4/5 rounded-full bg-slate-200/80" />
                    <div className="h-2 w-9/12 rounded-full bg-slate-200/70" />
                  </div>
                  <div className="pt-1 text-[11px] text-slate-500">
                    Bản gốc sạch chữ mờ sẽ mở khóa ngay sau khi bạn bấm đồng ý nhận bài.
                  </div>
                </div>
              </div>

              {/* Interactive-style Primary Action Preview */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-[11px] text-slate-600">
                  Kèm <strong>48 giờ bảo hành</strong> chỉnh sửa sau khi nhận
                </div>
                <div className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B49DF] px-3.5 py-2 text-xs font-semibold text-white shadow-xs">
                  <span>Đồng ý nhận bài → Chuyển tiền tự động</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Ambient Trust Pill — Bottom Left (hidden < sm) */}
      <div className="animate-float-slow-alt pointer-events-none absolute -bottom-4 left-4 z-20 hidden items-center gap-1.5 rounded-full border border-indigo-200/90 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3B49DF] shadow-[var(--shadow-card-hover)] sm:inline-flex">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#3B49DF]" />
        <span>Giao bài đúng hẹn 99%</span>
      </div>
    </div>
  );
}

export default HeroInteractiveStage;
