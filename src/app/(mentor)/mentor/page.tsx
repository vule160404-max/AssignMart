import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  getUserLedgerEntries,
  getUserWalletSummary,
} from "@/modules/ledger/wallet.service";
import { MentorPortalClient } from "@/components/portal/MentorPortalClient";

export const dynamic = "force-dynamic";

export default async function MentorDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/mentor");
  if (user.role !== "MENTOR" && user.role !== "ADMIN") return null;

  const [wallet, ledger, orders] = await Promise.all([
    getUserWalletSummary(user.id),
    getUserLedgerEntries(user.id, 25),
    prisma.order.findMany({
      where: { mentorId: user.id },
      include: {
        category: true,
        client: { select: { publicCode: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const rows = orders.map((o) => {
    const amount = toSafeVndNumber(o.orderAmount);
    const fee = Math.floor((amount * o.platformFeeBps) / 10000);
    return {
      id: o.id,
      orderCode: o.orderCode,
      title: o.title,
      categoryName: o.category.name,
      status: o.status,
      clientAlias: `Khách hàng #${o.client.publicCode}`,
      orderAmount: amount,
      platformFeeBps: o.platformFeeBps,
      estimatedNetPayout: amount - fee,
      mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
      mentorBondLocked: o.mentorBondLocked,
      deadlineAt: o.deadlineAt.toISOString(),
      heartbeat50DoneAt: o.heartbeat50DoneAt?.toISOString() ?? null,
      heartbeat80DoneAt: o.heartbeat80DoneAt?.toISOString() ?? null,
    };
  });

  return (
    <MentorPortalClient
      publicCode={user.publicCode}
      profile={user.mentorProfile}
      savedBankName={user.savedBankName ?? ""}
      savedBankAccountNo={user.savedBankAccountNo ?? ""}
      savedBankAccountHolder={user.savedBankAccountHolder ?? ""}
      initialWallet={wallet}
      initialOrders={rows}
      initialLedger={ledger}
    />
  );
}
