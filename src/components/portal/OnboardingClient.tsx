"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Phone, Landmark, Loader2, ArrowRight } from "lucide-react";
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
  const [username, setUsername] = useState(
    user.username ?? user.mentorUsername ?? ""
  );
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
    if (!checkMentorUsernameRules(username).isValid) {
      setError(
        "Vui lòng đặt Username tiếng Anh hợp lệ (3–24 ký tự a-z, 0-9, không dấu, không khoảng trắng) để đồng bộ Web & Telegram."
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
          username,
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
                  ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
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
                  ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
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
            <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" />
            2. Số điện thoại liên hệ (bắt buộc)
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
            Chỉ Admin dùng liên lạc khi cần xử lý gấp hoặc xác minh rút tiền, tuyệt đối không hiển thị công khai.
          </p>
        </div>

        <div className="space-y-4 rounded-xl bg-[#F3F7FE] p-4">
          <MentorUsernameField
            id="onb-username"
            value={username}
            onChange={setUsername}
            required
            label="3. Username định danh của bạn (bắt buộc cho cả Khách hàng & Người làm bài — đồng bộ Web & Telegram)"
          />
        </div>

        {role === "MENTOR" && (
          <div className="space-y-4 rounded-xl border border-[#DCE5FA] bg-white p-4">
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
                  Chuyên môn chính (cách nhau dấu phẩy)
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
                Giới thiệu ngắn (không ghi tên thật / SĐT)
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

        <div className="rounded-xl border border-[#DCE5FA] p-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#06162D]">
            <input
              type="checkbox"
              checked={addBankNow}
              onChange={(e) => setAddBankNow(e.target.checked)}
              className="h-4 w-4 rounded accent-[#1D4ED8]"
            />
            <Landmark className="h-3.5 w-3.5 text-[#1D4ED8]" />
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
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-sm text-[#06162D] sm:text-xs"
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
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm uppercase text-[#06162D] sm:text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Email đã gắn bảo mật: <strong className="text-[#06162D]">{user.email}</strong>
          </span>

          <button
            type="submit"
            disabled={busy}
            className="v4-btn-solid disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{busy ? "Đang lưu hồ sơ..." : "Hoàn tất & Vào sàn"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </PortalPage>
  );
}
