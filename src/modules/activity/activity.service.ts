import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";

export type UserActivityActionType =
  | "ACCOUNT_REGISTERED"
  | "USERNAME_SET"
  | "TELEGRAM_LINKED"
  | "WALLET_DEPOSIT"
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_FUNDED"
  | "ORDER_APPROVED"
  | "ORDER_REJECTED"
  | "ORDER_CANCELLED"
  | "ORDER_CLAIMED"
  | "ORDER_ASSIGNED"
  | "ORDER_DELIVERED"
  | "ORDER_REVISION"
  | "ORDER_SETTLED"
  | "WITHDRAWAL_REQUESTED"
  | "WITHDRAWAL_APPROVED"
  | "WITHDRAWAL_REJECTED"
  | "BANK_ACCOUNT_LOCKED"
  | "KYC_SUBMITTED"
  | "KYC_APPROVED"
  | "KYC_REJECTED"
  | "DISPUTE_OPENED"
  | "DISPUTE_RESOLVED"
  | "PLAGIARISM_CHECK_PAID";

export interface RecordUserActivityInput {
  userId: string;
  actorRole?: string;
  actionType: UserActivityActionType;
  title: string;
  detail?: string;
  amountVnd?: bigint | number | null;
  relatedOrderId?: string | null;
  relatedOrderCode?: string | null;
  counterpartyLabel?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Records an immutable audit entry in `UserActivityLog` for a Client or Mentor.
 * Fire-and-forget safe: never throws to break the primary transaction.
 */
export async function recordUserActivity(
  input: RecordUserActivityInput
): Promise<void> {
  try {
    const amountBig =
      input.amountVnd === undefined || input.amountVnd === null
        ? null
        : typeof input.amountVnd === "bigint"
          ? input.amountVnd
          : BigInt(Math.round(input.amountVnd));

    let resolvedRole = input.actorRole;
    if (!resolvedRole) {
      const u = await prisma.user.findUnique({
        where: { id: input.userId },
        select: { role: true },
      });
      resolvedRole = u?.role || "CLIENT";
    }

    await prisma.userActivityLog.create({
      data: {
        userId: input.userId,
        actorRole: resolvedRole,
        actionType: input.actionType,
        title: input.title.slice(0, 200),
        detail: (input.detail ?? "").slice(0, 500),
        amountVnd: amountBig,
        relatedOrderId: input.relatedOrderId ?? null,
        relatedOrderCode: input.relatedOrderCode ?? null,
        counterpartyLabel: input.counterpartyLabel ?? null,
        metadataJson: input.metadata ? JSON.stringify(input.metadata) : "{}",
      },
    });
  } catch {
    // Non-fatal audit write
  }
}

export interface RecentDepositItem {
  id: string;
  amount: number;
  referenceCode: string | null;
  note: string | null;
  createdAt: Date;
}

/**
 * Returns the N most recent verified wallet deposits (`DEPOSIT_WEBHOOK`) for a user.
 */
export async function getRecentUserDeposits(
  userId: string,
  limit = 3
): Promise<RecentDepositItem[]> {
  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!wallet) return [];

  const rows = await prisma.ledgerEntry.findMany({
    where: {
      walletId: wallet.id,
      entryType: "DEPOSIT_WEBHOOK",
      direction: "CREDIT",
    },
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(limit, 20)),
  });

  return rows.map((r) => ({
    id: r.id,
    amount: toSafeVndNumber(r.amount),
    referenceCode: r.referenceCode ?? null,
    note: r.note ?? null,
    createdAt: r.createdAt,
  }));
}

export function formatVnDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export async function getUserFullActivityAudit(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      wallet: true,
      mentorProfile: true,
      activityLogs: {
        orderBy: { createdAt: "desc" },
        take: 120,
      },
      withdrawalRequests: {
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      clientOrders: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          mentor: {
            select: {
              id: true,
              publicCode: true,
              username: true,
              mentorProfile: { select: { username: true } },
            },
          },
          category: { select: { name: true } },
        },
      },
      mentorOrders: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          client: {
            select: {
              id: true,
              publicCode: true,
              username: true,
            },
          },
          category: { select: { name: true } },
        },
      },
    },
  });

  if (!user) return null;

  const ledgerEntries = user.wallet
    ? await prisma.ledgerEntry.findMany({
        where: { walletId: user.wallet.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          order: {
            select: {
              orderCode: true,
              title: true,
              client: { select: { publicCode: true, username: true } },
              mentor: {
                select: {
                  publicCode: true,
                  username: true,
                  mentorProfile: { select: { username: true } },
                },
              },
            },
          },
        },
      })
    : [];

  const recentDeposits = ledgerEntries
    .filter((e) => e.entryType === "DEPOSIT_WEBHOOK" && e.direction === "CREDIT")
    .slice(0, 10)
    .map((e) => ({
      id: e.id,
      amount: toSafeVndNumber(e.amount),
      referenceCode: e.referenceCode,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    }));

  const totalDeposited = ledgerEntries
    .filter((e) => e.entryType === "DEPOSIT_WEBHOOK" && e.direction === "CREDIT")
    .reduce((acc, e) => acc + toSafeVndNumber(e.amount), 0);

  const totalWithdrawnApproved = user.withdrawalRequests
    .filter((w) => w.status === "APPROVED_PAID")
    .reduce((acc, w) => acc + toSafeVndNumber(w.amount), 0);

  const canonicalUsername =
    user.username || user.mentorProfile?.username || null;

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      publicCode: user.publicCode,
      username: canonicalUsername,
      phone: user.phone,
      telegramChatId: user.telegramChatId,
      telegramUsername: user.telegramUsername,
      notifyEmail: user.notifyEmail,
      notifyTelegram: user.notifyTelegram,
      savedBankName: user.savedBankName,
      savedBankAccountNo: user.savedBankAccountNo,
      savedBankAccountHolder: user.savedBankAccountHolder,
      createdAt: user.createdAt.toISOString(),
    },
    wallet: {
      availableBalance: toSafeVndNumber(user.wallet?.availableBalance ?? 0n),
      lockedClientEscrow: toSafeVndNumber(user.wallet?.lockedClientEscrow ?? 0n),
      lockedMentorBond: toSafeVndNumber(user.wallet?.lockedMentorBond ?? 0n),
      pendingClearance: toSafeVndNumber(user.wallet?.pendingClearance ?? 0n),
      totalDeposited,
      totalWithdrawnApproved,
    },
    recentDeposits,
    activityLogs: user.activityLogs.map((a) => ({
      id: a.id,
      actorRole: a.actorRole,
      actionType: a.actionType,
      title: a.title,
      detail: a.detail,
      amountVnd: a.amountVnd !== null ? toSafeVndNumber(a.amountVnd) : null,
      relatedOrderId: a.relatedOrderId,
      relatedOrderCode: a.relatedOrderCode,
      counterpartyLabel: a.counterpartyLabel,
      createdAt: a.createdAt.toISOString(),
    })),
    ledgerEntries: ledgerEntries.map((e) => ({
      id: e.id,
      entryType: e.entryType,
      bucket: e.bucket,
      direction: e.direction,
      amount: toSafeVndNumber(e.amount),
      balanceAfter: toSafeVndNumber(e.balanceAfter),
      referenceCode: e.referenceCode,
      note: e.note,
      orderCode: e.order?.orderCode ?? null,
      orderTitle: e.order?.title ?? null,
      createdAt: e.createdAt.toISOString(),
    })),
    withdrawalRequests: user.withdrawalRequests.map((w) => ({
      id: w.id,
      withdrawalCode: w.withdrawalCode,
      amount: toSafeVndNumber(w.amount),
      bankName: w.bankName,
      bankCode: w.bankCode,
      bankAccountNo: w.bankAccountNoEncrypted,
      bankAccountHolder: w.bankAccountHolder,
      status: w.status,
      note: w.note,
      telegramSent: w.telegramSent,
      createdAt: w.createdAt.toISOString(),
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
    })),
    clientOrders: user.clientOrders.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      title: o.title,
      categoryName: o.category.name,
      status: o.status,
      orderAmount: toSafeVndNumber(o.orderAmount),
      escrowLockedAmount: toSafeVndNumber(o.escrowLockedAmount),
      mentorLabel: o.mentor
        ? `${o.mentor.username || o.mentor.mentorProfile?.username ? `@${o.mentor.username || o.mentor.mentorProfile?.username} ` : ""}(#${o.mentor.publicCode})`
        : "Chưa có người nhận",
      deadlineAt: o.deadlineAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
    })),
    mentorOrders: user.mentorOrders.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      title: o.title,
      categoryName: o.category.name,
      status: o.status,
      orderAmount: toSafeVndNumber(o.orderAmount),
      mentorBondLocked: o.mentorBondLocked
        ? toSafeVndNumber(o.mentorBondAmount)
        : 0,
      clientLabel: `${o.client.username ? `@${o.client.username} ` : ""}(#${o.client.publicCode})`,
      deadlineAt: o.deadlineAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
    })),
  };
}
