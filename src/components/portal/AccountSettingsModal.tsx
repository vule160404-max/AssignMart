"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  UserCog,
  SlidersHorizontal,
  Wallet,
  QrCode,
  Lock,
  ShieldCheck,
  KeyRound,
  Bell,
  Send,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  Plus,
  Eye,
  EyeOff,
  Save,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import {
  computeClientTierProgress,
  getMemberPrimaryBadgeVi,
  resolveContributorTierMeta,
} from "@/lib/member-tiers";
import type {
  UserWalletSummaryDto,
  WithdrawalRequestDto,
} from "@/modules/ledger/wallet.service";
import { formatDateTimeVi, formatVndClient } from "./formatters";
import { NapasBankPicker } from "./NapasBankPicker";
import {
  MentorUsernameField,
  checkMentorUsernameRules,
} from "./MentorUsernameField";
import {
  DEFAULT_UI_PREFERENCES,
  readUserUiPreferences,
  writeUserUiPreferences,
  type UserUiPreferences,
} from "./PageTransitionShell";
import {
  TopupSuccessCelebration,
  TransactionCheckActionBar,
} from "./TopupCelebrationCard";

export type SettingsModalTab =
  | "profile"
  | "preferences"
  | "withdraw"
  | "topup"
  | "bank";

function normalizeSettingsTab(
  tab: SettingsModalTab
): Exclude<SettingsModalTab, "bank"> {
  return tab === "bank" ? "withdraw" : tab;
}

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

interface SavedSettingsSnapshot {
  phone: string;
  notifyTelegram: boolean;
  uiPrefs: UserUiPreferences;
}

function memberStatusDisplayVi(user: SessionUser): string {
  if (user.role === "ADMIN") return "Quản trị viên";
  const primary = user.memberBadgeLabel || getMemberPrimaryBadgeVi(user);
  if (user.mentorProfile?.verificationStatus === "PENDING") {
    return `${primary} · Đang chờ duyệt CTV`;
  }
  return primary;
}

export function AccountSettingsModal({
  open,
  initialTab = "profile",
  initialUser,
  onClose,
  onUserUpdated,
}: {
  open: boolean;
  initialTab?: SettingsModalTab;
  initialUser: SessionUser;
  onClose: () => void;
  onUserUpdated?: (user: SessionUser) => void;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Exclude<SettingsModalTab, "bank">>(
    () => normalizeSettingsTab(initialTab)
  );
  const [user, setUser] = useState<SessionUser>(initialUser);
  const [wallet, setWallet] = useState<UserWalletSummaryDto>({
    userId: initialUser.id,
    availableBalance: initialUser.availableBalance,
    lockedClientEscrow: initialUser.lockedClientEscrow,
    lockedMentorBond: initialUser.lockedMentorBond,
    pendingClearance: initialUser.pendingClearance,
    totalBalance:
      initialUser.availableBalance +
      initialUser.lockedClientEscrow +
      initialUser.lockedMentorBond +
      initialUser.pendingClearance,
    updatedAt: new Date().toISOString(),
  });
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestDto[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Saved baseline snapshot for accurate dirty detection
  const [snapshot, setSnapshot] = useState<SavedSettingsSnapshot>(() => ({
    phone: initialUser.phone ?? "",
    notifyTelegram: initialUser.notifyTelegram ?? true,
    uiPrefs: DEFAULT_UI_PREFERENCES,
  }));

  // Editable Account & Preference fields
  const [phone, setPhone] = useState(initialUser.phone ?? "");
  const [usernameInput, setUsernameInput] = useState("");
  const [notifyTelegram, setNotifyTelegram] = useState(
    initialUser.notifyTelegram ?? true
  );
  const [uiPrefs, setUiPrefs] = useState<UserUiPreferences>(
    DEFAULT_UI_PREFERENCES
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Telegram connect state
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

  // Withdraw (PIN-only) state
  const [selectedBankId, setSelectedBankId] = useState(
    initialUser.bankAccounts?.[0]?.id ?? ""
  );
  const [wdAmount, setWdAmount] = useState("100000");
  const [wdPin, setWdPin] = useState("");
  const [showWdPin, setShowWdPin] = useState(false);
  const [wdBusy, setWdBusy] = useState(false);

  // Bank #1 + Permanent PIN OR Bank #2 (PIN-verified)
  const [newBankCode, setNewBankCode] = useState("VCB");
  const [newBankAccNo, setNewBankAccNo] = useState("");
  const [newBankAccHolder, setNewBankAccHolder] = useState("");
  const [setupPin, setSetupPin] = useState("");
  const [setupConfirmPin, setSetupConfirmPin] = useState("");
  const [showSetupPin, setShowSetupPin] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [showAddSecondBank, setShowAddSecondBank] = useState(false);

  // Top-up VietQR state
  const [topupAmount, setTopupAmount] = useState("500000");
  const [topupQr, setTopupQr] = useState<TopupQrState | null>(null);
  const [topupBusy, setTopupBusy] = useState(false);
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

  // Guard confirmation overlays: "save" | "discard" | null
  const [confirmMode, setConfirmMode] = useState<null | "save" | "discard">(
    null
  );

  const bankAccounts = user.bankAccounts ?? [];
  const hasWithdrawalPin = Boolean(user.hasWithdrawalPin);
  const isBankSetupComplete = hasWithdrawalPin && bankAccounts.length > 0;
  const lockedUsername =
    user.username ?? user.mentorUsername ?? user.mentorProfile?.username ?? "";
  const activeBankId = bankAccounts.some((b) => b.id === selectedBankId)
    ? selectedBankId
    : (bankAccounts[0]?.id ?? "");

  const onUserUpdatedRef = useRef(onUserUpdated);
  onUserUpdatedRef.current = onUserUpdated;

  const loadFullSettings = useCallback(async () => {
    setLoadingInitial(true);
    try {
      const [settingsRes, tgRes] = await Promise.all([
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/telegram/connect", { cache: "no-store" }),
      ]);

      const localPrefs = readUserUiPreferences(initialUser.id);
      setUiPrefs(localPrefs);

      if (settingsRes.ok) {
        const data = await settingsRes.json();
        if (data.user) {
          const freshUser = data.user as SessionUser;
          setUser(freshUser);
          onUserUpdatedRef.current?.(freshUser);
          const freshPhone = freshUser.phone ?? "";
          const freshNotifyTg = freshUser.notifyTelegram ?? true;
          setPhone(freshPhone);
          setNotifyTelegram(freshNotifyTg);
          setSnapshot({
            phone: freshPhone,
            notifyTelegram: freshNotifyTg,
            uiPrefs: localPrefs,
          });
          if (freshUser.bankAccounts?.[0]?.id) {
            setSelectedBankId((prev) => prev || freshUser.bankAccounts![0].id);
          }
        }
        if (data.wallet) setWallet(data.wallet);
        if (Array.isArray(data.withdrawals)) setWithdrawals(data.withdrawals);
      }

      if (tgRes.ok) {
        const tgJson = await tgRes.json();
        setTgInfo({
          connected: Boolean(tgJson.connected),
          telegramUsername: tgJson.telegramUsername ?? null,
          botConfigured: Boolean(tgJson.botConfigured),
          botUsername: tgJson.botUsername ?? null,
          deepLinkUrl: tgJson.deepLinkUrl ?? null,
        });
      }
    } finally {
      setLoadingInitial(false);
    }
  }, [initialUser.id]);

  // Sync active tab if caller requests a specific section while opening
  useEffect(() => {
    if (!open) return;
    setActiveTab(normalizeSettingsTab(initialTab));
  }, [open, initialTab]);

  // Reset transient drafts and fetch fresh server state ONLY when modal opens
  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    setConfirmMode(null);
    setUsernameInput("");
    setNewBankAccNo("");
    setNewBankAccHolder("");
    setSetupPin("");
    setSetupConfirmPin("");
    setWdPin("");
    setShowAddSecondBank(false);
    setTopupCheckNotice(null);
    setTopupSuccess(null);
    setTopupBaselineBalance(null);
    void loadFullSettings();
  }, [open, loadFullSettings]);

  // Lock background page scroll while modal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Dirty-state computations
  const changedSummary = useMemo(() => {
    const list: string[] = [];
    if (phone.trim() !== snapshot.phone.trim()) {
      list.push("Số điện thoại liên hệ kín");
    }
    if (!lockedUsername && usernameInput.trim() !== "") {
      list.push(`Đặt Username cố định @${usernameInput.trim().toLowerCase()}`);
    }
    if (notifyTelegram !== snapshot.notifyTelegram) {
      list.push(
        notifyTelegram
          ? "Bật nhận thông báo qua Telegram"
          : "Tắt nhận thông báo qua Telegram"
      );
    }
    if (uiPrefs.hideHeaderBalance !== snapshot.uiPrefs.hideHeaderBalance) {
      list.push(
        uiPrefs.hideHeaderBalance
          ? "Ẩn số dư ví trên thanh điều hướng"
          : "Hiện số dư ví trên thanh điều hướng"
      );
    }
    if (uiPrefs.reducedMotion !== snapshot.uiPrefs.reducedMotion) {
      list.push(
        uiPrefs.reducedMotion
          ? "Bật chế độ giảm chuyển động"
          : "Bật hiệu ứng chuyển tab mượt mà"
      );
    }
    if (
      uiPrefs.deadlineReminderLeadHours !==
      snapshot.uiPrefs.deadlineReminderLeadHours
    ) {
      list.push(
        `Nhắc trước hạn nộp ${uiPrefs.deadlineReminderLeadHours} giờ`
      );
    }
    if (uiPrefs.compactOrderCards !== snapshot.uiPrefs.compactOrderCards) {
      list.push(
        uiPrefs.compactOrderCards
          ? "Bật chế độ hiển thị đơn hàng gọn"
          : "Chuyển sang hiển thị đơn hàng tiêu chuẩn"
      );
    }
    return list;
  }, [phone, usernameInput, lockedUsername, notifyTelegram, uiPrefs, snapshot]);

  const hasSettingsChanges = changedSummary.length > 0;
  const hasDraftBankOrWithdrawInput = Boolean(
    newBankAccNo.trim() ||
      newBankAccHolder.trim() ||
      setupPin.trim() ||
      setupConfirmPin.trim() ||
      wdPin.trim()
  );
  const hasAnyUnsavedChanges =
    hasSettingsChanges || hasDraftBankOrWithdrawInput;

  const requestClose = useCallback(() => {
    if (savingSettings || savingBank || wdBusy) return;
    if (hasAnyUnsavedChanges) {
      setConfirmMode("discard");
      return;
    }
    onClose();
  }, [savingSettings, savingBank, wdBusy, hasAnyUnsavedChanges, onClose]);

  // Escape key goes through the EXACT same guarded close check (never silently discards!)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (confirmMode) {
          setConfirmMode(null);
        } else {
          requestClose();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open, confirmMode, requestClose]);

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
    if (!open || activeTab !== "topup" || !topupQr || topupSuccess) return;
    const interval = setInterval(() => {
      void verifyTopupTransaction(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [open, activeTab, topupQr, topupSuccess, verifyTopupTransaction]);

  if (!open) return null;

  function copyValue(key: string, val: string) {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  async function refreshWalletAndUser() {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        setUser(data.user);
        onUserUpdated?.(data.user);
      }
      if (data.wallet) setWallet(data.wallet);
      if (Array.isArray(data.withdrawals)) setWithdrawals(data.withdrawals);
    }
    window.dispatchEvent(new Event("uniescrow:wallet-sync"));
    router.refresh();
  }

  async function handleConfirmSaveAll() {
    setFeedback(null);

    if (
      !lockedUsername &&
      usernameInput.trim() &&
      !checkMentorUsernameRules(usernameInput.trim()).isValid
    ) {
      setConfirmMode(null);
      setActiveTab("profile");
      setFeedback({
        type: "err",
        text: "Username tiếng Anh chưa hợp lệ (3–24 ký tự a-z, 0-9, không dấu, không khoảng trắng).",
      });
      return;
    }

    const needsServerSave =
      phone.trim() !== snapshot.phone.trim() ||
      notifyTelegram !== snapshot.notifyTelegram ||
      (!lockedUsername && usernameInput.trim() !== "");

    setSavingSettings(true);
    try {
      if (needsServerSave) {
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: phone.trim() || undefined,
            notifyTelegram,
            ...(!lockedUsername && usernameInput.trim()
              ? { username: usernameInput.trim() }
              : {}),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setConfirmMode(null);
          setFeedback({
            type: "err",
            text: data.error || "Không thể lưu thay đổi cài đặt.",
          });
          return;
        }
        if (data.user) {
          setUser(data.user);
          onUserUpdated?.(data.user);
        }
      }

      // Persist UI preferences locally + broadcast immediately to Navbar & PageTransitionShell
      writeUserUiPreferences(user.id, uiPrefs);
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.refresh();

      setConfirmMode(null);
      onClose();
    } finally {
      setSavingSettings(false);
    }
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
        text: "Mã PIN xác nhận không khớp với mã PIN 6 số vừa nhập.",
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

      if (data.user) {
        setUser(data.user);
        onUserUpdated?.(data.user);
      }
      if (data.bankAccount?.id) setSelectedBankId(data.bankAccount.id);
      setNewBankAccNo("");
      setNewBankAccHolder("");
      setSetupPin("");
      setSetupConfirmPin("");
      setShowAddSecondBank(false);

      setFeedback({
        type: "ok",
        text: isFirst
          ? "Đã khóa cố định tài khoản ngân hàng #1 và lưu vĩnh viễn Mã PIN 6 số!"
          : "Đã xác thực PIN và khóa cố định tài khoản ngân hàng #2!",
      });
      await refreshWalletAndUser();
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
          text: data.error || "Không thể tạo yêu cầu rút tiền.",
        });
        return;
      }
      if (data.wallet) setWallet(data.wallet);
      setWdPin("");
      setFeedback({
        type: "ok",
        text: `Đã tạo lệnh rút ${formatVndClient(data.withdrawal.amount)} (${
          data.withdrawal.withdrawalCode || data.withdrawal.id
        }) về ${data.withdrawal.bankName} — Chờ Admin duyệt chi.`,
      });
      await refreshWalletAndUser();
    } finally {
      setWdBusy(false);
    }
  }

  async function handleGenerateTopupQr() {
    setFeedback(null);
    setTopupCheckNotice(null);
    setTopupSuccess(null);
    setTopupBusy(true);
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
      setTopupBusy(false);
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
        await loadFullSettings();
        setFeedback(
          data.connected
            ? {
                type: "ok",
                text: `Đã kết nối Telegram ${data.telegramUsername ? `@${data.telegramUsername} ` : ""}thành công!`,
              }
            : {
                type: "err",
                text: `Chưa nhận được xác nhận từ Telegram. Hãy bấm Start trong @${tgInfo.botUsername || "AssignMart_Bot"} và nhắn Username "${lockedUsername || ""}" nhé!`,
              }
        );
      }
    } finally {
      setTgBusy(null);
    }
  }

  const navGroups: Array<{
    heading: string;
    items: Array<{
      key: Exclude<SettingsModalTab, "bank">;
      label: string;
      icon: React.ReactNode;
    }>;
  }> = [
    {
      heading: "Cài đặt tài khoản",
      items: [
        {
          key: "profile",
          label: "Hồ sơ & Liên hệ",
          icon: <UserCog className="h-4 w-4 shrink-0" />,
        },
        {
          key: "preferences",
          label: "Thông báo & Tùy chọn",
          icon: <SlidersHorizontal className="h-4 w-4 shrink-0" />,
        },
      ],
    },
    {
      heading: "Ví & Thanh toán",
      items: [
        {
          key: "withdraw",
          label: "Rút tiền & Ngân hàng",
          icon: <Wallet className="h-4 w-4 shrink-0" />,
        },
        {
          key: "topup",
          label: "Nạp tiền VietQR",
          icon: <QrCode className="h-4 w-4 shrink-0" />,
        },
      ],
    },
  ];

  function renderFirstBankPinSetup() {
    return (
      <form
        onSubmit={handleAddLockedBankAccount}
        className="space-y-4 rounded-2xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
            <KeyRound className="h-4 w-4 text-[#1D4ED8]" />
            <span>Thiết lập Tài khoản nhận #1 &amp; Mã PIN 6 số vĩnh viễn</span>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
            Khóa cố định 1 lần
          </span>
        </div>

        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
          Tài khoản ngân hàng đầu tiên sẽ được <strong>khóa cố định</strong> và{" "}
          <strong>Mã PIN rút tiền 6 số</strong> lưu vĩnh viễn để xác minh mỗi
          lần rút tiền hoặc thêm tài khoản nhận tiền thứ 2.
        </p>

        <NapasBankPicker
          id="modal-first-bank"
          value={newBankCode}
          onChange={setNewBankCode}
          label="Chọn ngân hàng nhận tiền (42 ngân hàng NAPAS)"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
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
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm font-bold uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#DCE5FA] bg-white p-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Tạo Mã PIN rút tiền (6 số)
            </label>
            <div className="relative mt-1">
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
                placeholder="••••••"
                className="w-full rounded-xl border border-[#DCE5FA] px-3 py-2 pr-9 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowSetupPin((p) => !p)}
                aria-label="Ẩn/hiện PIN"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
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
              Nhập lại Mã PIN (6 số)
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
              placeholder="••••••"
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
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
                ? "Đang khóa ngân hàng & PIN..."
                : "Khóa tài khoản #1 & Lưu PIN vĩnh viễn"}
            </span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className="am-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-[#06162D]/58 p-3 backdrop-blur-[3px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="am-settings-modal-title"
    >
      <div className="am-modal-dialog relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-[#DCE5FA] bg-white shadow-[0_32px_90px_-18px_rgba(6,22,45,0.5)]">
        {/* TOP HEADER BAR */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5ECF9] bg-[#F7FAFF] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="am-settings-modal-title"
                className="text-base font-extrabold text-[#06162D] sm:text-lg"
              >
                Cài đặt tài khoản &amp; Ví tiền
              </h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] ring-1 ring-[#DCE5FA]">
                {lockedUsername
                  ? `@${lockedUsername}`
                  : `#${user.publicCode.replace(/^#+/, "")}`}
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                {formatVndClient(wallet.availableBalance)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {memberStatusDisplayVi(user)} · {user.email}
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label="Đóng cửa sổ cài đặt"
            title={
              hasAnyUnsavedChanges
                ? "Đóng (đang có thay đổi chưa lưu)"
                : "Đóng cửa sổ"
            }
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#DCE5FA] bg-white text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-[#06162D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* MOBILE SECTION PILLS */}
        <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-white px-4 py-2.5 md:hidden">
          {navGroups.flatMap((g) => g.items).map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  setFeedback(null);
                }}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#1D4ED8] text-white"
                    : "border border-[#DCE5FA] bg-[#FAFBFD] text-slate-700"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* MAIN 2-PANE BODY */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* LEFT SIDEBAR (DESKTOP) */}
          <aside className="hidden w-[228px] shrink-0 overflow-y-auto border-r border-slate-100 bg-[#FAFBFD] p-4 md:block">
            <div className="space-y-5">
              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    {group.heading}
                  </div>
                  {group.items.map((item) => {
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setFeedback(null);
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-[background-color,color] duration-150 ${
                          active
                            ? "bg-[#1D4ED8] text-white shadow-[0_3px_10px_rgba(29,78,216,0.24)]"
                            : "text-slate-700 hover:bg-[#EEF2FC] hover:text-[#1D4ED8]"
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </aside>

          {/* RIGHT SCROLLABLE CONTENT PANE */}
          <div className="min-w-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {loadingInitial && withdrawals.length === 0 && (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-[#F3F7FE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Đang đồng bộ dữ liệu ví và cài đặt mới nhất...</span>
              </div>
            )}

            {feedback && (
              <div
                className={`mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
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

            <div key={activeTab} className="animate-panel-swap space-y-5">
              {/* TAB 1: PROFILE & CONTACT */}
              {activeTab === "profile" && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#06162D]">
                      Hồ sơ định danh &amp; Liên hệ kín
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Thông tin thật của bạn luôn được giữ kín; đối tác chỉ thấy
                      mã ẩn danh và Username.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                      <div className="text-slate-500">Email Google</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 font-bold text-[#06162D]">
                        <span className="truncate">{user.email}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          ✓ Đã xác minh
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5 text-xs">
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Vai trò tài khoản</span>
                        <Lock className="h-3 w-3 text-[#1D4ED8]" />
                      </div>
                      <div className="mt-1 font-bold text-[#06162D]">
                        {memberStatusDisplayVi(user)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Khóa cố định · Mã #{user.publicCode.replace(/^#+/, "")}
                      </div>
                    </div>
                  </div>

                  {lockedUsername ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#06162D]">
                        <span>Username định danh</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Lock className="h-3 w-3 text-[#1D4ED8]" />
                          Không thể thay đổi
                        </span>
                      </div>
                      <input
                        type="text"
                        readOnly
                        disabled
                        value={`@${lockedUsername}`}
                        className="w-full cursor-not-allowed rounded-xl border border-[#DCE5FA] bg-slate-100 px-3.5 py-2.5 font-mono text-sm font-bold text-slate-700"
                      />
                    </div>
                  ) : (
                    <MentorUsernameField
                      id="modal-settings-username"
                      value={usernameInput}
                      onChange={setUsernameInput}
                      required={false}
                      label="Đặt Username cố định (không thể sửa sau khi lưu)"
                    />
                  )}

                  <div>
                    <label
                      htmlFor="modal-settings-phone"
                      className="block text-xs font-bold text-[#06162D]"
                    >
                      Số điện thoại liên hệ kín
                    </label>
                    <input
                      id="modal-settings-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="VD: 0901234567"
                      className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Chỉ Quản trị viên dùng khi cần hỗ trợ khẩn cấp hoặc xác
                      minh giao dịch.
                    </p>
                  </div>

                  {/* Tier & Promotional Perk Progress Card */}
                  {user.role !== "ADMIN" && (() => {
                    const isVerifiedCtv =
                      user.mentorProfile?.verificationStatus === "VERIFIED";
                    const spentVnd = user.totalClientSpentVnd ?? 0;
                    const clientProg = computeClientTierProgress(spentVnd);
                    const ctvMeta = resolveContributorTierMeta(
                      user.mentorProfile?.tier
                    );
                    const ctvCompleted =
                      user.mentorProfile?.completedOrdersCount ?? 0;
                    const ctvPct =
                      ctvMeta.nextCompletedOrders === null
                        ? 100
                        : Math.min(
                            100,
                            Math.round(
                              (ctvCompleted / ctvMeta.nextCompletedOrders) * 100
                            )
                          );

                    return (
                      <div className="rounded-2xl border border-[#DCE5FA] bg-gradient-to-br from-[#F4F7FF] via-white to-[#EEF4FF] p-4 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold text-[#06162D]">
                            Hạng hiện tại:{" "}
                            <span className="text-[#1D4ED8]">
                              {isVerifiedCtv
                                ? ctvMeta.badgeVi
                                : clientProg.current.badgeVi}
                            </span>
                          </span>
                          <span className="rounded-full bg-[#1D4ED8]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8]">
                            {isVerifiedCtv
                              ? `${ctvCompleted} đơn hoàn tất`
                              : `Chi tiêu tích lũy: ${formatVndClient(spentVnd)}`}
                          </span>
                        </div>

                        <p className="leading-relaxed text-slate-600">
                          {isVerifiedCtv
                            ? ctvMeta.perkSummaryVi
                            : clientProg.current.perkSummaryVi}
                        </p>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3ECFA]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2447E5] to-[#4F6FF6] transition-all duration-300"
                            style={{
                              width: `${Math.max(
                                6,
                                isVerifiedCtv ? ctvPct : clientProg.progressPct
                              )}%`,
                            }}
                          />
                        </div>

                        <p className="text-[11px] font-medium text-slate-500">
                          {isVerifiedCtv
                            ? ctvMeta.nextCompletedOrders === null
                              ? "Bạn đã đạt hạng Cộng tác viên cao nhất (Cọc 10% · Phí sàn ưu đãi 15%)."
                              : `Hoàn tất thêm ${Math.max(
                                  0,
                                  ctvMeta.nextCompletedOrders - ctvCompleted
                                )} đơn đúng hẹn để lên Cộng tác viên cấp ${
                                  ctvMeta.level + 1
                                }.`
                            : clientProg.next === null
                              ? "Bạn đã đạt hạng Khách hàng cấp 3 cao nhất — tự động hoàn tiền +4% mỗi đơn hoàn tất!"
                              : `Tích lũy thêm ${formatVndClient(
                                  clientProg.remainingToNextVnd
                                )} đơn hoàn tất để lên ${
                                  clientProg.next.badgeVi
                                } (tự động hoàn +${
                                  clientProg.next.cashbackBps / 100
                                }% vào Ví mỗi đơn).`}
                        </p>
                      </div>
                    );
                  })()}

                  {/* Security Status Summary */}
                  <div className="rounded-2xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[#06162D]">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span>Trạng thái bảo mật tài khoản</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                        <span className="text-slate-600">Đăng nhập Google</span>
                        <span className="font-bold text-emerald-700">Đang bật</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                        <span className="text-slate-600">Mã PIN rút tiền 6 số</span>
                        <span
                          className={`font-bold ${
                            hasWithdrawalPin ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {hasWithdrawalPin ? "Đã khóa vĩnh viễn" : "Chưa thiết lập"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                        <span className="text-slate-600">Ngân hàng nhận tiền</span>
                        <span className="font-bold text-[#06162D]">
                          {bankAccounts.length}/2 cố định
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                        <span className="text-slate-600">Telegram cá nhân</span>
                        <span
                          className={`font-bold ${
                            tgInfo.connected ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {tgInfo.connected ? "Đã liên kết" : "Chưa liên kết"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PREFERENCES & TELEGRAM */}
              {activeTab === "preferences" && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#06162D]">
                      Thông báo Telegram &amp; Tùy chọn trải nghiệm
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tùy chỉnh quyền riêng tư hiển thị, nhắc hạn nộp và kết nối
                      Bot Telegram cá nhân.
                    </p>
                  </div>

                  {/* Privacy & UX Preferences */}
                  <div className="space-y-3 rounded-2xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 text-xs">
                    <div className="font-bold text-[#06162D]">
                      Tùy chọn giao diện &amp; quyền riêng tư
                    </div>

                    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                      <div>
                        <div className="font-bold text-[#06162D]">
                          Ẩn số dư ví trên thanh điều hướng
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Hiển thị dạng <code>•••••đ</code> trên thanh trên cùng
                          khi bạn mở web ở thư viện, quán cà phê hoặc lớp học.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={uiPrefs.hideHeaderBalance}
                        onChange={(e) =>
                          setUiPrefs((prev) => ({
                            ...prev,
                            hideHeaderBalance: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[#1D4ED8]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                      <div>
                        <div className="font-bold text-[#06162D]">
                          Giảm hiệu ứng chuyển động
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Chuyển đổi tab bằng hiệu ứng mờ nhẹ nhanh gọn, giảm độ
                          trượt khi thao tác liên tục.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={uiPrefs.reducedMotion}
                        onChange={(e) =>
                          setUiPrefs((prev) => ({
                            ...prev,
                            reducedMotion: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[#1D4ED8]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                      <div>
                        <div className="font-bold text-[#06162D]">
                          Chế độ danh sách đơn hàng gọn
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Tối ưu khoảng cách hiển thị khi bạn theo dõi nhiều đơn
                          hàng cùng lúc.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={uiPrefs.compactOrderCards}
                        onChange={(e) =>
                          setUiPrefs((prev) => ({
                            ...prev,
                            compactOrderCards: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[#1D4ED8]"
                      />
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-100">
                      <div>
                        <div className="font-bold text-[#06162D]">
                          Cảnh báo sớm hạn nộp bài
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Đánh dấu ưu tiên đơn sắp đến hạn trước bao nhiêu giờ.
                        </div>
                      </div>
                      <select
                        value={uiPrefs.deadlineReminderLeadHours}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setUiPrefs((prev) => ({
                            ...prev,
                            deadlineReminderLeadHours:
                              v === 12 || v === 24 ? v : 6,
                          }));
                        }}
                        className="rounded-lg border border-[#DCE5FA] bg-[#F7FAFF] px-3 py-1.5 text-xs font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                      >
                        <option value={6}>Trước 6 giờ</option>
                        <option value={12}>Trước 12 giờ</option>
                        <option value={24}>Trước 24 giờ</option>
                      </select>
                    </div>
                  </div>

                  {/* Telegram Notification Card */}
                  <div className="space-y-3 rounded-2xl border border-[#1D4ED8]/20 bg-[#F3F7FE]/70 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-[#06162D]">
                        <Bell className="h-4 w-4 text-[#1D4ED8]" />
                        <span>Thông báo Telegram Bot cá nhân</span>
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
                      Mở Bot, bấm <strong>Start</strong> rồi nhắn Username{" "}
                      <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-[#1D4ED8]">
                        {lockedUsername || "chưa đặt"}
                      </code>{" "}
                      để nhận thông báo tức thì mọi diễn biến đơn hàng và ví.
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
                          <span>Gửi thử Telegram</span>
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
                            Mở Bot{" "}
                            {tgInfo.botUsername ? `@${tgInfo.botUsername}` : ""}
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
                      <div className="rounded-xl bg-white px-3 py-2 text-[11px] text-slate-500">
                        Đặt Username ở mục <strong>Hồ sơ &amp; Liên hệ</strong>{" "}
                        để mở liên kết Telegram cá nhân.
                      </div>
                    )}

                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white p-3">
                      <span className="font-bold text-[#06162D]">
                        Bật gửi thông báo đơn hàng &amp; ví qua Telegram
                      </span>
                      <input
                        type="checkbox"
                        checked={notifyTelegram}
                        onChange={(e) => setNotifyTelegram(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#1D4ED8]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 3: WITHDRAW (PIN-ONLY) */}
              {activeTab === "withdraw" && (
                <div className="space-y-5">
                  {/* 3 Balance Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-[#1D4ED8]/20 bg-[#F7FAFF] p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">
                        Số dư khả dụng
                      </div>
                      <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-[#06162D]">
                        {formatVndClient(wallet.availableBalance)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Tối thiểu 50.000đ/lần
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">
                        Đang khóa trong đơn
                      </div>
                      <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-[#06162D]">
                        {formatVndClient(
                          wallet.lockedClientEscrow + wallet.lockedMentorBond
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Mở khóa khi hoàn tất đơn
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">
                        Bảo mật rút tiền
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-emerald-700">
                        {isBankSetupComplete
                          ? "Đã khóa ngân hàng & PIN"
                          : "Chờ thiết lập PIN 6 số"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {bankAccounts.length}/2 tài khoản cố định
                      </div>
                    </div>
                  </div>

                  {!isBankSetupComplete ? (
                    renderFirstBankPinSetup()
                  ) : (
                    <div className="space-y-4">
                      {/* Unified Locked Banks + Quick PIN Withdraw */}
                      <form
                        onSubmit={handleWithdrawSubmit}
                        className="space-y-4 rounded-2xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-sm font-bold text-[#06162D]">
                              Tài khoản nhận tiền ({bankAccounts.length}/2) &amp; Rút tiền bằng PIN
                            </span>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Chọn tài khoản đã khóa cố định bên dưới, nhập số tiền và Mã PIN 6 số để rút.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                              <KeyRound className="h-3 w-3" />
                              PIN 6 số: Vĩnh viễn ✓
                            </span>
                            {bankAccounts.length < 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddSecondBank((prev) => !prev);
                                  setFeedback(null);
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#1D4ED8]/25 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#F3F7FE]"
                              >
                                <Plus className="h-3 w-3" />
                                <span>
                                  {showAddSecondBank
                                    ? "Đóng form thêm TK #2"
                                    : "Thêm tài khoản #2"}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {bankAccounts.map((acc, idx) => {
                            const selected = acc.id === activeBankId;
                            return (
                              <button
                                key={acc.id}
                                type="button"
                                onClick={() => setSelectedBankId(acc.id)}
                                className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                                  selected
                                    ? "border-[#1D4ED8] bg-[#F3F7FE] ring-1 ring-[#1D4ED8]"
                                    : "border-[#DCE5FA] bg-white hover:bg-slate-50"
                                }`}
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-1 text-xs font-extrabold text-[#06162D]">
                                    <Lock className="h-3 w-3 shrink-0 text-[#1D4ED8]" />
                                    <span className="truncate">
                                      {acc.bankName} ({acc.bankCode})
                                    </span>
                                  </div>
                                  <div className="font-mono text-xs font-bold text-[#0B2559]">
                                    {acc.accountNumber}
                                  </div>
                                  <div className="text-[11px] font-semibold uppercase text-slate-600">
                                    {acc.accountHolder}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] ring-1 ring-[#DCE5FA]">
                                  #{idx + 1} · Khóa
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                            />
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {[
                                { label: "100k", val: 100_000 },
                                { label: "200k", val: 200_000 },
                                { label: "500k", val: 500_000 },
                                {
                                  label: "Tất cả",
                                  val: Math.max(50_000, wallet.availableBalance),
                                },
                              ].map((chip) => (
                                <button
                                  key={chip.label}
                                  type="button"
                                  onClick={() => setWdAmount(String(chip.val))}
                                  className="cursor-pointer rounded-full border border-[#DCE5FA] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                                >
                                  {chip.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="flex items-center gap-1 text-xs font-bold text-[#06162D]">
                              <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
                              <span>Mã PIN rút tiền (6 số)</span>
                            </label>
                            <div className="relative mt-1">
                              <input
                                type={showWdPin ? "text" : "password"}
                                inputMode="numeric"
                                pattern="\d{6}"
                                maxLength={6}
                                required
                                autoComplete="one-time-code"
                                value={wdPin}
                                onChange={(e) =>
                                  setWdPin(
                                    e.target.value.replace(/\D/g, "").slice(0, 6)
                                  )
                                }
                                placeholder="••••••"
                                className="w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 pr-9 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowWdPin((p) => !p)}
                                aria-label="Ẩn/hiện mã PIN"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                              >
                                {showWdPin ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={wdBusy}
                            className="v4-btn-solid v4-btn-sm disabled:opacity-60"
                          >
                            {wdBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {wdBusy
                                ? "Đang xác thực PIN..."
                                : "Gửi yêu cầu rút tiền"}
                            </span>
                          </button>
                        </div>
                      </form>

                      {/* Inline Expandable Form to Lock Bank Account #2 (PIN-verified) */}
                      {bankAccounts.length < 2 && showAddSecondBank && (
                        <form
                          onSubmit={handleAddLockedBankAccount}
                          className="animate-panel-swap space-y-3.5 rounded-2xl border border-[#1D4ED8]/25 bg-[#F7FAFF] p-4"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[#06162D]">
                              Thêm tài khoản nhận tiền #2 (Khóa cố định)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAddSecondBank(false);
                                setNewBankAccNo("");
                                setNewBankAccHolder("");
                                setSetupPin("");
                              }}
                              className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800"
                            >
                              Hủy thêm
                            </button>
                          </div>

                          <NapasBankPicker
                            id="modal-second-bank"
                            value={newBankCode}
                            onChange={setNewBankCode}
                            label="Chọn ngân hàng thứ 2"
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
                                  setNewBankAccHolder(
                                    e.target.value.toUpperCase()
                                  )
                                }
                                placeholder="VD: NGUYEN VAN A"
                                className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm font-bold uppercase text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="flex items-center gap-1 text-xs font-bold text-[#06162D]">
                              <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
                              <span>
                                Nhập Mã PIN rút tiền 6 số đã thiết lập để xác minh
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
                              className="mt-1 w-full max-w-xs rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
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
                                  : "Xác thực PIN & Khóa tài khoản #2"}
                              </span>
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Withdrawal History */}
                  <div className="rounded-2xl border border-[#DCE5FA] bg-white overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-[#FAFBFD] px-4 py-2.5 text-xs font-bold text-[#06162D]">
                      <span>Lịch sử lệnh rút ({withdrawals.length})</span>
                      <button
                        type="button"
                        onClick={refreshWalletAndUser}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" /> Làm mới
                      </button>
                    </div>
                    {withdrawals.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Chưa có yêu cầu rút tiền nào.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {withdrawals.map((w) => (
                          <div
                            key={w.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-[#06162D]">
                                  {w.withdrawalCode || w.id.slice(-8).toUpperCase()}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    w.status === "APPROVED_PAID"
                                      ? "bg-emerald-50 text-emerald-800"
                                      : w.status === "REJECTED"
                                        ? "bg-rose-50 text-rose-800"
                                        : "bg-amber-50 text-amber-900"
                                  }`}
                                >
                                  {w.status === "APPROVED_PAID"
                                    ? "Đã chuyển"
                                    : w.status === "REJECTED"
                                      ? "Đã hoàn ví"
                                      : "Chờ duyệt"}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {w.bankName} · {w.bankAccountNo} ·{" "}
                                {formatDateTimeVi(w.createdAt)}
                              </div>
                            </div>
                            <div className="font-mono text-sm font-extrabold tabular-nums text-[#06162D]">
                              {formatVndClient(w.amount)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: TOP-UP VIETQR */}
              {activeTab === "topup" && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="space-y-4 rounded-2xl border border-[#DCE5FA] bg-[#FAFBFD] p-4 lg:col-span-5">
                    <div className="text-sm font-bold text-[#06162D]">
                      Tạo mã VietQR nạp ví tự động
                    </div>
                    <p className="text-xs text-slate-600">
                      Số dư hiện tại:{" "}
                      <strong className="font-mono text-emerald-700">
                        {formatVndClient(wallet.availableBalance)}
                      </strong>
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
                        className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[100_000, 200_000, 500_000, 1_000_000].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setTopupAmount(String(v))}
                            className="cursor-pointer rounded-full border border-[#DCE5FA] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                          >
                            {formatVndClient(v)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={topupBusy}
                        onClick={handleGenerateTopupQr}
                        className="v4-btn-solid v4-btn-sm flex-1"
                      >
                        {topupBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <QrCode className="h-3.5 w-3.5" />
                        )}
                        <span>Tạo mã QR</span>
                      </button>
                      <button
                        type="button"
                        disabled={checkingTopup}
                        onClick={() => void verifyTopupTransaction(true)}
                        className="v4-btn-outline v4-btn-sm"
                        title="Kiểm tra giao dịch nạp tiền vào ví"
                      >
                        {checkingTopup ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>Kiểm tra GD</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    {topupSuccess ? (
                      <TopupSuccessCelebration
                        compact
                        creditedVnd={topupSuccess.creditedVnd}
                        newBalance={topupSuccess.newBalance}
                        referenceCode={topupSuccess.referenceCode}
                        onTopupMore={() => {
                          setTopupSuccess(null);
                          setTopupCheckNotice(null);
                          setTopupBaselineBalance(wallet.availableBalance);
                        }}
                        onDone={() => {
                          setTopupSuccess(null);
                          onClose();
                        }}
                      />
                    ) : topupQr ? (
                      <div className="rounded-2xl border border-[#DCE5FA] bg-white p-4 space-y-3.5">
                        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
                          <div className="mx-auto rounded-xl border border-[#DCE5FA] bg-white p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={topupQr.qrImageUrl}
                              alt={`Mã VietQR ${topupQr.addInfo}`}
                              className="h-44 w-44 object-contain"
                            />
                          </div>
                          <div className="space-y-2 text-xs">
                            <div className="font-bold text-[#06162D]">
                              {topupQr.bankName} ({topupQr.bankCode}) —{" "}
                              {topupQr.accountHolder}
                            </div>
                            <div className="flex items-center justify-between rounded-lg bg-[#F3F7FE] px-3 py-2">
                              <div>
                                <div className="text-[10px] text-slate-500">
                                  Số tài khoản
                                </div>
                                <div className="font-mono font-bold text-[#06162D]">
                                  {topupQr.accountNumber}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyValue("m-acc", topupQr.accountNumber)
                                }
                                className="stamp-btn"
                              >
                                {copiedKey === "m-acc" ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>
                                  {copiedKey === "m-acc" ? "Đã chép" : "Chép"}
                                </span>
                              </button>
                            </div>
                            <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2">
                              <div>
                                <div className="text-[10px] font-semibold text-amber-900">
                                  Nội dung chuyển khoản BẮT BUỘC
                                </div>
                                <div className="font-mono font-extrabold text-amber-950">
                                  {topupQr.addInfo}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyValue("m-memo", topupQr.addInfo)
                                }
                                className="stamp-btn"
                              >
                                {copiedKey === "m-memo" ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>
                                  {copiedKey === "m-memo" ? "Đã chép" : "Chép"}
                                </span>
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
                    ) : (
                      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#DCE5FA] bg-[#FAFBFD] p-6 text-center text-xs text-slate-500">
                        <div>
                          Chọn số tiền và bấm <strong>Tạo mã QR</strong> để quét
                          VietQR nạp ví tức thì.
                        </div>
                        {topupCheckNotice && (
                          <div className="max-w-md rounded-lg border border-[#DCE5FA] bg-white px-3 py-2 text-[11.5px] font-medium text-slate-700">
                            {topupCheckNotice.text}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER BAR: ONLY SHOWS SAVE BUTTON WHEN SETTINGS CHANGED! */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E5ECF9] bg-[#FAFBFD] px-5 py-3.5 sm:px-6">
          <div className="text-xs text-slate-500">
            {hasSettingsChanges ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Có {changedSummary.length} thay đổi cài đặt chưa được lưu
              </span>
            ) : (
              <span>
                {hasDraftBankOrWithdrawInput
                  ? "Đang nhập dở thông tin ngân hàng / PIN — bấm nút gửi ở khung trên hoặc bấm X để hủy."
                  : "Cài đặt đã đồng bộ mới nhất."}
              </span>
            )}
          </div>

          {hasSettingsChanges && (
            <button
              type="button"
              onClick={() => setConfirmMode("save")}
              className="v4-btn-solid v4-btn-sm animate-panel-swap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Lưu cài đặt</span>
            </button>
          )}
        </div>

        {/* CONFIRMATION OVERLAY: SAVE OR DISCARD WARNING */}
        {confirmMode && (
          <div className="am-modal-backdrop absolute inset-0 z-20 flex items-center justify-center bg-[#06162D]/50 p-4 backdrop-blur-[2px]">
            <div className="am-modal-dialog w-full max-w-md rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-2xl space-y-4">
              {confirmMode === "save" ? (
                <>
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2FC] text-[#1D4ED8]">
                      <Save className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#06162D]">
                        Xác nhận lưu thay đổi cài đặt?
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Các thay đổi sau sẽ được áp dụng và đóng cửa sổ cài đặt:
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-1 rounded-xl bg-[#F7FAFF] px-3.5 py-2.5 text-xs text-[#06162D] ring-1 ring-[#E2ECFC]">
                    {changedSummary.map((item) => (
                      <li key={item} className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => setConfirmMode(null)}
                      className="v4-btn-outline v4-btn-sm"
                    >
                      Quay lại
                    </button>
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={handleConfirmSaveAll}
                      className="v4-btn-solid v4-btn-sm disabled:opacity-60"
                    >
                      {savingSettings ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {savingSettings ? "Đang lưu..." : "Xác nhận lưu & Đóng"}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#06162D]">
                        Cài đặt chưa được lưu!
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Bạn đang có thay đổi chưa được lưu. Nếu hủy và đóng cửa
                        sổ ngay bây giờ, mọi nội dung vừa chỉnh sửa sẽ bị mất.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfirmMode(null)}
                      className="v4-btn-outline v4-btn-sm"
                    >
                      Tiếp tục chỉnh sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmMode(null);
                        onClose();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-600 bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700"
                    >
                      <span>Xác nhận hủy</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
