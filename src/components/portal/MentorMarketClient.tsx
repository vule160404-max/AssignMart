"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import {
  ACADEMIC_LEVEL_LABELS,
  formatShortDeadlineVi,
  formatVndClient,
  TIER_LABELS,
} from "./formatters";
import { PortalPage } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";
import {
  UnifiedBoardFilterBar,
  UnifiedOrderBoardCard,
} from "./UnifiedOrderBoardCard";

export interface MarketOrderItem {
  id: string;
  orderCode: string;
  title: string;
  publicSummary: string;
  privateInstructions: string | null;
  promptFilesCount?: number;
  categoryName: string;
  categorySlug?: string;
  academicLevel: string;
  clientAlias: string;
  orderAmount: number;
  feeBps: number;
  platformFeeAmount: number;
  estimatedNetPayout: number;
  requiredMentorBond: number;
  deadlineAt: string;
  createdAt?: string;
  isOwnOrder: boolean;
}

type MarketGroupKey = "all" | "econ" | "tech" | "lang" | "other";

function resolveMarketGroup(
  slug?: string,
  categoryName?: string
): Exclude<MarketGroupKey, "all"> {
  const hay = `${slug ?? ""} ${categoryName ?? ""}`.toLowerCase();
  if (
    hay.includes("thong-ke") ||
    hay.includes("cntt") ||
    hay.includes("ky-thuat") ||
    hay.includes("spss") ||
    hay.includes("stata") ||
    hay.includes("python") ||
    hay.includes("matlab")
  ) {
    return "tech";
  }
  if (
    hay.includes("kinh-te") ||
    hay.includes("tai-chinh") ||
    hay.includes("quan-tri") ||
    hay.includes("ke-toan")
  ) {
    return "econ";
  }
  if (
    hay.includes("ngon-ngu") ||
    hay.includes("de-cuong") ||
    hay.includes("nckh") ||
    hay.includes("dich-thuat")
  ) {
    return "lang";
  }
  return "other";
}

const MARKET_GROUPS: Array<{ id: MarketGroupKey; label: string }> = [
  { id: "all", label: "Tất cả chuyên ngành" },
  { id: "econ", label: "Kinh tế, Tài chính & Quản trị" },
  { id: "tech", label: "SPSS, Stata, Python & Kỹ thuật" },
  { id: "lang", label: "Ngôn ngữ, Essay & NCKH" },
  { id: "other", label: "Môn học khác" },
];

export function MentorMarketClient({
  isVerified,
  tier,
  walletAvailable,
  initialOrders,
  initialQuery = "",
}: {
  isVerified: boolean;
  tier: string;
  walletAvailable: number;
  initialOrders: MarketOrderItem[];
  initialQuery?: string;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState(initialOrders);
  const [liveWalletBalance, setLiveWalletBalance] = useState(walletAvailable);
  const [group, setGroup] = useState<MarketGroupKey>("all");
  const [query, setQuery] = useState(initialQuery);
  const [claimingCode, setClaimingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLiveWalletBalance(walletAvailable);
  }, [walletAvailable]);

  useEffect(() => {
    const syncBalance = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (typeof d?.user?.availableBalance === "number") {
            setLiveWalletBalance(d.user.availableBalance);
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener("uniescrow:wallet-sync", syncBalance);
    return () =>
      window.removeEventListener("uniescrow:wallet-sync", syncBalance);
  }, []);

  const groupItems = useMemo(() => {
    return MARKET_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      count:
        g.id === "all"
          ? orders.length
          : orders.filter(
              (o) => resolveMarketGroup(o.categorySlug, o.categoryName) === g.id
            ).length,
    })).filter((g) => g.id === "all" || g.count > 0);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return orders.filter((o) => {
      if (
        group !== "all" &&
        resolveMarketGroup(o.categorySlug, o.categoryName) !== group
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.orderCode} ${o.title} ${o.publicSummary} ${o.categoryName} ${o.clientAlias}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, group, query]);

  async function handleClaim(orderCode: string) {
    setError(null);
    setClaimingCode(orderCode);
    try {
      const res = await fetch(`/api/orders/${orderCode}/claim`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể nhận bài này.");
        const refresh = await fetch("/api/orders?scope=market", {
          cache: "no-store",
        });
        if (refresh.ok) {
          const rd = await refresh.json();
          if (rd.orders) setOrders(rd.orders);
        }
        return;
      }

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(`/workspace/${orderCode}`);
      router.refresh();
    } finally {
      setClaimingCode(null);
    }
  }

  const normalizedInitial = initialQuery.trim().replace(/^#/, "").toUpperCase();

  return (
    <PortalPage
      hero={{
        crumbs: [
          { label: "Khu người nhận bài", href: "/mentor" },
          { label: "Sảnh nhận bài CTV" },
        ],
        eyebrow: `${TIER_LABELS[tier] ?? tier} · ${orders.length} đơn đang mở nhận`,
        title: "Sảnh nhận bài",
        accent: "gọn rõ & khóa cọc từ ví.",
        description:
          "100% ngân sách khách đã giữ hộ sẵn tại sàn. Chọn đơn phù hợp chuyên môn, khóa cọc trực tiếp từ số dư Ví và mở phòng làm việc kín ngay.",
        actions: (
          <div className="subpage-card subpage-card-featured min-w-[210px] space-y-2 text-right">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">
                Số dư ví khả dụng
              </div>
              <div className="font-mono text-xl font-extrabold tabular-nums text-emerald-700">
                {formatVndClient(liveWalletBalance)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => openSettingsModal("topup")}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DCE5FA] bg-[#F3F7FE] px-3 py-1.5 text-[11px] font-bold text-[#1D4ED8] transition-colors hover:bg-[#E5EEFD]"
            >
              <QrCode className="h-3.5 w-3.5" />
              Nạp tiền vào ví
            </button>
          </div>
        ),
      }}
    >
      {!isVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Tài khoản khách đang khóa thao tác nhận đơn: Yêu cầu đăng ký &amp; được xét duyệt Cộng tác viên để xem chi tiết và nhận đơn.
            </span>
          </div>
          <Link
            href="/mentor/kyc"
            className="shrink-0 rounded-xl bg-amber-700 px-3.5 py-1.5 font-bold text-white hover:bg-amber-800"
          >
            Đăng ký CTV để nhận đơn
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Unified Compact Filter Bar */}
      <UnifiedBoardFilterBar
        query={query}
        onQueryChange={setQuery}
        groups={groupItems}
        activeGroup={group}
        onGroupChange={setGroup}
        shownCount={filteredOrders.length}
        totalCount={orders.length}
        hasActiveFilters={group !== "all" || query !== ""}
        onReset={() => {
          setGroup("all");
          setQuery("");
        }}
      />

      {/* Unified Compact 3-Column Order Grid */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-10 text-center text-sm text-slate-500">
          {orders.length === 0
            ? "Hiện chưa có bài nào đang mở nhận làm. Vui lòng quay lại sau nhé!"
            : "Không tìm thấy đơn nào khớp bộ lọc hiện tại."}
        </div>
      ) : (
        <div
          key={group}
          className="animate-panel-swap grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredOrders.map((o) => {
            const hasEnoughBalance = liveWalletBalance >= o.requiredMentorBond;
            const bondShortfall = Math.max(
              0,
              o.requiredMentorBond - liveWalletBalance
            );
            const isHighlighted =
              Boolean(normalizedInitial) &&
              o.orderCode.toUpperCase() === normalizedInitial;

            return (
              <UnifiedOrderBoardCard
                key={o.id}
                financialMode="mentor"
                highlighted={isHighlighted}
                item={{
                  id: o.id,
                  orderCode: o.orderCode,
                  categoryLabel: o.categoryName,
                  levelLabel:
                    ACADEMIC_LEVEL_LABELS[o.academicLevel] ?? o.academicLevel,
                  boardStatus: "open",
                  statusLabel: "Đang mở nhận",
                  title: o.title,
                  summary: o.publicSummary,
                  authorLabel: o.clientAlias,
                  dueLabel: `Hạn ${formatShortDeadlineVi(o.deadlineAt)}`,
                  promptFilesCount: o.promptFilesCount,
                  privateInstructions: o.privateInstructions,
                  showPrivateSection: true,
                  orderAmount: o.orderAmount,
                  mentorBondAmount: o.requiredMentorBond,
                  estimatedNetPayout: o.estimatedNetPayout,
                  feeBps: o.feeBps,
                }}
                footer={
                  !isVerified ? (
                    <Link
                      href="/mentor/kyc"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Đăng ký CTV để mở khóa nhận đơn</span>
                    </Link>
                  ) : o.isOwnOrder ? (
                    <span className="inline-flex w-full items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
                      Đơn do chính bạn đăng
                    </span>
                  ) : !hasEnoughBalance ? (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-900">
                        Ví thiếu{" "}
                        <span className="font-mono">
                          {formatVndClient(bondShortfall)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openSettingsModal("topup")}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-[11.5px] font-extrabold text-white shadow-[0_2px_0_#B45309] transition-colors hover:bg-amber-700"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Nạp ví ngay</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={claimingCode === o.orderCode}
                      onClick={() => handleClaim(o.orderCode)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#2447E5] bg-[#2447E5] px-3.5 py-2 text-xs font-extrabold text-white shadow-[0_2px_0_#1532B5] transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {claimingCode === o.orderCode ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {claimingCode === o.orderCode
                          ? "Đang khóa cọc & mở phòng..."
                          : "Khóa cọc từ ví & Nhận đơn"}
                      </span>
                    </button>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </PortalPage>
  );
}
