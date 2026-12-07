"use client";

import Link from "next/link";
import { Info, ShieldCheck, CheckCircle2 } from "lucide-react";

function GoogleGIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginForm({
  redirectTo,
  googleSetupNotice = false,
  googleError,
}: {
  redirectTo?: string;
  initialRole?: "CLIENT" | "MENTOR";
  googleSetupNotice?: boolean;
  googleError?: string;
}) {
  const googleAuthHref =
    redirectTo && /^\/(?!\/|\\)/.test(redirectTo)
      ? `/api/auth/google?redirect=${encodeURIComponent(redirectTo)}`
      : "/api/auth/google";

  return (
    <div className="auth-layout">
      <div className="auth-card space-y-5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F7FE] px-3 py-1 text-[11px] font-bold text-[#1D4ED8] ring-1 ring-[#1D4ED8]/20">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>ĐĂNG NHẬP AN TOÀN BẰNG GOOGLE</span>
        </div>

        <div className="auth-head">
          <h1>Đăng nhập bằng Google</h1>
          <p>
            Đăng nhập 1-chạm bằng Google — hệ thống tự gắn mã ẩn danh{" "}
            <strong className="mono">#K-xxxx</strong> /{" "}
            <strong className="mono">#M-xxxx</strong> và bảo mật email của bạn.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <a
            href={googleAuthHref}
            className="flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl border border-[#1D4ED8]/30 bg-white px-5 py-3 text-sm font-extrabold text-[#06162D] shadow-[0_3px_0_#DCE5FA] transition-all duration-150 hover:-translate-y-px hover:border-[#2447E5] hover:bg-[#F3F7FE] active:translate-y-px"
          >
            <GoogleGIcon />
            <span>Tiếp tục với tài khoản Google</span>
          </a>
        </div>

        {googleSetupNotice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <div className="font-bold">
                  Chức năng đăng nhập Google đang được bảo trì cấu hình
                </div>
                <p className="mt-1 leading-relaxed text-amber-900">
                  Quản trị viên đang hoàn tất kết nối đăng nhập Google cho hệ
                  thống, vui lòng thử lại sau ít phút.
                </p>
              </div>
            </div>
          </div>
        )}

        {googleError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            Đăng nhập Google chưa hoàn tất ({googleError}). Vui lòng bấm nút
            trên để thử lại.
          </div>
        )}

        <div className="space-y-2 rounded-2xl bg-[#F7FAFF] p-4 text-xs text-slate-700 ring-1 ring-[#E2ECFC]">
          <div className="font-bold text-[#06162D]">
            Quy trình vào sàn chỉ mất 15 giây:
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>Bước 1:</strong> Đăng nhập nhanh bằng tài khoản Google.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>Bước 2:</strong> Đặt <strong>Username</strong> ẩn danh cố
              định &amp; SĐT liên hệ kín (1 tài khoản dùng cả đặt bài &amp; đăng
              ký làm Cộng tác viên).
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>Bước 3:</strong> Nhắn Username vào{" "}
              <strong>Telegram Bot</strong> để nhận mọi thông báo đơn &amp; ví
              tức thì.
            </span>
          </div>
        </div>

        <p className="text-[11.5px] leading-relaxed text-slate-500">
          Bằng việc bấm <strong>Tiếp tục với tài khoản Google</strong>, bạn xác
          nhận đã đọc, hiểu và đồng ý toàn bộ{" "}
          <Link
            href="/terms"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Điều khoản sử dụng
          </Link>
          ,{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Chính sách bảo mật &amp; Thu thập dữ liệu
          </Link>
          ,{" "}
          <Link
            href="/policies?tab=dispute#dispute-matrix"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Quy chế trọng tài tranh chấp
          </Link>
          ,{" "}
          <Link
            href="/policies?tab=refund#refund"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Chính sách hoàn tiền
          </Link>{" "}
          và{" "}
          <Link
            href="/policies?tab=dispute#disclaimer"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Tuyên bố miễn trừ trách nhiệm
          </Link>{" "}
          của AssignMart.
        </p>
      </div>

      <aside className="auth-trust-pane" aria-label="Cam kết bảo mật danh tính">
        <p className="sec-eyebrow">Bảo vệ danh tính hai chiều</p>
        <h2>
          Vào sàn bằng bí danh,{" "}
          <span className="serif-voice">không lộ tên thật.</span>
        </h2>
        <p className="auth-trust-lead">
          Mọi đơn hàng và phòng trao đổi chỉ hiển thị mã bí danh cùng Username
          của bạn.
        </p>

        <ul className="auth-trust-list">
          <li>
            <span className="auth-trust-icon" aria-hidden="true">
              01.
            </span>
            <div>
              <strong>Ẩn danh tuyệt đối hai chiều</strong>
              <p>
                Email, họ tên thật và số điện thoại không bao giờ hiển thị cho
                đối tác.
              </p>
            </div>
          </li>
          <li>
            <span className="auth-trust-icon" aria-hidden="true">
              02.
            </span>
            <div>
              <strong>Tự động chặn lộ số điện thoại &amp; liên hệ riêng</strong>
              <p>
                Tin nhắn hoặc tệp chứa SĐT, Zalo, Facebook cá nhân bị chặn tự
                động trong phòng trao đổi.
              </p>
            </div>
          </li>
          <li>
            <span className="auth-trust-icon" aria-hidden="true">
              03.
            </span>
            <div>
              <strong>Tạm giữ bảo vệ giao dịch minh bạch</strong>
              <p>
                Hạn mức dịch vụ được tạm giữ an toàn, xem trước tài liệu hướng
                dẫn đạt yêu cầu mới giải ngân.
              </p>
            </div>
          </li>
        </ul>

        <div className="auth-back-box">
          <span>Tìm hiểu đầy đủ bộ quy chế pháp lý &amp; bảo vệ người dùng?</span>
          <Link href="/policies" className="auth-back-link">
            Xem Trung tâm Chính sách &amp; Pháp lý &rarr;
          </Link>
        </div>
      </aside>
    </div>
  );
}
