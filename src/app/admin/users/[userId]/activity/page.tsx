import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  FileText,
  Landmark,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import {
  ENTRY_TYPE_LABELS,
  ORDER_STATUS_META,
} from "@/components/portal/formatters";
import { getCurrentUser } from "@/lib/auth";
import { formatVnd } from "@/lib/codes";
import {
  formatVnDateTime,
  getUserFullActivityAudit,
} from "@/modules/activity/activity.service";

export const dynamic = "force-dynamic";

const ACTION_BADGE_MAP: Record<
  string,
  { label: string; colorClass: string }
> = {
  ACCOUNT_REGISTERED: {
    label: "Đăng ký",
    colorClass: "bg-slate-100 text-slate-700",
  },
  USERNAME_SET: {
    label: "Đặt Username",
    colorClass: "bg-indigo-50 text-indigo-700",
  },
  TELEGRAM_LINKED: {
    label: "Kết nối Telegram",
    colorClass: "bg-sky-50 text-sky-700",
  },
  WALLET_DEPOSIT: {
    label: "Nạp tiền",
    colorClass: "bg-emerald-50 text-emerald-700",
  },
  ORDER_CREATED: {
    label: "Đăng bài mới",
    colorClass: "bg-blue-50 text-blue-700",
  },
  ORDER_UPDATED: {
    label: "Sửa đề bài",
    colorClass: "bg-sky-50 text-sky-700",
  },
  ORDER_FUNDED: {
    label: "Khóa tiền đơn",
    colorClass: "bg-blue-100 text-blue-800",
  },
  ORDER_APPROVED: {
    label: "Đơn được duyệt",
    colorClass: "bg-emerald-50 text-emerald-700",
  },
  ORDER_REJECTED: {
    label: "Đơn từ chối",
    colorClass: "bg-rose-50 text-rose-700",
  },
  ORDER_CLAIMED: {
    label: "Cọc nhận đơn",
    colorClass: "bg-amber-50 text-amber-800",
  },
  ORDER_ASSIGNED: {
    label: "Giao đơn",
    colorClass: "bg-purple-50 text-purple-700",
  },
  ORDER_DELIVERED: {
    label: "Nộp bài",
    colorClass: "bg-cyan-50 text-cyan-800",
  },
  ORDER_REVISION: {
    label: "Yêu cầu sửa",
    colorClass: "bg-amber-50 text-amber-800",
  },
  ORDER_SETTLED: {
    label: "Nghiệm thu & Giải ngân",
    colorClass: "bg-emerald-100 text-emerald-800",
  },
  WITHDRAWAL_REQUESTED: {
    label: "Yêu cầu rút tiền",
    colorClass: "bg-orange-50 text-orange-800",
  },
  WITHDRAWAL_APPROVED: {
    label: "Đã chi rút tiền",
    colorClass: "bg-emerald-100 text-emerald-800",
  },
  WITHDRAWAL_REJECTED: {
    label: "Từ chối rút tiền",
    colorClass: "bg-rose-50 text-rose-700",
  },
  DISPUTE_OPENED: {
    label: "Mở khiếu nại",
    colorClass: "bg-rose-100 text-rose-800",
  },
  DISPUTE_RESOLVED: {
    label: "Phân xử xong",
    colorClass: "bg-indigo-100 text-indigo-800",
  },
};

export default async function AdminUserActivityPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) {
    redirect("/login?redirect=/admin");
  }
  if (session.role !== "ADMIN") {
    redirect("/");
  }

  const { userId } = await params;
  const audit = await getUserFullActivityAudit(userId);
  if (!audit) {
    notFound();
  }

  const roleLabel =
    audit.user.role === "MENTOR"
      ? "Cộng tác viên nhận bài"
      : audit.user.role === "ADMIN"
        ? "Quản trị viên"
        : "Khách đặt bài";

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={session} />
      <main id="main-content" className="flex-1">
        <div className="wrap space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-xs font-bold text-[#06162D] hover:bg-[#F3F7FE]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại Quản trị</span>
          </Link>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#06162D]">
              Nhật ký hoạt động:{" "}
              <span className="text-[#1D4ED8]">
                {audit.user.username ? `@${audit.user.username}` : `#${audit.user.publicCode}`}
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              Đối soát toàn bộ lịch sử nạp/rút, đăng bài, đặt cọc, nhận đơn và giải ngân của thành viên.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F7FE] px-3.5 py-1.5 text-xs font-bold text-[#1D4ED8] ring-1 ring-[#1D4ED8]/20">
          <ShieldCheck className="h-4 w-4" />
          <span>{roleLabel}</span>
        </span>
      </div>

      {/* Identity + Wallet Summary Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
            <span>Hồ sơ định danh</span>
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Username Web:</dt>
              <dd className="font-mono font-bold text-[#06162D]">
                {audit.user.username ? `@${audit.user.username}` : "Chưa đặt"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Mã ẩn danh:</dt>
              <dd className="font-mono font-semibold text-[#06162D]">
                #{audit.user.publicCode}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Email:</dt>
              <dd className="truncate font-semibold text-[#06162D]">
                {audit.user.email}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Số điện thoại:</dt>
              <dd className="font-mono font-semibold text-[#06162D]">
                {audit.user.phone || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Telegram Bot:</dt>
              <dd className="font-semibold text-[#06162D]">
                {audit.user.telegramChatId
                  ? audit.user.telegramUsername
                    ? `@${audit.user.telegramUsername} (Đã nối)`
                    : `Chat ${audit.user.telegramChatId} (Đã nối)`
                  : "Chưa kết nối"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Ngày tạo:</dt>
              <dd className="text-slate-700">
                {formatVnDateTime(audit.user.createdAt)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Wallet className="h-4 w-4 text-emerald-600" />
            <span>Tổng quan dòng tiền</span>
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Số dư khả dụng:</dt>
              <dd className="font-mono font-extrabold text-emerald-700">
                {formatVnd(audit.wallet.availableBalance)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Đang khóa giữ hộ (Khách):</dt>
              <dd className="font-mono font-bold text-[#06162D]">
                {formatVnd(audit.wallet.lockedClientEscrow)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Đang khóa cọc (Mentor):</dt>
              <dd className="font-mono font-bold text-[#06162D]">
                {formatVnd(audit.wallet.lockedMentorBond)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
              <dt className="text-slate-500">Tổng đã nạp tự động:</dt>
              <dd className="font-mono font-bold text-emerald-700">
                +{formatVnd(audit.wallet.totalDeposited)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Tổng đã rút thành công:</dt>
              <dd className="font-mono font-bold text-rose-700">
                -{formatVnd(audit.wallet.totalWithdrawnApproved)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            <span>Lịch sử nạp tiền gần nhất</span>
          </div>
          {audit.recentDeposits.length === 0 ? (
            <p className="text-xs italic text-slate-500">
              Chưa có giao dịch nạp tiền tự động nào.
            </p>
          ) : (
            <div className="space-y-2">
              {audit.recentDeposits.slice(0, 5).map((dep) => (
                <div
                  key={dep.id}
                  className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-extrabold text-emerald-800">
                      +{formatVnd(dep.amount)}
                    </div>
                    {dep.referenceCode && (
                      <div className="font-mono text-[10.5px] text-slate-500">
                        {dep.referenceCode}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-600">
                    {formatVnDateTime(dep.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Orders Placed & Orders Claimed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <FileText className="h-4 w-4 text-[#1D4ED8]" />
            <span>Đơn đã đăng (Khách hàng — {audit.clientOrders.length})</span>
          </div>
          {audit.clientOrders.length === 0 ? (
            <p className="text-xs italic text-slate-500">Chưa đăng đơn nào.</p>
          ) : (
            <div className="space-y-2">
              {audit.clientOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-[#E5ECF9] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/workspace/${encodeURIComponent(o.orderCode)}`}
                      className="font-bold text-[#1D4ED8] hover:underline"
                    >
                      #{o.orderCode} — {o.title}
                    </Link>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                      {ORDER_STATUS_META[o.status]?.label ?? o.status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                    <span>
                      Giá trị: <strong className="text-[#06162D]">{formatVnd(o.orderAmount)}</strong>
                    </span>
                    <span>
                      Người nhận: <strong className="text-[#06162D]">{o.mentorLabel}</strong>
                    </span>
                    <span>Tạo lúc: {formatVnDateTime(o.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <FileText className="h-4 w-4 text-amber-600" />
            <span>Đơn đã nhận (Mentor — {audit.mentorOrders.length})</span>
          </div>
          {audit.mentorOrders.length === 0 ? (
            <p className="text-xs italic text-slate-500">Chưa nhận đơn nào.</p>
          ) : (
            <div className="space-y-2">
              {audit.mentorOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-[#E5ECF9] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/workspace/${encodeURIComponent(o.orderCode)}`}
                      className="font-bold text-[#1D4ED8] hover:underline"
                    >
                      #{o.orderCode} — {o.title}
                    </Link>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                      {ORDER_STATUS_META[o.status]?.label ?? o.status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                    <span>
                      Giá trị: <strong className="text-[#06162D]">{formatVnd(o.orderAmount)}</strong>
                    </span>
                    <span>
                      Cọc khóa: <strong className="text-amber-700">{formatVnd(o.mentorBondLocked)}</strong>
                    </span>
                    <span>
                      Khách đặt: <strong className="text-[#06162D]">{o.clientLabel}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Withdrawal Requests History */}
      <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <Landmark className="h-4 w-4 text-orange-600" />
          <span>Lịch sử lệnh rút tiền ({audit.withdrawalRequests.length})</span>
        </div>
        {audit.withdrawalRequests.length === 0 ? (
          <p className="text-xs italic text-slate-500">Chưa có lệnh rút tiền nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">Mã lệnh</th>
                  <th className="py-2 pr-3">Số tiền</th>
                  <th className="py-2 pr-3">Ngân hàng / STK</th>
                  <th className="py-2 pr-3">Chủ TK</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audit.withdrawalRequests.map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#06162D]">
                      {w.withdrawalCode || w.id}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-rose-700">
                      -{formatVnd(w.amount)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {w.bankName} — {w.bankAccountNo}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {w.bankAccountHolder}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                          w.status === "APPROVED_PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : w.status === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {w.status === "APPROVED_PAID"
                          ? "Đã chuyển khoản"
                          : w.status === "REJECTED"
                            ? "Từ chối & hoàn ví"
                            : "Đang chờ chuyển khoản"}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500">
                      {formatVnDateTime(w.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Chronological Activity Log */}
      <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <Activity className="h-4 w-4 text-[#1D4ED8]" />
          <span>Nhật ký hoạt động chi tiết ({audit.activityLogs.length})</span>
        </div>
        {audit.activityLogs.length === 0 ? (
          <p className="text-xs italic text-slate-500">
            Chưa có bản ghi nhật ký hoạt động chi tiết mới. Xem thêm bảng Sổ cái bên dưới.
          </p>
        ) : (
          <div className="space-y-2.5">
            {audit.activityLogs.map((log) => {
              const badge = ACTION_BADGE_MAP[log.actionType] ?? {
                label: log.actionType,
                colorClass: "bg-slate-100 text-slate-700",
              };
              return (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E8EEF9] bg-[#FAFBFD] px-4 py-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${badge.colorClass}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-bold text-[#06162D]">
                        {log.title}
                      </span>
                      {log.relatedOrderCode && (
                        <Link
                          href={`/workspace/${encodeURIComponent(log.relatedOrderCode)}`}
                          className="font-mono text-[11px] font-bold text-[#1D4ED8] hover:underline"
                        >
                          #{log.relatedOrderCode}
                        </Link>
                      )}
                    </div>
                    {log.detail && (
                      <p className="text-[11.5px] text-slate-600">{log.detail}</p>
                    )}
                    {log.counterpartyLabel && (
                      <p className="text-[11px] text-slate-500">
                        Đối tác liên quan:{" "}
                        <strong className="text-slate-700">
                          {log.counterpartyLabel}
                        </strong>
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    {log.amountVnd !== null && (
                      <div className="font-mono text-xs font-extrabold text-[#06162D]">
                        {formatVnd(log.amountVnd)}
                      </div>
                    )}
                    <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      <span>{formatVnDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Immutable Ledger Entries */}
      <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <ArrowUpRight className="h-4 w-4 text-indigo-600" />
          <span>Lịch sử cộng trừ số dư chi tiết ({audit.ledgerEntries.length} giao dịch gần nhất)</span>
        </div>
        {audit.ledgerEntries.length === 0 ? (
          <p className="text-xs italic text-slate-500">Chưa có giao dịch số dư nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Nội dung giao dịch</th>
                  <th className="py-2 pr-3">Số tiền</th>
                  <th className="py-2 pr-3">Số dư sau GD</th>
                  <th className="py-2">Ghi chú / Mã đơn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audit.ledgerEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">
                      {formatVnDateTime(entry.createdAt)}
                    </td>
                    <td className="py-2 pr-3 text-[11px] font-bold text-[#06162D]">
                      {ENTRY_TYPE_LABELS[entry.entryType] ?? entry.entryType}
                    </td>
                    <td
                      className={`py-2 pr-3 font-mono font-bold ${
                        entry.direction === "CREDIT"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {entry.direction === "CREDIT" ? "+" : "-"}
                      {formatVnd(entry.amount)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-700">
                      {formatVnd(entry.balanceAfter)}
                    </td>
                    <td className="py-2 text-slate-600">
                      {entry.orderCode ? (
                        <span className="mr-1.5 font-mono font-bold text-[#1D4ED8]">
                          #{entry.orderCode}
                        </span>
                      ) : null}
                      {entry.note || entry.referenceCode || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
