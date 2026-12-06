import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  calculateRequiredMentorBond,
  getTierFeeBps,
} from "@/config/brand";
import { MentorMarketClient } from "@/components/portal/MentorMarketClient";
import {
  ensureInitialCommunitySeedOrders,
  isVirtualSeedEmail,
  sanitizeSeedPrivateInstructionsForMentor,
} from "@/modules/community/seed-orders.service";

export const dynamic = "force-dynamic";

export default async function MentorMarketPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  const [user, sp] = await Promise.all([
    getCurrentUser(),
    searchParams ? searchParams : Promise.resolve({} as { q?: string }),
  ]);
  if (!user) redirect("/login?redirect=/mentor/market");

  const isVerified =
    user.role === "ADMIN" ||
    user.mentorProfile?.verificationStatus === "VERIFIED";
  const tier = user.mentorProfile?.tier ?? "TIER_1_NOVICE";
  const feeBps = getTierFeeBps(tier);

  await ensureInitialCommunitySeedOrders();

  const openOrders = await prisma.order.findMany({
    where: {
      status: "PUBLISHED_OPEN",
      mentorId: null,
    },
    include: {
      category: true,
      client: { select: { publicCode: true, email: true } },
      files: {
        where: { fileStage: "PROMPT_ATTACHMENT" },
        select: { id: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const marketOrders = openOrders.map((o) => {
    const amount = toSafeVndNumber(o.orderAmount);
    const feeAmount = Math.floor((amount * feeBps) / 10000);
    const displayPrivateInstructions = isVirtualSeedEmail(o.client.email)
      ? sanitizeSeedPrivateInstructionsForMentor(
          o.privateInstructions,
          o.publicSummary
        )
      : o.privateInstructions;
    return {
      id: o.id,
      orderCode: o.orderCode,
      title: o.title,
      publicSummary: o.publicSummary,
      privateInstructions: isVerified ? displayPrivateInstructions : null,
      promptFilesCount: o.files.length,
      categoryName: o.category.name,
      categorySlug: o.category.slug,
      academicLevel: o.academicLevel,
      clientAlias: `Khách #${o.client.publicCode.replace(/^#+/, "")}`,
      orderAmount: amount,
      feeBps,
      platformFeeAmount: feeAmount,
      estimatedNetPayout: amount - feeAmount,
      requiredMentorBond: toSafeVndNumber(
        calculateRequiredMentorBond(o.orderAmount, tier)
      ),
      deadlineAt: o.deadlineAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
      isOwnOrder: o.clientId === user.id,
    };
  });

  return (
    <MentorMarketClient
      isVerified={isVerified}
      tier={tier}
      walletAvailable={user.availableBalance}
      initialOrders={marketOrders}
      initialQuery={typeof sp?.q === "string" ? sp.q.trim() : ""}
    />
  );
}
