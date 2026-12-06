import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  calculateRequiredMentorBond,
  getTierFeeBps,
} from "@/config/brand";
import { MentorMarketClient } from "@/components/portal/MentorMarketClient";

export const dynamic = "force-dynamic";

export default async function MentorMarketPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/mentor/market");
  if (user.role !== "MENTOR" && user.role !== "ADMIN") return null;

  const isVerified =
    user.role === "ADMIN" ||
    user.mentorProfile?.verificationStatus === "VERIFIED";
  const tier = user.mentorProfile?.tier ?? "TIER_1_NOVICE";
  const feeBps = getTierFeeBps(tier);

  const openOrders = await prisma.order.findMany({
    where: {
      status: "PUBLISHED_OPEN",
      mentorId: null,
    },
    include: {
      category: true,
      client: { select: { publicCode: true } },
      files: {
        where: { fileStage: "PROMPT_ATTACHMENT" },
        select: {
          id: true,
          sanitizedFilename: true,
          byteSize: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const marketOrders = openOrders.map((o) => {
    const amount = toSafeVndNumber(o.orderAmount);
    const feeAmount = Math.floor((amount * feeBps) / 10000);
    return {
      id: o.id,
      orderCode: o.orderCode,
      title: o.title,
      publicSummary: o.publicSummary,
      privateInstructions: isVerified ? o.privateInstructions : null,
      promptFiles: isVerified ? o.files : [],
      categoryName: o.category.name,
      academicLevel: o.academicLevel,
      clientAlias: `Khách hàng #${o.client.publicCode}`,
      orderAmount: amount,
      feeBps,
      platformFeeAmount: feeAmount,
      estimatedNetPayout: amount - feeAmount,
      requiredMentorBond: toSafeVndNumber(
        calculateRequiredMentorBond(o.orderAmount, tier)
      ),
      deadlineAt: o.deadlineAt.toISOString(),
      isOwnOrder: o.clientId === user.id,
    };
  });

  return (
    <MentorMarketClient
      isVerified={isVerified}
      tier={tier}
      walletAvailable={user.availableBalance}
      initialOrders={marketOrders}
    />
  );
}
