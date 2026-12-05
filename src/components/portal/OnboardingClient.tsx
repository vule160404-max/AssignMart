"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import type { SessionUser } from "@/lib/auth";
import { PortalPage } from "./PortalHero";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";
import { NapasBankPicker } from "./NapasBankPicker";

export function OnboardingClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [role, setRole] = useState<"CLIENT" | "MENTOR">(
    user.role === "MENTOR" ? "MENTOR" : "CLIENT"
  );
  const [phone, setPhone] = useState(user.phone ?? "");
  const [username, setUsername] = useState(user.mentorUsername ?? "");
  const [degreeLevel, setDegreeLevel] = useState(
    user.mentorProfile?.degreeLevel || "Thạc sĩ"
  );
  const [specialties, setSpecialties] = useState(
    user.mentorProfile?.specialties.join(", ") || "Kinh tế lượng, Stata, SPSS"
  );
  const [bio, setBio] = useState("");
  const [addBankNow, setAddBankNow] = useState(false);
  const [bankCode, setBankCode] = useState(user.savedBankCode || "VCB");
  const [bankAccountNo, setBankAccountNo] = useState(user.savedBankAccountNo ?? "");
  const [bankAccountHolder, setBankAccountHolder] = useState(
    user.savedBankAccountHolder ?? ""
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!phone.trim()) {
      setError("Vui lòng nhập số điện thoại liên hệ.");
      return;
    }
    if (role === "MENTOR" && !checkMentorUsernameRules(username).isValid) {
      setError(
        "Vui lòng nhập Username tiếng Anh hợp lệ (3-24 ký tự a-z, 0-9, không dấu, không khoảng trắng)."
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
          username: role === "MENTOR" ? username : undefined,
          degreeLevel: role === "MENTOR" ? degreeLevel : undefined,
          specialties: role === "MENTOR" ? specialties : undefined,
          bio: role === "MENTOR" ? bio : undefined,
          bankCode: addBankNow ? bankCode : undefined,
          bankAccountNo: addBankNow ? bankAccountNo : undefined,
          bankAccountHolder: addBankNow ? bankAccountHolder : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể hoàn tất hồ sơ.");
        return;
      }

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(data.redirectTo || (role === "MENTOR" ? "/mentor/kyc" : "/client"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalPage
      className="mx-auto max-w-3xl space-y-6"
      hero={{
        crumbs: [{ label: "Hoàn tất hồ sơ" }],
        eyebrow: `Xin chào ${user.email}`,
        title: "Hoàn tất hồ sơ để",
        accent: "bắt đầu giao dịch an toàn.",
        description:
          "Chọn vai trò, bổ sung số điện thoại liên hệ (chỉ Admin dùng khi cần) và biệt danh tiếng Anh nếu bạn nhận làm bài.",
      }}
    >
      <form onSubmit={handleSubmit} className="v4-double-bezel-window space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div>
          <div className="mb-2 text-xs font-bold text-[#06162D]">
            1. Bạn tham gia sàn với vai trò nào?
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setRole("CLIENT")}
              className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                role === "CLIENT"
                  ? "border-[#12489B] bg-[#F3F7FE] ring-1 ring-[#12489B]"
                  : "border-[#DCE5FA] bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-bold text-[#06162D]">
                Tôi đi thuê bài (#K-xxxx)
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Đăng bài miễn phí, gửi tiền giữ hộ &amp; xem trước bài làm rồi mới trả tiền.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRole("MENTOR")}
              className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                role === "MENTOR"
                  ? "border-[#12489B] bg-[#F3F7FE] ring-1 ring-[#12489B]"
                  : "border-[#DCE5FA] bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-bold text-[#06162D]">
                Tôi nhận làm bài (#M-xxxx)
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Nộp bằng cấp, nhận đơn đúng chuyên môn và rút tiền công qua VietQR.
              </div>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="onb-phone"
            className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]"
          >
            <AmIcon name="phone-call" cushion="none" size={14} className="text-[#12489B]" />
            2. Số điện thoại liên hệ (bắt buộc)
          </label>
          <input
            id="onb-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="VD: 0901234567"
            className="min-h-[44px] w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-base text-[#0B2559] focus:border-[#12489B] focus:outline-none sm:text-sm"
          />
          <p className="text-[11.5px] text-slate-500">
            Chỉ Admin dùng liên lạc khi cần xử lý gấp hoặc xác minh rút tiền, tuyệt đối không hiển thị công khai.
          </p>
        </div>

        {role === "MENTOR" && (
          <div className="space-y-4 rounded-xl bg-[#F3F7FE] p-4">
            <MentorUsernameField
              id="onb-mentor-username"
              value={username}
              onChange={setUsername}
              required
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Bằng cấp cao nhất
                </label>
                <select
                  value={degreeLevel}
                  onChange={(e) => setDegreeLevel(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-base text-[#0B2559] sm:text-xs"
                >
                  <option value="Cử nhân">Cử nhân</option>
                  <option value="Thạc sĩ">Thạc sĩ</option>
                  <option value="Tiến sĩ">Tiến sĩ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Chuyên môn chính (cách nhau dấu phẩy)
                </label>
                <input
                  type="text"
                  value={specialties}
                  onChange={(e) => setSpecialties(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-base text-[#0B2559] sm:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Giới thiệu ngắn (không ghi tên thật / SĐT)
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="VD: Chuyên xử lý SPSS, Stata và mô hình kinh tế lượng..."
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white p-2.5 text-base text-[#0B2559] sm:text-xs"
              />
            </div>
          </div>
        )}

        <div className="rounded-xl border border-[#DCE5FA] p-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#06162D]">
            <input
              type="checkbox"
              checked={addBankNow}
              onChange={(e) => setAddBankNow(e.target.checked)}
              className="h-4 w-4 rounded accent-[#12489B]"
            />
            <AmIcon name="landmark-bank" cushion="none" size={14} className="text-[#12489B]" />
            <span>Thêm sẵn tài khoản ngân hàng nhận tiền rút (không bắt buộc lúc này)</span>
          </label>

          {addBankNow && (
            <div className="mt-4 space-y-3">
              <NapasBankPicker value={bankCode} onChange={setBankCode} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#06162D]">
                    Số tài khoản
                  </label>
                  <input
                    type="text"
                    value={bankAccountNo}
                    onChange={(e) => setBankAccountNo(e.target.value)}
                    placeholder="VD: 1038889999"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-base text-[#0B2559] sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#06162D]">
                    Tên chủ tài khoản (tự động IN HOA)
                  </label>
                  <input
                    type="text"
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value.toUpperCase())}
                    placeholder="VD: NGUYEN VAN A"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-base uppercase text-[#0B2559] sm:text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <AmIcon name="shield-check" cushion="none" size={16} className="text-emerald-600" />
            Email đã gắn bảo mật: <strong className="text-[#06162D]">{user.email}</strong>
          </span>

          <button
            type="submit"
            disabled={busy}
            className="v4-btn-solid min-h-[44px] disabled:opacity-60"
          >
            {busy ? <AmIcon name="spinner" cushion="none" size={16} className="animate-spin" /> : null}
            <span>{busy ? "Đang lưu hồ sơ..." : "Hoàn tất & Vào sàn"}</span>
            <AmIcon name="arrow-right" cushion="none" size={16} />
          </button>
        </div>
      </form>
    </PortalPage>
  );
}
