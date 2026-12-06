import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { autoAcceptExpiredDeliverables } from "@/modules/orders/order.service";
import { purgeExpiredSettledOrderFiles } from "@/modules/chat/chat.service";
import { sendMentorMilestoneReminderTelegram } from "@/modules/notifications/telegram.service";
import { isVirtualSeedEmail } from "@/modules/community/seed-orders.service";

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
  isVirtualSeed: boolean;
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
      AND: [
        {
          OR: [{ mentorId: { not: null } }, { fulfilledInHouse: true }],
        },
      ],
    },
    include: {
      client: {
        select: {
          email: true,
        },
      },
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
      isVirtualSeed: isVirtualSeedEmail(ord.client.email),
    });
  }

  return alerts;
}

export interface ScheduledSweepResult {
  settledCount: number;
  settledCodes: string[];
  purgedExpiredFilesCount: number;
  remindersTriggeredCount: number;
  reminders: Array<{
    orderCode: string;
    reminderKind: "HEARTBEAT_50_SOON" | "HEARTBEAT_80_SOON" | "DEADLINE_6H_SOON";
    sent: boolean;
    status?: string;
  }>;
}

const HEARTBEAT_REMINDER_LEAD_MS = 4 * 60 * 60 * 1000;
const DEADLINE_REMINDER_LEAD_MS = 6 * 60 * 60 * 1000;
const DEADLINE_OVERDUE_CUTOFF_MS = 24 * 60 * 60 * 1000;

export async function runScheduledOrderSweep(
  referenceNow: Date = new Date()
): Promise<ScheduledSweepResult> {
  const [settled, purgeRes] = await Promise.all([
    autoAcceptExpiredDeliverables(referenceNow),
    purgeExpiredSettledOrderFiles(referenceNow).catch(() => ({
      purgedFilesCount: 0,
      affectedOrdersCount: 0,
    })),
  ]);

  const activeOrders = await prisma.order.findMany({
    where: {
      status: { in: ["IN_PROGRESS", "REVISION_REQUESTED"] },
      mentorId: { not: null },
      fulfilledInHouse: false,
    },
    select: {
      id: true,
      orderCode: true,
      title: true,
      status: true,
      mentorId: true,
      heartbeat50DueAt: true,
      heartbeat50DoneAt: true,
      heartbeat80DueAt: true,
      heartbeat80DoneAt: true,
      deadlineAt: true,
      deliveredAt: true,
    },
    orderBy: { deadlineAt: "asc" },
  });

  const nowMs = referenceNow.getTime();
  const reminders: ScheduledSweepResult["reminders"] = [];

  for (const ord of activeOrders) {
    if (!ord.mentorId) continue;

    const candidates: Array<{
      kind: "HEARTBEAT_50_SOON" | "HEARTBEAT_80_SOON" | "DEADLINE_6H_SOON";
      dueAt: Date;
    }> = [];

    if (
      ord.status === "IN_PROGRESS" &&
      !ord.heartbeat50DoneAt &&
      ord.heartbeat50DueAt &&
      ord.heartbeat50DueAt.getTime() - nowMs <= HEARTBEAT_REMINDER_LEAD_MS
    ) {
      candidates.push({
        kind: "HEARTBEAT_50_SOON",
        dueAt: ord.heartbeat50DueAt,
      });
    }

    if (
      ord.status === "IN_PROGRESS" &&
      Boolean(ord.heartbeat50DoneAt) &&
      !ord.heartbeat80DoneAt &&
      ord.heartbeat80DueAt &&
      ord.heartbeat80DueAt.getTime() - nowMs <= HEARTBEAT_REMINDER_LEAD_MS
    ) {
      candidates.push({
        kind: "HEARTBEAT_80_SOON",
        dueAt: ord.heartbeat80DueAt,
      });
    }

    if (
      !ord.deliveredAt &&
      ord.deadlineAt.getTime() - nowMs <= DEADLINE_REMINDER_LEAD_MS &&
      ord.deadlineAt.getTime() > nowMs - DEADLINE_OVERDUE_CUTOFF_MS
    ) {
      candidates.push({
        kind: "DEADLINE_6H_SOON",
        dueAt: ord.deadlineAt,
      });
    }

    for (const item of candidates) {
      const eventType = `REMINDER_${item.kind}`;
      const alreadyLogged = await prisma.notificationLog.findFirst({
        where: {
          relatedOrderId: ord.id,
          eventType,
          status: { in: ["SENT", "LOGGED_DEV"] },
        },
        select: { id: true },
      });
      if (alreadyLogged) {
        continue;
      }

      const res = await sendMentorMilestoneReminderTelegram({
        mentorId: ord.mentorId,
        orderId: ord.id,
        orderCode: ord.orderCode,
        orderTitle: ord.title,
        reminderKind: item.kind,
        dueAt: item.dueAt,
      });

      if (!res.skipped) {
        reminders.push({
          orderCode: ord.orderCode,
          reminderKind: item.kind,
          sent: res.sent,
          status: res.status,
        });
      }
    }
  }

  return {
    settledCount: settled.count,
    settledCodes: settled.settledCodes,
    purgedExpiredFilesCount: purgeRes.purgedFilesCount,
    remindersTriggeredCount: reminders.length,
    reminders,
  };
}
