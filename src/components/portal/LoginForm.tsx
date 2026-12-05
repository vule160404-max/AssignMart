"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";

const DEMO_ACCOUNTS = [
  {
    email: "client1@uniescrow.local",
    label: "Khách gửi bài (#K-1024)",
    role: "Khách hàng",
    desc: "Có sẵn 5.000.000đ trong ví • Đăng bài & Xem bài hoàn thành",
    redirect: "/client",
  },
  {
    email: "mentor1@uniescrow.local",
    label: "Người nhận bài uy tín (#M-018)",
    role: "Đã duyệt bằng cấp (@minhkhoa98)",
    desc: "Tiến sĩ Kinh tế lượng • Có sẵn 3.000.000đ đặt cọc nhận bài",
    redirect: "/mentor",
  },
  {
    email: "mentor3@uniescrow.local",
    label: "Người mới chờ duyệt (#M-099)",
    role: "Chờ duyệt bằng cấp (@tuancode99)",
    desc: "Vừa nộp bằng cấp, đang chờ Quản trị viên kiểm tra",
    redirect: "/mentor/kyc",
  },
  {
    email: "admin@uniescrow.local",
    label: "Quản trị viên (#M-001)",
    role: "Quản trị sàn",
    desc: "Duyệt bài, duyệt rút VietQR, phân xử & tính mùa vụ",
    redirect: "/admin",
  },
];

function GoogleGIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  initialRole = "CLIENT",
  googleSetupNotice = false,
  googleError,
}: {
  redirectTo?: string;
  initialRole?: "CLIENT" | "MENTOR";
  googleSetupNotice?: boolean;
  googleError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("client1@uniescrow.local");
  const [password, setPassword] = useState("password123");
  const [role, setRole] = useState<"CLIENT" | "MENTOR">(initialRole);
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [degreeLevel, setDegreeLevel] = useState("Thạc sĩ");
  const [specialties, setSpecialties] = useState("Stata, Kinh tế lượng");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register") {
      if (!phone.trim()) {
        setError("Vui lòng nhập số điện thoại liên hệ.");
        return;
      }
      if (role === "MENTOR" && !checkMentorUsernameRules(username).isValid) {
        setError(
          "Username tiếng Anh của Người làm bài chưa đúng quy tắc (3-24 ký tự a-z, 0-9, không dấu, không khoảng trắng)."
        );
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              email,
              password,
              role,
              phone,
              username: role === "MENTOR" ? username : undefined,
              strictOnboarding: true,
              degreeLevel,
              specialties,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
        return;
      }

      const targetRole = data.user?.role;
      const dest =
        redirectTo ||
        (targetRole === "ADMIN"
          ? "/admin"
          : targetRole === "MENTOR"
            ? "/mentor"
            : "/client");

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(dest);
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: acc.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể chuyển tài khoản.");
        return;
      }
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(redirectTo || acc.redirect);
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  const aliasPrefix = role === "CLIENT" ? "#K-" : "#M-";

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div
          className="auth-mode-tabs"
          role="tablist"
          aria-label="Chọn đăng nhập hoặc tạo tài khoản"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={`auth-mode-tab${mode === "login" ? " active" : ""}`}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={`auth-mode-tab${mode === "register" ? " active" : ""}`}
            onClick={() => {
              setMode("register");
              setEmail("");
              setPassword("");
              setError(null);
            }}
          >
            Tạo tài khoản giấu tên
          </button>
        </div>

        <div className="auth-head">
          <h1>
            {mode === "login"
              ? "Vào không gian giao dịch ẩn danh"
              : "Tạo tài khoản nhận mã ẩn danh"}
          </h1>
          <p>
            Chọn vai trò của bạn. Sàn tự gắn mã{" "}
            <strong className="mono">{aliasPrefix}xxxx</strong> để giữ kín danh
            tính trên toàn sàn.
          </p>
        </div>

        {/* Google OAuth Button */}
        <div className="mt-4 space-y-2">
          <a
            href="/api/auth/google"
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#0B1528]/14 bg-white px-4 py-2.5 text-sm font-bold text-[#0B1528] shadow-xs transition-[background-color,border-color,transform] duration-150 hover:border-[#12489B] hover:bg-[#F3F7FE] active:scale-[0.985]"
          >
            <GoogleGIcon />
            <span>Đăng nhập / Đăng ký bằng Google</span>
          </a>
          <p className="text-center text-[11.5px] leading-snug text-slate-600">
            Đăng nhập bằng Google để chắc chắn nhận được Email thông báo ngay khi
            đơn có người nhận hoặc được Admin duyệt.
          </p>
        </div>

        {googleSetupNotice && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <AmIcon name="info-circle" cushion="none" size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <div className="font-bold">
                  Cần cấu hình khóa Google để bật đăng nhập 1-chạm
                </div>
                <p className="mt-1 leading-relaxed text-amber-900">
                  Admin hãy thêm <code className="font-mono">GOOGLE_CLIENT_ID</code> và{" "}
                  <code className="font-mono">GOOGLE_CLIENT_SECRET</code> vào tệp{" "}
                  <code className="font-mono">.env</code> (xem hướng dẫn trong{" "}
                  <strong>Bảng điều khiển Admin · Kết nối &amp; Thông báo</strong>). Trong lúc
                  chờ cấu hình, bạn có thể tạo tài khoản bằng Email hoặc chọn tài khoản
                  dùng thử bên cạnh.
                </p>
              </div>
            </div>
          </div>
        )}

        {googleError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            Đăng nhập Google chưa hoàn tất ({googleError}). Vui lòng thử lại hoặc đăng
            nhập bằng Email.
          </div>
        )}

        <div className="my-4 flex items-center gap-3 text-[11px] font-semibold text-slate-400">
          <div className="h-px flex-1 bg-[#DCE5FA]" />
          <span>hoặc dùng Email &amp; Mật khẩu</span>
          <div className="h-px flex-1 bg-[#DCE5FA]" />
        </div>

        {mode === "register" && (
          <div
            className="auth-role-grid"
            role="radiogroup"
            aria-label="Chọn vai trò tham gia"
          >
            <button
              type="button"
              role="radio"
              aria-checked={role === "CLIENT"}
              className={`auth-role-option${role === "CLIENT" ? " active" : ""}`}
              onClick={() => setRole("CLIENT")}
            >
              <span className="auth-role-title">Tôi đi thuê bài</span>
              <span className="auth-role-code mono">#K-xxxx · Phí đăng bài 0đ</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === "MENTOR"}
              className={`auth-role-option${role === "MENTOR" ? " active" : ""}`}
              onClick={() => setRole("MENTOR")}
            >
              <span className="auth-role-title">Tôi nhận làm bài</span>
              <span className="auth-role-code mono">#M-xxxx · Hoàn 100% cọc</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {error && (
            <div
              role="alert"
              className="rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="login-email">Email tài khoản</label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ví dụ: minh.nguyen@sinhvien.edu.vn"
            />
            <p className="mt-1 text-[11.5px] text-slate-500">
              Sàn giữ kín email tuyệt đối, không hiện cho người khác.
            </p>
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Mật khẩu</label>
            <input
              id="login-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
            />
          </div>

          {mode === "register" && (
            <>
              <div className="auth-field">
                <label htmlFor="login-phone">
                  <span className="inline-flex items-center gap-1.5">
                    <AmIcon name="phone-call" cushion="none" size={14} className="text-[#12489B]" />
                    Số điện thoại liên hệ (bắt buộc)
                  </span>
                </label>
                <input
                  id="login-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="VD: 0901234567"
                />
                <p className="mt-1 text-[11.5px] text-slate-500">
                  Chỉ Admin dùng liên lạc khi cần, không hiển thị công khai.
                </p>
              </div>

              {role === "MENTOR" && (
                <>
                  <MentorUsernameField
                    id="login-mentor-username"
                    value={username}
                    onChange={setUsername}
                    required
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="auth-field">
                      <label htmlFor="login-degree">Bằng cấp cao nhất</label>
                      <select
                        id="login-degree"
                        value={degreeLevel}
                        onChange={(e) => setDegreeLevel(e.target.value)}
                        className="min-h-[42px] w-full rounded-lg border border-[rgba(11,21,40,0.14)] bg-white px-3 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-sm"
                      >
                        <option value="Cử nhân">Cử nhân</option>
                        <option value="Thạc sĩ">Thạc sĩ</option>
                        <option value="Tiến sĩ">Tiến sĩ</option>
                      </select>
                    </div>
                    <div className="auth-field">
                      <label htmlFor="login-specialties">
                        Chuyên môn (cách nhau dấu phẩy)
                      </label>
                      <input
                        id="login-specialties"
                        type="text"
                        value={specialties}
                        onChange={(e) => setSpecialties(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="am-btn-navy auth-submit-btn"
          >
            {loading ? (
              <AmIcon name="spinner" cushion="none" size={16} className="animate-spin" />
            ) : (
              <AmIcon name="dual-lock" cushion="none" size={16} />
            )}
            {loading
              ? "Đang xác thực..."
              : mode === "login"
                ? "Đăng nhập an toàn"
                : "Tạo tài khoản giấu tên"}
          </button>
        </form>
      </div>

      <aside className="auth-trust-pane" aria-label="Cam kết bảo mật và tài khoản dùng thử">
        <p className="sec-eyebrow">Bảo vệ danh tính hai chiều</p>
        <h2>
          Vào sàn bằng bí danh,{" "}
          <span className="serif-voice">không lộ tên thật.</span>
        </h2>
        <p className="auth-trust-lead">
          Email và số điện thoại chỉ dùng để đăng nhập, rút tiền và nhận thông báo
          đơn. Mọi bài đăng, phòng trao đổi chỉ hiện mã số ngẫu nhiên.
        </p>

        <div className="mt-5 flex items-center gap-2 text-sm font-bold text-[#0B1528]">
          <AmIcon name="shield-check" cushion="xs" tone="emerald" size={14} />
          <span>Dùng thử nhanh các vai trò</span>
          <span className="font-medium text-slate-500">(mật khẩu: password123)</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin(acc)}
              className="group flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#0B1528]/10 bg-[#FAFBFD] px-4 py-3 text-left transition-[background-color,border-color,transform] duration-150 hover:border-[#12489B]/35 hover:bg-[#F3F7FE] active:scale-[0.985] disabled:opacity-50"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#0B1528]">
                  <span>{acc.label}</span>
                  <span className="rounded-md bg-[#E8F1FE] px-2 py-0.5 text-[10.5px] font-semibold text-[#12489B]">
                    {acc.role}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] leading-snug text-slate-600">
                  {acc.desc}
                </div>
                <div className="mono mt-0.5 text-[10.5px] text-slate-400">
                  {acc.email}
                </div>
              </div>
              <AmIcon name="arrow-right" cushion="none" size={16} className="shrink-0 text-[#12489B] transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>

        <ul className="auth-trust-list">
          <li>
            <span className="auth-trust-icon" aria-hidden="true">01.</span>
            <div>
              <strong>Cấp mã bí danh tự động</strong>
              <p>Bạn chỉ hiện là #K-xxxx hoặc #M-xxxx, không kèm tên hay email.</p>
            </div>
          </li>
          <li>
            <span className="auth-trust-icon" aria-hidden="true">02.</span>
            <div>
              <strong>Chặn gửi số điện thoại, Zalo riêng</strong>
              <p>Tin nhắn và ảnh chứa liên hệ cá nhân bị chặn ngay trước khi tới đối phương.</p>
            </div>
          </li>
          <li>
            <span className="auth-trust-icon" aria-hidden="true">03.</span>
            <div>
              <strong>Tiền giữ hộ, xong bài mới trả</strong>
              <p>Người làm đặt cọc 15%, hoàn đủ ngay khi bạn đồng ý nhận bài.</p>
            </div>
          </li>
        </ul>

        <div className="auth-back-box">
          <span>Muốn xem cách giữ tiền và bảng tính cọc trước?</span>
          <Link href="/khoa-coc-hai-dau" className="auth-back-link">
            Xem cách sàn giữ tiền hộ &rarr;
          </Link>
        </div>
      </aside>
    </div>
  );
}
