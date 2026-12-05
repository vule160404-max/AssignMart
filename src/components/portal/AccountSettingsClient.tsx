"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Lock,
  ShieldCheck,
  QrCode,
  UserCog,
  Landmark,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Zap,
  Loader2,
  Send,
  Bell,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type {
  UserWalletSummaryDto,
  WithdrawalRequestDto,
} from "@/modules/ledger/wallet.service";
import { formatDateTimeVi, formatVndClient } from "./formatters";
import { IconCushion, PortalPage } from "./PortalHero";
import { NapasBankPicker } from "./NapasBankPicker";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";

export type SettingsTabKey = "withdraw" | "topup" | "profile" | "bank";

interface TopupQrState {
  qrImageUrl: string;
  qrPayload: string;
  bankCode: string;
  bankBin: string;
  bankName: string;
  bankLogo: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  addInfo: string;
}

export function AccountSettingsClient({
  initialUser,
  initialWallet,
  initialWithdrawals,
  initialTab = "withdraw",
}: {
  initialUser: SessionUser;
  initialWallet: UserWalletSummaryDto;
  initialWithdrawals: WithdrawalRequestDto[];
  initialTab?: SettingsTabKey;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTabKey>(initialTab);
  const [user, setUser] = useState<SessionUser>(initialUser);
  const [wallet, setWallet] = useState<UserWalletSummaryDto>(initialWallet);
  const [withdrawals, setWithdrawals] =
    useState<WithdrawalRequestDto[]>(initialWithdrawals);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Tab 1: Withdraw form state
  const [wdBankCode, setWdBankCode] = useState(
    initialUser.savedBankCode || "VCB"
  );
  const [wdAccNo, setWdAccNo] = useState(
    initialUser.savedBankAccountNo ?? ""
  );
  const [wdAccHolder, setWdAccHolder] = useState(
    initialUser.savedBankAccountHolder ?? ""
  );
  const [wdAmount, setWdAmount] = useState("100000");
  const [saveBankAsDefault, setSaveBankAsDefault] = useState(true);
  const [wdBusy, setWdBusy] = useState(false);

  // Tab 2: QR Top-up state
  const [topupAmount, setTopupAmount] = useState("500000");
  const [topupQr, setTopupQr] = useState<TopupQrState | null>(null);
  const [topupBusy, setTopupBusy] = useState<null | "qr" | "sim" | "refresh">(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tab 3 & 4: Profile & Bank/Notification state
  const [phone, setPhone] = useState(initialUser.phone ?? "");
  const [username, setUsername] = useState(initialUser.mentorUsername ?? "");
  const [defaultBankCode, setDefaultBankCode] = useState(
    initialUser.savedBankCode || "VCB"
  );
  const [defaultAccNo, setDefaultAccNo] = useState(
    initialUser.savedBankAccountNo ?? ""
  );
  const [defaultAccHolder, setDefaultAccHolder] = useState(
    initialUser.savedBankAccountHolder ?? ""
  );
  const [notifyEmail, setNotifyEmail] = useState(
    initialUser.notifyEmail ?? true
  );
  const [notifyTelegram, setNotifyTelegram] = useState(
    initialUser.notifyTelegram ?? true
  );
  const [tgInfo, setTgInfo] = useState<{
    connected: boolean;
    telegramUsername: string | null;
    botConfigured: boolean;
    botUsername: string | null;
    deepLinkUrl: string | null;
  }>({
    connected: Boolean(initialUser.telegramConnected),
    telegramUsername: initialUser.telegramUsername ?? null,
    botConfigured: false,
    botUsername: null,
    deepLinkUrl: null,
  });
  const [tgBusy, setTgBusy] = useState<null | "verify" | "test" | "disconnect">(
    null
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const loadTelegramConnect = useCallback(async () => {
    try {
      const res = await fetch("/api/telegram/connect", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setTgInfo({
        connected: Boolean(json.connected),
        telegramUsername: json.telegramUsername ?? null,
        botConfigured: Boolean(json.botConfigured),
        botUsername: json.botUsername ?? null,
        deepLinkUrl: json.deepLinkUrl ?? null,
      });
      if (typeof json.notifyTelegram === "boolean") {
        setNotifyTelegram(json.notifyTelegram);
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    if (activeTab === "bank") {
      void loadTelegramConnect();
    }
  }, [activeTab, loadTelegramConnect]);

  async function handleTelegramAction(
    action: "verify" | "test_me" | "disconnect"
  ) {
    setFeedback(null);
    setTgBusy(action === "test_me" ? "test" : action);
    try {
      const res = await fetch("/api/telegram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Thao tác với Telegram Bot chưa thành công.",
        });
        return;
      }

      if (action === "disconnect") {
        setTgInfo((prev) => ({
          ...prev,
          connected: false,
          telegramUsername: null,
        }));
        setFeedback({
          type: "ok",
          text: "Đã ngắt liên kết Telegram khỏi tài khoản này.",
        });
      } else if (action === "test_me") {
        setFeedback({
          type: "ok",
          text: "Đã gửi tin nhắn kiểm tra tới Telegram của bạn!",
        });
      } else {
        await loadTelegramConnect();
        setFeedback(
          data.connected
            ? {
                type: "ok",
                text: `Đã kết nối Telegram ${data.telegramUsername ? `@${data.telegramUsername} ` : ""}thành công!`,
              }
            : {
                type: "err",
                text: "Chưa nhận được tín hiệu Start từ Telegram. Vui lòng bấm Mở Telegram và nhấn Start trước nhé!",
              }
        );
      }
      await refreshSettingsState();
    } finally {
      setTgBusy(null);
    }
  }

  const isMentor = user.role === "MENTOR" || Boolean(user.mentorProfile);

  function copyValue(key: string, val: string) {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function refreshSettingsState() {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.user) setUser(data.user);
      if (data.wallet) setWallet(data.wallet);
      if (data.withdrawals) setWithdrawals(data.withdrawals);
    }
    window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    router.refresh();
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setWdBusy(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(wdAmount),
          bankCode: wdBankCode,
          bankAccountNo: wdAccNo,
          bankAccountHolder: wdAccHolder,
          saveBankAsDefault,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể gửi yêu cầu rút tiền.",
        });
        return;
      }

      if (data.wallet) setWallet(data.wallet);
      setFeedback({
        type: "ok",
        text: `Đã tạo đơn rút ${formatVndClient(data.withdrawal.amount)} (${
          data.withdrawal.withdrawalCode || data.withdrawal.id
        }) — Trạng thái: Đang chờ Admin duyệt.`,
      });
      await refreshSettingsState();
    } finally {
      setWdBusy(false);
    }
  }

  async function handleGenerateTopupQr() {
    setFeedback(null);
    setTopupBusy("qr");
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(topupAmount) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể tạo mã VietQR nạp ví.",
        });
        return;
      }
      setTopupQr({
        qrImageUrl: data.qrImageUrl,
        qrPayload: data.qrPayload,
        bankCode: data.bankCode,
        bankBin: data.bankBin,
        bankName: data.bankName,
        bankLogo: data.bankLogo,
        accountNumber: data.accountNumber,
        accountHolder: data.accountHolder,
        amount: data.amount ?? Number(topupAmount),
        addInfo: data.addInfo,
      });
    } finally {
      setTopupBusy(null);
    }
  }

  async function handleSimulateTopup() {
    if (!topupQr) return;
    setFeedback(null);
    setTopupBusy("sim");
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "WALLET_TOPUP",
          amount: topupQr.amount,
          paymentCode: topupQr.addInfo,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể mô phỏng nhận tiền.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Ví đã được cộng thêm ${formatVndClient(topupQr.amount)} tự động!`,
      });
      await refreshSettingsState();
    } finally {
      setTopupBusy(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (isMentor && username && !checkMentorUsernameRules(username).isValid) {
      setFeedback({
        type: "err",
        text: "Username tiếng Anh chưa hợp lệ (3–24 ký tự a-z, 0-9, không dấu, không khoảng trắng).",
      });
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          ...(isMentor ? { username } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể cập nhật hồ sơ.",
        });
        return;
      }
      setFeedback({ type: "ok", text: "Đã lưu thay đổi hồ sơ & liên hệ." });
      await refreshSettingsState();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveBankAndNotif(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notifyEmail,
          notifyTelegram,
          ...(defaultAccNo.trim() || defaultAccHolder.trim()
            ? {
                bankCode: defaultBankCode,
                bankAccountNo: defaultAccNo,
                bankAccountHolder: defaultAccHolder,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể lưu cài đặt ngân hàng & thông báo.",
        });
        return;
      }
      setWdBankCode(defaultBankCode);
      setWdAccNo(defaultAccNo);
      setWdAccHolder(defaultAccHolder);
      setFeedback({
        type: "ok",
        text: "Đã lưu tài khoản ngân hàng mặc định & tùy chọn thông báo email.",
      });
      await refreshSettingsState();
    } finally {
      setSavingSettings(false);
    }
  }

  const tabs: Array<{ key: SettingsTabKey; label: string }> = [
    { key: "withdraw", label: "Rút tiền" },
    { key: "topup", label: "Nạp tiền QR" },
    { key: "profile", label: "Hồ sơ & Liên hệ" },
    { key: "bank", label: "Ngân hàng & Thông báo" },
  ];

  const portalBackHref =
    user.role === "ADMIN"
      ? "/admin"
      : user.role === "MENTOR"
        ? "/mentor"
        : "/client";

  return (
    <PortalPage
      hero={{
        crumbs: [
          { label: "Khu quản lý", href: portalBackHref },
          { label: "Cài đặt tài khoản & Rút tiền" },
        ],
        eyebrow: `${user.displayAlias}${user.mentorUsername ? ` · @${user.mentorUsername}` : ""}`,
        title: "Cài đặt tài khoản",
        accent: "& Rút tiền VietQR.",
        description:
          "Rút số dư ví về 42 ngân hàng Việt Nam chuẩn NAPAS, nạp tiền qua mã QR tự động và quản lý thông tin liên hệ kín.",
        actions: (
          <Link href={portalBackHref} className="v4-btn-outline v4-btn-sm">
            Về bảng quản lý của bạn
          </Link>
        ),
      }}
    >
      {/* 4 V4 Pill Tabs */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setFeedback(null);
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,border-color,color] duration-150 ${
                active
                  ? "bg-[#1D4ED8] text-white shadow-[0_2px_0_#1532B5]"
                  : "border border-[#DCE5FA] bg-white text-slate-700 hover:bg-[#F3F7FE]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: WITHDRAW */}
      {activeTab === "withdraw" && (
        <div className="space-y-6">
          {/* 3 Live Balance Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="subpage-card subpage-card-featured">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Số dư khả dụng rút được</span>
                <IconCushion tone="emerald" size="xs">
                  <Wallet className="h-3.5 w-3.5" />
                </IconCushion>
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
                {formatVndClient(wallet.availableBalance)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Rút tối thiểu 50.000đ · Admin chuyển khoản nhanh
              </div>
            </div>

            <div className="subpage-card">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Đang khóa trong đơn hàng</span>
                <IconCushion tone="sapphire" size="xs">
                  <Lock className="h-3.5 w-3.5" />
                </IconCushion>
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
                {formatVndClient(
                  wallet.lockedClientEscrow + wallet.lockedMentorBond
                )}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Chỉ mở khóa khi hoàn thành hoặc hủy đơn hợp lệ
              </div>
            </div>

            <div className="subpage-card">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Chống gian lận sổ cái</span>
                <IconCushion tone="emerald" size="xs">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </IconCushion>
              </div>
              <div className="mt-2 text-base font-extrabold text-emerald-700">
                Bảo vệ 2 lớp tự động
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Mọi lệnh rút đều đối chiếu sổ cái gốc &amp; mã toàn vẹn
              </div>
            </div>
          </div>

          {/* Withdrawal Form */}
          <form
            onSubmit={handleWithdrawSubmit}
            className="v4-double-bezel-window space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                <Landmark className="h-4 w-4 text-[#1D4ED8]" />
                <span>Tạo đơn yêu cầu rút tiền về ngân hàng</span>
              </div>
              <span className="rounded-full bg-[#F3F7FE] px-3 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                Chuẩn 42 ngân hàng NAPAS VietQR
              </span>
            </div>

            <NapasBankPicker value={wdBankCode} onChange={setWdBankCode} />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Số tài khoản nhận tiền
                </label>
                <input
                  type="text"
                  required
                  value={wdAccNo}
                  onChange={(e) => setWdAccNo(e.target.value)}
                  placeholder="VD: 1038889999"
                  className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Tên chủ tài khoản (IN HOA, không dấu)
                </label>
                <input
                  type="text"
                  required
                  value={wdAccHolder}
                  onChange={(e) => setWdAccHolder(e.target.value.toUpperCase())}
                  placeholder="VD: NGUYEN VAN A"
                  className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm font-bold uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#06162D]">
                  Số tiền muốn rút (VNĐ)
                </label>
                <input
                  type="number"
                  required
                  min={50000}
                  step={10000}
                  value={wdAmount}
                  onChange={(e) => setWdAmount(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "100k", val: 100_000 },
                  { label: "200k", val: 200_000 },
                  { label: "500k", val: 500_000 },
                  {
                    label: "Toàn bộ số dư",
                    val: Math.max(50_000, wallet.availableBalance),
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setWdAmount(String(chip.val))}
                    className="cursor-pointer rounded-full border border-[#DCE5FA] bg-[#F3F7FE] px-3 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={saveBankAsDefault}
                  onChange={(e) => setSaveBankAsDefault(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#1D4ED8]"
                />
                Lưu tài khoản ngân hàng này làm mặc định
              </label>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={wdBusy}
                className="v4-btn-solid disabled:opacity-60"
              >
                {wdBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{wdBusy ? "Đang gửi lệnh rút..." : "Gửi yêu cầu rút tiền"}</span>
              </button>
            </div>
          </form>

          {/* Withdrawal History */}
          <div className="board-frame">
            <div className="board-toolbar text-sm font-bold text-[#06162D]">
              <span>Đơn yêu cầu rút tiền của bạn ({withdrawals.length})</span>
              <button
                type="button"
                onClick={refreshSettingsState}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Cập nhật trạng thái
              </button>
            </div>

            {withdrawals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Bạn chưa có đơn yêu cầu rút tiền nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {withdrawals.map((w) => {
                  const statusBadge =
                    w.status === "PENDING"
                      ? {
                          label: "Đang chờ Admin duyệt (PENDING)",
                          cls: "border-amber-200 bg-amber-50 text-amber-900",
                        }
                      : w.status === "APPROVED_PAID"
                        ? {
                            label: "Đã chuyển khoản thành công",
                            cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
                          }
                        : {
                            label: "Đã từ chối & Hoàn về ví",
                            cls: "border-rose-200 bg-rose-50 text-rose-800",
                          };

                  return (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#06162D]">
                            {w.withdrawalCode || w.id.slice(-10).toUpperCase()}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                          {w.telegramSent && (
                            <span className="rounded-full bg-[#EEF2FC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                              ✓ Đã gửi QR tới Telegram Admin
                            </span>
                          )}
                        </div>
                        <div className="text-slate-600">
                          {w.bankName} ({w.bankCode || "NAPAS"}) • STK{" "}
                          <span className="font-mono font-semibold text-[#06162D]">
                            {w.bankAccountNo}
                          </span>{" "}
                          — {w.bankAccountHolder}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Tạo lúc {formatDateTimeVi(w.createdAt)}
                          {w.note ? ` • Ghi chú: ${w.note}` : ""}
                        </div>
                      </div>

                      <div className="text-right font-mono text-base font-extrabold tabular-nums text-[#06162D]">
                        {formatVndClient(w.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TOP-UP QR */}
      {activeTab === "topup" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="v4-double-bezel-window space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
              <QrCode className="h-4 w-4 text-[#1D4ED8]" />
              <span>Tạo mã VietQR nạp tiền vào ví</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Số dư hiện có trong ví:{" "}
              <strong className="font-mono text-emerald-700">
                {formatVndClient(wallet.availableBalance)}
              </strong>
              . Tiền nạp vào ví dùng để thanh toán bài hoặc đặt cọc nhận bài ngay lập tức.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Số tiền muốn nạp (VNĐ)
              </label>
              <input
                type="number"
                min={10000}
                step={50000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[100_000, 200_000, 500_000, 1_000_000, 2_000_000].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTopupAmount(String(preset))}
                      className="cursor-pointer rounded-full border border-[#DCE5FA] bg-[#F3F7FE] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                    >
                      {formatVndClient(preset)}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={topupBusy !== null}
                onClick={handleGenerateTopupQr}
                className="v4-btn-solid flex-1"
              >
                {topupBusy === "qr" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )}
                <span>Tạo mã QR nạp ví</span>
              </button>
              <button
                type="button"
                onClick={refreshSettingsState}
                className="v4-btn-outline v4-btn-sm"
                title="Kiểm tra số dư mới nhất"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Làm mới số dư
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            {topupQr ? (
              <div className="escrow-voucher">
                <div className="voucher-crest">
                  <div className="vc-left">
                    <QrCode className="h-3.5 w-3.5 text-[#12489B]" />
                    <span>Quét VietQR nạp ví tự động</span>
                  </div>
                  <span className="vc-serial">{topupQr.addInfo}</span>
                </div>

                <div className="voucher-top">
                  <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                    <div className="mx-auto rounded-2xl border border-[#DCE5FA] bg-white p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={topupQr.qrImageUrl}
                        alt={`Mã VietQR nạp ví ${topupQr.addInfo}`}
                        className="h-48 w-48 object-contain"
                      />
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Ngân hàng nhận
                        </div>
                        <div className="font-bold text-[#06162D]">
                          {topupQr.bankName} ({topupQr.bankCode}) —{" "}
                          {topupQr.accountHolder}
                        </div>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-3 py-2">
                        <div>
                          <div className="text-[10.5px] text-slate-500">
                            Số tài khoản
                          </div>
                          <div className="font-mono font-bold text-[#06162D]">
                            {topupQr.accountNumber}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue("topup-acc", topupQr.accountNumber)}
                          className="stamp-btn"
                        >
                          {copiedKey === "topup-acc" ? (
                            <>
                              <Check className="h-3 w-3" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Chép
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2">
                        <div>
                          <div className="text-[10.5px] font-semibold text-amber-900">
                            Nội dung chuyển khoản BẮT BUỘC
                          </div>
                          <div className="font-mono font-extrabold text-amber-950">
                            {topupQr.addInfo}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue("topup-memo", topupQr.addInfo)}
                          className="stamp-btn"
                        >
                          {copiedKey === "topup-memo" ? (
                            <>
                              <Check className="h-3 w-3" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Chép mã
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="subpage-card flex h-full items-center justify-center p-10 text-center text-sm text-slate-500">
                Chọn số tiền và bấm <strong>Tạo mã QR nạp ví</strong> để hiển thị mã VietQR quét thanh toán ngay.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PROFILE & CONTACT */}
      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="v4-double-bezel-window max-w-2xl space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
            <UserCog className="h-4 w-4 text-[#1D4ED8]" />
            <span>Hồ sơ ẩn danh &amp; Thông tin liên hệ kín</span>
          </div>

          <div className="rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
            <div className="text-slate-500">Email tài khoản (giữ kín 2 chiều)</div>
            <div className="mt-1 flex flex-wrap items-center gap-2 font-bold text-[#06162D]">
              <span>{user.email}</span>
              {user.emailVerified ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                  ✓ Email đã xác minh
                </span>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Số điện thoại liên hệ (chỉ Admin xem khi cần)
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0901234567"
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          {isMentor && (
            <MentorUsernameField
              id="settings-mentor-username"
              value={username}
              onChange={setUsername}
              required={false}
              label="Username / Nickname tiếng Anh công khai"
            />
          )}

          <button
            type="submit"
            disabled={savingSettings}
            className="v4-btn-solid disabled:opacity-60"
          >
            {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{savingSettings ? "Đang lưu..." : "Lưu thông tin hồ sơ"}</span>
          </button>
        </form>
      )}

      {/* TAB 4: DEFAULT BANK & EMAIL NOTIFICATIONS */}
      {activeTab === "bank" && (
        <form
          onSubmit={handleSaveBankAndNotif}
          className="v4-double-bezel-window max-w-2xl space-y-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
            <Bell className="h-4 w-4 text-[#1D4ED8]" />
            <span>Tài khoản ngân hàng mặc định &amp; Email thông báo</span>
          </div>

          <NapasBankPicker
            id="settings-default-bank"
            value={defaultBankCode}
            onChange={setDefaultBankCode}
            label="Ngân hàng mặc định khi rút tiền"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Số tài khoản mặc định
              </label>
              <input
                type="text"
                value={defaultAccNo}
                onChange={(e) => setDefaultAccNo(e.target.value)}
                placeholder="VD: 1038889999"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Tên chủ tài khoản (IN HOA)
              </label>
              <input
                type="text"
                value={defaultAccHolder}
                onChange={(e) =>
                  setDefaultAccHolder(e.target.value.toUpperCase())
                }
                placeholder="VD: NGUYEN VAN A"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
            </div>
          </div>

          {/* Telegram Order Notification Bot Card */}
          <div className="space-y-3 rounded-2xl border border-[#1D4ED8]/25 bg-[#EEF2FC]/55 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#06162D]">
                <Send className="h-4 w-4 text-[#1D4ED8]" />
                <span>Telegram Bot nhận thông báo đơn hàng tức thì</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                  tgInfo.connected
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {tgInfo.connected
                  ? `✓ Đã kết nối${tgInfo.telegramUsername ? ` (@${tgInfo.telegramUsername})` : ""}`
                  : "Chưa kết nối"}
              </span>
            </div>

            <p className="leading-relaxed text-slate-600">
              Nhận tin nhắn báo ngay trên điện thoại khi đơn có người nhận, có
              Bản xem trước, yêu cầu chỉnh sửa hoặc nghiệm thu giải ngân — hoạt
              động song song với Email.
            </p>

            {tgInfo.connected ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={tgBusy !== null}
                  onClick={() => handleTelegramAction("test_me")}
                  className="v4-btn-solid v4-btn-sm disabled:opacity-50"
                >
                  {tgBusy === "test" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Gửi thử thông báo về Telegram của tôi</span>
                </button>
                <button
                  type="button"
                  disabled={tgBusy !== null}
                  onClick={() => handleTelegramAction("disconnect")}
                  className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  Ngắt kết nối
                </button>
              </div>
            ) : tgInfo.deepLinkUrl ? (
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={tgInfo.deepLinkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="v4-btn-solid v4-btn-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    Mở Telegram {tgInfo.botUsername ? `(@${tgInfo.botUsername})` : ""} &amp; Bấm Start
                  </span>
                </a>
                <button
                  type="button"
                  disabled={tgBusy !== null}
                  onClick={() => handleTelegramAction("verify")}
                  className="v4-btn-outline v4-btn-sm disabled:opacity-50"
                >
                  {tgBusy === "verify" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Tôi đã bấm Start — Kiểm tra kết nối</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-white px-3 py-2 text-[11px] text-slate-500">
                Bot Telegram đang được Quản trị viên kích hoạt. Bạn vẫn nhận đầy đủ thông báo qua Email.
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-3">
              <input
                type="checkbox"
                checked={notifyTelegram}
                onChange={(e) => setNotifyTelegram(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#1D4ED8]"
              />
              <div>
                <div className="font-bold text-[#06162D]">
                  Bật nhận thông báo diễn biến đơn hàng qua Telegram
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Có thể tắt/bật bất cứ lúc nào mà không lộ tài khoản Telegram cho người bên kia.
                </div>
              </div>
            </label>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[#F3F7FE] p-4 text-xs">
            <input
              type="checkbox"
              checked={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#1D4ED8]"
            />
            <div>
              <div className="font-bold text-[#06162D]">
                Gửi Email thông báo khi đơn có người nhận hoặc được Admin giao
              </div>
              <div className="mt-0.5 text-slate-600">
                Nhận thông báo tức thì tới{" "}
                <strong className="text-[#06162D]">{user.email}</strong> để vào
                phòng trao đổi kịp thời.
              </div>
            </div>
          </label>

          <button
            type="submit"
            disabled={savingSettings}
            className="v4-btn-solid disabled:opacity-60"
          >
            {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{savingSettings ? "Đang lưu..." : "Lưu cài đặt"}</span>
          </button>
        </form>
      )}
    </PortalPage>
  );
}
