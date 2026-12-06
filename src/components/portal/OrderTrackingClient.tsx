"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  CheckCircle2,
  Clock,
  ShieldCheck,
  MessageSquareLock,
  QrCode,
  ChevronDown,
  Copy,
  Check,
  FileText,
  X,
  Wallet,
  Loader2,
  Download,
  Star,
} from "lucide-react";
import {
  ENTRY_TYPE_LABELS,
  formatDateTimeVi,
  formatVndClient,
  ORDER_STATUS_META,
} from "./formatters";
import { PortalPage } from "./PortalHero";
import { SlidingTabBar } from "./SlidingTabBar";
import { openSettingsModal } from "./PageTransitionShell";

export interface TrackedOrderLedgerItem {
  id: string;
  entryType: string;
  direction: string;
  amount: number;
  note: string | null;
  createdAt: string;
}

export interface TrackedOrderFileItem {
  id: string;
  fileStage: string;
  sanitizedFilename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface TrackedOrderReviewItem {
  stars: number;
  publicComment: string;
  createdAt: string;
}

export interface TrackedOrderItem {
  id: string;
  orderCode: string;
  viewerSide?: "CLIENT" | "MENTOR" | "ADMIN";
  paymentCode: string;
  title: string;
  categoryName: string;
  academicLevel: string;
  status: string;
  orderAmount: number;
  escrowLockedAmount: number;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  platformFeeBps: number;
  estimatedNetPayout: number;
  fulfilledInHouse: boolean;
  clientAlias: string;
  mentorAlias: string | null;
  deadlineAt: string;
  createdAt: string;
  claimedAt: string | null;
  heartbeat50DueAt: string | null;
  heartbeat50DoneAt: string | null;
  heartbeat50Note: string | null;
  heartbeat80DueAt: string | null;
  heartbeat80DoneAt: string | null;
  heartbeat80Note: string | null;
  deliveredAt: string | null;
  acceptedAt: string | null;
  warrantyEndsAt: string | null;
  settledAt: string | null;
  revisionCount: number;
  promptFilesCount: number;
  deliverableFilesCount: number;
  files?: TrackedOrderFileItem[];
  review?: TrackedOrderReviewItem | null;
  ledgerEntries: TrackedOrderLedgerItem[];
}

type FilterTab =
  | "ALL"
  | "AWAITING_DEPOSIT"
  | "PENDING"
  | "ACTIVE"
  | "REVIEW"
  | "CLOSED";

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: "ALL", label: "Tất cả đơn" },
  { key: "AWAITING_DEPOSIT", label: "Chờ cọc" },
  { key: "PENDING", label: "Chờ duyệt / Mở sảnh" },
  { key: "ACTIVE", label: "Đang thực hiện" },
  { key: "REVIEW", label: "Chờ nghiệm thu / Sửa" },
  { key: "CLOSED", label: "Hoàn tất / Đã hủy" },
];

function classifyStatus(status: string): Exclude<FilterTab, "ALL"> {
  if (status === "DRAFT_UNPAID") {
    return "AWAITING_DEPOSIT";
  }
  if (
    status === "FUNDED_PENDING_APPROVAL" ||
    status === "PUBLISHED_OPEN"
  ) {
    return "PENDING";
  }
  if (status === "IN_PROGRESS" || status === "DISPUTED_OR_REASSIGNING") {
    return "ACTIVE";
  }
  if (
    status === "SUBMITTED_QA_PENDING" ||
    status === "DELIVERED_AWAITING_CLIENT" ||
    status === "REVISION_REQUESTED" ||
    status === "DISPUTED" ||
    status === "COMPLETED_WARRANTY_HOLD"
  ) {
    return "REVIEW";
  }
  return "CLOSED";
}

function computeProgressStep(
  status: string,
  escrowLocked: boolean,
  mentorBonded: boolean
): number {
  if (status === "SETTLED") return 5;
  if (
    status === "DELIVERED_AWAITING_CLIENT" ||
    status === "COMPLETED_WARRANTY_HOLD" ||
    status === "SUBMITTED_QA_PENDING"
  ) {
    return 4;
  }
  if (
    status === "IN_PROGRESS" ||
    status === "REVISION_REQUESTED" ||
    status === "DISPUTED" ||
    status === "DISPUTED_OR_REASSIGNING" ||
    mentorBonded
  ) {
    return 3;
  }
  if (status === "PUBLISHED_OPEN") return 2;
  if (status === "FUNDED_PENDING_APPROVAL" || escrowLocked) return 1;
  return 0;
}

function formatRemainingTime(iso: string, status: string): string {
  if (
    status === "SETTLED" ||
    status === "CANCELLED_REFUNDED" ||
    status === "REJECTED_REFUNDED"
  ) {
    return "Đã kết thúc";
  }
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return "—";
  if (diffMs <= 0) return "Đã tới / quá hạn giao";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return `Còn ${Math.max(1, hours)} giờ`;
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH > 0 ? `Còn ${days} ngày ${remH} giờ` : `Còn ${days} ngày`;
}

const STEPS = [
  { step: 1, label: "Giữ tiền hộ" },
  { step: 2, label: "Mở sảnh đơn" },
  { step: 3, label: "Đặt cọc 15%" },
  { step: 4, label: "Xem trước bài" },
  { step: 5, label: "Quyết toán" },
];

const RETENTION_DAYS = 7;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

const REVIEW_STAR_LABELS: Record<number, string> = {
  1: "Rất tệ",
  2: "Chưa đạt",
  3: "Bình thường",
  4: "Hài lòng",
  5: "Rất hài lòng",
};

function formatFileSizeCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}

function fileExtBadge(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot < 0 || dot >= filename.length - 1) return "FILE";
  return filename.slice(dot + 1).toUpperCase().slice(0, 6);
}

export function OrderTrackingClient({
  viewerRole,
  viewerAlias,
  initialWalletBalance = 0,
  initialHighlightedCode = "",
  orders: initialOrders,
}: {
  viewerRole: "CLIENT" | "MENTOR" | "ADMIN";
  viewerAlias: string;
  initialWalletBalance?: number;
  initialHighlightedCode?: string;
  orders: TrackedOrderItem[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<TrackedOrderItem[]>(initialOrders);
  const [walletBalance, setWalletBalance] = useState(initialWalletBalance);
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [fundingCode, setFundingCode] = useState<string | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { stars: number; hover: number | null; comment: string }>
  >({});
  const [submittingReviewCode, setSubmittingReviewCode] = useState<string | null>(
    null
  );
  const [fundNotice, setFundNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(() =>
    initialHighlightedCode
      ? {
          type: "ok",
          text: `Đã hoàn tất nghiệm thu & thanh toán đơn #${initialHighlightedCode}! Phòng chat đã đóng — bạn có thể tải lại các tệp nháp và bản hoàn chỉnh bên dưới trong vòng 7 ngày và đánh giá người làm bài.`,
        }
      : null
  );

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    const syncBalance = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (typeof d?.user?.availableBalance === "number") {
            setWalletBalance(d.user.availableBalance);
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener("uniescrow:wallet-sync", syncBalance);
    return () =>
      window.removeEventListener("uniescrow:wallet-sync", syncBalance);
  }, []);

  async function handleQuickFundOrder(orderCode: string) {
    setFundNotice(null);
    setFundingCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/fund`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFundNotice({
          type: "err",
          text:
            data.error ||
            "Số dư ví chưa đủ để khóa cọc. Vui lòng nạp thêm vào ví hoặc quét VietQR.",
        });
        return;
      }
      setOrders((prev) =>
        prev.map((item) =>
          item.orderCode === orderCode
            ? {
                ...item,
                status: "FUNDED_PENDING_APPROVAL",
                escrowLockedAmount: item.orderAmount,
              }
            : item
        )
      );
      setFundNotice({
        type: "ok",
        text: `Đã khóa cọc 100% từ ví cho bài #${orderCode}! Đơn đã chuyển sang Chờ sàn duyệt đăng.`,
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.refresh();
    } finally {
      setFundingCode(null);
    }
  }

  async function handleSubmitSettledReview(
    e: React.FormEvent,
    orderCode: string
  ) {
    e.preventDefault();
    const draft = reviewDrafts[orderCode] ?? {
      stars: 5,
      hover: null,
      comment: "",
    };
    setFundNotice(null);
    setSubmittingReviewCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stars: draft.stars,
          qualityScore: draft.stars,
          timelinessScore: draft.stars,
          publicComment: draft.comment.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFundNotice({
          type: "err",
          text: data.error || "Không thể gửi đánh giá.",
        });
        return;
      }
      setOrders((prev) =>
        prev.map((item) =>
          item.orderCode === orderCode
            ? {
                ...item,
                review: {
                  stars: draft.stars,
                  publicComment: draft.comment.trim(),
                  createdAt: new Date().toISOString(),
                },
              }
            : item
        )
      );
      setFundNotice({
        type: "ok",
        text: `Cảm ơn bạn đã đánh giá ${draft.stars}.0★ cho đơn #${orderCode}!`,
      });
      router.refresh();
    } finally {
      setSubmittingReviewCode(null);
    }
  }

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      ALL: orders.length,
      AWAITING_DEPOSIT: 0,
      PENDING: 0,
      ACTIVE: 0,
      REVIEW: 0,
      CLOSED: 0,
    };
    for (const o of orders) {
      map[classifyStatus(o.status)] += 1;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (activeTab !== "ALL" && classifyStatus(o.status) !== activeTab) {
        return false;
      }
      if (q) {
        const hay = `${o.orderCode} ${o.paymentCode} ${o.title} ${o.categoryName} ${o.clientAlias} ${o.mentorAlias || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, activeTab, query]);

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1600);
  }

  const primaryCta =
    viewerRole === "MENTOR"
      ? { href: "/mentor/market", label: "Tìm thêm đơn mới" }
      : viewerRole === "ADMIN"
        ? { href: "/admin", label: "Về điều hành sàn" }
        : { href: "/client/orders/new", label: "Đăng bài mới" };

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Theo dõi đơn hàng" }],
        eyebrow: viewerAlias,
        title: "Theo dõi đơn hàng",
        accent: "theo từng mốc tiến độ.",
        description:
          viewerRole === "MENTOR"
            ? "Xem hạn giao bài, mốc tiến độ 50% – 80%, cọc đúng hạn và tiền nhận về của các đơn bạn phụ trách."
            : viewerRole === "ADMIN"
              ? "Tra cứu tiến độ 5 bước, mốc bàn giao và trạng thái thanh toán các đơn trên sàn."
              : "Theo dõi tiến độ thực hiện, bản xem trước và thời hạn bảo hành cho các đơn bạn đã đăng.",
        actions: (
          <Link href={primaryCta.href} className="v4-btn-solid v4-btn-sm">
            {primaryCta.label}
          </Link>
        ),
      }}
    >
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">Tổng số đơn</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-[#06162D]">
            {counts.ALL}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab("AWAITING_DEPOSIT")}
          className={`subpage-card text-left cursor-pointer transition-colors ${
            counts.AWAITING_DEPOSIT > 0
              ? "border-amber-300 bg-amber-50/70 hover:bg-amber-50"
              : "hover:bg-[#F7FAFF]"
          }`}
        >
          <div className="text-xs font-semibold text-amber-900">Chờ cọc</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-700">
            {counts.AWAITING_DEPOSIT}
          </div>
        </button>
        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">Đang thực hiện</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-[#1D4ED8]">
            {counts.ACTIVE}
          </div>
        </div>
        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">Chờ duyệt / Sửa</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-700">
            {counts.REVIEW}
          </div>
        </div>
        <div className="subpage-card">
          <div className="text-xs font-semibold text-slate-500">Đã hoàn tất / Đóng</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">
            {counts.CLOSED}
          </div>
        </div>
      </div>

      {fundNotice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            fundNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {fundNotice.text}
        </div>
      )}

      {/* Search & Smooth Filter Tabs */}
      <div className="space-y-3 rounded-2xl border border-[#DCE5FA] bg-white p-4 shadow-2xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã đơn (#UE-...), mã chuyển khoản (UEORD...) hoặc tên bài làm..."
            className="w-full rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] py-2.5 pl-10 pr-9 text-sm text-[#06162D] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <SlidingTabBar
          items={FILTER_TABS.map((t) => ({
            key: t.key,
            label: t.label,
            badge: counts[t.key],
          }))}
          activeKey={activeTab}
          onSelect={setActiveTab}
          ariaLabel="Lọc trạng thái đơn hàng"
        />
      </div>

      {/* Animated Order Tracking List */}
      <div key={activeTab} className="animate-panel-swap space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
            {orders.length === 0
              ? viewerRole === "MENTOR"
                ? "Bạn chưa nhận đơn hàng nào. Vào Sảnh nhận bài để chọn đơn phù hợp chuyên môn."
                : "Bạn chưa có đơn hàng nào. Bấm Đăng bài mới để tạo đơn đầu tiên với phí 0đ."
              : "Không có đơn hàng nào phù hợp với bộ lọc hiện tại."}
          </div>
        ) : (
          filtered.map((o) => {
            const statusMeta = ORDER_STATUS_META[o.status] ?? {
              label: o.status,
              className: "border-slate-200 bg-slate-100 text-slate-700",
            };
            const stepReached = computeProgressStep(
              o.status,
              o.escrowLockedAmount >= o.orderAmount && o.orderAmount > 0,
              o.mentorBondLocked || o.fulfilledInHouse
            );
            const isExpanded = expandedId === o.id;
            const isCancelled =
              o.status === "CANCELLED_REFUNDED" || o.status === "REJECTED_REFUNDED";
            const isAwaitingDeposit = o.status === "DRAFT_UNPAID";
            const isOwnerSide = o.viewerSide
              ? o.viewerSide !== "MENTOR"
              : viewerRole !== "MENTOR";
            const walletMissingForOrder = Math.max(
              0,
              o.orderAmount - walletBalance
            );
            const walletCanFundNow =
              isAwaitingDeposit &&
              isOwnerSide &&
              walletBalance >= o.orderAmount &&
              o.orderAmount > 0;

            return (
              <article
                key={o.id}
                className={`rounded-2xl border p-5 shadow-[0_8px_24px_-18px_rgba(6,22,45,0.14)] space-y-4 ${
                  isAwaitingDeposit
                    ? "border-amber-300 bg-amber-50/20"
                    : "border-[#DCE5FA] bg-white"
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#0B2559]">
                        #{o.orderCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(o.orderCode)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                      >
                        {copiedCode === o.orderCode ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" /> Đã chép
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Chép mã
                          </>
                        )}
                      </button>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[11px] font-semibold text-[#12489B]">
                        {o.categoryName}
                      </span>
                      {o.viewerSide === "MENTOR" ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          Đơn tôi nhận làm
                        </span>
                      ) : o.viewerSide === "CLIENT" ? (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                          Đơn tôi đăng
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-base font-extrabold text-[#06162D] break-words">
                      {o.title}
                    </h2>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {isAwaitingDeposit && isOwnerSide ? (
                      walletCanFundNow ? (
                        <button
                          type="button"
                          disabled={fundingCode === o.orderCode}
                          onClick={() => handleQuickFundOrder(o.orderCode)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {fundingCode === o.orderCode ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          <span>Khóa cọc từ ví ngay</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openSettingsModal("topup")}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>Nạp tiền vào ví ngay</span>
                          </button>
                          <Link
                            href={`/client/orders/${o.orderCode}/pay`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-50"
                          >
                            <span>Chi tiết cọc</span>
                          </Link>
                        </>
                      )
                    ) : o.status === "SETTLED" ? (
                      viewerRole === "ADMIN" ? (
                        <Link
                          href={`/workspace/${o.orderCode}`}
                          className="v4-btn-outline v4-btn-sm"
                        >
                          <MessageSquareLock className="h-3.5 w-3.5" />
                          <span>Nhật ký chat (Admin)</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Đã đóng phòng chat</span>
                        </span>
                      )
                    ) : (
                      <Link
                        href={`/workspace/${o.orderCode}`}
                        className="v4-btn-solid v4-btn-sm"
                      >
                        <MessageSquareLock className="h-3.5 w-3.5" />
                        <span>Vào phòng làm việc</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Dedicated "Chờ cọc" Callout inside card */}
                {isAwaitingDeposit && isOwnerSide && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                    <div className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div className="leading-relaxed">
                        {walletCanFundNow ? (
                          <>
                            <strong>Bài đang ở trạng thái Chờ cọc</strong> — Ví của bạn hiện đã có đủ{" "}
                            <strong className="font-mono">
                              {formatVndClient(walletBalance)}
                            </strong>
                            . Bấm <strong>Khóa cọc từ ví ngay</strong> để gửi bài đi duyệt.
                          </>
                        ) : (
                          <>
                            <strong>Số dư ví không đủ — Vui lòng nạp thêm vào ví.</strong> Bài đang giữ ở trạng thái{" "}
                            <strong>Chờ cọc</strong> (Ví:{" "}
                            <strong className="font-mono">
                              {formatVndClient(walletBalance)}
                            </strong>{" "}
                            · Còn thiếu{" "}
                            <strong className="font-mono">
                              {formatVndClient(walletMissingForOrder)}
                            </strong>
                            ) và chỉ mở lên Sảnh đơn sau khi khóa đủ cọc từ Ví.
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 5-Step Progress Bar */}
                {!isCancelled && (
                  <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {STEPS.map((s) => {
                      const done = stepReached >= s.step;
                      const isAwaitingStep1 = isAwaitingDeposit && s.step === 1;
                      return (
                        <li
                          key={s.step}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                            done
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                              : isAwaitingStep1
                                ? "border-amber-300 bg-amber-100/70 text-amber-950"
                                : "border-slate-200 bg-[#FAFBFD] text-slate-500"
                          }`}
                        >
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                              done
                                ? "bg-emerald-600 text-white"
                                : isAwaitingStep1
                                  ? "bg-amber-500 text-white"
                                  : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : isAwaitingStep1 ? (
                              <Clock className="h-3 w-3" />
                            ) : (
                              s.step
                            )}
                          </span>
                          <span className="truncate font-bold">
                            {isAwaitingStep1 ? "Chờ cọc" : s.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {/* Essential Info Grid */}
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7FAFF] p-3.5 text-xs md:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {(o.viewerSide ? o.viewerSide === "MENTOR" : viewerRole === "MENTOR")
                        ? "Tiền nhận về"
                        : "Ngân sách đơn"}
                    </div>
                    <div className="mt-0.5 font-mono font-extrabold text-[#06162D] tabular-nums">
                      {(o.viewerSide ? o.viewerSide === "MENTOR" : viewerRole === "MENTOR")
                        ? formatVndClient(o.estimatedNetPayout)
                        : formatVndClient(o.orderAmount)}
                    </div>
                    {(o.viewerSide ? o.viewerSide === "MENTOR" : viewerRole === "MENTOR") ? (
                      <div className="text-[10.5px] font-semibold text-emerald-700">
                        Nhận về ví khi xong bài
                      </div>
                    ) : (
                      <div
                        className={`text-[10.5px] font-semibold ${
                          o.escrowLockedAmount >= o.orderAmount
                            ? "text-emerald-700"
                            : "text-amber-800"
                        }`}
                      >
                        {o.escrowLockedAmount >= o.orderAmount
                          ? "Đã khóa đủ từ ví"
                          : "Chờ cọc tiền đăng bài"}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500">Cọc đúng hạn</div>
                    <div className="mt-0.5 font-mono font-bold text-[#0B2559] tabular-nums">
                      {o.fulfilledInHouse
                        ? "Đội ngũ sàn"
                        : formatVndClient(o.mentorBondAmount)}
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {o.mentorBondLocked
                        ? "Đã cọc đúng hạn"
                        : o.fulfilledInHouse
                          ? "Đội ngũ sàn đảm nhận"
                          : "Chờ người nhận cọc"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500">Hạn giao bài</div>
                    <div className="mt-0.5 flex items-center gap-1 font-mono font-bold text-[#06162D]">
                      <Clock className="h-3 w-3 text-[#1D4ED8]" />
                      <span>{formatDateTimeVi(o.deadlineAt)}</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-[#1D4ED8]">
                      {formatRemainingTime(o.deadlineAt, o.status)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500">
                      {(o.viewerSide ? o.viewerSide === "MENTOR" : viewerRole === "MENTOR")
                        ? "Khách đặt bài"
                        : "Cộng tác viên phụ trách"}
                    </div>
                    <div className="mt-0.5 font-bold text-[#06162D]">
                      {(o.viewerSide ? o.viewerSide === "MENTOR" : viewerRole === "MENTOR")
                        ? o.clientAlias
                        : o.mentorAlias ||
                          (isAwaitingDeposit
                            ? "Chưa mở sảnh (Chờ cọc)"
                            : "Đang chờ nhận bài")}
                    </div>
                    <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
                      <span className="inline-flex items-center gap-0.5">
                        <FileText className="h-3 w-3" /> {o.promptFilesCount} đề
                      </span>
                      <span>·</span>
                      <span>{o.deliverableFilesCount} bài nộp</span>
                      {o.revisionCount > 0 && (
                        <>
                          <span>·</span>
                          <span>Sửa {o.revisionCount} lần</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Milestones 50% & 80% Strip */}
                {(o.claimedAt || o.heartbeat50DueAt || o.heartbeat80DueAt) && (
                  <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 ${
                        o.heartbeat50DoneAt
                          ? "border-emerald-200 bg-emerald-50/60"
                          : "border-[#DCE5FA] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-[#06162D]">
                        <span>Mốc kiểm tra 50% tiến độ</span>
                        <span
                          className={
                            o.heartbeat50DoneAt
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }
                        >
                          {o.heartbeat50DoneAt ? "✓ Đã báo cáo" : "Chưa báo cáo"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {o.heartbeat50DoneAt
                          ? `Lúc ${formatDateTimeVi(o.heartbeat50DoneAt)}${o.heartbeat50Note ? ` — ${o.heartbeat50Note}` : ""}`
                          : o.heartbeat50DueAt
                            ? `Dự kiến: ${formatDateTimeVi(o.heartbeat50DueAt)}`
                            : "Đang cập nhật"}
                      </div>
                    </div>

                    <div
                      className={`rounded-xl border px-3.5 py-2.5 ${
                        o.heartbeat80DoneAt
                          ? "border-emerald-200 bg-emerald-50/60"
                          : "border-[#DCE5FA] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-[#06162D]">
                        <span>Mốc kiểm tra 80% tiến độ</span>
                        <span
                          className={
                            o.heartbeat80DoneAt
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }
                        >
                          {o.heartbeat80DoneAt ? "✓ Đã báo cáo" : "Chưa báo cáo"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {o.heartbeat80DoneAt
                          ? `Lúc ${formatDateTimeVi(o.heartbeat80DoneAt)}${o.heartbeat80Note ? ` — ${o.heartbeat80Note}` : ""}`
                          : o.heartbeat80DueAt
                            ? `Dự kiến: ${formatDateTimeVi(o.heartbeat80DueAt)}`
                            : "Đang cập nhật"}
                      </div>
                    </div>
                  </div>
                )}

                {/* Settled Order 7-Day File Archive (Drafts + Final Deliverables) & Review */}
                {o.status === "SETTLED" && (() => {
                  const settledBaseMs = o.settledAt
                    ? new Date(o.settledAt).getTime()
                    : new Date(o.acceptedAt || o.createdAt).getTime();
                  const expiresAtMs = settledBaseMs + RETENTION_MS;
                  const remainingMs = expiresAtMs - Date.now();
                  const isExpired = remainingMs <= 0 && viewerRole !== "ADMIN";
                  const remainingDays = Math.max(
                    1,
                    Math.ceil(remainingMs / (24 * 60 * 60 * 1000))
                  );
                  const orderFiles = o.files ?? [];
                  const finalFiles = orderFiles.filter(
                    (f) => f.fileStage === "FINAL_DELIVERABLE"
                  );
                  const draftFiles = orderFiles.filter(
                    (f) => f.fileStage !== "FINAL_DELIVERABLE"
                  );
                  const draftReview = reviewDrafts[o.orderCode] ?? {
                    stars: 5,
                    hover: null,
                    comment: "",
                  };

                  return (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 text-xs space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-bold text-emerald-950">
                            <Download className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Tệp bài làm đã hoàn thành (Nháp &amp; Bản hoàn chỉnh)</span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              isExpired
                                ? "bg-slate-200 text-slate-700"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {isExpired
                              ? "Đã hết hạn lưu trữ 7 ngày"
                              : `Tự xóa sau 7 ngày · Còn ~${remainingDays} ngày (${formatDateTimeVi(new Date(expiresAtMs).toISOString())})`}
                          </span>
                        </div>

                        {isExpired ? (
                          <div className="rounded-lg bg-white/80 px-3 py-2 text-[11px] text-slate-600">
                            Các tệp bàn giao của đơn hàng này đã quá hạn lưu trữ 7 ngày và đã tự động xóa khỏi hệ thống.
                          </div>
                        ) : orderFiles.length === 0 ? (
                          <div className="rounded-lg bg-white/80 px-3 py-2 text-[11px] text-slate-500">
                            Không có tệp đính kèm nào được lưu trên đơn này.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {finalFiles.map((f, idx) => (
                              <div
                                key={f.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 font-bold text-[#06162D]">
                                    <span className="rounded bg-emerald-700 px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                                      .{fileExtBadge(f.sanitizedFilename)}
                                    </span>
                                    <span className="truncate">
                                      Bản hoàn chỉnh{finalFiles.length > 1 ? ` #${idx + 1}` : ""}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 truncate font-mono text-[10.5px] text-slate-500">
                                    {f.sanitizedFilename} · {formatFileSizeCompact(f.byteSize)}
                                  </div>
                                </div>
                                <a
                                  href={`/api/orders/${o.orderCode}/files/${f.id}`}
                                  download={f.sanitizedFilename}
                                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-emerald-800"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Tải bản hoàn chỉnh</span>
                                </a>
                              </div>
                            ))}

                            {draftFiles.map((f) => {
                              const stageBadge =
                                f.fileStage === "WATERMARKED_PREVIEW"
                                  ? "Bản xem trước PDF"
                                  : f.fileStage === "PROMPT_ATTACHMENT"
                                    ? "Tệp đề bài"
                                    : "Tệp nháp / Trao đổi";
                              return (
                                <div
                                  key={f.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE5FA] bg-white px-3 py-2"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="rounded bg-[#EEF3FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                                        {stageBadge}
                                      </span>
                                      <span className="truncate font-mono text-[11px] font-semibold text-[#06162D]">
                                        {f.sanitizedFilename}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                                      {formatFileSizeCompact(f.byteSize)}
                                    </div>
                                  </div>
                                  <a
                                    href={`/api/orders/${o.orderCode}/files/${f.id}`}
                                    download={f.sanitizedFilename}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DCE5FA] bg-[#F7FAFF] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#EAF1FF]"
                                  >
                                    <Download className="h-3 w-3" />
                                    <span>Tải lại</span>
                                  </a>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* High-Contrast 5-Star Review Box right inside settled order card for Client */}
                      {o.viewerSide === "CLIENT" && !o.review && (
                        <form
                          onSubmit={(e) =>
                            void handleSubmitSettledReview(e, o.orderCode)
                          }
                          className="space-y-3 rounded-xl border border-[#DCE5FA] bg-white p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-bold text-[#06162D]">
                              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                              <span>Đánh giá người làm bài</span>
                            </div>
                            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              {draftReview.hover ?? draftReview.stars}/5 ·{" "}
                              {REVIEW_STAR_LABELS[draftReview.hover ?? draftReview.stars]}
                            </span>
                          </div>
                          <div
                            className="flex items-center gap-2"
                            onMouseLeave={() =>
                              setReviewDrafts((prev) => ({
                                ...prev,
                                [o.orderCode]: { ...draftReview, hover: null },
                              }))
                            }
                          >
                            {[1, 2, 3, 4, 5].map((s) => {
                              const active =
                                (draftReview.hover ?? draftReview.stars) >= s;
                              const isSelected = draftReview.stars === s;
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() =>
                                    setReviewDrafts((prev) => ({
                                      ...prev,
                                      [o.orderCode]: { ...draftReview, stars: s },
                                    }))
                                  }
                                  onMouseEnter={() =>
                                    setReviewDrafts((prev) => ({
                                      ...prev,
                                      [o.orderCode]: { ...draftReview, hover: s },
                                    }))
                                  }
                                  aria-label={`Chọn ${s} sao`}
                                  className={`inline-flex h-10 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border transition-all duration-150 active:scale-[0.95] ${
                                    active
                                      ? isSelected
                                        ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400/40"
                                        : "border-amber-300 bg-amber-50/80"
                                      : "border-slate-200 bg-slate-50 hover:border-amber-300"
                                  }`}
                                >
                                  <Star
                                    className={`h-4 w-4 ${
                                      active
                                        ? "fill-amber-400 text-amber-500"
                                        : "fill-transparent text-slate-300"
                                    }`}
                                  />
                                  <span
                                    className={`mt-0.5 font-mono text-[10px] font-bold leading-none ${
                                      active ? "text-amber-900" : "text-slate-400"
                                    }`}
                                  >
                                    {s}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              required
                              minLength={5}
                              value={draftReview.comment}
                              onChange={(e) =>
                                setReviewDrafts((prev) => ({
                                  ...prev,
                                  [o.orderCode]: {
                                    ...draftReview,
                                    comment: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Nhận xét về chất lượng bài làm và sự đúng hẹn..."
                              className="min-w-0 flex-1 rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] px-3 py-2 text-xs text-[#06162D] focus:border-[#2447E5] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={submittingReviewCode === o.orderCode}
                              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2447E5] px-4 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1532B5] hover:bg-[#1D3ED4] disabled:opacity-60"
                            >
                              {submittingReviewCode === o.orderCode && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              <span>Gửi đánh giá</span>
                            </button>
                          </div>
                        </form>
                      )}

                      {o.review && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                          <span className="inline-flex items-center gap-1 font-extrabold text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                            {o.review.stars}.0★
                          </span>
                          <span className="text-slate-700">
                            “{o.review.publicComment}”
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Expandable Ledger History */}
                <div className="border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : o.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1D4ED8] hover:underline"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>
                      {isExpanded
                        ? "Thu gọn lịch sử đối soát dòng tiền"
                        : `Xem lịch sử dòng tiền & mã đối soát (${o.ledgerEntries.length} bút toán)`}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="animate-panel-swap mt-3 space-y-2 rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span>
                          Mã chuyển khoản:{" "}
                          <strong className="font-mono text-[#06162D]">
                            {o.paymentCode}
                          </strong>
                        </span>
                        <span>Tạo đơn: {formatDateTimeVi(o.createdAt)}</span>
                        {o.warrantyEndsAt && (
                          <span>
                            Bảo hành tới: {formatDateTimeVi(o.warrantyEndsAt)}
                          </span>
                        )}
                      </div>

                      {o.ledgerEntries.length === 0 ? (
                        <div className="py-2 text-slate-500">
                          Chưa có bút toán phát sinh cho đơn hàng này.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200/70">
                          {o.ledgerEntries.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2"
                            >
                              <div>
                                <div className="font-bold text-[#06162D]">
                                  {ENTRY_TYPE_LABELS[entry.entryType] ??
                                    entry.entryType}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {formatDateTimeVi(entry.createdAt)}
                                  {entry.note ? ` · ${entry.note}` : ""}
                                </div>
                              </div>
                              <div
                                className={`font-mono font-bold tabular-nums ${
                                  entry.direction === "CREDIT"
                                    ? "text-emerald-700"
                                    : "text-[#0B2559]"
                                }`}
                              >
                                {entry.direction === "CREDIT" ? "+" : "-"}
                                {formatVndClient(entry.amount)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </PortalPage>
  );
}
