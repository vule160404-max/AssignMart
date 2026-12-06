import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  getUserLedgerEntries,
  getUserWalletSummary,
} from "@/modules/ledger/wallet.service";
import { ClientDashboardClient } from "@/components/portal/ClientDashboardClient";

export const dynamic = "force-dynamic";

export default async function ClientDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/client");

  const [wallet, ledger, orders] = await Promise.all([
    getUserWalletSummary(user.id),
    getUserLedgerEntries(user.id, 25),
    prisma.order.findMany({
      where: { clientId: user.id },
      include: {
        category: true,
        mentor: {
          select: {
            publicCode: true,
            mentorProfile: { select: { verifiedBadgeLabel: true } },
          },
        },
        review: { select: { stars: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const orderRows = orders.map((o) => {
    const rawMentorCode = o.mentor?.publicCode?.replace(/^#+/, "") ?? "";
    const inHouseCode = rawMentorCode.startsWith("M-") ? rawMentorCode : "M-001";
    return {
      id: o.id,
      orderCode: o.orderCode,
      paymentCode: o.paymentCode,
      title: o.title,
      publicSummary: o.publicSummary,
      privateInstructions: o.privateInstructions,
      categoryName: o.category.name,
      academicLevel: o.academicLevel,
      status: o.status,
      orderAmount: toSafeVndNumber(o.orderAmount),
      escrowLockedAmount: toSafeVndNumber(o.escrowLockedAmount),
      mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
      mentorBondLocked: o.mentorBondLocked,
      fulfilledInHouse: o.fulfilledInHouse,
      mentorAlias: o.fulfilledInHouse
        ? `Chuyên gia #${inHouseCode} • Ban Chuyên Môn`
        : o.mentor
          ? `Chuyên gia #${rawMentorCode}${o.mentor.mentorProfile?.verifiedBadgeLabel ? ` • ${o.mentor.mentorProfile.verifiedBadgeLabel}` : ""}`
          : null,
      deadlineAt: o.deadlineAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
      hasReview: Boolean(o.review),
    };
  });

  return (
    <ClientDashboardClient
      publicCode={user.publicCode}
      memberBadgeLabel={user.memberBadgeLabel}
      totalClientSpentVnd={user.totalClientSpentVnd ?? 0}
      initialWallet={wallet}
      initialOrders={orderRows}
      initialLedger={ledger}
      bankAccounts={user.bankAccounts ?? []}
      hasWithdrawalPin={Boolean(user.hasWithdrawalPin)}
    />
  );
}
