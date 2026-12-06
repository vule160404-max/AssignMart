"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Shield,
  Award,
  ShieldAlert,
  Gavel,
  Landmark,
  RefreshCw,
  ArrowUpRight,
  Zap,
  Loader2,
  Wallet,
  Lock,
  Coins,
  Building2,
  Copy,
  Check,
  Send,
  Settings2,
  UserCheck,
  Download,
  Code2,
  Search,
  X,
  Paperclip,
  Activity,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  ACADEMIC_LEVEL_LABELS,
  formatDateTimeVi,
  formatVndClient,
  TIER_LABELS,
} from "./formatters";
import { IconCushion, PortalPage } from "./PortalHero";
import { SlidingTabBar } from "./SlidingTabBar";
import { NapasBankPicker } from "./NapasBankPicker";
import { SeasonCalculatorPanel } from "./SeasonCalculatorPanel";
import { SeedCommunityStudioPanel } from "./SeedCommunityStudioPanel";

interface AdminOverviewData {
  ledgerSummary: {
    clientEscrowHolding: number;
    mentorBondHolding: number;
    mentorPayableAvailable: number;
    clientAvailableBalance: number;
    platformFeeRevenue: number;
    inHouseRevenue: number;
    incidentFundRevenue: number;
    totalNetRevenue: number;
  };
  pendingOrders: Array<{
    id: string;
    orderCode: string;
    paymentCode: string;
    title: string;
    publicSummary: string;
    privateInstructions: string;
    promptFiles?: Array<{
      id: string;
      sanitizedFilename: string;
      byteSize: number;
    }>;
    categoryName: string;
    academicLevel: string;
    clientAlias: string;
    clientUsername?: string | null;
    isVirtualSeed?: boolean;
    orderAmount: number;
    escrowLockedAmount: number;
    deadlineAt: string;
    createdAt: string;
  }>;
  openOrders: Array<{
    id: string;
    orderCode: string;
    title: string;
    categoryName: string;
    academicLevel: string;
    clientAlias: string;
    clientUsername?: string | null;
    isVirtualSeed?: boolean;
    orderAmount: number;
    mentorBondAmount: number;
    deadlineAt: string;
  }>;
  activeOrders: Array<{
    id: string;
    orderCode: string;
    title: string;
    status: string;
    categoryName: string;
    clientAlias: string;
    clientUsername?: string | null;
    isVirtualSeed?: boolean;
    mentorAlias: string | null;
    mentorUsername?: string | null;
    fulfilledInHouse: boolean;
    orderAmount: number;
    mentorBondAmount: number;
    mentorBondLocked: boolean;
    heartbeat50DoneAt: string | null;
    heartbeat80DoneAt: string | null;
    deadlineAt: string;
  }>;
  overdueHeartbeats: Array<{
    orderId: string;
    orderCode: string;
    title: string;
    missedStage: "50%" | "80%";
    dueAt: string;
    mentorAlias: string;
    mentorBondAmount: number;
    fulfilledInHouse: boolean;
    isVirtualSeed?: boolean;
  }>;
  mentors: Array<{
    userId: string;
    publicCode: string;
    username?: string | null;
    verificationStatus: string;
    tier: string;
    degreeLevel: string;
    verifiedBadgeLabel: string;
    bio: string;
    specialties: string[];
    completedOrdersCount: number;
    reputationScore: number;
    kycDossier?: {
      fullName?: string;
      maskedIdNumber?: string;
      university?: string;
      degreeSerialNo?: string;
      credentialLookupUrl?: string;
      eduEmail?: string;
      verificationVideoUrl?: string;
      livenessCode?: string;
      note?: string;
    } | null;
    documents: Array<{
      id: string;
      docType: string;
      note: string;
      status: string;
      hasFile?: boolean;
      createdAt: string;
    }>;
  }>;
  dlpIncidents: Array<{
    id: string;
    orderCode: string;
    offenderAlias: string;
    matchedRule: string;
    rawBlockedContent: string;
    normalizedSample: string;
    strikeNumber: number;
    isCurrentlyMuted: boolean;
    createdAt: string;
  }>;
  disputes: Array<{
    id: string;
    orderId: string;
    orderCode: string;
    orderTitle: string;
    orderAmount: number;
    mentorBondAmount: number;
    mentorBondLocked: boolean;
    clientAlias: string;
    isVirtualSeed?: boolean;
    mentorAlias: string;
    openedByAlias: string;
    reason: string;
    status: string;
    resolutionNote: string | null;
    clientRefundAmount: number;
    mentorPayoutAmount: number;
    bondSlashed: boolean;
    createdAt: string;
  }>;
  unmatchedPayments: Array<{
    id: string;
    externalTxId: string;
    amount: number;
    rawDescription: string;
    extractedCode: string | null;
    bankCode: string | null;
    paidAt: string;
  }>;
  pendingWithdrawals: Array<{
    id: string;
    userId: string;
    withdrawalCode: string | null;
    userAlias: string;
    userUsername?: string | null;
    amount: number;
    bankCode: string | null;
    bankBin: string | null;
    bankName: string;
    bankAccountNo: string;
    bankAccountHolder: string;
    addInfo: string;
    payoutQrUrl: string | null;
    telegramSent: boolean;
    telegramError: string | null;
    reconciledBalanceBefore: number | null;
    integrityValid: boolean;
    createdAt: string;
  }>;
  mentorsList?: Array<{
    userId: string;
    publicCode: string;
    username: string | null;
    degreeLevel: string;
    tier: string;
    verifiedBadgeLabel: string;
    completedOrdersCount: number;
    avgRating: number;
  }>;
  memberDirectory?: Array<{
    userId: string;
    email?: string;
    publicCode: string;
    username: string | null;
    role: string;
    isVerifiedContributor?: boolean;
    availableBalance: number;
    telegramConnected: boolean;
    createdAt: string;
  }>;
  recentNotifications?: Array<{
    id: string;
    channel: string;
    eventType: string;
    recipient: string;
    subject: string | null;
    bodyPreview: string;
    status: string;
    provider: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
}

type TabKey =
  | "orders"
  | "kyc"
  | "dlp"
  | "disputes"
  | "ledger"
  | "seed_board"
  | "season"
  | "integrations";

function formatContactRuleLabel(rule: string): string {
  const map: Record<string, string> = {
    PHONE: "Số điện thoại",
    EMAIL: "Email cá nhân",
    SOCIAL_HANDLE: "Tài khoản Zalo / Mạng xã hội",
    URL: "Liên kết bên ngoài",
    BANK_ACCOUNT: "Số tài khoản ngân hàng",
    QR_CODE_IMAGE: "Ảnh chứa mã QR liên hệ",
  };
  return map[rule] ?? "Thông tin liên hệ riêng";
}

function formatVerifyStatusLabel(status: string): {
  label: string;
  className: string;
} {
  if (status === "VERIFIED") {
    return {
      label: "Đã duyệt bằng cấp",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (status === "REJECTED") {
    return {
      label: "Bị từ chối",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  return {
    label: "Chờ duyệt",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  };
}

function VirtualSeedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300 bg-fuchsia-100 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-fuchsia-800">
      ĐƠN ẢO
    </span>
  );
}

export function AdminCommandClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("orders");
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [kycTiers, setKycTiers] = useState<Record<string, string>>({});
  const [kycBadges, setKycBadges] = useState<Record<string, string>>({});
  const [matchOrderCodes, setMatchOrderCodes] = useState<Record<string, string>>({});
  const [disputeNotes, setDisputeNotes] = useState<Record<string, string>>({});
  const [splitRefundAmounts, setSplitRefundAmounts] = useState<Record<string, string>>({});
  const [assignMentorByOrder, setAssignMentorByOrder] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Integrations & Notification settings (secrets are write-only, NEVER stored in frontend state from server)
  const [integrationsLoaded, setIntegrationsLoaded] = useState(false);
  const [shopBankCode, setShopBankCode] = useState("MB");
  const [shopAccountNo, setShopAccountNo] = useState("");
  const [shopAccountHolder, setShopAccountHolder] = useState("ASSIGNMART");
  const [payPersonalBaseUrl, setPayPersonalBaseUrl] = useState("");
  const [payPersonalApiKey, setPayPersonalApiKey] = useState("");
  const [payPersonalWebhookSecret, setPayPersonalWebhookSecret] = useState("");
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [telegramBotUsername, setTelegramBotUsername] = useState("");
  const [activatingWebhook, setActivatingWebhook] = useState(false);
  const [resendApiKey, setResendApiKey] = useState("");
  const [emailFrom, setEmailFrom] = useState("");
  const [emailWebhookUrl, setEmailWebhookUrl] = useState("");
  const [hasWebhookSecret, setHasWebhookSecret] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [hasTelegramBotToken, setHasTelegramBotToken] = useState(false);
  const [hasResendApiKey, setHasResendApiKey] = useState(false);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [r2StorageConfigured, setR2StorageConfigured] = useState(false);
  const [r2BucketName, setR2BucketName] = useState("");
  const [gasBridgeScript, setGasBridgeScript] = useState("");
  const [showGasCode, setShowGasCode] = useState(false);
  const [integrationLogs, setIntegrationLogs] = useState<
    NonNullable<AdminOverviewData["recentNotifications"]>
  >([]);
  const [savingInt, setSavingInt] = useState(false);
  const [testingTg, setTestingTg] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
        if (Array.isArray(json.recentNotifications)) {
          setIntegrationLogs(json.recentNotifications);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadIntegrations = useCallback(async () => {
    const res = await fetch("/api/admin/integrations", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (json.payPersonalConfig) {
        setShopBankCode(json.payPersonalConfig.bankCode || "MB");
        setShopAccountNo(json.payPersonalConfig.accountNumber || "");
        setShopAccountHolder(
          json.payPersonalConfig.accountHolder || "ASSIGNMART"
        );
        setPayPersonalBaseUrl(json.payPersonalConfig.baseUrl || "");
        setHasApiKey(Boolean(json.payPersonalConfig.hasApiKey));
        setHasWebhookSecret(Boolean(json.payPersonalConfig.hasWebhookSecret));
        setPayPersonalApiKey("");
        setPayPersonalWebhookSecret("");
      }
      if (json.notificationConfig) {
        setTelegramChatId(json.notificationConfig.telegramWithdrawChatId || "");
        setTelegramBotUsername(json.notificationConfig.telegramBotUsername || "");
        setEmailFrom(json.notificationConfig.emailFrom || "");
        setEmailWebhookUrl(json.notificationConfig.emailWebhookUrl || "");
        setHasTelegramBotToken(Boolean(json.notificationConfig.hasTelegramBotToken));
        setHasResendApiKey(Boolean(json.notificationConfig.hasResendApiKey));
        setTelegramBotToken("");
        setResendApiKey("");
      }
      setGoogleOAuthConfigured(Boolean(json.googleOAuthConfigured));
      setR2StorageConfigured(Boolean(json.r2StorageStatus?.configured));
      setR2BucketName(String(json.r2StorageStatus?.bucket || ""));
      if (json.payPersonalConfig) {
        setHasApiKey(Boolean(json.payPersonalConfig.hasApiKey));
        setHasWebhookSecret(Boolean(json.payPersonalConfig.hasWebhookSecret));
      }
      if (json.notificationConfig) {
        setHasTelegramBotToken(Boolean(json.notificationConfig.hasTelegramBotToken));
        setHasResendApiKey(Boolean(json.notificationConfig.hasResendApiKey));
        setTelegramBotUsername(json.notificationConfig.telegramBotUsername || "");
      }
      // Clear write-only secret inputs from browser state immediately after save
      setPayPersonalWebhookSecret("");
      setPayPersonalApiKey("");
      setTelegramBotToken("");
      setResendApiKey("");
      if (typeof json.gasBridgeScript === "string") {
        setGasBridgeScript(json.gasBridgeScript);
      }
      if (Array.isArray(json.recentNotifications)) {
        setIntegrationLogs(json.recentNotifications);
      }
      setIntegrationsLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "integrations" && !integrationsLoaded) {
      loadIntegrations();
    }
  }, [activeTab, integrationsLoaded, loadIntegrations]);

  function copyText(key: string, val: string) {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleSaveIntegrations(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSavingInt(true);
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payPersonalConfig: {
            bankCode: shopBankCode,
            accountNumber: shopAccountNo,
            accountHolder: shopAccountHolder,
            baseUrl: payPersonalBaseUrl,
            apiKey: payPersonalApiKey,
            webhookSecret: payPersonalWebhookSecret,
          },
          notificationConfig: {
            telegramBotToken,
            telegramWithdrawChatId: telegramChatId,
            resendApiKey,
            emailFrom,
            emailWebhookUrl,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Không thể lưu cấu hình kết nối.",
        });
        return;
      }
      if (json.payPersonalConfig) {
        setHasApiKey(Boolean(json.payPersonalConfig.hasApiKey));
        setHasWebhookSecret(Boolean(json.payPersonalConfig.hasWebhookSecret));
      }
      if (json.notificationConfig) {
        setHasTelegramBotToken(Boolean(json.notificationConfig.hasTelegramBotToken));
        setHasResendApiKey(Boolean(json.notificationConfig.hasResendApiKey));
        setTelegramBotUsername(json.notificationConfig.telegramBotUsername || "");
      }
      // Clear write-only secret inputs from browser state immediately after save
      setPayPersonalWebhookSecret("");
      setPayPersonalApiKey("");
      setTelegramBotToken("");
      setResendApiKey("");
      if (typeof json.gasBridgeScript === "string") {
        setGasBridgeScript(json.gasBridgeScript);
      }
      setFeedback({
        type: "ok",
        text: "Đã lưu cấu hình kết nối thành công!",
      });
    } finally {
      setSavingInt(false);
    }
  }

  function handleDownloadGasScript() {
    if (!gasBridgeScript) return;
    const blob = new Blob([gasBridgeScript], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AssignMart_PayPersonal_GAS.gs";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleActivateTelegramWebhook() {
    setFeedback(null);
    setActivatingWebhook(true);
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register_telegram_webhook" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "err",
          text: json.result?.message || "Không thể kích hoạt Webhook Bot.",
        });
        return;
      }
      if (json.result?.botUsername) {
        setTelegramBotUsername(json.result.botUsername);
      }
      setFeedback({
        type: "ok",
        text:
          json.result?.message ||
          "Đã kích hoạt Bot nhận kết nối tự động cho Khách & Người làm bài!",
      });
    } finally {
      setActivatingWebhook(false);
    }
  }

  async function handleTestTelegram() {
    setFeedback(null);
    setTestingTg(true);
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_telegram",
          telegramBotToken,
          telegramWithdrawChatId: telegramChatId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (Array.isArray(json.recentNotifications)) {
        setIntegrationLogs(json.recentNotifications);
      }
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "err",
          text: json.result?.message || "Gửi thử Telegram chưa thành công.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: json.result?.message || "Đã gửi thử QR lên Telegram!",
      });
    } finally {
      setTestingTg(false);
    }
  }

  async function runAction(
    key: string,
    url: string,
    body: unknown,
    successText: string,
    onSuccess?: (resJson: Record<string, unknown>) => void
  ) {
    setFeedback(null);
    setBusyKey(key);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Thao tác chưa thực hiện được." });
        return;
      }
      setFeedback({ type: "ok", text: successText });
      onSuccess?.(json);
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      await loadOverview();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function runDeleteSeedOrder(orderCode: string) {
    setFeedback(null);
    setBusyKey(`del-seed-${orderCode}`);
    try {
      const res = await fetch(
        `/api/admin/seed-orders?orderCode=${encodeURIComponent(orderCode)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Không thể gỡ đơn ảo.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Đã gỡ đơn ảo #${orderCode} khỏi bảng tin (mọi khoản cọc CTV nếu có đã được hoàn 100%).`,
      });
      await loadOverview();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  if (loading || !data) {
    return (
      <div className="wrap py-12">
        <div className="v4-double-bezel-window flex items-center justify-center gap-2.5 p-12 text-sm font-semibold text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#2447E5]" />
          Đang tải bảng điều khiển quản trị...
        </div>
      </div>
    );
  }

  const pendingMentorsCount = data.mentors.filter(
    (m) => m.verificationStatus === "PENDING"
  ).length;
  const openDisputesCount = data.disputes.filter(
    (d) => d.status === "OPEN"
  ).length;

  const tabs: Array<{ key: TabKey; label: string; badge: number }> = [
    {
      key: "orders",
      label: "Duyệt bài mới & Tự nhận làm",
      badge: data.pendingOrders.length,
    },
    {
      key: "kyc",
      label: "Duyệt bằng cấp",
      badge: pendingMentorsCount,
    },
    {
      key: "dlp",
      label: "Cảnh báo gửi SĐT / Zalo riêng",
      badge: data.dlpIncidents.length,
    },
    {
      key: "disputes",
      label: "Xử lý khiếu nại & Đền bù cọc",
      badge: openDisputesCount + data.overdueHeartbeats.length,
    },
    {
      key: "ledger",
      label: "Duyệt Rút tiền & Khớp chuyển khoản",
      badge:
        data.unmatchedPayments.length + (data.pendingWithdrawals?.length ?? 0),
    },
    {
      key: "seed_board",
      label: "Seed Sảnh đơn",
      badge: 0,
    },
    {
      key: "season",
      label: "Mùa Assignment",
      badge: 0,
    },
    {
      key: "integrations",
      label: "Kết nối & Thông báo",
      badge: 0,
    },
  ];

  const b1 = data.ledgerSummary.clientEscrowHolding;
  const b2 = data.ledgerSummary.mentorBondHolding;
  const b3 = data.ledgerSummary.platformFeeRevenue;
  const b4 = data.ledgerSummary.inHouseRevenue;
  const sumAll = Math.max(1, b1 + b2 + b3 + b4);

  const normalizedQuery = searchQuery.trim().toLowerCase().replace(/^[@#]+/, "");
  const matchesQuery = (values: Array<string | null | undefined>) => {
    if (!normalizedQuery) return true;
    return values.some((v) =>
      (v ?? "").toLowerCase().replace(/^[@#]+/, "").includes(normalizedQuery)
    );
  };

  const filteredPendingOrders = data.pendingOrders.filter((o) =>
    matchesQuery([o.orderCode, o.paymentCode, o.title, o.clientAlias, o.clientUsername])
  );
  const filteredOpenOrders = data.openOrders.filter((o) =>
    matchesQuery([o.orderCode, o.title, o.clientAlias, o.clientUsername])
  );
  const filteredActiveOrders = data.activeOrders.filter((o) =>
    matchesQuery([
      o.orderCode,
      o.title,
      o.clientAlias,
      o.clientUsername,
      o.mentorAlias,
      o.mentorUsername,
    ])
  );
  const filteredMentors = data.mentors.filter((m) =>
    matchesQuery([m.publicCode, m.username, m.degreeLevel, m.verifiedBadgeLabel, ...m.specialties])
  );
  const filteredDlpIncidents = data.dlpIncidents.filter((inc) =>
    matchesQuery([inc.orderCode, inc.offenderAlias, inc.rawBlockedContent])
  );
  const filteredDisputes = data.disputes.filter((d) =>
    matchesQuery([d.orderCode, d.orderTitle, d.clientAlias, d.mentorAlias, d.reason])
  );
  const filteredPendingWithdrawals = (data.pendingWithdrawals ?? []).filter((w) =>
    matchesQuery([
      w.withdrawalCode,
      w.userAlias,
      w.userUsername,
      w.bankAccountNo,
      w.bankAccountHolder,
      w.bankName,
    ])
  );
  const filteredUnmatchedPayments = data.unmatchedPayments.filter((tx) =>
    matchesQuery([tx.externalTxId, tx.rawDescription, tx.extractedCode])
  );

  const quickMatchedMembers = normalizedQuery
    ? (data.memberDirectory ?? [])
        .filter((m) => matchesQuery([m.email, m.username, m.publicCode, m.role]))
        .slice(0, 6)
    : [];
  const quickMatchedOrders = normalizedQuery
    ? [
        ...filteredPendingOrders.map((o) => ({
          orderCode: o.orderCode,
          title: o.title,
          stage: "Chờ duyệt",
          amount: o.orderAmount,
          isVirtualSeed: Boolean(o.isVirtualSeed),
        })),
        ...filteredOpenOrders.map((o) => ({
          orderCode: o.orderCode,
          title: o.title,
          stage: "Đang mở nhận",
          amount: o.orderAmount,
          isVirtualSeed: Boolean(o.isVirtualSeed),
        })),
        ...filteredActiveOrders.map((o) => ({
          orderCode: o.orderCode,
          title: o.title,
          stage: "Đang thực hiện",
          amount: o.orderAmount,
          isVirtualSeed: Boolean(o.isVirtualSeed),
        })),
      ].slice(0, 6)
    : [];
  const quickMatchedWithdrawals = normalizedQuery
    ? filteredPendingWithdrawals.slice(0, 4)
    : [];

  const bondedOrders = filteredActiveOrders.filter(
    (o) => o.mentorBondLocked && !o.fulfilledInHouse && o.mentorBondAmount > 0
  );

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Bảng điều khiển Quản trị" }],
        eyebrow: "Đội ngũ sàn (#M-001)",
        title: "Điều hành sàn",
        accent: "minh bạch & kịp thời.",
        description:
          "Duyệt bài mới, xác minh bằng cấp người làm, theo dõi tiền giữ hộ và xử lý khiếu nại công bằng.",
        actions: (
          <button
            type="button"
            onClick={() => loadOverview()}
            className="v4-btn-outline v4-btn-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới số liệu
          </button>
        ),
        footer: (
          <div className="space-y-4">
            {/* 4-Bucket Vault Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="subpage-card subpage-card-featured">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Tiền khách đang gửi giữ hộ
                  </span>
                  <IconCushion tone="sapphire" size="xs">
                    <Lock className="h-3.5 w-3.5" />
                  </IconCushion>
                </div>
                <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-[#06162D]">
                  {formatVndClient(b1)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Chỉ trả khi khách xác nhận nhận bài
                </div>
              </div>

              <div className="subpage-card subpage-card-featured">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Tiền cọc cam kết của người làm
                  </span>
                  <IconCushion tone="amber" size="xs">
                    <Shield className="h-3.5 w-3.5" />
                  </IconCushion>
                </div>
                <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-amber-800">
                  {formatVndClient(b2)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Hoàn trả 100% khi giao bài đúng hẹn
                </div>
              </div>

              <div className="subpage-card subpage-card-featured">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Phí trung gian sàn thu được
                  </span>
                  <IconCushion tone="emerald" size="xs">
                    <Coins className="h-3.5 w-3.5" />
                  </IconCushion>
                </div>
                <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                  {formatVndClient(b3)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Tổng phí kết nối các đơn đã xong
                </div>
              </div>

              <div className="subpage-card subpage-card-featured">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Thu nhập từ bài tự nhận làm
                  </span>
                  <IconCushion tone="slate" size="xs">
                    <Building2 className="h-3.5 w-3.5" />
                  </IconCushion>
                </div>
                <div className="mt-2 font-mono text-xl font-extrabold tabular-nums text-[#06162D]">
                  {formatVndClient(b4)}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Bài do đội ngũ sàn trực tiếp thực hiện
                </div>
              </div>
            </div>

            {/* Proportional Breakdown Bar */}
            <div className="v4-double-bezel-window p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-[#06162D]">
                  Phân bổ tiền đang giữ &amp; doanh thu
                </span>
                <span className="font-mono font-bold tabular-nums text-[#06162D]">
                  Tổng cộng: {formatVndClient(b1 + b2 + b3 + b4)}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: `${(b1 / sumAll) * 100}%` }}
                  className="bg-[#2447E5] transition-[width] duration-300"
                  title={`Tiền khách gửi giữ hộ: ${formatVndClient(b1)}`}
                />
                <div
                  style={{ width: `${(b2 / sumAll) * 100}%` }}
                  className="bg-amber-400 transition-[width] duration-300"
                  title={`Tiền cọc người làm: ${formatVndClient(b2)}`}
                />
                <div
                  style={{ width: `${(b3 / sumAll) * 100}%` }}
                  className="bg-emerald-500 transition-[width] duration-300"
                  title={`Phí trung gian: ${formatVndClient(b3)}`}
                />
                <div
                  style={{ width: `${(b4 / sumAll) * 100}%` }}
                  className="bg-slate-600 transition-[width] duration-300"
                  title={`Thu nhập tự nhận làm: ${formatVndClient(b4)}`}
                />
              </div>
            </div>
          </div>
        ),
      }}
    >
      {/* Quick Global Search Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm nhanh theo Email, Mã đơn (#UE-...), @username, #K-xxxx / #M-xxxx, Mã rút (WD-...), STK..."
            className="w-full rounded-2xl border border-[#DCE5FA] bg-white py-3 pl-11 pr-10 text-sm text-[#06162D] shadow-2xs placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none sm:text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {normalizedQuery && (
          <div className="rounded-2xl border border-[#BFD0FA] bg-[#F7FAFF] p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#06162D]">
                Kết quả tra cứu nhanh cho &ldquo;{searchQuery.trim()}&rdquo;
              </span>
              <span className="text-[11px] text-slate-500">
                {quickMatchedMembers.length} thành viên · {quickMatchedOrders.length} đơn hàng ·{" "}
                {quickMatchedWithdrawals.length} lệnh rút
              </span>
            </div>

            {quickMatchedMembers.length === 0 &&
            quickMatchedOrders.length === 0 &&
            quickMatchedWithdrawals.length === 0 ? (
              <p className="text-slate-500">
                Không tìm thấy thành viên, đơn hàng hay lệnh rút khớp từ khóa này.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {quickMatchedMembers.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-white p-3 ring-1 ring-[#E2ECFC]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1D4ED8]">
                      <Activity className="h-3.5 w-3.5" />
                      <span>Thành viên ({quickMatchedMembers.length})</span>
                    </div>
                    {quickMatchedMembers.map((m) => (
                      <div
                        key={m.userId}
                        className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold text-[#06162D]">
                            {m.username ? `@${m.username}` : `#${m.publicCode}`}{" "}
                            <span className="font-mono text-[10.5px] font-medium text-slate-500">
                              #{m.publicCode}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {m.email ? `${m.email} · ` : ""}
                            {m.isVerifiedContributor || m.role === "MENTOR"
                              ? "Cộng tác viên"
                              : "Khách hàng"}{" "}
                            · {formatVndClient(m.availableBalance)}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {!m.isVerifiedContributor && (
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() =>
                                runAction(
                                  `grant-ctv-${m.userId}`,
                                  `/api/admin/kyc/${m.userId}`,
                                  {
                                    action: "APPROVE",
                                    tier: "TIER_2_VERIFIED",
                                    verifiedBadgeLabel:
                                      "Cộng tác viên Chính thức",
                                  },
                                  `Đã cấp quyền Cộng tác viên cho ${m.email || `#${m.publicCode}`}.`
                                )
                              }
                              className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Cấp quyền CTV
                            </button>
                          )}
                          <Link
                            href={`/admin/users/${m.userId}/activity`}
                            className="shrink-0 rounded-lg bg-[#EEF2FC] px-2.5 py-1 text-[10.5px] font-bold text-[#1D4ED8] hover:bg-[#DCE5FA]"
                          >
                            Nhật ký →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {quickMatchedOrders.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-white p-3 ring-1 ring-[#E2ECFC]">
                    <div className="text-[11px] font-bold text-[#1D4ED8]">
                      Đơn hàng ({quickMatchedOrders.length})
                    </div>
                    {quickMatchedOrders.map((o) => (
                      <div
                        key={o.orderCode}
                        className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#06162D]">
                            <span className="font-mono">#{o.orderCode}</span>
                            {o.isVirtualSeed && <VirtualSeedBadge />}
                            <span className="truncate">· {o.title}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {o.stage} · {formatVndClient(o.amount)}
                          </div>
                        </div>
                        <Link
                          href={`/workspace/${o.orderCode}`}
                          className="shrink-0 rounded-lg border border-[#DCE5FA] px-2.5 py-1 text-[10.5px] font-bold text-[#06162D] hover:bg-[#F3F7FE]"
                        >
                          Mở phòng →
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {quickMatchedWithdrawals.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-white p-3 ring-1 ring-[#E2ECFC]">
                    <div className="text-[11px] font-bold text-emerald-700">
                      Lệnh rút chờ duyệt ({quickMatchedWithdrawals.length})
                    </div>
                    {quickMatchedWithdrawals.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono font-bold text-[#06162D]">
                            {w.withdrawalCode || w.id.slice(-8)} · {formatVndClient(w.amount)}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-500">
                            {w.userUsername ? `@${w.userUsername} · ` : ""}
                            {w.bankName} {w.bankAccountNo}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab("ledger")}
                          className="shrink-0 cursor-pointer rounded-lg bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          Duyệt rút →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs with Smooth Sliding Indicator */}
      <SlidingTabBar
        items={tabs.map((tab) => ({
          key: tab.key,
          label: tab.label,
          badge: tab.badge,
          badgeTone:
            tab.key === "dlp" || tab.key === "disputes" ? "danger" : "default",
        }))}
        activeKey={activeTab}
        onSelect={setActiveTab}
        ariaLabel="Điều hướng quản trị AssignMart"
      />

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB CONTENT WITH SMOOTH TRANSITION */}
      <div key={activeTab} className="animate-panel-swap">
      {/* TAB 1: ORDERS */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          {/* Pending Orders Queue */}
          <div className="board-frame">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-[#06162D]">
                  Bài đã đóng tiền chờ duyệt ({filteredPendingOrders.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Bạn có thể duyệt đăng lên bảng tin để người làm nhận, tự nhận làm ngay cho đội ngũ sàn, hoặc từ chối để hoàn lại 100% tiền cho khách.
                </p>
              </div>
            </div>

            {filteredPendingOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Hiện không có bài nào chờ duyệt.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPendingOrders.map((o) => (
                  <div
                    key={o.id}
                    className={`space-y-4 p-6 ${o.isVirtualSeed ? "bg-fuchsia-50/35" : ""}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            #{o.orderCode}
                          </span>
                          {o.isVirtualSeed ? (
                            <>
                              <VirtualSeedBadge />
                              <span className="rounded-full bg-fuchsia-50 px-2.5 py-0.5 text-xs font-semibold text-fuchsia-800">
                                Đơn ảo · Không khóa tiền thật
                              </span>
                            </>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                              Đã nhận {formatVndClient(o.escrowLockedAmount)}
                            </span>
                          )}
                          <span className="rounded-full bg-[#F3F7FE] px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            {o.categoryName} •{" "}
                            {ACADEMIC_LEVEL_LABELS[o.academicLevel] ?? o.academicLevel}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
                          {o.title}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Đăng bởi <strong className="text-slate-700">{o.clientAlias}</strong> • Hạn nộp:{" "}
                          {formatDateTimeVi(o.deadlineAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Giá bài</div>
                        <div className="font-mono text-lg font-bold tabular-nums text-[#06162D]">
                          {formatVndClient(o.orderAmount)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                        <div className="font-semibold text-slate-700">
                          Tóm tắt công khai
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-600 break-words [overflow-wrap:anywhere]">
                          {o.publicSummary}
                        </p>
                      </div>
                      <div className="rounded-xl bg-amber-50/70 p-3.5 text-xs">
                        <div className="font-semibold text-amber-900">
                          Yêu cầu chi tiết riêng tư
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-amber-950/90 break-words [overflow-wrap:anywhere]">
                          {o.privateInstructions}
                        </p>
                        {(o.promptFiles?.length ?? 0) > 0 && (
                          <div className="mt-2 border-t border-amber-200/80 pt-2">
                            <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-amber-900">
                              <Paperclip className="h-3 w-3" />
                              <span>Tệp đề bài đính kèm ({o.promptFiles!.length})</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {o.promptFiles!.map((f) => (
                                <a
                                  key={f.id}
                                  href={`/api/orders/${o.orderCode}/files/${f.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-amber-950 hover:bg-amber-100"
                                >
                                  <Download className="h-3 w-3 shrink-0" />
                                  <span className="max-w-[180px] truncate">{f.sanitizedFilename}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() =>
                          runAction(
                            `app-${o.orderCode}`,
                            `/api/admin/orders/${o.orderCode}/approve`,
                            {},
                            `Đã duyệt đăng đơn #${o.orderCode} lên bảng tin tìm người làm.`
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Duyệt đăng lên sàn
                      </button>

                      {!o.isVirtualSeed && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `inhouse-${o.orderCode}`,
                              `/api/admin/orders/${o.orderCode}/claim-inhouse`,
                              {},
                              `Đội ngũ sàn đã tự nhận làm đơn #${o.orderCode}.`
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          Tự nhận làm đơn này
                        </button>
                      )}

                      {!o.isVirtualSeed && (data.mentorsList?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F3F7FE] p-1.5">
                          <select
                            value={
                              assignMentorByOrder[o.orderCode] ??
                              data.mentorsList?.[0]?.userId ??
                              ""
                            }
                            onChange={(e) =>
                              setAssignMentorByOrder((p) => ({
                                ...p,
                                [o.orderCode]: e.target.value,
                              }))
                            }
                            className="rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#06162D]"
                          >
                            {data.mentorsList?.map((m) => (
                              <option key={m.userId} value={m.userId}>
                                #{m.publicCode}
                                {m.username ? ` (@${m.username})` : ""} ·{" "}
                                {m.degreeLevel}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => {
                              const mentorUserId =
                                assignMentorByOrder[o.orderCode] ??
                                data.mentorsList?.[0]?.userId;
                              if (!mentorUserId) return;
                              return runAction(
                                `assign-${o.orderCode}`,
                                `/api/admin/orders/${o.orderCode}/assign-mentor`,
                                { mentorUserId },
                                `Đã giao đơn #${o.orderCode} & báo qua Telegram cho Khách hàng và Người làm bài.`
                              );
                            }}
                            className="v4-btn-solid v4-btn-sm"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Duyệt &amp; Giao cho Người làm bài
                          </button>
                        </div>
                      )}

                      <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                        <input
                          type="text"
                          placeholder="Nhập lý do nếu từ chối..."
                          value={rejectReasons[o.orderCode] ?? ""}
                          onChange={(e) =>
                            setRejectReasons((p) => ({
                              ...p,
                              [o.orderCode]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none sm:w-64 sm:text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `rej-${o.orderCode}`,
                              `/api/admin/orders/${o.orderCode}/reject`,
                              {
                                reason:
                                  rejectReasons[o.orderCode] ||
                                  "Nội dung chưa phù hợp với quy định của sàn.",
                              },
                              `Đã từ chối đơn #${o.orderCode} và hoàn 100% tiền về ví khách.`
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98] disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Từ chối &amp; Hoàn 100% tiền
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Open Orders Ready for In-House Takeover */}
          <div className="board-frame">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-bold text-[#06162D]">
                Bài đang mở trên bảng tin — Chưa có người nhận ({filteredOpenOrders.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Nếu bài đang chờ lâu, đội ngũ sàn có thể nhận làm trực tiếp để kịp hạn cho khách.
              </p>
            </div>
            {filteredOpenOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Không có bài nào đang chờ người nhận.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F3F7FE] text-xs font-semibold text-slate-600">
                        <th className="px-6 py-3">Mã bài</th>
                        <th className="px-6 py-3">Tên bài &amp; khách hàng</th>
                        <th className="px-6 py-3 text-right">Giá bài</th>
                        <th className="px-6 py-3 text-right">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOpenOrders.map((o) => (
                        <tr
                          key={o.id}
                          className={
                            o.isVirtualSeed
                              ? "bg-fuchsia-50/35 hover:bg-fuchsia-50/65"
                              : "hover:bg-[#F3F7FE]/60"
                          }
                        >
                          <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>#{o.orderCode}</span>
                              {o.isVirtualSeed && <VirtualSeedBadge />}
                            </div>
                          </td>
                          <td className="max-w-md px-6 py-3.5">
                            <div className="text-sm font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                              {o.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {o.clientAlias} • {o.categoryName} • Hạn: {formatDateTimeVi(o.deadlineAt)}
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono text-sm font-bold tabular-nums text-[#06162D] whitespace-nowrap">
                            {formatVndClient(o.orderAmount)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {o.isVirtualSeed ? (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => runDeleteSeedOrder(o.orderCode)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-fuchsia-200 bg-white px-3 py-1.5 text-xs font-semibold text-fuchsia-800 hover:bg-fuchsia-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Gỡ đơn ảo
                                </button>
                              ) : (
                                <>
                                  {(data.mentorsList?.length ?? 0) > 0 && (
                                    <div className="inline-flex items-center gap-1.5">
                                      <select
                                        value={
                                          assignMentorByOrder[o.orderCode] ??
                                          data.mentorsList?.[0]?.userId ??
                                          ""
                                        }
                                        onChange={(e) =>
                                          setAssignMentorByOrder((p) => ({
                                            ...p,
                                            [o.orderCode]: e.target.value,
                                          }))
                                        }
                                        className="rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#06162D]"
                                      >
                                        {data.mentorsList?.map((m) => (
                                          <option key={m.userId} value={m.userId}>
                                            #{m.publicCode}
                                            {m.username ? ` (@${m.username})` : ""}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="button"
                                        disabled={busyKey !== null}
                                        onClick={() => {
                                          const mentorUserId =
                                            assignMentorByOrder[o.orderCode] ??
                                            data.mentorsList?.[0]?.userId;
                                          if (!mentorUserId) return;
                                          return runAction(
                                            `open-assign-${o.orderCode}`,
                                            `/api/admin/orders/${o.orderCode}/assign-mentor`,
                                            { mentorUserId },
                                            `Đã giao đơn #${o.orderCode} & báo qua Telegram cho Khách hàng và Người làm bài.`
                                          );
                                        }}
                                        className="v4-btn-outline v4-btn-sm"
                                      >
                                        <UserCheck className="h-3.5 w-3.5" />
                                        Giao Người làm
                                      </button>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      runAction(
                                        `open-inh-${o.orderCode}`,
                                        `/api/admin/orders/${o.orderCode}/claim-inhouse`,
                                        {},
                                        `Đội ngũ sàn đã nhận làm đơn #${o.orderCode}.`
                                      )
                                    }
                                    className="cursor-pointer rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                                  >
                                    Tự nhận làm đơn này
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Stack */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {filteredOpenOrders.map((o) => (
                    <div
                      key={o.id}
                      className={`space-y-2.5 p-4 text-xs ${o.isVirtualSeed ? "bg-fuchsia-50/35" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-700">
                            #{o.orderCode}
                          </span>
                          {o.isVirtualSeed && <VirtualSeedBadge />}
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums text-[#06162D]">
                          {formatVndClient(o.orderAmount)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                        {o.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.clientAlias} • {o.categoryName} • Hạn: {formatDateTimeVi(o.deadlineAt)}
                      </div>
                      {o.isVirtualSeed ? (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => runDeleteSeedOrder(o.orderCode)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-fuchsia-200 bg-white py-2 text-xs font-semibold text-fuchsia-800 hover:bg-fuchsia-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Gỡ đơn ảo
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `open-inh-${o.orderCode}`,
                              `/api/admin/orders/${o.orderCode}/claim-inhouse`,
                              {},
                              `Đội ngũ sàn đã nhận làm đơn #${o.orderCode}.`
                            )
                          }
                          className="w-full cursor-pointer rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] py-2.5 text-xs font-semibold text-white hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                        >
                          Tự nhận làm đơn này
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Active Orders Table */}
          <div className="board-frame">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-bold text-[#06162D]">
                Các bài đang thực hiện &amp; chờ khách xem ({filteredActiveOrders.length})
              </h2>
            </div>
            {filteredActiveOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Hiện không có bài nào đang thực hiện.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F3F7FE] text-xs font-semibold text-slate-600">
                        <th className="px-6 py-3">Mã bài</th>
                        <th className="px-6 py-3">Đề tài</th>
                        <th className="px-6 py-3">Người làm</th>
                        <th className="px-6 py-3">Tiến độ đã báo</th>
                        <th className="px-6 py-3 text-right">Phòng làm việc</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredActiveOrders.map((o) => (
                        <tr
                          key={o.id}
                          className={
                            o.isVirtualSeed
                              ? "bg-fuchsia-50/40 hover:bg-fuchsia-50/70"
                              : "hover:bg-[#F3F7FE]/60"
                          }
                        >
                          <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>#{o.orderCode}</span>
                              {o.isVirtualSeed && <VirtualSeedBadge />}
                            </div>
                          </td>
                          <td className="max-w-sm px-6 py-3.5 font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                            {o.title}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-600">
                            {o.fulfilledInHouse ? (
                              <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-[#2447E5]">
                                Đội ngũ sàn tự làm
                              </span>
                            ) : (
                              <span>
                                {o.mentorAlias}{" "}
                                {o.mentorBondLocked
                                  ? `(đang giữ cọc ${formatVndClient(o.mentorBondAmount)})`
                                  : ""}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-xs font-medium">
                            <span className="text-slate-600">
                              50%:{" "}
                              <strong className={o.heartbeat50DoneAt ? "text-emerald-700" : "text-slate-400"}>
                                {o.heartbeat50DoneAt ? "Xong" : "Chưa"}
                              </strong>{" "}
                              • 80%:{" "}
                              <strong className={o.heartbeat80DoneAt ? "text-emerald-700" : "text-slate-400"}>
                                {o.heartbeat80DoneAt ? "Xong" : "Chưa"}
                              </strong>
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap items-center justify-end gap-2">
                              {o.isVirtualSeed && (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(
                                      `rel-seed-${o.orderCode}`,
                                      "/api/admin/seed-orders",
                                      {
                                        mode: "release_claim",
                                        orderCode: o.orderCode,
                                      },
                                      `Đã hủy nhận đơn ảo #${o.orderCode} và hoàn 100% cọc cam kết về ví Cộng tác viên.`
                                    )
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-fuchsia-300 bg-fuchsia-100 px-3 py-1.5 text-xs font-bold text-fuchsia-900 transition-colors hover:bg-fuchsia-200 disabled:opacity-50"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                                </button>
                              )}
                              <Link
                                href={`/workspace/${o.orderCode}`}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                              >
                                Vào phòng làm việc
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Stack */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {filteredActiveOrders.map((o) => (
                    <div
                      key={o.id}
                      className={`space-y-2 p-4 text-xs ${o.isVirtualSeed ? "bg-fuchsia-50/40" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-700">
                            #{o.orderCode}
                          </span>
                          {o.isVirtualSeed && <VirtualSeedBadge />}
                        </div>
                        <span className="text-slate-500">
                          50%: <strong>{o.heartbeat50DoneAt ? "Xong" : "Chưa"}</strong> • 80%:{" "}
                          <strong>{o.heartbeat80DoneAt ? "Xong" : "Chưa"}</strong>
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                        {o.title}
                      </div>
                      <div className="text-xs text-slate-600">
                        {o.fulfilledInHouse ? (
                          <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-[#2447E5]">
                            Đội ngũ sàn tự làm
                          </span>
                        ) : (
                          `${o.mentorAlias}${
                            o.mentorBondLocked
                              ? ` (cọc ${formatVndClient(o.mentorBondAmount)})`
                              : ""
                          }`
                        )}
                      </div>
                      {o.isVirtualSeed && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `rel-seed-${o.orderCode}`,
                              "/api/admin/seed-orders",
                              {
                                mode: "release_claim",
                                orderCode: o.orderCode,
                              },
                              `Đã hủy nhận đơn ảo #${o.orderCode} và hoàn 100% cọc cam kết về ví Cộng tác viên.`
                            )
                          }
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-fuchsia-300 bg-fuchsia-100 py-2 font-bold text-fuchsia-900 hover:bg-fuchsia-200 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                        </button>
                      )}
                      <Link
                        href={`/workspace/${o.orderCode}`}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Vào phòng làm việc
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CREDENTIAL REVIEW */}
      {activeTab === "kyc" && (
        <div className="board-frame">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#06162D]">
                Hồ sơ bằng cấp &amp; Xác minh người làm ({filteredMentors.length})
              </h2>
              <p className="text-xs text-slate-500">
                Duyệt hồ sơ để người làm đủ điều kiện nhận bài trên sàn và đặt mức cọc cam kết phù hợp.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredMentors.map((m) => {
              const selectedTier = kycTiers[m.userId] ?? m.tier ?? "TIER_2_VERIFIED";
              const statusBadge = formatVerifyStatusLabel(m.verificationStatus);
              return (
                <div key={m.userId} className="space-y-4 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#06162D]">
                          Chuyên gia #{m.publicCode}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                        <span className="rounded-full bg-[#F3F7FE] px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          {TIER_LABELS[m.tier] ?? m.tier}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-700 break-words [overflow-wrap:anywhere]">
                        Học vị: {m.degreeLevel || "Chưa cập nhật"} • Chuyên môn:{" "}
                        {m.specialties.join(", ") || "Chưa nhập"}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-500 break-words [overflow-wrap:anywhere]">
                        {m.bio}
                      </p>
                      {m.kycDossier && (
                        <div className="mt-2 grid grid-cols-1 gap-2 rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3 text-xs sm:grid-cols-2">
                          {m.kycDossier.fullName && (
                            <div>
                              <span className="text-slate-500">Họ tên thật (CCCD):</span>{" "}
                              <strong className="text-[#06162D]">
                                {m.kycDossier.fullName}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.maskedIdNumber && (
                            <div>
                              <span className="text-slate-500">Số CCCD:</span>{" "}
                              <strong className="font-mono text-[#06162D]">
                                {m.kycDossier.maskedIdNumber}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.university && (
                            <div>
                              <span className="text-slate-500">Trường / Đơn vị:</span>{" "}
                              <strong className="text-[#06162D]">
                                {m.kycDossier.university}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.degreeSerialNo && (
                            <div>
                              <span className="text-slate-500">Số hiệu bằng / MSV:</span>{" "}
                              <strong className="font-mono text-[#06162D]">
                                {m.kycDossier.degreeSerialNo}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.livenessCode && (
                            <div className="sm:col-span-2">
                              <span className="text-slate-500">Mã giấy viết tay cần khớp trong ảnh Selfie:</span>{" "}
                              <strong className="rounded bg-amber-100 px-2 py-0.5 font-mono text-amber-950">
                                {m.kycDossier.livenessCode}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.eduEmail && (
                            <div>
                              <span className="text-slate-500">Email .edu:</span>{" "}
                              <strong className="font-mono text-[#1D4ED8]">
                                {m.kycDossier.eduEmail}
                              </strong>
                            </div>
                          )}
                          {m.kycDossier.credentialLookupUrl &&
                            /^https:\/\//i.test(m.kycDossier.credentialLookupUrl) && (
                            <div className="truncate">
                              <span className="text-slate-500">Link tra cứu:</span>{" "}
                              <a
                                href={m.kycDossier.credentialLookupUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-[#1D4ED8] underline"
                              >
                                Mở cổng tra cứu ↗
                              </a>
                            </div>
                          )}
                          {m.kycDossier.verificationVideoUrl &&
                            /^https:\/\//i.test(m.kycDossier.verificationVideoUrl) && (
                            <div className="truncate">
                              <span className="text-slate-500">Video 10s đối chiếu:</span>{" "}
                              <a
                                href={m.kycDossier.verificationVideoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-emerald-700 underline"
                              >
                                Xem video xác thực ↗
                              </a>
                            </div>
                          )}
                        </div>
                      )}
                      {m.documents.length > 0 && (
                        <div className="mt-2 rounded-xl bg-[#F3F7FE] p-3 text-xs text-slate-600 space-y-1.5">
                          <div className="font-semibold text-slate-800">
                            Tệp minh chứng đã tải lên (Chỉ Admin xem kín):
                          </div>
                          {m.documents.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200/70"
                            >
                              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                                <strong className="font-mono text-[11px] text-[#06162D]">
                                  {doc.docType}
                                </strong>
                                : {doc.note}
                              </span>
                              {doc.hasFile && (
                                <a
                                  href={`/api/admin/kyc/files/${doc.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="shrink-0 rounded-md bg-[#EEF2FC] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#DCE5FA]"
                                >
                                  Xem ảnh / Tệp ↗
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="w-full shrink-0 space-y-2.5 sm:w-72">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Xếp hạng &amp; mức đặt cọc cam kết
                        </label>
                        <select
                          value={selectedTier}
                          onChange={(e) =>
                            setKycTiers((p) => ({
                              ...p,
                              [m.userId]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
                        >
                          <option value="TIER_1_NOVICE">Mới tham gia (Đặt cọc 20%)</option>
                          <option value="TIER_2_VERIFIED">
                            Thành viên chính thức (Đặt cọc 15%)
                          </option>
                          <option value="TIER_3_ELITE">
                            Người làm uy tín cao (Đặt cọc 10%)
                          </option>
                        </select>
                      </div>
                      <input
                        type="text"
                        placeholder={
                          m.verifiedBadgeLabel || "Nhãn hiển thị (VD: Thạc sĩ Kinh tế)"
                        }
                        value={kycBadges[m.userId] ?? m.verifiedBadgeLabel ?? ""}
                        onChange={(e) =>
                          setKycBadges((p) => ({
                            ...p,
                            [m.userId]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none sm:text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `kyc-app-${m.userId}`,
                              `/api/admin/kyc/${m.userId}`,
                              {
                                action: "APPROVE",
                                tier: selectedTier,
                                verifiedBadgeLabel:
                                  kycBadges[m.userId] ||
                                  m.verifiedBadgeLabel ||
                                  `Đã xác minh (${m.degreeLevel || "Chuyên gia"})`,
                              },
                              `Đã duyệt hồ sơ bằng cấp cho Chuyên gia #${m.publicCode}.`
                            )
                          }
                          className="flex-1 cursor-pointer rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                        >
                          Duyệt bằng cấp
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `kyc-rej-${m.userId}`,
                              `/api/admin/kyc/${m.userId}`,
                              { action: "REJECT" },
                              `Đã từ chối hồ sơ bằng cấp của Chuyên gia #${m.publicCode}.`
                            )
                          }
                          className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98] disabled:opacity-50"
                        >
                          Từ chối
                        </button>
                      </div>
                      <Link
                        href={`/admin/users/${m.userId}/activity`}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] px-3 py-1.5 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#E5EEFD]"
                      >
                        Xem nhật ký hoạt động →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CONTACT SHARING PREVENTION ALERTS */}
      {activeTab === "dlp" && (
        <div className="board-frame">
          <div className="flex items-center gap-2.5 border-b border-rose-100 bg-rose-50/60 px-6 py-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-700">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#06162D]">
                Cảnh báo gửi số điện thoại / Zalo / giao dịch ngoài sàn ({filteredDlpIncidents.length})
              </h2>
              <p className="text-xs text-slate-600">
                Hệ thống tự động chặn tin nhắn hoặc ảnh QR chứa thông tin liên hệ riêng để bảo vệ tiền của cả hai bên.
              </p>
            </div>
          </div>

          {filteredDlpIncidents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Chưa ghi nhận trường hợp nào gửi thông tin liên hệ riêng ra ngoài sàn.
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F3F7FE] text-xs font-semibold text-slate-600">
                      <th className="px-6 py-3">Thời gian &amp; Bài</th>
                      <th className="px-6 py-3">Người gửi</th>
                      <th className="px-6 py-3">Nội dung bị chặn</th>
                      <th className="px-6 py-3">Mức nhắc nhở</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDlpIncidents.map((inc) => (
                      <tr key={inc.id} className="hover:bg-[#F3F7FE]/60">
                        <td className="px-6 py-3.5 text-xs whitespace-nowrap">
                          <div className="font-mono font-semibold text-slate-800">
                            #{inc.orderCode}
                          </div>
                          <div className="text-slate-500">
                            {formatDateTimeVi(inc.createdAt)}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {inc.offenderAlias}
                        </td>
                        <td className="max-w-md px-6 py-3.5 text-xs">
                          <div className="font-semibold text-rose-700">
                            {formatContactRuleLabel(inc.matchedRule)}
                          </div>
                          <div className="mt-1 rounded-lg bg-rose-50/70 px-2.5 py-1.5 font-mono text-[11px] text-rose-900 break-words [overflow-wrap:anywhere]">
                            {inc.rawBlockedContent}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-xs whitespace-nowrap">
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                            Nhắc lần {inc.strikeNumber}/3
                          </span>
                          {inc.isCurrentlyMuted && (
                            <span className="ml-1.5 rounded-full bg-rose-100 px-2.5 py-1 font-semibold text-rose-800">
                              Đang khóa chat 15 phút
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Stack */}
              <div className="divide-y divide-slate-100 md:hidden">
                {filteredDlpIncidents.map((inc) => (
                  <div key={inc.id} className="space-y-2 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800">
                        #{inc.orderCode} • {inc.offenderAlias}
                      </span>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                        Nhắc lần {inc.strikeNumber}/3
                      </span>
                    </div>
                    <div className="font-semibold text-rose-700">
                      {formatContactRuleLabel(inc.matchedRule)}
                    </div>
                    <div className="rounded-lg bg-rose-50/70 p-2 font-mono text-[11px] text-rose-900 break-words [overflow-wrap:anywhere]">
                      {inc.rawBlockedContent}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDateTimeVi(inc.createdAt)}</span>
                      {inc.isCurrentlyMuted && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                          Đang khóa chat 15 phút
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: DISPUTES & BOND SLASH */}
      {activeTab === "disputes" && (
        <div className="space-y-6">
          <div className="board-frame">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
                <Gavel className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#06162D]">
                  Khiếu nại cần phân xử ({filteredDisputes.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Xem xét lý do của hai bên và quyết định hoàn tiền, trả tiền người làm hoặc chia theo thỏa thuận.
                </p>
              </div>
            </div>

            {filteredDisputes.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Hiện không có khiếu nại nào cần xử lý.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredDisputes.map((d) => (
                  <div key={d.id} className="space-y-4 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-700">
                            #{d.orderCode}
                          </span>
                          {d.isVirtualSeed && <VirtualSeedBadge />}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              d.status === "OPEN"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {d.status === "OPEN" ? "Đang chờ xử lý" : "Đã giải quyết xong"}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#06162D] break-words [overflow-wrap:anywhere]">
                          {d.orderTitle}
                        </h3>
                        <div className="text-xs text-slate-500">
                          {d.clientAlias} ↔ {d.mentorAlias} • Người mở: {d.openedByAlias} • Tiền đơn:{" "}
                          <strong className="text-slate-800">{formatVndClient(d.orderAmount)}</strong> • Cọc người làm:{" "}
                          <strong className="text-amber-800">{formatVndClient(d.mentorBondAmount)}</strong>
                        </div>
                        <div className="mt-2 rounded-xl bg-rose-50/70 p-3 text-xs text-rose-900 break-words [overflow-wrap:anywhere]">
                          <strong>Lý do khiếu nại:</strong> {d.reason}
                        </div>
                        {d.resolutionNote && (
                          <div className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900 break-words [overflow-wrap:anywhere]">
                            <strong>Kết quả đã xử lý:</strong> {d.resolutionNote} (Hoàn khách:{" "}
                            {formatVndClient(d.clientRefundAmount)} • Trả người làm:{" "}
                            {formatVndClient(d.mentorPayoutAmount)})
                          </div>
                        )}
                      </div>

                      {d.status === "OPEN" && (
                        <div className="w-full shrink-0 space-y-2.5 sm:w-80">
                          <input
                            type="text"
                            placeholder="Ghi chú quyết định phân xử..."
                            value={disputeNotes[d.id] ?? ""}
                            onChange={(e) =>
                              setDisputeNotes((p) => ({
                                ...p,
                                [d.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none sm:text-xs"
                          />
                          <div className="grid grid-cols-1 gap-2">
                            {d.isVirtualSeed ? (
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() =>
                                  runAction(
                                    `disp-rel-seed-${d.id}`,
                                    "/api/admin/seed-orders",
                                    {
                                      mode: "release_claim",
                                      orderCode: d.orderCode,
                                      note:
                                        disputeNotes[d.id] ||
                                        "Đóng đơn ảo và hoàn trả 100% cọc cam kết về ví Cộng tác viên.",
                                    },
                                    `Đã đóng khiếu nại đơn ảo #${d.orderCode} và hoàn 100% cọc cam kết về ví CTV.`
                                  )
                                }
                                className="cursor-pointer rounded-xl border border-fuchsia-300 bg-fuchsia-100 px-3 py-2 text-xs font-bold text-fuchsia-900 transition-colors hover:bg-fuchsia-200 active:scale-[0.98]"
                              >
                                Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(
                                      `disp-ref-slash-${d.id}`,
                                      `/api/admin/disputes/${d.id}/resolve`,
                                      {
                                        resolution: "REFUND_CLIENT",
                                        slashBond: true,
                                        resolutionNote:
                                          disputeNotes[d.id] ||
                                          "Hoàn 100% tiền cho khách và thu cọc người làm để đền bù.",
                                      },
                                      `Đã hoàn 100% tiền cho khách và thu cọc người làm cho đơn #${d.orderCode}.`
                                    )
                                  }
                                  className="cursor-pointer rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 active:scale-[0.98]"
                                >
                                  Hoàn 100% khách + Thu cọc đền bù (50/50)
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(
                                      `disp-ref-noslash-${d.id}`,
                                      `/api/admin/disputes/${d.id}/resolve`,
                                      {
                                        resolution: "REFUND_CLIENT",
                                        slashBond: false,
                                        resolutionNote:
                                          disputeNotes[d.id] ||
                                          "Hủy đơn và hoàn 100% tiền cho khách, trả lại cọc cho người làm.",
                                      },
                                      `Đã hoàn 100% tiền cho khách và trả lại cọc cho người làm (#${d.orderCode}).`
                                    )
                                  }
                                  className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98]"
                                >
                                  Hoàn 100% khách (Trả lại cọc)
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(
                                      `disp-pay-${d.id}`,
                                      `/api/admin/disputes/${d.id}/resolve`,
                                      {
                                        resolution: "PAY_MENTOR",
                                        resolutionNote:
                                          disputeNotes[d.id] ||
                                          "Bài làm đạt yêu cầu — trả tiền công và hoàn cọc cho người làm.",
                                      },
                                      `Đã hoàn tất trả tiền & mở khóa cọc cho người làm đơn #${d.orderCode}.`
                                    )
                                  }
                                  className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98]"
                                >
                                  Trả tiền cho người làm &amp; hoàn cọc
                                </button>
                                <div className="flex gap-2">
                                  <input
                                    type="number"
                                    min={0}
                                    max={d.orderAmount}
                                    placeholder={`Hoàn khách (mặc định ${Math.floor(d.orderAmount / 2)})`}
                                    value={splitRefundAmounts[d.id] ?? ""}
                                    onChange={(e) =>
                                      setSplitRefundAmounts((p) => ({
                                        ...p,
                                        [d.id]: e.target.value,
                                      }))
                                    }
                                    title="Số tiền hoàn lại cho khách (đồng)"
                                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none sm:text-xs"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() => {
                                      const raw = splitRefundAmounts[d.id];
                                      const customAmt =
                                        raw !== undefined && raw.trim() !== ""
                                          ? Number(raw)
                                          : undefined;
                                      return runAction(
                                        `disp-split-${d.id}`,
                                        `/api/admin/disputes/${d.id}/resolve`,
                                        {
                                          resolution: "SPLIT",
                                          clientRefundAmount: customAmt,
                                          resolutionNote:
                                            disputeNotes[d.id] ||
                                            "Hòa giải chia tỷ lệ hợp lý cho cả hai bên.",
                                        },
                                        `Đã chia tiền đơn #${d.orderCode} theo quyết định hòa giải.`
                                      );
                                    }}
                                    className="shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-[#F3F7FE] px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 active:scale-[0.98]"
                                  >
                                    Chia tỷ lệ
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Overdue Milestones & Bond Controls */}
          <div className="board-frame">
            <div className="border-b border-amber-100 bg-amber-50/70 px-6 py-4">
              <h2 className="text-base font-bold text-amber-950">
                Cảnh báo trễ mốc tiến độ ({data.overdueHeartbeats.length}) &amp; Đơn đang giữ cọc cam kết
              </h2>
              <p className="mt-0.5 text-xs text-amber-800">
                Nếu người làm bỏ dở hoặc trễ hạn cập nhật tiến độ, bạn có thể thu cọc để đền bù 50% cho khách và mở lại tìm người khác.
              </p>
            </div>

            {data.overdueHeartbeats.length > 0 && (
              <div className="divide-y divide-rose-100 border-b border-amber-100 bg-rose-50/50">
                {data.overdueHeartbeats.map((hb) => (
                  <div
                    key={`${hb.orderId}-${hb.missedStage}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Trễ báo tiến độ mốc {hb.missedStage}
                      </span>{" "}
                      {hb.isVirtualSeed && (
                        <>
                          <VirtualSeedBadge />{" "}
                        </>
                      )}
                      <strong className="ml-1 font-mono text-[#06162D]">#{hb.orderCode}</strong> —{" "}
                      <span className="font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                        {hb.title}
                      </span>
                      <div className="mt-1 text-xs text-rose-800">
                        {hb.mentorAlias} • Hạn cập nhật: {formatDateTimeVi(hb.dueAt)} • Cọc đang giữ:{" "}
                        {formatVndClient(hb.mentorBondAmount)}
                      </div>
                    </div>
                    {hb.isVirtualSeed ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() =>
                          runAction(
                            `hb-rel-seed-${hb.orderId}`,
                            "/api/admin/seed-orders",
                            {
                              mode: "release_claim",
                              orderCode: hb.orderCode,
                            },
                            `Đã hủy nhận đơn ảo #${hb.orderCode} và hoàn 100% cọc cam kết về ví CTV.`
                          )
                        }
                        className="shrink-0 cursor-pointer rounded-xl border border-fuchsia-300 bg-fuchsia-100 px-3.5 py-2 text-xs font-bold text-fuchsia-900 transition-colors hover:bg-fuchsia-200 active:scale-[0.98]"
                      >
                        Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                      </button>
                    ) : (
                      !hb.fulfilledInHouse && hb.mentorBondAmount > 0 && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `hb-rescue-${hb.orderId}`,
                              `/api/admin/disputes/slash-order/resolve`,
                              {
                                action: "SLASH_BOND",
                                orderId: hb.orderId,
                                clientCompensationBps: 5000,
                                refundClientOrder: false,
                              },
                              `Đã thu cọc đền bù 50/50 & mở lại đơn #${hb.orderCode} để người khác nhận làm tiếp.`
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 active:scale-[0.98]"
                        >
                          Thu cọc 50/50 &amp; Mở lại tìm người khác
                        </button>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}

            {bondedOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Hiện không có đơn nào đang giữ tiền cọc của người làm cần xử lý.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F3F7FE] text-xs font-semibold text-slate-600">
                        <th className="px-6 py-3">Mã bài</th>
                        <th className="px-6 py-3">Đề tài &amp; tiền cọc đang giữ</th>
                        <th className="px-6 py-3 text-right">Xử lý tiền cọc cam kết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bondedOrders.map((o) => (
                        <tr
                          key={o.id}
                          className={
                            o.isVirtualSeed
                              ? "bg-fuchsia-50/40 hover:bg-fuchsia-50/70"
                              : "hover:bg-[#F3F7FE]/60"
                          }
                        >
                          <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>#{o.orderCode}</span>
                              {o.isVirtualSeed && <VirtualSeedBadge />}
                            </div>
                          </td>
                          <td className="max-w-md px-6 py-3.5">
                            <div className="font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                              {o.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {o.mentorAlias} • Tiền cọc đang giữ: {formatVndClient(o.mentorBondAmount)}
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {o.isVirtualSeed ? (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    runAction(
                                      `bond-rel-seed-${o.orderCode}`,
                                      "/api/admin/seed-orders",
                                      {
                                        mode: "release_claim",
                                        orderCode: o.orderCode,
                                      },
                                      `Đã hủy đơn ảo #${o.orderCode} và hoàn 100% cọc cam kết về ví CTV.`
                                    )
                                  }
                                  className="cursor-pointer rounded-xl border border-fuchsia-300 bg-fuchsia-100 px-3 py-1.5 text-xs font-bold text-fuchsia-900 transition-colors hover:bg-fuchsia-200 active:scale-[0.98]"
                                >
                                  Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      runAction(
                                        `rescue-${o.id}`,
                                        `/api/admin/disputes/slash-order/resolve`,
                                        {
                                          action: "SLASH_BOND",
                                          orderId: o.id,
                                          clientCompensationBps: 5000,
                                          refundClientOrder: false,
                                        },
                                        `Đã thu cọc 50/50 đơn #${o.orderCode} và mở lại lên bảng tin để người khác nhận làm tiếp.`
                                      )
                                    }
                                    className="cursor-pointer rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 active:scale-[0.98]"
                                  >
                                    Thu cọc 50/50 &amp; Mở lại tìm người khác
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      runAction(
                                        `slash-${o.id}`,
                                        `/api/admin/disputes/slash-order/resolve`,
                                        {
                                          action: "SLASH_BOND",
                                          orderId: o.id,
                                          clientCompensationBps: 5000,
                                          refundClientOrder: true,
                                        },
                                        `Đã thu cọc đền bù đơn #${o.orderCode} (50% gửi khách / 50% quỹ sàn) và hoàn 100% tiền gốc đơn cho khách.`
                                      )
                                    }
                                    className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98]"
                                  >
                                    Thu cọc đền bù 50/50 &amp; Hoàn 100% tiền khách
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Stack */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {bondedOrders.map((o) => (
                    <div
                      key={o.id}
                      className={`space-y-2.5 p-4 text-xs ${o.isVirtualSeed ? "bg-fuchsia-50/40" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-700">
                            #{o.orderCode}
                          </span>
                          {o.isVirtualSeed && <VirtualSeedBadge />}
                        </div>
                        <span className="font-mono font-bold text-amber-800">
                          Cọc: {formatVndClient(o.mentorBondAmount)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#06162D] break-words [overflow-wrap:anywhere]">
                        {o.title}
                      </div>
                      <div className="text-slate-500">{o.mentorAlias}</div>
                      <div className="flex flex-col gap-2">
                        {o.isVirtualSeed ? (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              runAction(
                                `bond-rel-seed-${o.orderCode}`,
                                "/api/admin/seed-orders",
                                {
                                  mode: "release_claim",
                                  orderCode: o.orderCode,
                                },
                                `Đã hủy đơn ảo #${o.orderCode} và hoàn 100% cọc cam kết về ví CTV.`
                              )
                            }
                            className="w-full cursor-pointer rounded-xl border border-fuchsia-300 bg-fuchsia-100 py-2 font-bold text-fuchsia-900"
                          >
                            Hủy đơn ảo &amp; Hoàn 100% cọc CTV
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() =>
                                runAction(
                                  `rescue-${o.id}`,
                                  `/api/admin/disputes/slash-order/resolve`,
                                  {
                                    action: "SLASH_BOND",
                                    orderId: o.id,
                                    clientCompensationBps: 5000,
                                    refundClientOrder: false,
                                  },
                                  `Đã thu cọc 50/50 đơn #${o.orderCode} và mở lại lên bảng tin.`
                                )
                              }
                              className="w-full cursor-pointer rounded-xl border border-amber-200 bg-amber-50 py-2 font-semibold text-amber-900"
                            >
                              Thu cọc 50/50 &amp; Mở lại tìm người khác
                            </button>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() =>
                                runAction(
                                  `slash-${o.id}`,
                                  `/api/admin/disputes/slash-order/resolve`,
                                  {
                                    action: "SLASH_BOND",
                                    orderId: o.id,
                                    clientCompensationBps: 5000,
                                    refundClientOrder: true,
                                  },
                                  `Đã thu cọc đền bù đơn #${o.orderCode} và hoàn 100% tiền gốc đơn cho khách.`
                                )
                              }
                              className="w-full cursor-pointer rounded-xl border border-rose-200 bg-rose-50 py-2 font-semibold text-rose-700"
                            >
                              Thu cọc đền bù 50/50 &amp; Hoàn 100% tiền khách
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: MONEY BREAKDOWN, WITHDRAWALS & MANUAL BANK MATCHING */}
      {activeTab === "ledger" && (
        <div className="space-y-6">
          <div className="v4-double-bezel-window">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#2447E5]">
                <Landmark className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#06162D]">
                Tổng hợp các khoản tiền đang quản lý trên hệ thống
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl bg-[#F3F7FE] p-4">
                <div className="text-xs font-medium text-slate-500">
                  Số dư ví khả dụng của khách hàng
                </div>
                <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#06162D]">
                  {formatVndClient(data.ledgerSummary.clientAvailableBalance)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F3F7FE] p-4">
                <div className="text-xs font-medium text-slate-500">
                  Tiền người làm có thể rút về ngân hàng
                </div>
                <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#06162D]">
                  {formatVndClient(data.ledgerSummary.mentorPayableAvailable)}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-4">
                <div className="text-xs font-medium text-emerald-800">
                  Quỹ dự phòng sự cố &amp; tổng thu ròng của sàn
                </div>
                <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-emerald-700">
                  {formatVndClient(data.ledgerSummary.incidentFundRevenue)} /{" "}
                  {formatVndClient(data.ledgerSummary.totalNetRevenue)}
                </div>
              </div>
            </div>
          </div>

          {/* Pending Mentor Withdrawals */}
          <div className="board-frame">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#06162D]">
                  Yêu cầu rút tiền chờ duyệt ({filteredPendingWithdrawals.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Kiểm tra thông tin ngân hàng và xác nhận sau khi đã chuyển khoản cho người làm.
                </p>
              </div>
            </div>
            {filteredPendingWithdrawals.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Không có yêu cầu rút tiền nào đang chờ duyệt.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPendingWithdrawals.map((w) => {
                  const qrSrc =
                    w.payoutQrUrl ||
                    `/api/payments/qr?mode=payout&requestId=${encodeURIComponent(w.id)}`;
                  return (
                    <div
                      key={w.id}
                      className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center"
                    >
                      {/* Scannable Payout VietQR */}
                      <div className="mx-auto flex flex-col items-center rounded-2xl border border-[#DCE5FA] bg-[#F3F7FE] p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrSrc}
                          alt={`VietQR giải ngân ${w.withdrawalCode || w.id}`}
                          className="h-36 w-36 rounded-xl bg-white object-contain p-1"
                        />
                        <span className="mt-1.5 text-[10.5px] font-semibold text-slate-600">
                          Quét bằng app Ngân hàng để trả tiền
                        </span>
                      </div>

                      {/* Details + Anti-Cheat + Copy */}
                      <div className="min-w-0 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-extrabold text-[#06162D]">
                            {w.withdrawalCode || w.id.slice(-10).toUpperCase()}
                          </span>
                          <span className="font-semibold text-slate-700">
                            {w.userAlias}
                          </span>
                          <Link
                            href={`/admin/users/${w.userId}/activity`}
                            className="rounded-full bg-[#F3F7FE] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D4ED8] hover:underline"
                          >
                            Xem nhật ký hoạt động →
                          </Link>
                          {w.integrityValid ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                              ✓ Chống gian lận: Hợp lệ
                            </span>
                          ) : (
                            <span className="rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-bold text-rose-800">
                              ⚠ Cảnh báo: Sai lệch dữ liệu STK/Số tiền!
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              w.telegramSent
                                ? "bg-[#EEF2FC] text-[#1D4ED8]"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {w.telegramSent
                              ? "✓ Đã báo Telegram"
                              : "Chưa gửi Telegram"}
                          </span>
                        </div>

                        <div className="font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                          {formatVndClient(w.amount)}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-xl bg-[#F3F7FE] px-3 py-1.5 font-semibold text-[#06162D]">
                            {w.bankName} ({w.bankCode || "Ngân hàng nội địa"}) · STK{" "}
                            <strong className="font-mono">{w.bankAccountNo}</strong>{" "}
                            — {w.bankAccountHolder}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(`stk-${w.id}`, w.bankAccountNo)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedKey === `stk-${w.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" /> Đã chép STK
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Chép STK
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(`memo-${w.id}`, w.addInfo)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedKey === `memo-${w.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" /> Đã chép nội dung
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Chép: {w.addInfo}
                              </>
                            )}
                          </button>
                        </div>

                        <div className="text-[11px] text-slate-500">
                          Tạo lúc {formatDateTimeVi(w.createdAt)}
                          {w.reconciledBalanceBefore !== null
                            ? ` • Số dư khớp sổ cái trước rút: ${formatVndClient(w.reconciledBalanceBefore)}`
                            : ""}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          disabled={busyKey !== null || !w.integrityValid}
                          onClick={() =>
                            runAction(
                              `wd-app-${w.id}`,
                              `/api/admin/withdrawals/${w.id}`,
                              { action: "APPROVE" },
                              `Đã xác nhận chuyển ${formatVndClient(w.amount)} cho ${w.userAlias}.`
                            )
                          }
                          className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Duyệt đã chuyển khoản
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `wd-rej-${w.id}`,
                              `/api/admin/withdrawals/${w.id}`,
                              {
                                action: "REJECT",
                                note: "Thông tin tài khoản ngân hàng chưa hợp lệ — hoàn về ví khả dụng.",
                              },
                              `Đã từ chối yêu cầu rút và hoàn ${formatVndClient(w.amount)} về ví.`
                            )
                          }
                          className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 active:scale-[0.98]"
                        >
                          Từ chối &amp; Hoàn ví
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Unmatched Bank Transfers */}
          <div className="board-frame">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#06162D]">
                  Chuyển khoản lệch mã / thiếu mã chờ gán thủ công ({filteredUnmatchedPayments.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Khách chuyển khoản ghi sai/thiếu mã sẽ hiển thị tại đây. Nhập mã đơn (UE-...) để gán vào đơn, hoặc nhập #K-xxxx / @username / email để cộng thẳng vào ví thành viên, hoặc bấm Bỏ qua nếu là tin rác.
                </p>
              </div>
            </div>
            {filteredUnmatchedPayments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Mọi giao dịch chuyển khoản ngân hàng đều đã được tự động khớp mã thành công.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-[#F3F7FE] text-xs font-semibold text-slate-600">
                        <th className="px-6 py-3">Mã giao dịch</th>
                        <th className="px-6 py-3">Nội dung chuyển khoản gốc</th>
                        <th className="px-6 py-3 text-right">Số tiền</th>
                        <th className="px-6 py-3 text-right">Khớp vào đơn / Cộng ví</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUnmatchedPayments.map((tx) => (
                        <tr key={tx.id} className="hover:bg-[#F3F7FE]/60">
                          <td className="px-6 py-3.5 text-xs">
                            <div className="font-mono font-semibold text-slate-800">
                              {tx.externalTxId}
                            </div>
                            <div className="text-slate-500">
                              {formatDateTimeVi(tx.paidAt)}
                            </div>
                          </td>
                          <td className="max-w-md px-6 py-3.5 font-mono text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                            {tx.rawDescription}
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono text-sm font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                            {formatVndClient(tx.amount)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-2">
                              <input
                                type="text"
                                placeholder="UE-... / #K-xxxx / email"
                                value={matchOrderCodes[tx.id] ?? ""}
                                onChange={(e) =>
                                  setMatchOrderCodes((p) => ({
                                    ...p,
                                    [tx.id]: e.target.value,
                                  }))
                                }
                                className="w-48 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={
                                  busyKey !== null ||
                                  !(matchOrderCodes[tx.id] ?? "").trim()
                                }
                                onClick={() =>
                                  runAction(
                                    `match-${tx.id}`,
                                    "/api/admin/payments/match",
                                    {
                                      transactionId: tx.id,
                                      targetCode: matchOrderCodes[tx.id],
                                      orderCode: matchOrderCodes[tx.id],
                                    },
                                    `Đã đối soát giao dịch ${tx.externalTxId} (${formatVndClient(tx.amount)}) cho ${matchOrderCodes[tx.id]}.`,
                                    (resJson) => {
                                      const matched = resJson.matched as
                                        | { mode?: string; publicCode?: string; orderCode?: string; creditedAmount?: number }
                                        | undefined;
                                      if (matched?.mode === "WALLET_TOPUP" && matched.publicCode) {
                                        setFeedback({
                                          type: "ok",
                                          text: `Đã cộng ${formatVndClient(matched.creditedAmount ?? tx.amount)} vào ví thành viên #${matched.publicCode}!`,
                                        });
                                      }
                                    }
                                  )
                                }
                                className="cursor-pointer rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                              >
                                Khớp đơn / Ví
                              </button>
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() =>
                                  runAction(
                                    `ignore-${tx.id}`,
                                    "/api/admin/payments/match",
                                    {
                                      transactionId: tx.id,
                                      action: "IGNORE",
                                    },
                                    `Đã ẩn bỏ qua giao dịch ${tx.externalTxId}.`
                                  )
                                }
                                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                              >
                                Bỏ qua
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Stack */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {filteredUnmatchedPayments.map((tx) => (
                    <div key={tx.id} className="space-y-2.5 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-800">
                          {tx.externalTxId}
                        </span>
                        <span className="font-mono text-sm font-bold tabular-nums text-emerald-700">
                          {formatVndClient(tx.amount)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#F3F7FE] p-2.5 font-mono text-[11px] text-slate-700 break-words [overflow-wrap:anywhere]">
                        {tx.rawDescription}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          placeholder="UE-... / #K-xxxx / email"
                          value={matchOrderCodes[tx.id] ?? ""}
                          onChange={(e) =>
                            setMatchOrderCodes((p) => ({
                              ...p,
                              [tx.id]: e.target.value,
                            }))
                          }
                          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={
                            busyKey !== null ||
                            !(matchOrderCodes[tx.id] ?? "").trim()
                          }
                          onClick={() =>
                            runAction(
                              `match-${tx.id}`,
                              "/api/admin/payments/match",
                              {
                                transactionId: tx.id,
                                targetCode: matchOrderCodes[tx.id],
                                orderCode: matchOrderCodes[tx.id],
                              },
                              `Đã đối soát giao dịch ${tx.externalTxId} cho ${matchOrderCodes[tx.id]}.`,
                              (resJson) => {
                                const matched = resJson.matched as
                                  | { mode?: string; publicCode?: string; creditedAmount?: number }
                                  | undefined;
                                if (matched?.mode === "WALLET_TOPUP" && matched.publicCode) {
                                  setFeedback({
                                    type: "ok",
                                    text: `Đã cộng ${formatVndClient(matched.creditedAmount ?? tx.amount)} vào ví thành viên #${matched.publicCode}!`,
                                  });
                                }
                              }
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-xl bg-[#2447E5] px-4 py-2 font-semibold text-white disabled:opacity-50"
                        >
                          Khớp đơn / Ví
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            runAction(
                              `ignore-${tx.id}`,
                              "/api/admin/payments/match",
                              {
                                transactionId: tx.id,
                                action: "IGNORE",
                              },
                              `Đã ẩn bỏ qua giao dịch ${tx.externalTxId}.`
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                          Bỏ qua
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: ASSIGNMENT SEASON CALCULATOR */}
      {activeTab === "season" && <SeasonCalculatorPanel />}

      {/* TAB 7: INTEGRATIONS & NOTIFICATIONS */}
      {activeTab === "integrations" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveIntegrations}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            {/* Shop Bank & Google Apps Script Bridge */}
            <div className="v4-double-bezel-window space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
                <Settings2 className="h-4 w-4 text-[#1D4ED8]" />
                <span>Tài khoản ngân hàng sàn &amp; Cầu nối Google Apps Script</span>
              </div>

              <NapasBankPicker
                id="admin-shop-bank"
                value={shopBankCode}
                onChange={setShopBankCode}
                label="Ngân hàng nhận tiền giữ hộ của sàn"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#06162D]">
                    Số tài khoản sàn
                  </label>
                  <input
                    type="text"
                    value={shopAccountNo}
                    onChange={(e) => setShopAccountNo(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#06162D]">
                    Tên chủ tài khoản sàn
                  </label>
                  <input
                    type="text"
                    value={shopAccountHolder}
                    onChange={(e) =>
                      setShopAccountHolder(e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-xs font-bold uppercase"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl bg-[#F3F7FE] p-4 text-xs">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block font-bold text-[#06162D]">
                      Mã bảo mật nhận báo tiền tự động
                    </label>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        hasWebhookSecret
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {hasWebhookSecret
                        ? "✓ Đã lưu kín trên máy chủ"
                        : "Đang dùng từ biến môi trường Vercel"}
                    </span>
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={payPersonalWebhookSecret}
                    onChange={(e) => setPayPersonalWebhookSecret(e.target.value)}
                    placeholder="Để trống nếu giữ nguyên khóa hiện tại"
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                  <span className="truncate font-mono text-[11px] text-slate-700">
                    Đường dẫn nhận báo tiền tự động: <strong>/api/webhooks/payment</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        "wh-url",
                        typeof window !== "undefined"
                          ? `${window.location.origin}/api/webhooks/payment`
                          : "/api/webhooks/payment"
                      )
                    }
                    className="shrink-0 cursor-pointer font-semibold text-[#1D4ED8] hover:underline"
                  >
                    {copiedKey === "wh-url" ? "Đã chép!" : "Chép URL"}
                  </button>
                </div>
              </div>

              {/* Primary Google Apps Script Bridge Card */}
              <div className="space-y-3 rounded-2xl border border-[#1D4ED8]/25 bg-[#EEF2FC]/60 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-[#06162D]">
                    Cầu nối tự động Google Apps Script
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                    ✓ Không cần server ngoài
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!gasBridgeScript}
                    onClick={() => copyText("gas-script", gasBridgeScript)}
                    className="v4-btn-solid v4-btn-sm disabled:opacity-50"
                  >
                    {copiedKey === "gas-script" ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Đã sao chép mã Apps Script!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Sao chép mã Google Apps Script
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!gasBridgeScript}
                    onClick={handleDownloadGasScript}
                    className="v4-btn-outline v4-btn-sm disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Tải file .gs
                  </button>

                  <button
                    type="button"
                    disabled={!gasBridgeScript}
                    onClick={() => setShowGasCode((p) => !p)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DCE5FA] bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Code2 className="h-3.5 w-3.5" />{" "}
                    {showGasCode ? "Ẩn mã nguồn" : "Xem mã nguồn (.gs)"}
                  </button>
                </div>

                <ol className="space-y-1.5 rounded-xl bg-white p-3.5 text-[11.5px] leading-relaxed text-slate-700">
                  <li>
                    <strong>(1)</strong> Bấm <strong>Lưu cấu hình</strong> nếu vừa đổi STK/Secret → bấm nút <strong>Sao chép mã Google Apps Script</strong> ở trên.
                  </li>
                  <li>
                    <strong>(2)</strong> Mở{" "}
                    <a
                      href="https://script.google.com"
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-[#1D4ED8] underline"
                    >
                      script.google.com
                    </a>{" "}
                    → dán mã vào <code className="font-mono">Code.gs</code> và thay dòng{" "}
                    <code className="font-mono">WEBHOOK_SECRET</code> ở đầu file bằng khóa bảo mật của bạn.
                  </li>
                  <li>
                    <strong>(3)</strong> Chọn hàm <code className="font-mono font-bold">installOneMinuteTrigger</code> rồi bấm <strong>Run</strong>.
                  </li>
                  <li>
                    <strong>(4)</strong> Bấm <strong>Deploy → Web app</strong> (Anyone) và dán link <code className="font-mono">/exec</code> vào mục cấu hình dự phòng bên phải nếu cần.
                  </li>
                </ol>

                {showGasCode && gasBridgeScript && (
                  <pre className="max-h-72 overflow-auto rounded-xl border border-[#DCE5FA] bg-[#06162D] p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                    <code>{gasBridgeScript}</code>
                  </pre>
                )}
              </div>

              {/* Legacy Optional Self-Hosted Gateway */}
              <details className="rounded-xl border border-[#DCE5FA] bg-white p-3.5 text-xs">
                <summary className="cursor-pointer font-bold text-slate-700">
                  Cổng thanh toán riêng (tùy chọn)
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-600">
                      Pay-Personal Base URL
                    </label>
                    <input
                      type="url"
                      value={payPersonalBaseUrl}
                      onChange={(e) => setPayPersonalBaseUrl(e.target.value)}
                      placeholder="https://pay.assignmart.forum"
                      className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600">
                      Pay-Personal API Key {hasApiKey ? "(✓ Đã lưu kín)" : ""}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={payPersonalApiKey}
                      onChange={(e) => setPayPersonalApiKey(e.target.value)}
                      placeholder="Chỉ nhập khi muốn đặt mới / thay đổi..."
                      className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </details>
            </div>

            {/* Telegram, Email & Google OAuth */}
            <div className="v4-double-bezel-window space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
                <Send className="h-4 w-4 text-[#1D4ED8]" />
                <span>Telegram Bot Thông Báo &amp; Đăng Nhập Google</span>
              </div>

              <div className="space-y-3 rounded-xl bg-[#F3F7FE] p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#06162D]">
                      Telegram Bot thông báo &amp; QR rút tiền
                    </span>
                    {telegramBotUsername && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800">
                        @{telegramBotUsername}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activatingWebhook}
                      onClick={handleActivateTelegramWebhook}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1D4ED8]/30 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#EEF2FC] disabled:opacity-50"
                    >
                      {activatingWebhook ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : null}
                      <span>Kích hoạt Bot khách hàng</span>
                    </button>
                    <button
                      type="button"
                      disabled={testingTg}
                      onClick={handleTestTelegram}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1532B5] disabled:opacity-50"
                    >
                      {testingTg ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      Gửi thử QR Rút tiền
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-600">
                      Telegram Bot Token{" "}
                      {hasTelegramBotToken ? "(✓ Đã lưu kín)" : ""}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={telegramBotToken}
                      onChange={(e) => setTelegramBotToken(e.target.value)}
                      placeholder={
                        hasTelegramBotToken
                          ? "Để trống nếu giữ nguyên"
                          : "123456:ABC-DEF..."
                      }
                      className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600">
                      Telegram Chat / Channel ID
                    </label>
                    <input
                      type="text"
                      value={telegramChatId}
                      onChange={(e) => setTelegramChatId(e.target.value)}
                      placeholder="-100..."
                      className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <details className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5 text-xs">
                <summary className="cursor-pointer font-bold text-slate-700">
                  Cấu hình Email dự phòng (tùy chọn)
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block font-semibold text-slate-600">
                        Khóa Resend API {hasResendApiKey ? "(✓ Đã lưu kín)" : ""}
                      </label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={resendApiKey}
                        onChange={(e) => setResendApiKey(e.target.value)}
                        placeholder={
                          hasResendApiKey
                            ? "Để trống nếu giữ nguyên"
                            : "re_..."
                        }
                        className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600">
                        Địa chỉ người gửi
                      </label>
                      <input
                        type="text"
                        value={emailFrom}
                        onChange={(e) => setEmailFrom(e.target.value)}
                        placeholder="AssignMart <no-reply@assignmart.forum>"
                        className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600">
                      Đường dẫn Google Apps Script (/exec)
                    </label>
                    <input
                      type="url"
                      value={emailWebhookUrl}
                      onChange={(e) => setEmailWebhookUrl(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </details>

              <div className="rounded-xl border border-[#DCE5FA] bg-white p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#06162D]">
                    Đăng nhập bằng tài khoản Google
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      googleOAuthConfigured
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {googleOAuthConfigured
                      ? "✓ Đã bật (.env)"
                      : "Chưa cấu hình trong .env"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Thêm <code className="font-mono">GOOGLE_CLIENT_ID</code>,{" "}
                  <code className="font-mono">GOOGLE_CLIENT_SECRET</code> và{" "}
                  <code className="font-mono">APP_BASE_URL</code> vào{" "}
                  <code className="font-mono">.env</code> (Callback:{" "}
                  <code className="font-mono">/api/auth/google/callback</code>).
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE5FA] bg-white p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#06162D]">
                    Lưu trữ tệp vĩnh viễn Cloudflare R2
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      r2StorageConfigured
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {r2StorageConfigured
                      ? `✓ Đã bật (${r2BucketName})`
                      : "Đang dùng lưu trữ tạm"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Mọi tệp đề bài, bài làm, bản xem trước đóng dấu mờ và ảnh KYC được lưu riêng tư trên bucket Cloudflare R2 qua{" "}
                  <code className="font-mono">R2_BUCKET_NAME</code>,{" "}
                  <code className="font-mono">R2_ENDPOINT</code>,{" "}
                  <code className="font-mono">R2_ACCESS_KEY_ID</code>,{" "}
                  <code className="font-mono">R2_SECRET_ACCESS_KEY</code>.
                </p>
              </div>

              <button
                type="submit"
                disabled={savingInt}
                className="v4-btn-solid w-full"
              >
                {savingInt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>
                  {savingInt ? "Đang lưu cấu hình..." : "Lưu cấu hình kết nối"}
                </span>
              </button>
            </div>
          </form>

          {/* NotificationLog Table */}
          <div className="board-frame">
            <div className="board-toolbar text-sm font-bold text-[#06162D]">
              <span>Nhật ký gửi thông báo &amp; Cảnh báo an toàn ({integrationLogs.length})</span>
              <button
                type="button"
                onClick={loadIntegrations}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Làm mới nhật ký
              </button>
            </div>
            {integrationLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Chưa có bản ghi gửi Telegram / Email nào.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F3F7FE] text-[11px] font-semibold text-slate-600">
                      <th className="px-5 py-2.5">Thời gian</th>
                      <th className="px-5 py-2.5">Kênh / Loại</th>
                      <th className="px-5 py-2.5">Người nhận</th>
                      <th className="px-5 py-2.5">Tiêu đề &amp; Nội dung</th>
                      <th className="px-5 py-2.5 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {integrationLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F3F7FE]/60">
                        <td className="px-5 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {formatDateTimeVi(log.createdAt)}
                        </td>
                        <td className="px-5 py-2.5 whitespace-nowrap">
                          <span className="rounded-full bg-[#EEF2FC] px-2 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
                            {log.channel === "TELEGRAM"
                              ? "Telegram"
                              : log.channel === "SECURITY"
                                ? "An toàn"
                                : log.channel === "EMAIL"
                                  ? "Email"
                                  : log.channel}
                          </span>{" "}
                          <span className="text-[11px] text-slate-500">
                            {log.eventType}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 font-mono text-[11px] text-slate-700">
                          {log.recipient}
                        </td>
                        <td className="max-w-md px-5 py-2.5">
                          <div className="font-semibold text-[#06162D]">
                            {log.subject || "—"}
                          </div>
                          <div className="text-[11px] text-slate-500 break-words [overflow-wrap:anywhere]">
                            {log.bodyPreview}
                          </div>
                        </td>
                        <td className="px-5 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              log.status === "SENT"
                                ? "bg-emerald-50 text-emerald-700"
                                : log.status === "FAILED"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {log.status === "SENT"
                              ? "Đã gửi"
                              : log.status === "FAILED"
                                ? "Gửi lỗi"
                                : "Đã lưu nhật ký"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
      {/* TAB: SEED SẢNH ĐƠN & TÀI KHOẢN CỘNG ĐỒNG */}
      {activeTab === "seed_board" && <SeedCommunityStudioPanel />}

      </div>
    </PortalPage>
  );
}
