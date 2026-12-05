import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function recalculateMentorReputation(
  mentorId: string,
  tx?: Prisma.TransactionClient
) {
  const execute = async (db: Prisma.TransactionClient) => {
    const profile = await db.mentorProfile.findUnique({
      where: { userId: mentorId },
    });
    if (!profile) {
      return null;
    }

    const [settledOrders, reviewsAgg, slashCount, dlpCount] = await Promise.all([
      db.order.findMany({
        where: {
          mentorId,
          status: "SETTLED",
        },
        select: {
          deadlineAt: true,
          deliveredAt: true,
          settledAt: true,
        },
      }),
      db.orderReview.aggregate({
        where: { mentorId },
        _avg: { stars: true },
        _count: { id: true },
      }),
      db.ledgerEntry.count({
        where: {
          wallet: { userId: mentorId },
          entryType: "SLASH_MENTOR_BOND",
        },
      }),
      db.dlpIncident.count({
        where: { offenderUserId: mentorId },
      }),
    ]);

    const settledCount = settledOrders.length;
    const completedOrdersCount = Math.max(
      profile.completedOrdersCount,
      settledCount
    );
    let onTimeCount = 0;
    for (const ord of settledOrders) {
      const finishRef = ord.deliveredAt ?? ord.settledAt;
      if (!finishRef || finishRef.getTime() <= ord.deadlineAt.getTime()) {
        onTimeCount += 1;
      }
    }

    const onTimeRate =
      settledCount > 0
        ? Math.round((onTimeCount / settledCount) * 1000) / 10
        : profile.onTimeRate || 100;

    const avgRating =
      reviewsAgg._count.id > 0 && reviewsAgg._avg.stars !== null
        ? Math.round(reviewsAgg._avg.stars * 100) / 100
        : profile.avgRating || 5.0;

    const baseScore = 100;
    const bonusCompleted = Math.min(80, completedOrdersCount * 3);
    const bonusRating = Math.round((avgRating - 4.0) * 20);
    const penaltySlashes = slashCount * 25;
    const penaltyDlp = dlpCount * 5;
    const reputationScore = Math.max(
      0,
      baseScore + bonusCompleted + bonusRating - penaltySlashes - penaltyDlp
    );

    let nextTier = profile.tier;
    if (!profile.isInHouse && profile.verificationStatus === "VERIFIED") {
      if (completedOrdersCount >= 20 && avgRating >= 4.85 && onTimeRate >= 95 && slashCount === 0) {
        nextTier = "TIER_3_ELITE";
      } else if (completedOrdersCount >= 5 && avgRating >= 4.5 && onTimeRate >= 90) {
        nextTier = "TIER_2_VERIFIED";
      } else if (slashCount >= 2 || avgRating < 4.0) {
        nextTier = "TIER_1_NOVICE";
      }
    }

    const updated = await db.mentorProfile.update({
      where: { userId: mentorId },
      data: {
        completedOrdersCount,
        onTimeRate,
        avgRating,
        reputationScore,
        tier: nextTier,
      },
    });

    return {
      mentorId,
      completedOrdersCount: updated.completedOrdersCount,
      onTimeRate: updated.onTimeRate,
      avgRating: updated.avgRating,
      reputationScore: updated.reputationScore,
      tier: updated.tier,
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute);
}
