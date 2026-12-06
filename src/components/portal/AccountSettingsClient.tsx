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
  Loader2,
  Send,
  Bell,
  KeyRound,
  Plus,
  Eye,
  EyeOff,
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
import {
  TopupSuccessCelebration,
  TransactionCheckActionBar,
} from "./TopupCelebrationCard";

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

function roleDisplayVi(role: SessionUser["role"]): string {
  if (role === "ADMIN") return "Quản trị viên";
  if (role === "MENTOR") return "Cộng tác viên / Cố vấn học tập";
  return "Khách hàng đặt bài";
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

  const bankAccounts = user.bankAccounts ?? [];
  const hasWithdrawalPin = Boolean(user.hasWithdrawalPin);
  const isBankSetupComplete = hasWithdrawalPin && bankAccounts.length > 0;

  // Tab 1: Simplified Withdraw (ONLY bankAccountId + amount + 6-digit PIN)
  const [selectedBankId, setSelectedBankId] = useState(
    bankAccounts[0]?.id ?? ""
  );
  const [wdAmount, setWdAmount] = useState("100000");
  const [wdPin, setWdPin] = useState("");
  const [showWdPin, setShowWdPin] = useState(false);
  const [wdBusy, setWdBusy] = useState(false);

  // Setup Bank #1 + Permanent 6-Digit PIN (or Add Bank #2 verified by existing PIN)
  const [newBankCode, setNewBankCode] = useState("VCB");
  const [newBankAccNo, setNewBankAccNo] = useState("");
  const [newBankAccHolder, setNewBankAccHolder] = useState("");
  const [setupPin, setSetupPin] = useState("");
  const [setupConfirmPin, setSetupConfirmPin] = useState("");
  const [showSetupPin, setShowSetupPin] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [showAddSecondBank, setShowAddSecondBank] = useState(false);

  // Tab 2: QR Top-up state
  const [topupAmount, setTopupAmount] = useState("500000");
  const [topupQr, setTopupQr] = useState<TopupQrState | null>(null);
  const [topupBusy, setTopupBusy] = useState<null | "qr" | "refresh">(null);
  const [topupBaselineBalance, setTopupBaselineBalance] = useState<number | null>(
    null
  );
  const [checkingTopup, setCheckingTopup] = useState(false);
  const [topupCheckNotice, setTopupCheckNotice] = useState<{
    type: "info" | "warn" | "ok" | "err";
    text: string;
  } | null>(null);
  const [topupSuccess, setTopupSuccess] = useState<{
    creditedVnd: number;
    newBalance: number;
    referenceCode?: string | null;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tab 3 & 4: Profile & Telegram Notifications
  const [phone, setPhone] = useState(initialUser.phone ?? "");
  const lockedUsername =
    user.username ?? user.mentorUsername ?? user.mentorProfile?.username ?? "";
  const [usernameInput, setUsernameInput] = useState(lockedUsername);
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

  const activeBankId = bankAccounts.some((b) => b.id === selectedBankId)
    ? selectedBankId
    : (bankAccounts[0]?.id ?? "");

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

  function copyValue(key: string, val: string) {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function refreshSettingsState() {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        setUser(data.user);
        if (data.user.bankAccounts?.length && !selectedBankId) {
          setSelectedBankId(data.user.bankAccounts[0].id);
        }
      }
      if (data.wallet) setWallet(data.wallet);
      if (data.withdrawals) setWithdrawals(data.withdrawals);
    }
    window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    router.refresh();
  }

  async function handleAddLockedBankAccount(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const isFirst = bankAccounts.length === 0 && !hasWithdrawalPin;
    if (!/^\d{6}$/.test(setupPin.trim())) {
      setFeedback({
        type: "err",
        text: "Mã PIN rút tiền phải gồm đúng 6 chữ số (0–9).",
      });
      return;
    }
    if (isFirst && setupPin.trim() !== setupConfirmPin.trim()) {
      setFeedback({
        type: "err",
        text: "Mã PIN xác nhận không khớp với mã PIN 6 số bạn vừa nhập.",
      });
      return;
    }

    setSavingBank(true);
    try {
      const res = await fetch("/api/wallet/bank-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankCode: newBankCode,
          accountNumber: newBankAccNo,
          accountHolder: newBankAccHolder,
          pin: setupPin.trim(),
          ...(isFirst ? { confirmPin: setupConfirmPin.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể lưu tài khoản ngân hàng nhận tiền.",
        });
        return;
      }

      if (data.user) setUser(data.user);
      if (data.bankAccount?.id) setSelectedBankId(data.bankAccount.id);
      setNewBankAccNo("");
      setNewBankAccHolder("");
      setSetupPin("");
      setSetupConfirmPin("");
      setShowAddSecondBank(false);

      setFeedback({
        type: "ok",
        text: isFirst
          ? "Đã khóa cố định tài khoản ngân hàng #1 và lưu vĩnh viễn Mã PIN rút tiền 6 số!"
          : "Đã xác thực mã PIN và thêm tài khoản ngân hàng nhận tiền thứ 2 cố định!",
      });
      await refreshSettingsState();
    } finally {
      setSavingBank(false);
    }
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!/^\d{6}$/.test(wdPin.trim())) {
      setFeedback({
        type: "err",
        text: "Vui lòng nhập đúng Mã PIN rút tiền gồm 6 chữ số.",
      });
      return;
    }

    setWdBusy(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(wdAmount),
          pin: wdPin.trim(),
          bankAccountId: activeBankId,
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
      setWdPin("");
      setFeedback({
        type: "ok",
        text: `Đã tạo đơn rút ${formatVndClient(data.withdrawal.amount)} (${
          data.withdrawal.withdrawalCode || data.withdrawal.id
        }) về ${data.withdrawal.bankName} — Chờ Admin chuyển khoản.`,
      });
      await refreshSettingsState();
    } finally {
      setWdBusy(false);
    }
  }

  async function handleGenerateTopupQr() {
    setFeedback(null);
    setTopupCheckNotice(null);
    setTopupSuccess(null);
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
      setTopupBaselineBalance(wallet.availableBalance);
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

  const verifyTopupTransaction = useCallback(
    async (triggerScan: boolean) => {
      if (triggerScan) {
        setCheckingTopup(true);
        setTopupCheckNotice(null);
      }
      const baseline = topupBaselineBalance ?? wallet.availableBalance;
      try {
        const res = await fetch("/api/wallet/topup/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            triggerScan,
            baselineBalance: baseline,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (triggerScan) {
            setTopupCheckNotice({
              type: "err",
              text: data.error || "Không thể kiểm tra giao dịch lúc này.",
            });
          }
          return;
        }

        if (typeof data.availableBalance === "number") {
          setWallet((prev) => ({
            ...prev,
            availableBalance: data.availableBalance,
            lockedClientEscrow:
              typeof data.lockedClientEscrow === "number"
                ? data.lockedClientEscrow
                : prev.lockedClientEscrow,
            lockedMentorBond:
              typeof data.lockedMentorBond === "number"
                ? data.lockedMentorBond
                : prev.lockedMentorBond,
            totalBalance:
              data.availableBalance +
              (typeof data.lockedClientEscrow === "number"
                ? data.lockedClientEscrow
                : prev.lockedClientEscrow) +
              (typeof data.lockedMentorBond === "number"
                ? data.lockedMentorBond
                : prev.lockedMentorBond) +
              prev.pendingClearance,
          }));
        }

        if (data.credited && typeof data.deltaVnd === "number" && data.deltaVnd > 0) {
          setTopupSuccess({
            creditedVnd: data.deltaVnd,
            newBalance: data.availableBalance,
            referenceCode: data.latestDeposit?.referenceCode ?? null,
          });
          setTopupBaselineBalance(data.availableBalance);
          setTopupCheckNotice(null);
          window.dispatchEvent(new Event("uniescrow:wallet-sync"));
          router.refresh();
          return;
        }

        if (triggerScan) {
          const checkedAt = new Date().toLocaleTimeString("vi-VN");
          setTopupCheckNotice({
            type: "info",
            text: data.gasTriggered
              ? `Đã quét biến động ngân hàng lúc ${checkedAt} nhưng chưa ghi nhận giao dịch mới. Nếu bạn vừa chuyển xong, hãy chờ 10–30 giây rồi bấm kiểm tra lại.`
              : `Chưa ghi nhận tiền vào lúc ${checkedAt}. Hệ thống vẫn đang tự động theo dõi mỗi 4 giây — vui lòng kiểm tra đúng nội dung chuyển khoản.`,
          });
        }
      } catch {
        if (triggerScan) {
          setTopupCheckNotice({
            type: "err",
            text: "Lỗi kết nối khi kiểm tra giao dịch. Vui lòng thử lại.",
          });
        }
      } finally {
        if (triggerScan) {
          setCheckingTopup(false);
        }
      }
    },
    [topupBaselineBalance, wallet.availableBalance, router]
  );

  useEffect(() => {
    if (activeTab !== "topup" || !topupQr || topupSuccess) return;
    const interval = setInterval(() => {
      void verifyTopupTransaction(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [activeTab, topupQr, topupSuccess, verifyTopupTransaction]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (
      !lockedUsername &&
      usernameInput.trim() &&
      !checkMentorUsernameRules(usernameInput.trim()).isValid
    ) {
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
          ...(!lockedUsername && usernameInput.trim()
            ? { username: usernameInput.trim() }
            : {}),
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
      setFeedback({ type: "ok", text: "Đã lưu thông tin liên hệ của bạn." });
      await refreshSettingsState();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveTelegramNotif(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyTelegram }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể lưu cài đặt thông báo Telegram.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: "Đã lưu cài đặt nhận thông báo Telegram.",
      });
      await refreshSettingsState();
    } finally {
      setSavingSettings(false);
    }
  }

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
                text: `Chưa nhận được xác nhận từ Telegram. Hãy bấm Start trong @${tgInfo.botUsername || "AssignMart_Bot"} rồi nhắn đúng Username "${lockedUsername || ""}" vào khung chat Bot nhé!`,
              }
        );
      }
      await refreshSettingsState();
    } finally {
      setTgBusy(null);
    }
  }

  const tabs: Array<{ key: SettingsTabKey; label: string }> = [
    { key: "withdraw", label: "Rút tiền" },
    { key: "topup", label: "Nạp tiền QR" },
    { key: "bank", label: "Ngân hàng & Telegram" },
    { key: "profile", label: "Hồ sơ tài khoản" },
  ];

  const portalBackHref =
    user.role === "ADMIN"
      ? "/admin"
      : user.role === "MENTOR"
        ? "/mentor"
        : "/client";

  function renderFirstBankPinForm() {
    return (
      <form
        onSubmit={handleAddLockedBankAccount}
        className="v4-double-bezel-window space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
            <KeyRound className="h-4 w-4 text-[#1D4ED8]" />
            <span>
              Thiết lập Tài khoản nhận tiền #1 (Khóa cố định) &amp; Mã PIN 6 số
            </span>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
            Lưu vĩnh viễn 1 lần duy nhất
          </span>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs leading-relaxed text-amber-950">
          <strong>Lưu ý bảo mật quan trọng:</strong> Tài khoản ngân hàng đầu tiên
          sau khi lưu sẽ được <strong>khóa cố định không thể sửa/xóa</strong>.
          Đồng thời, <strong>Mã PIN rút tiền 6 số</strong> bạn thiết lập dưới đây
          sẽ được <strong>lưu vĩnh viễn</strong> để xác minh mỗi lần rút tiền hoặc
          thêm tài khoản nhận tiền thứ 2.
        </div>

        <NapasBankPicker
          id="first-bank-picker"
          value={newBankCode}
          onChange={setNewBankCode}
          label="Chọn ngân hàng nhận tiền (42 ngân hàng NAPAS)"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Số tài khoản nhận tiền
            </label>
            <input
              type="text"
              required
              value={newBankAccNo}
              onChange={(e) => setNewBankAccNo(e.target.value)}
              placeholder="VD: 1038889999"
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Tên chủ tài khoản (Không dấu)
            </label>
            <input
              type="text"
              required
              value={newBankAccHolder}
              onChange={(e) => setNewBankAccHolder(e.target.value.toUpperCase())}
              placeholder="VD: NGUYEN VAN A"
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm font-bold uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#DCE5FA] bg-[#F7FAFF] p-4 sm:grid-cols-2">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
              <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Tạo Mã PIN rút tiền (6 chữ số)</span>
            </label>
            <div className="relative mt-1.5">
              <input
                type={showSetupPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="new-password"
                value={setupPin}
                onChange={(e) =>
                  setSetupPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Nhập 6 chữ số"
                className="w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 pr-10 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowSetupPin((p) => !p)}
                aria-label="Hiện hoặc ẩn mã PIN"
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
              >
                {showSetupPin ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Nhập lại Mã PIN rút tiền (6 chữ số)
            </label>
            <input
              type={showSetupPin ? "text" : "password"}
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoComplete="new-password"
              value={setupConfirmPin}
              onChange={(e) =>
                setSetupConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Xác nhận 6 chữ số"
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingBank}
            className="v4-btn-solid disabled:opacity-60"
          >
            {savingBank ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            <span>
              {savingBank
                ? "Đang khóa tài khoản & Mã PIN..."
                : "Lưu cố định tài khoản & Tạo Mã PIN"}
            </span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <PortalPage
      hero={{
        crumbs: [
          { label: "Khu làm việc", href: portalBackHref },
          { label: "Cài đặt & Ví tiền" },
        ],
        eyebrow: `${user.displayAlias}${lockedUsername ? ` · @${lockedUsername}` : ""}`,
        title: "Cài đặt tài khoản",
        accent: "& Rút tiền mã PIN.",
        description:
          "Quản lý tài khoản ngân hàng khóa cố định, rút tiền bảo vệ bằng mã PIN 6 số vĩnh viễn và đồng bộ thông báo Telegram.",
        actions: (
          <Link href={portalBackHref} className="v4-btn-outline v4-btn-sm">
            Về khu làm việc
          </Link>
        ),
      }}
    >
      {/* 4 Smooth Pill Tabs */}
      <div
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Danh mục cài đặt tài khoản"
      >
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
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

      {/* SMOOTH TAB TRANSITION CONTAINER */}
      <div key={activeTab} className="animate-panel-swap">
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
                  Rút tối thiểu 50.000đ · Xác thực mã PIN 6 số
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
                  Tự động mở khóa khi hoàn tất hoặc hủy đơn hợp lệ
                </div>
              </div>

              <div className="subpage-card">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Bảo mật rút tiền</span>
                  <IconCushion tone="emerald" size="xs">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </IconCushion>
                </div>
                <div className="mt-2 text-base font-extrabold text-emerald-700">
                  {isBankSetupComplete
                    ? "Đã khóa ngân hàng & PIN"
                    : "Chờ thiết lập PIN 6 số"}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {bankAccounts.length}/2 tài khoản nhận tiền cố định
                </div>
              </div>
            </div>

            {/* First-time Setup OR Simplified PIN Withdrawal Form */}
            {!isBankSetupComplete ? (
              renderFirstBankPinForm()
            ) : (
              <form
                onSubmit={handleWithdrawSubmit}
                className="v4-double-bezel-window space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                    <Landmark className="h-4 w-4 text-[#1D4ED8]" />
                    <span>Tạo lệnh rút tiền nhanh bằng Mã PIN</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                    <Lock className="h-3 w-3" />
                    Tài khoản nhận đã khóa cố định
                  </span>
                </div>

                {/* Locked Receiving Bank Cards */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#06162D]">
                      {bankAccounts.length > 1
                        ? "Chọn tài khoản ngân hàng nhận tiền (Đã khóa cố định)"
                        : "Tài khoản ngân hàng nhận tiền cố định"}
                    </span>
                    {bankAccounts.length < 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("bank");
                          setShowAddSecondBank(true);
                          setFeedback(null);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm tài khoản thứ 2 (cần mã PIN)</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {bankAccounts.map((acc, idx) => {
                      const selected = acc.id === activeBankId;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setSelectedBankId(acc.id)}
                          className={`flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
                            selected
                              ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
                              : "border-[#DCE5FA] bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#06162D]">
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                              <span className="truncate">
                                {acc.bankName} ({acc.bankCode})
                              </span>
                            </div>
                            <div className="font-mono text-sm font-bold text-[#0B2559]">
                              {acc.accountNumber}
                            </div>
                            <div className="text-xs font-semibold uppercase text-slate-600">
                              {acc.accountHolder}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D4ED8] ring-1 ring-[#DCE5FA]">
                            {idx === 0 ? "Mặc định" : "Tài khoản #2"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ONLY 2 INPUTS: Amount & 6-Digit PIN */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
                      <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      <span>Mã PIN rút tiền (6 số)</span>
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        type={showWdPin ? "text" : "password"}
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        autoComplete="one-time-code"
                        value={wdPin}
                        onChange={(e) =>
                          setWdPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        placeholder="••••••"
                        className="w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 pr-10 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWdPin((p) => !p)}
                        aria-label="Hiện hoặc ẩn mã PIN"
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                      >
                        {showWdPin ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Nhập mã PIN 6 số vĩnh viễn bạn đã thiết lập khi lưu ngân hàng đầu tiên.
                    </p>
                  </div>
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
                    <span>
                      {wdBusy ? "Đang xác thực PIN..." : "Gửi yêu cầu rút tiền"}
                    </span>
                  </button>
                </div>
              </form>
            )}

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
                            label: "Đang chờ Admin chuyển khoản",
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
                . Tiền nạp dùng để thanh toán bài hoặc đặt cọc nhận bài ngay lập
                tức.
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
                  disabled={checkingTopup}
                  onClick={() => void verifyTopupTransaction(true)}
                  className="v4-btn-outline v4-btn-sm"
                >
                  {checkingTopup ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}{" "}
                  Kiểm tra giao dịch
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              {topupSuccess ? (
                <TopupSuccessCelebration
                  creditedVnd={topupSuccess.creditedVnd}
                  newBalance={topupSuccess.newBalance}
                  referenceCode={topupSuccess.referenceCode}
                  onTopupMore={() => {
                    setTopupSuccess(null);
                    setTopupCheckNotice(null);
                    setTopupBaselineBalance(wallet.availableBalance);
                  }}
                />
              ) : topupQr ? (
                <div className="escrow-voucher">
                  <div className="voucher-crest">
                    <div className="vc-left">
                      <QrCode className="h-3.5 w-3.5 text-[#12489B]" />
                      <span>Quét VietQR nạp ví tự động</span>
                    </div>
                    <span className="vc-serial">{topupQr.addInfo}</span>
                  </div>

                  <div className="voucher-top space-y-4">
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
                            onClick={() =>
                              copyValue("topup-acc", topupQr.accountNumber)
                            }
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
                            onClick={() =>
                              copyValue("topup-memo", topupQr.addInfo)
                            }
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

                    <TransactionCheckActionBar
                      checking={checkingTopup}
                      onCheckNow={() => void verifyTopupTransaction(true)}
                      statusNotice={topupCheckNotice}
                    />
                  </div>
                </div>
              ) : (
                <div className="subpage-card flex h-full flex-col items-center justify-center gap-3 p-10 text-center text-sm text-slate-500">
                  <div>
                    Chọn số tiền và bấm <strong>Tạo mã QR nạp ví</strong> để hiển
                    thị mã VietQR quét thanh toán ngay.
                  </div>
                  {topupCheckNotice && (
                    <div className="max-w-md rounded-lg border border-[#DCE5FA] bg-white px-3 py-2 text-xs font-medium text-slate-700">
                      {topupCheckNotice.text}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LOCKED BANK ACCOUNTS & TELEGRAM */}
        {activeTab === "bank" && (
          <div className="max-w-3xl space-y-6">
            {/* Locked Bank Accounts Management */}
            {!isBankSetupComplete ? (
              renderFirstBankPinForm()
            ) : (
              <div className="v4-double-bezel-window space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                    <Landmark className="h-4 w-4 text-[#1D4ED8]" />
                    <span>
                      Tài khoản nhận tiền đã khóa cố định ({bankAccounts.length}
                      /2)
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    <KeyRound className="h-3 w-3" />
                    Mã PIN 6 số: Đã lưu vĩnh viễn ✓
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {bankAccounts.map((acc, idx) => (
                    <div
                      key={acc.id}
                      className="rounded-2xl border border-[#DCE5FA] bg-[#F7FAFF] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#06162D]">
                          <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          {acc.bankName} ({acc.bankCode})
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] ring-1 ring-[#DCE5FA]">
                          {idx === 0 ? "Tài khoản #1 · Khóa" : "Tài khoản #2 · Khóa"}
                        </span>
                      </div>
                      <div className="font-mono text-sm font-bold text-[#0B2559]">
                        {acc.accountNumber}
                      </div>
                      <div className="text-xs font-semibold uppercase text-slate-600">
                        {acc.accountHolder}
                      </div>
                    </div>
                  ))}
                </div>

                {bankAccounts.length < 2 ? (
                  <div className="pt-1">
                    {!showAddSecondBank ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddSecondBank(true);
                          setFeedback(null);
                        }}
                        className="v4-btn-outline v4-btn-sm"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm tài khoản nhận tiền thứ 2 (cần mã PIN)</span>
                      </button>
                    ) : (
                      <form
                        onSubmit={handleAddLockedBankAccount}
                        className="animate-panel-swap space-y-4 rounded-2xl border border-[#1D4ED8]/25 bg-[#F7FAFF] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#06162D]">
                            Thêm tài khoản nhận tiền thứ 2 (Khóa cố định)
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAddSecondBank(false)}
                            className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800"
                          >
                            Đóng
                          </button>
                        </div>

                        <NapasBankPicker
                          id="second-bank-picker"
                          value={newBankCode}
                          onChange={setNewBankCode}
                          label="Ngân hàng nhận tiền thứ 2"
                        />

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-bold text-[#06162D]">
                              Số tài khoản #2
                            </label>
                            <input
                              type="text"
                              required
                              value={newBankAccNo}
                              onChange={(e) => setNewBankAccNo(e.target.value)}
                              placeholder="VD: 1903666888"
                              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#06162D]">
                              Tên chủ tài khoản #2
                            </label>
                            <input
                              type="text"
                              required
                              value={newBankAccHolder}
                              onChange={(e) =>
                                setNewBankAccHolder(e.target.value.toUpperCase())
                              }
                              placeholder="VD: NGUYEN VAN A"
                              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm font-bold uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
                            <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
                            <span>
                              Nhập Mã PIN rút tiền 6 số đã thiết lập để xác nhận
                            </span>
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            required
                            autoComplete="one-time-code"
                            value={setupPin}
                            onChange={(e) =>
                              setSetupPin(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            placeholder="••••••"
                            className="mt-1.5 w-full max-w-xs rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={savingBank}
                            className="v4-btn-solid v4-btn-sm disabled:opacity-60"
                          >
                            {savingBank ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {savingBank
                                ? "Đang xác thực PIN..."
                                : "Xác nhận PIN & Lưu tài khoản #2"}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Bạn đã đạt tối đa 2/2 tài khoản ngân hàng nhận tiền cố định.
                  </p>
                )}
              </div>
            )}

            {/* Telegram Order Notification Bot Card */}
            <form
              onSubmit={handleSaveTelegramNotif}
              className="v4-double-bezel-window space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                  <Bell className="h-4 w-4 text-[#1D4ED8]" />
                  <span>Telegram Bot nhận thông báo tức thì</span>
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

              <p className="text-xs leading-relaxed text-slate-600">
                Mở Bot, bấm <strong>Start</strong> rồi nhắn Username{" "}
                <code className="rounded bg-[#F3F7FE] px-1.5 py-0.5 font-mono font-bold text-[#1D4ED8]">
                  {lockedUsername || "chưa đặt"}
                </code>{" "}
                để nhận thông báo đơn hàng &amp; giao dịch ví qua Telegram.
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
                    <span>Gửi thử thông báo Telegram</span>
                  </button>
                  <button
                    type="button"
                    disabled={tgBusy !== null}
                    onClick={() => handleTelegramAction("disconnect")}
                    className="cursor-pointer rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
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
                      Mở Telegram{" "}
                      {tgInfo.botUsername ? `(@${tgInfo.botUsername})` : ""}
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
                    <span>Kiểm tra kết nối</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F7FAFF] px-3 py-2 text-[11px] text-slate-500">
                  Vui lòng đặt Username ở mục <strong>Hồ sơ tài khoản</strong>{" "}
                  trước để mở liên kết Telegram cá nhân.
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={notifyTelegram}
                  onChange={(e) => setNotifyTelegram(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#1D4ED8]"
                />
                <span className="font-bold text-[#06162D]">
                  Bật nhận thông báo diễn biến đơn hàng &amp; giao dịch ví qua
                  Telegram
                </span>
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="v4-btn-solid v4-btn-sm disabled:opacity-60"
              >
                {savingSettings ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                <span>
                  {savingSettings ? "Đang lưu..." : "Lưu cài đặt thông báo"}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: PROFILE & CONTACT (IMMUTABLE USERNAME + LOCKED SINGLE ROLE) */}
        {activeTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="v4-double-bezel-window max-w-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
              <UserCog className="h-4 w-4 text-[#1D4ED8]" />
              <span>Thông tin tài khoản &amp; Liên hệ kín</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                <div className="text-slate-500">Email Google</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 font-bold text-[#06162D]">
                  <span className="truncate">{user.email}</span>
                  {user.emailVerified ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      ✓ Đã xác minh
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Vai trò tài khoản</span>
                  <Lock className="h-3 w-3 text-[#1D4ED8]" />
                </div>
                <div className="mt-1 font-bold text-[#06162D]">
                  {roleDisplayVi(user.role)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Khóa cố định · Mã #{user.publicCode.replace(/^#+/, "")}
                </div>
              </div>
            </div>

            {/* IMMUTABLE USERNAME FIELD */}
            {lockedUsername ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#06162D]">
                  <span>Username định danh</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                    <Lock className="h-3 w-3 text-[#1D4ED8]" />
                    Đã khóa cố định
                  </span>
                </div>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={`@${lockedUsername}`}
                  className="w-full cursor-not-allowed rounded-xl border border-[#DCE5FA] bg-slate-100 px-3.5 py-2.5 font-mono text-sm font-bold text-slate-700"
                />
                <p className="text-[11px] text-slate-500">
                  Username được khóa vĩnh viễn để đồng bộ nhất quán giữa Web,
                  nhật ký hoạt động và Telegram Bot.
                </p>
              </div>
            ) : (
              <MentorUsernameField
                id="settings-username"
                value={usernameInput}
                onChange={setUsernameInput}
                required
                label="Đặt Username cố định (không thể sửa sau khi lưu)"
              />
            )}

            <div>
              <label className="block text-xs font-bold text-[#06162D]">
                Số điện thoại liên hệ kín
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

            <button
              type="submit"
              disabled={savingSettings}
              className="v4-btn-solid disabled:opacity-60"
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              <span>
                {savingSettings ? "Đang lưu..." : "Lưu thông tin liên hệ"}
              </span>
            </button>
          </form>
        )}
      </div>
    </PortalPage>
  );
}
