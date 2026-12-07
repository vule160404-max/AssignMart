"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Phone,
  Lock,
  Loader2,
  ArrowRight,
  LogOut,
  CheckCircle2,
  Send,
  ExternalLink,
  RefreshCw,
  Copy,
  Check,
  Award,
  Sparkles,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { AssignMartBrand } from "@/components/icons/AmIcon";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";

interface TelegramLinkInfo {
  connected: boolean;
  telegramUsername: string | null;
  botConfigured: boolean;
  botUsername: string | null;
  deepLinkUrl: string | null;
}

export function OnboardingClient({
  user,
  initialStep = "identity",
}: {
  user: SessionUser;
  initialStep?: "identity" | "telegram";
}) {
  const router = useRouter();
  const [step, setStep] = useState<"identity" | "telegram">(initialStep);
  const [phone, setPhone] = useState(user.phone ?? "");
  const existingUsername = user.username ?? user.mentorUsername ?? "";
  const [username, setUsername] = useState(existingUsername);
  const [savedUsername, setSavedUsername] = useState(existingUsername);
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 2: Telegram Bot state
  const [tgInfo, setTgInfo] = useState<TelegramLinkInfo | null>(null);
  const [loadingTg, setLoadingTg] = useState(false);
  const [verifyingTg, setVerifyingTg] = useState(false);
  const [autoPolling, setAutoPolling] = useState(false);
  const [tgLinked, setTgLinked] = useState(Boolean(user.telegramConnected));
  const [tgError, setTgError] = useState<string | null>(null);
  const [copiedUser, setCopiedUser] = useState(false);

  const isUsernameLocked = Boolean(existingUsername);

  const fetchTelegramInfo = useCallback(async () => {
    setLoadingTg(true);
    try {
      const res = await fetch("/api/telegram/connect", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as TelegramLinkInfo;
      setTgInfo({
        connected: Boolean(json.connected),
        telegramUsername: json.telegramUsername ?? null,
        botConfigured: Boolean(json.botConfigured),
        botUsername: json.botUsername ?? null,
        deepLinkUrl: json.deepLinkUrl ?? null,
      });
      if (json.connected) {
        setTgLinked(true);
      }
    } finally {
      setLoadingTg(false);
    }
  }, []);

  useEffect(() => {
    if (step === "telegram") {
      void fetchTelegramInfo();
    }
  }, [step, fetchTelegramInfo]);

  const checkTelegramVerification = useCallback(
    async (silent = false) => {
      if (!silent) {
        setVerifyingTg(true);
        setTgError(null);
      }
      try {
        const res = await fetch("/api/telegram/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify" }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          connected?: boolean;
          telegramUsername?: string | null;
        };
        if (json.connected) {
          setTgLinked(true);
          setAutoPolling(false);
          setTgInfo((prev) =>
            prev
              ? {
                  ...prev,
                  connected: true,
                  telegramUsername:
                    json.telegramUsername ?? prev.telegramUsername,
                }
              : prev
          );
          window.dispatchEvent(new Event("uniescrow:wallet-sync"));
          setTimeout(() => {
            router.push("/client");
            router.refresh();
          }, 1200);
        } else if (!silent) {
          setTgError(
            `Chưa nhận được tin nhắn xác nhận từ Telegram. Hãy bấm Start trong @${tgInfo?.botUsername || "AssignMart_Bot"} và nhắn đúng Username "${savedUsername}" nhé!`
          );
        }
      } finally {
        if (!silent) setVerifyingTg(false);
      }
    },
    [router, savedUsername, tgInfo?.botUsername]
  );

  useEffect(() => {
    if (step !== "telegram" || !autoPolling || tgLinked) return;
    let ticks = 0;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      ticks += 1;
      if (ticks > 40) {
        clearInterval(timer);
        return;
      }
      void checkTelegramVerification(true);
    }, 8000);
    const onVisible = () => {
      if (!document.hidden) void checkTelegramVerification(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [step, autoPolling, tgLinked, checkTelegramVerification]);

  async function handleIdentitySubmit(e: React.FormEvent) {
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
          phone: phone.trim(),
          username: isUsernameLocked ? undefined : username.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể hoàn tất hồ sơ.");
        return;
      }

      const resolvedUsername =
        data.user?.username ||
        (isUsernameLocked ? existingUsername : username.trim().toLowerCase());
      setSavedUsername(resolvedUsername);
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));

      if (data.user?.telegramConnected) {
        router.push("/client");
        router.refresh();
        return;
      }

      // Immediately advance cleanly to Step 2: Telegram Bot connection
      setStep("telegram");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.assign("/");
    } finally {
      setLoggingOut(false);
    }
  }

  function enterWorkspace(dest: "/client" | "/mentor/kyc") {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(`am_tg_prompt_snoozed_${user.id}`, "1");
    }
    router.push(dest);
    router.refresh();
  }

  function copyUsername() {
    if (!savedUsername) return;
    navigator.clipboard?.writeText(savedUsername).catch(() => undefined);
    setCopiedUser(true);
    setTimeout(() => setCopiedUser(false), 1600);
  }

  const qrImgUrl = tgInfo?.deepLinkUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=168x168&margin=8&data=${encodeURIComponent(
        tgInfo.deepLinkUrl
      )}`
    : null;

  return (
    <div className="site-shell flex min-h-screen flex-col bg-[#FAFBFD]">
      {/* LOCKED DISTRACTION-FREE HEADER (NO ESCAPE TABS BEFORE SETUP FINISHES) */}
      <header className="sticky top-0 z-30 border-b border-[#E5ECF9] bg-white/95 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <div className="pointer-events-none select-none">
            <AssignMartBrand href="/onboarding" variant="light" />
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-[#F3F7FE] px-3.5 py-1.5 text-xs font-bold ring-1 ring-[#DCE5FA] sm:inline-flex">
            <span
              className={`inline-flex items-center gap-1 ${
                step === "identity" ? "text-[#1D4ED8]" : "text-emerald-700"
              }`}
            >
              {step === "telegram" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1D4ED8] text-[10px] text-white">
                  1
                </span>
              )}
              <span>Đặt Username &amp; SĐT</span>
            </span>
            <span className="text-slate-300">→</span>
            <span
              className={`inline-flex items-center gap-1 ${
                step === "telegram" ? "text-[#1D4ED8]" : "text-slate-400"
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                  step === "telegram"
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                2
              </span>
              <span>Kết nối Telegram</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden max-w-[190px] truncate text-xs font-medium text-slate-500 md:inline">
              {user.email}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "Đang thoát..." : "Đăng xuất"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
        <div
          key={step}
          className="am-page-enter w-full max-w-2xl space-y-5"
        >
          {step === "identity" ? (
            <form
              onSubmit={handleIdentitySubmit}
              className="v4-double-bezel-window space-y-5 p-6 sm:p-8"
            >
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FC] px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>BƯỚC 1/2 · THIẾT LẬP ĐỊNH DANH BẮT BUỘC</span>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#06162D] sm:text-2xl">
                  Đặt Username định danh để bắt đầu trên AssignMart
                </h1>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Tài khoản Thành viên Hợp nhất giúp bạn{" "}
                  <strong>vừa đăng bài tìm cố vấn miễn phí</strong>, vừa có thể{" "}
                  <strong>đăng ký xét duyệt Cộng tác viên</strong> để nhận bài kiếm
                  thu nhập ngay trên cùng một tài khoản và một ví tiền.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}

              {/* Mandatory Username Field */}
              <div className="space-y-2 rounded-2xl border border-[#DCE5FA] bg-[#F7FAFF] p-4">
                {isUsernameLocked ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
                      <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      <span>1. Username định danh (Đã khóa cố định)</span>
                    </div>
                    <div className="rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D]">
                      @{existingUsername}
                    </div>
                  </div>
                ) : (
                  <MentorUsernameField
                    id="onb-username"
                    value={username}
                    onChange={setUsername}
                    required
                    label="1. Đặt Username định danh cố định (dùng đồng bộ Web & Telegram, không thể sửa sau khi lưu)"
                  />
                )}
              </div>

              {/* Mandatory Private Phone Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="onb-phone"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>2. Số điện thoại liên hệ kín</span>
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
                  Luôn được giữ kín tuyệt đối, chỉ Quản trị viên dùng khi cần hỗ
                  trợ giao dịch khẩn cấp.
                </p>
              </div>

              {/* Unified Capabilities Highlight */}
              <div className="grid grid-cols-1 gap-2.5 rounded-2xl bg-[#FAFBFD] p-3.5 text-xs text-slate-600 ring-1 ring-slate-200/70 sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong>Đăng bài ngay:</strong> Phí đặt bài 0đ, giữ tiền an
                    toàn hai chiều.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                  <span>
                    <strong>Làm Cộng tác viên:</strong> Nộp hồ sơ xét duyệt bất
                    cứ lúc nào để mở khóa sảnh nhận đơn.
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>
                    Google: <strong className="text-[#06162D]">{user.email}</strong>
                  </span>
                </span>

                <button
                  type="submit"
                  disabled={busy}
                  className="v4-btn-solid disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>
                    {busy
                      ? "Đang lưu định danh..."
                      : "Xác nhận & Tiếp tục kết nối Telegram"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          ) : (
            <div className="v4-double-bezel-window space-y-5 p-6 sm:p-8">
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Đã khóa Username @{savedUsername}</span>
                  </div>
                  <span className="rounded-full bg-[#EEF2FC] px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
                    BƯỚC 2/2 · ĐỒNG BỘ TELEGRAM
                  </span>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#06162D] sm:text-2xl">
                  Kết nối Telegram Bot để nhận thông báo đơn hàng &amp; ví
                </h1>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Toàn bộ thông báo nạp tiền, đơn có người nhận, nộp bản thảo và
                  rút tiền chỉ gửi trực tiếp về Telegram cá nhân đã khớp Username{" "}
                  <strong className="font-mono text-[#1D4ED8]">
                    @{savedUsername}
                  </strong>
                  .
                </p>
              </div>

              {tgLinked ? (
                <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div className="text-base font-extrabold text-emerald-950">
                    Đã kết nối Telegram thành công!
                  </div>
                  <p className="text-xs text-emerald-800">
                    Đang chuyển bạn vào khu làm việc AssignMart...
                  </p>
                </div>
              ) : (
                <>
                  {tgError && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                      {tgError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 items-center gap-5 rounded-2xl border border-[#DCE5FA] bg-[#F7FAFF] p-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                    {qrImgUrl ? (
                      <div className="mx-auto rounded-2xl border border-[#DCE5FA] bg-white p-2.5 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrImgUrl}
                          alt="QR kết nối Telegram Bot AssignMart"
                          className="h-36 w-36 object-contain"
                        />
                      </div>
                    ) : null}

                    <div className="space-y-3 text-xs text-slate-700">
                      <div className="space-y-1.5">
                        <div className="font-bold text-[#06162D]">
                          2 thao tác nhanh trong 10 giây:
                        </div>
                        <p>
                          <strong>1.</strong> Bấm nút mở{" "}
                          <strong className="font-mono text-[#1D4ED8]">
                            @{tgInfo?.botUsername || "AssignMart_Bot"}
                          </strong>{" "}
                          (hoặc quét mã QR bên cạnh) và bấm{" "}
                          <strong>Start</strong>.
                        </p>
                        <p>
                          <strong>2.</strong> Nhắn đúng Username của bạn vào khung
                          chat Bot:
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2">
                        <span className="font-mono text-sm font-extrabold text-[#06162D]">
                          {savedUsername}
                        </span>
                        <button
                          type="button"
                          onClick={copyUsername}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#EEF2FC] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#DCE5FA]"
                        >
                          {copiedUser ? (
                            <>
                              <Check className="h-3 w-3" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Chép Username
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {tgInfo?.deepLinkUrl ? (
                          <a
                            href={tgInfo.deepLinkUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => setAutoPolling(true)}
                            className="v4-btn-solid v4-btn-sm"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>
                              Mở @{tgInfo.botUsername || "AssignMart_Bot"}
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : loadingTg ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Đang tải liên kết Telegram Bot...
                          </span>
                        ) : null}

                        <button
                          type="button"
                          disabled={verifyingTg}
                          onClick={() => void checkTelegramVerification(false)}
                          className="v4-btn-outline v4-btn-sm disabled:opacity-50"
                        >
                          {verifyingTg ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>Kiểm tra kết nối</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => enterWorkspace("/mentor/kyc")}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>Muốn làm Cộng tác viên? Đăng ký xét duyệt ngay →</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => enterWorkspace("/client")}
                      className="v4-btn-outline v4-btn-sm"
                    >
                      <span>Để sau, vào khu làm việc</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
