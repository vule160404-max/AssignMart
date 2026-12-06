"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Phone, Lock, Loader2, ArrowRight } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { PortalPage } from "./PortalHero";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";

export function OnboardingClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [role, setRole] = useState<"CLIENT" | "MENTOR">(
    user.role === "MENTOR" ? "MENTOR" : "CLIENT"
  );
  const [phone, setPhone] = useState(user.phone ?? "");
  const existingUsername = user.username ?? user.mentorUsername ?? "";
  const [username, setUsername] = useState(existingUsername);
  const [degreeLevel, setDegreeLevel] = useState(
    user.mentorProfile?.degreeLevel || "Thạc sĩ"
  );
  const [specialties, setSpecialties] = useState(
    user.mentorProfile?.specialties.join(", ") || "Kinh tế lượng, Stata, SPSS"
  );
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRoleLocked = Boolean(user.onboardingCompleted && user.role !== "ADMIN");
  const isUsernameLocked = Boolean(existingUsername);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!phone.trim()) {
      setError("Vui lòng nhập số điện thoại liên hệ.");
      return;
    }
    if (!isUsernameLocked && !checkMentorUsernameRules(username).isValid) {
      setError(
        "Vui lòng đặt Username tiếng Anh hợp lệ (3–24 ký tự a-z, 0-9, không dấu, không khoảng trắng)."
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          phone,
          username: isUsernameLocked ? undefined : username,
          degreeLevel: role === "MENTOR" ? degreeLevel : undefined,
          specialties: role === "MENTOR" ? specialties : undefined,
          bio: role === "MENTOR" ? bio : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể hoàn tất hồ sơ.");
        return;
      }

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      const baseDest =
        data.redirectTo || (role === "MENTOR" ? "/mentor/kyc" : "/client");
      const finalDest = `${baseDest}${baseDest.includes("?") ? "&" : "?"}welcome_tg=1`;
      router.push(finalDest);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalPage
      className="mx-auto max-w-3xl space-y-6"
      hero={{
        crumbs: [{ label: "Thiết lập tài khoản" }],
        eyebrow: `Xin chào ${user.email}`,
        title: "Chọn vai trò cố định để",
        accent: "bắt đầu trên AssignMart.",
        description:
          "Mỗi tài khoản Google chỉ chọn 1 vai trò duy nhất và 1 Username cố định để đồng bộ Web & Telegram.",
      }}
    >
      <form onSubmit={handleSubmit} className="v4-double-bezel-window space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#06162D]">
              1. Chọn vai trò duy nhất cho tài khoản này
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200">
              <Lock className="h-3 w-3" />
              Khóa cố định sau khi xác nhận
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={isRoleLocked && user.role !== "CLIENT"}
              onClick={() => !isRoleLocked && setRole("CLIENT")}
              className={`cursor-pointer rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                role === "CLIENT"
                  ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
                  : "border-[#DCE5FA] bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-bold text-[#06162D]">
                Khách hàng đặt bài (#K-xxxx)
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Đăng yêu cầu bài tập/đồ án, giữ tiền an toàn tại sàn, kiểm tra bản xem trước rồi mới trả tiền.
              </div>
            </button>

            <button
              type="button"
              disabled={isRoleLocked && user.role !== "MENTOR"}
              onClick={() => !isRoleLocked && setRole("MENTOR")}
              className={`cursor-pointer rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                role === "MENTOR"
                  ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
                  : "border-[#DCE5FA] bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-bold text-[#06162D]">
                Cộng tác viên / Cố vấn học tập (#M-xxxx)
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Nộp bằng cấp xác minh, nhận đơn đúng chuyên môn đã nạp sẵn tiền và rút thù lao về ngân hàng.
              </div>
            </button>
          </div>

          <p className="mt-2 text-[11.5px] font-medium text-amber-900">
            Lưu ý: Mỗi tài khoản Google chỉ đăng ký 1 vai trò cố định (Khách hàng hoặc Cộng tác viên) và không thể đổi vai trò về sau.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onb-phone"
            className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]"
          >
            <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" />
            2. Số điện thoại liên hệ
          </label>
          <input
            id="onb-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="VD: 0901234567"
            className="w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
          />
          <p className="text-[11.5px] text-slate-500">
            Dùng khi cần hỗ trợ gấp hoặc xác minh tài khoản, luôn được giữ kín.
          </p>
        </div>

        <div className="space-y-2 rounded-xl bg-[#F3F7FE] p-4">
          {isUsernameLocked ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
                <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>3. Username định danh (Đã khóa cố định)</span>
              </div>
              <div className="rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D]">
                @{existingUsername}
              </div>
            </div>
          ) : (
            <>
              <MentorUsernameField
                id="onb-username"
                value={username}
                onChange={setUsername}
                required
                label="3. Username định danh (Khóa cố định, không thể sửa sau khi lưu)"
              />
            </>
          )}
        </div>

        {role === "MENTOR" && (
          <div className="animate-panel-swap space-y-4 rounded-xl border border-[#DCE5FA] bg-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Bằng cấp cao nhất
                </label>
                <select
                  value={degreeLevel}
                  onChange={(e) => setDegreeLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm text-[#06162D] sm:text-xs"
                >
                  <option value="Cử nhân">Cử nhân</option>
                  <option value="Thạc sĩ">Thạc sĩ</option>
                  <option value="Tiến sĩ">Tiến sĩ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Chuyên môn chính
                </label>
                <input
                  type="text"
                  value={specialties}
                  onChange={(e) => setSpecialties(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm text-[#06162D] sm:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Giới thiệu ngắn
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="VD: Chuyên xử lý SPSS, Stata và mô hình kinh tế lượng..."
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white p-2.5 text-sm text-[#06162D] sm:text-xs"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Email Google: <strong className="text-[#06162D]">{user.email}</strong>
          </span>

          <button
            type="submit"
            disabled={busy}
            className="v4-btn-solid disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{busy ? "Đang lưu hồ sơ..." : "Xác nhận vai trò & Vào sàn"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </PortalPage>
  );
}
