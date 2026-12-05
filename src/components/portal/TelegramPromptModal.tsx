"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AtSign,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";

interface ConnectState {
  connected: boolean;
  telegramUsername: string | null;
  notifyTelegram: boolean;
  botConfigured: boolean;
  botUsername: string | null;
  deepLinkUrl: string | null;
}

export function TelegramPromptModal({ user }: { user: SessionUser }) {
  const router = useRouter();
  const initialUsername = user.username ?? user.mentorUsername ?? null;

  const [savedUsername, setSavedUsername] = useState<string | null>(
    initialUsername
  );
  const [usernameInput, setUsernameInput] = useState(initialUsername ?? "");
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [autoPolling, setAutoPolling] = useState(false);
  const [info, setInfo] = useState<ConnectState | null>(null);
  const [justLinked, setJustLinked] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);

  const snoozeStorageKey = `am_tg_prompt_snoozed_${user.id}`;
  const needsUsernameFirst = user.role !== "ADMIN" && !savedUsername;

  const fetchConnectInfo = useCallback(async () => {
    setLoadingInfo(true);
    try {
      const res = await fetch("/api/telegram/connect", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as ConnectState & { ok?: boolean };
      setInfo({
        connected: Boolean(json.connected),
        telegramUsername: json.telegramUsername ?? null,
        notifyTelegram: json.notifyTelegram ?? true,
        botConfigured: Boolean(json.botConfigured),
        botUsername: json.botUsername ?? null,
        deepLinkUrl: json.deepLinkUrl ?? null,
      });
      if (json.connected && savedUsername) {
        setOpen(false);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoadingInfo(false);
    }
  }, [savedUsername]);

  useEffect(() => {
    if (user.role === "ADMIN") {
      return;
    }

    // Step 1: Mandatory Username gate — ALWAYS open and cannot be snoozed until username is set
    if (!savedUsername) {
      setOpen(true);
      return;
    }

    // Step 2: Telegram Bot prompt after username exists
    if (user.telegramConnected) {
      return;
    }

    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const isFreshWelcome = params?.get("welcome_tg") === "1";
    const isSnoozed =
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(snoozeStorageKey) === "1";

    if (isFreshWelcome || !isSnoozed) {
      setOpen(true);
      void fetchConnectInfo();
    }
  }, [
    user.id,
    user.role,
    user.telegramConnected,
    savedUsername,
    snoozeStorageKey,
    fetchConnectInfo,
  ]);

  async function handleSaveUsername(e: React.FormEvent) {
    e.preventDefault();
    setUsernameError(null);

    if (!checkMentorUsernameRules(usernameInput).isValid) {
      setUsernameError(
        "Username phải gồm 3–24 ký tự tiếng Anh không dấu (a-z, 0-9), không khoảng trắng, không ký tự đặc biệt."
      );
      return;
    }

    setSavingUsername(true);
    try {
      const res = await fetch("/api/auth/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        user?: { username?: string | null };
      };
      if (!res.ok || !json.ok) {
        setUsernameError(
          json.error || "Không thể lưu Username. Vui lòng thử lại."
        );
        return;
      }

      const nextUsername =
        json.user?.username || usernameInput.trim().toLowerCase();
      setSavedUsername(nextUsername);
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.refresh();

      if (user.telegramConnected) {
        setOpen(false);
      } else {
        void fetchConnectInfo();
      }
    } catch {
      setUsernameError("Lỗi kết nối mạng khi lưu Username.");
    } finally {
      setSavingUsername(false);
    }
  }

  const checkVerification = useCallback(
    async (silent = false) => {
      if (!silent) {
        setVerifying(true);
        setHintError(null);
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
          setJustLinked(true);
          setAutoPolling(false);
          setInfo((prev) =>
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
          router.refresh();
          setTimeout(() => {
            setOpen(false);
          }, 1600);
        } else if (!silent) {
          setHintError(
            `Chưa nhận được xác nhận từ Telegram. Hãy bấm Start trong @${info?.botUsername || "AssignMart_Bot"} rồi nhắn đúng Username "${savedUsername || ""}" vào khung chat Bot nhé!`
          );
        }
      } finally {
        if (!silent) {
          setVerifying(false);
        }
      }
    },
    [router]
  );

  useEffect(() => {
    if (!open || needsUsernameFirst || !autoPolling || justLinked) return;
    const timer = setInterval(() => {
      void checkVerification(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [open, needsUsernameFirst, autoPolling, justLinked, checkVerification]);

  function handleDismiss() {
    if (needsUsernameFirst) {
      return;
    }
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(snoozeStorageKey, "1");
      const url = new URL(window.location.href);
      if (url.searchParams.has("welcome_tg")) {
        url.searchParams.delete("welcome_tg");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }
    setAutoPolling(false);
    setOpen(false);
  }

  if (!open) return null;

  const isMentor = user.role === "MENTOR";
  const roleLabel = isMentor ? "Chuyên gia (Mentor)" : "Khách hàng";
  const qrImgUrl = info?.deepLinkUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=168x168&margin=8&data=${encodeURIComponent(
        info.deepLinkUrl
      )}`
    : null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#06162D]/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="am-tg-modal-title"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-[#DCE5FA] bg-white shadow-[0_28px_70px_-16px_rgba(6,22,45,0.42)]">
        {/* Top Royal Header Band */}
        <div className="flex items-center justify-between border-b border-[#E5ECF9] bg-[#F3F7FE] px-6 py-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#1D4ED8] ring-1 ring-[#1D4ED8]/20">
            {needsUsernameFirst ? (
              <>
                <AtSign className="h-3.5 w-3.5" />
                <span>BƯỚC 1/2 — ĐẶT USERNAME BẮT BUỘC</span>
              </>
            ) : (
              <>
                <BellRing className="h-3.5 w-3.5" />
                <span>BƯỚC 2/2 — KẾT NỐI TELEGRAM BOT ĐỒNG BỘ</span>
              </>
            )}
          </div>
          {!needsUsernameFirst && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Đóng cửa sổ"
              className="cursor-pointer rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-4 p-6">
          {needsUsernameFirst ? (
            <form onSubmit={handleSaveUsername} className="space-y-4">
              <div>
                <h2
                  id="am-tg-modal-title"
                  className="text-xl font-extrabold tracking-tight text-[#06162D]"
                >
                  Đặt Username trước khi vào sàn
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Vui lòng đặt một <strong>Username duy nhất</strong> cho tài
                  khoản <strong>{roleLabel}</strong> ({user.displayAlias}) để
                  hệ thống đồng bộ chính xác thông tin của bạn giữa{" "}
                  <strong>Website AssignMart</strong> và{" "}
                  <strong>Telegram Bot</strong> (khi nhận thông báo đơn hàng &amp;
                  xác minh rút tiền).
                </p>
              </div>

              {usernameError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {usernameError}
                </div>
              )}

              <MentorUsernameField
                id="modal-required-username"
                value={usernameInput}
                onChange={setUsernameInput}
                required
                label="Username định danh của bạn (bắt buộc)"
              />

              <button
                type="submit"
                disabled={
                  savingUsername || !checkMentorUsernameRules(usernameInput).isValid
                }
                className="v4-btn-solid inline-flex w-full items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingUsername ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>
                  {savingUsername
                    ? "Đang lưu Username..."
                    : "Lưu Username & Tiếp tục kết nối Telegram"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : justLinked ? (
            <div className="space-y-3 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2
                id="am-tg-modal-title"
                className="text-lg font-extrabold text-[#06162D]"
              >
                Đã đồng bộ @{savedUsername} với Telegram Bot!
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Tài khoản <strong>@{savedUsername}</strong> ({roleLabel} —{" "}
                {user.displayAlias}){" "}
                {info?.telegramUsername ? `↔ Telegram @${info.telegramUsername} ` : ""}
                đã sẵn sàng nhận toàn bộ thông báo đơn hàng &amp; giao dịch ví
                tức thì qua <strong>Telegram cá nhân</strong>.
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    Username đã sẵn sàng: @{savedUsername} ({roleLabel})
                  </span>
                </div>
                <h2
                  id="am-tg-modal-title"
                  className="text-xl font-extrabold tracking-tight text-[#06162D]"
                >
                  Kết nối Telegram Bot để nhận thông báo đơn hàng tức thì!
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  AssignMart chỉ gửi thông báo qua <strong>Telegram cá nhân</strong>{" "}
                  (đã tắt hoàn toàn Email để tránh rác hộp thư). Mở Bot, bấm{" "}
                  <strong>Start</strong> rồi nhắn đúng Username{" "}
                  <strong className="font-mono text-[#1D4ED8]">
                    {savedUsername}
                  </strong>{" "}
                  vào khung chat để kích hoạt:
                </p>
              </div>

              <div className="space-y-2 rounded-2xl bg-[#F7FAFF] p-4 text-xs text-slate-700 ring-1 ring-[#E2ECFC]">
                {isMentor ? (
                  <>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                      <span>
                        Báo ngay khi bạn <strong>nhận đơn thành công</strong>,{" "}
                        <strong>nạp tiền vào ví</strong> hoặc được{" "}
                        <strong>Quản trị viên duyệt giao đơn</strong>.
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                      <span>
                        Báo tức thì khi khách gửi{" "}
                        <strong>yêu cầu chỉnh sửa</strong>,{" "}
                        <strong>nghiệm thu giải ngân</strong> hoặc{" "}
                        <strong>Admin duyệt chi lệnh rút tiền</strong>.
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                      <span>
                        Báo ngay khi <strong>nạp tiền thành công</strong>, đơn{" "}
                        <strong>được duyệt đăng lên sàn</strong> và khi{" "}
                        <strong>có chuyên gia đặt cọc nhận bài</strong>.
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                      <span>
                        Báo tức thì khi có <strong>Bản xem trước</strong>, cập
                        nhật <strong>tranh chấp</strong> hoặc{" "}
                        <strong>lệnh rút tiền</strong> của bạn được xử lý.
                      </span>
                    </div>
                  </>
                )}
              </div>

              {loadingInfo ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
                  <span>Đang tạo mã liên kết bảo mật cho @{savedUsername}...</span>
                </div>
              ) : info?.deepLinkUrl ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[#DCE5FA] bg-white p-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                    {qrImgUrl && (
                      <div className="mx-auto shrink-0 rounded-xl border border-[#E5ECF9] bg-white p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrImgUrl}
                          alt="Mã QR mở Telegram Bot AssignMart"
                          className="h-28 w-28 object-contain"
                        />
                      </div>
                    )}
                    <div className="space-y-2.5 text-xs">
                      <div className="font-bold text-[#06162D]">
                        Chỉ 2 bước siêu đơn giản:
                      </div>
                      <p className="leading-relaxed text-slate-600">
                        <strong>1.</strong> Bấm nút bên dưới (hoặc quét QR) mở{" "}
                        {info.botUsername ? (
                          <code className="font-mono font-bold text-[#1D4ED8]">
                            @{info.botUsername}
                          </code>
                        ) : (
                          <strong>Telegram Bot</strong>
                        )}{" "}
                        và nhấn <strong>Start</strong>.
                        <br />
                        <strong>2.</strong> Nhắn đúng Username{" "}
                        <code className="rounded bg-[#EEF2FC] px-1.5 py-0.5 font-mono font-bold text-[#1D4ED8]">
                          {savedUsername}
                        </code>{" "}
                        vào khung chat Bot là xong!
                      </p>
                      <a
                        href={info.deepLinkUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setAutoPolling(true)}
                        className="v4-btn-solid inline-flex w-full items-center justify-center gap-2 text-center"
                      >
                        <Send className="h-4 w-4" />
                        <span>Mở Telegram Bot &amp; Nhập Username</span>
                        <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                      </a>
                    </div>
                  </div>

                  {autoPolling && (
                    <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] font-semibold text-amber-900">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
                      <span>
                        Đang chờ bạn bấm <strong>Start</strong> và nhắn{" "}
                        <strong className="font-mono">{savedUsername}</strong>{" "}
                        trên Telegram...
                      </span>
                    </div>
                  )}

                  {hintError && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] text-amber-900">
                      {hintError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => checkVerification(false)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1D4ED8]/30 bg-[#F3F7FE] px-3.5 py-2 text-xs font-bold text-[#1D4ED8] transition-colors hover:bg-[#E5EEFD] disabled:opacity-50"
                    >
                      {verifying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>Tôi đã nhắn Username — Kiểm tra ngay</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Để sau (bật lại trong Cài đặt ⚙️)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  <p>
                    Hệ thống Bot Telegram đang được Quản trị viên kích hoạt. Bạn
                    có thể quay lại kết nối Telegram cá nhân bất cứ lúc nào
                    trong mục <strong>Cài đặt ⚙️</strong>.
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="v4-btn-solid v4-btn-sm"
                    >
                      Đã hiểu, vào trang của tôi
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
