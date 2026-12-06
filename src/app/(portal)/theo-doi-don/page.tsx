import { redirect } from "next/navigation";
import {
  OrderTrackingClient,
  type TrackedOrderItem,
} from "@/components/portal/OrderTrackingClient";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  searchParams,
}: {
  searchParams?: Promise<{ settled?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/theo-doi-don");
  }
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  const sp = searchParams ? await searchParams : {};
  const highlightedSettledCode =
    typeof sp.settled === "string" ? sp.settled.trim().toUpperCase() : "";

  const whereClause =
    user.role === "ADMIN"
      ? {}
      : {
          OR: [{ clientId: user.id }, { mentorId: user.id }],
        };

  const rawOrders = await prisma.order.findMany({
    where: whereClause,
    include: {
      category: true,
      client: { select: { publicCode: true } },
      mentor: {
        select: {
          publicCode: true,
        },
      },
      files: {
        select: {
          id: true,
          fileStage: true,
          sanitizedFilename: true,
          mimeType: true,
          byteSize: true,
          isUnlockedForClient: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
      review: {
        select: {
          stars: true,
          publicComment: true,
          createdAt: true,
        },
      },
      ledgerEntries: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
    orderBy: { updatedAt: "desc" },
    take: user.role === "ADMIN" ? 50 : 100,
  });

  const orders: TrackedOrderItem[] = rawOrders.map((o) => {
    const amount = toSafeVndNumber(o.orderAmount);
    const fee = Math.floor((amount * o.platformFeeBps) / 10000);
    const rawMentorCode = o.mentor?.publicCode?.replace(/^#+/, "") ?? "";
    const inHouseCode = rawMentorCode.startsWith("M-") ? rawMentorCode : "M-001";

    return {
      id: o.id,
      orderCode: o.orderCode,
      viewerSide:
        o.mentorId === user.id
          ? ("MENTOR" as const)
          : o.clientId === user.id
            ? ("CLIENT" as const)
            : ("ADMIN" as const),
      paymentCode: o.paymentCode,
      title: o.title,
      categoryName: o.category.name,
      academicLevel: o.academicLevel,
      status: o.status,
      orderAmount: amount,
      escrowLockedAmount: toSafeVndNumber(o.escrowLockedAmount),
      mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
      mentorBondLocked: o.mentorBondLocked,
      platformFeeBps: o.platformFeeBps,
      estimatedNetPayout: amount - fee,
      fulfilledInHouse: o.fulfilledInHouse,
      clientAlias: `Khách hàng #${o.client.publicCode.replace(/^#+/, "")}`,
      mentorAlias: o.fulfilledInHouse
        ? `Chuyên gia #${inHouseCode} · Ban Chuyên Môn`
        : o.mentor
          ? `Chuyên gia #${rawMentorCode}`
          : null,
      deadlineAt: o.deadlineAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
      claimedAt: o.claimedAt?.toISOString() ?? null,
      heartbeat50DueAt: o.heartbeat50DueAt?.toISOString() ?? null,
      heartbeat50DoneAt: o.heartbeat50DoneAt?.toISOString() ?? null,
      heartbeat50Note: o.heartbeat50Note ?? null,
      heartbeat80DueAt: o.heartbeat80DueAt?.toISOString() ?? null,
      heartbeat80DoneAt: o.heartbeat80DoneAt?.toISOString() ?? null,
      heartbeat80Note: o.heartbeat80Note ?? null,
      deliveredAt: o.deliveredAt?.toISOString() ?? null,
      acceptedAt: o.acceptedAt?.toISOString() ?? null,
      warrantyEndsAt: o.warrantyEndsAt?.toISOString() ?? null,
      settledAt: o.settledAt?.toISOString() ?? null,
      revisionCount: o.revisionCount,
      promptFilesCount: o.files.filter(
        (f) => f.fileStage === "PROMPT_ATTACHMENT"
      ).length,
      deliverableFilesCount: o.files.filter(
        (f) => f.fileStage === "FINAL_DELIVERABLE"
      ).length,
      files: o.files.map((f) => ({
        id: f.id,
        fileStage: f.fileStage,
        sanitizedFilename: f.sanitizedFilename,
        mimeType: f.mimeType,
        byteSize: f.byteSize,
        createdAt: f.createdAt.toISOString(),
      })),
      review: o.review
        ? {
            stars: o.review.stars,
            publicComment: o.review.publicComment,
            createdAt: o.review.createdAt.toISOString(),
          }
        : null,
      ledgerEntries: o.ledgerEntries.map((e) => ({
        id: e.id,
        entryType: e.entryType,
        direction: e.direction,
        amount: toSafeVndNumber(e.amount),
        note: e.note ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  });

  return (
    <OrderTrackingClient
      viewerRole={user.role}
      viewerAlias={user.displayAlias}
      initialWalletBalance={user.availableBalance}
      initialHighlightedCode={highlightedSettledCode}
      orders={orders}
    />
  );
}
