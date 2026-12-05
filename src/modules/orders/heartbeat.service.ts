import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";

export function computeHeartbeatDeadlines(
  claimedAt: Date,
  deadlineAt: Date
): {
  heartbeat50DueAt: Date;
  heartbeat80DueAt: Date;
} {
  const startMs = claimedAt.getTime();
  const endMs = deadlineAt.getTime();
  // Ensure minimum 1-hour span even on ultra-urgent orders
  const spanMs = Math.max(60 * 60 * 1000, endMs - startMs);

  return {
    heartbeat50DueAt: new Date(startMs + Math.floor(spanMs * 0.5)),
    heartbeat80DueAt: new Date(startMs + Math.floor(spanMs * 0.8)),
  };
}

export interface OverdueHeartbeatAlert {
  orderId: string;
  orderCode: string;
  title: string;
  missedStage: "50%" | "80%";
  dueAt: string;
  deadlineAt: string;
  mentorAlias: string;
  mentorBondAmount: number;
  fulfilledInHouse: boolean;
}

export async function scanOverdueHeartbeats(
  referenceNow: Date = new Date()
): Promise<OverdueHeartbeatAlert[]> {
  const inProgressOrders = await prisma.order.findMany({
    where: {
      status: "IN_PROGRESS",
      OR: [
        {
          heartbeat50DoneAt: null,
          heartbeat50DueAt: { lt: referenceNow },
        },
        {
          heartbeat80DoneAt: null,
          heartbeat80DueAt: { lt: referenceNow },
        },
      ],
    },
    include: {
      mentor: {
        select: {
          publicCode: true,
        },
      },
    },
    orderBy: {
      deadlineAt: "asc",
    },
  });

  const alerts: OverdueHeartbeatAlert[] = [];

  for (const ord of inProgressOrders) {
    const missed50 =
      !ord.heartbeat50DoneAt &&
      ord.heartbeat50DueAt !== null &&
      ord.heartbeat50DueAt.getTime() < referenceNow.getTime();

    const missedStage: "50%" | "80%" = missed50 ? "50%" : "80%";
    const dueDate = missed50 ? ord.heartbeat50DueAt! : ord.heartbeat80DueAt!;
    const mentorCode = ord.fulfilledInHouse
      ? "M-001"
      : ord.mentor?.publicCode ?? "M-UNKNOWN";

    alerts.push({
      orderId: ord.id,
      orderCode: ord.orderCode,
      title: ord.title,
      missedStage,
      dueAt: dueDate.toISOString(),
      deadlineAt: ord.deadlineAt.toISOString(),
      mentorAlias: ord.fulfilledInHouse
        ? `Chuyên gia #${mentorCode} • Ban Chuyên Môn`
        : `Chuyên gia #${mentorCode}`,
      mentorBondAmount: toSafeVndNumber(ord.mentorBondAmount),
      fulfilledInHouse: ord.fulfilledInHouse,
    });
  }

  return alerts;
}
