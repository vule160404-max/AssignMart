import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  DEFAULT_SSR_LIVE_STATE,
  LIVE_ORDERS_BASE,
  LIVE_ORDERS_MAX,
  LIVE_ORDERS_MIN,
  LIVE_ORDERS_TICK_INTERVAL_MS,
  applyTenMinuteOrderJitter,
  computeInitialLiveState,
} from "@/lib/live-metrics";
import { getUnifiedWorkspaceNav } from "@/config/navigation";
import { SHOWCASE_ORDERS } from "@/data/showcase-orders";
import { listCommunityBoardOrders } from "@/modules/community/seed-orders.service";
import {
  acceptDeliverable,
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
} from "@/modules/orders/order.service";
import {
  ChatAccessError,
  SETTLED_FILE_RETENTION_DAYS,
  getOrderChatMessages,
  purgeExpiredSettledOrderFiles,
  sendOrderMessage,
  streamProtectedOrderFile,
  uploadOrderDeliverable,
} from "@/modules/chat/chat.service";

async function makeSimplePdf(text: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 320]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText(text, { x: 40, y: 260, size: 14, font });
  return Buffer.from(await doc.save());
}

describe("Settlement Lock + 7-Day File Vault, Open Sảnh Đơn, CTV Nav & 50-Order Baseline", () => {
  const createdOrderIds: string[] = [];
  const createdOrderCodes: string[] = [];
  const createdUserIds: string[] = [];

  afterAll(async () => {
    for (const code of createdOrderCodes) {
      await fs
        .rm(path.resolve(process.cwd(), "storage", "orders", code), {
          recursive: true,
          force: true,
        })
        .catch(() => undefined);
    }
    if (createdOrderCodes.length > 0) {
      await prisma.publicActivityEvent.deleteMany({
        where: { orderCode: { in: createdOrderCodes } },
      });
    }
    for (const orderId of createdOrderIds) {
      await prisma.orderFile.deleteMany({ where: { orderId } });
      await prisma.chatMessage.deleteMany({ where: { room: { orderId } } });
      await prisma.chatRoom.deleteMany({ where: { orderId } });
      await prisma.dispute.deleteMany({ where: { orderId } });
      await prisma.dlpIncident.deleteMany({ where: { orderId } });
      await prisma.ledgerEntry.deleteMany({ where: { orderId } });
      await prisma.paymentIntent.deleteMany({ where: { orderId } });
      await prisma.order.deleteMany({ where: { id: orderId } });
    }
    for (const userId of createdUserIds) {
      await prisma.dlpIncident.deleteMany({ where: { offenderUserId: userId } });
      await prisma.ledgerEntry.deleteMany({ where: { wallet: { userId } } });
      await prisma.wallet.deleteMany({ where: { userId } });
      await prisma.mentorProfile.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  });

  it("locks chat room on settlement, preserves chat for Admin, blocks non-Admin files after 7 days, and purges expired files", async () => {
    const tag = crypto.randomBytes(4).toString("hex");
    const [client, mentor, admin] = await Promise.all([
      prisma.user.create({
        data: {
          email: `settle-client-${tag}@test.local`,
          passwordHash: "test-hash",
          role: "CLIENT",
          publicCode: `K-ST${tag.slice(0, 4).toUpperCase()}`,
          username: `stclient${tag}`,
          wallet: {
            create: { availableBalance: 2_000_000n, lockedClientEscrow: 0n, lockedMentorBond: 0n },
          },
        },
      }),
      prisma.user.create({
        data: {
          email: `settle-mentor-${tag}@test.local`,
          passwordHash: "test-hash",
          role: "MENTOR",
          publicCode: `M-ST${tag.slice(0, 4).toUpperCase()}`,
          username: `stmentor${tag}`,
          wallet: {
            create: { availableBalance: 1_000_000n, lockedClientEscrow: 0n, lockedMentorBond: 0n },
          },
          mentorProfile: {
            create: {
              verificationStatus: "VERIFIED",
              tier: "TIER_2_VERIFIED",
              degreeLevel: "Thạc sĩ",
              specialties: JSON.stringify(["SPSS", "Kinh tế lượng"]),
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          email: `settle-admin-${tag}@test.local`,
          passwordHash: "test-hash",
          role: "ADMIN",
          publicCode: `AD-ST${tag.slice(0, 4).toUpperCase()}`,
          username: `stadmin${tag}`,
        },
      }),
    ]);
    createdUserIds.push(client.id, mentor.id, admin.id);

    const category = await prisma.category.findFirstOrThrow();
    const draft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      academicLevel: "UNDERGRAD",
      title: `Kiểm thử khóa chat & lưu file 7 ngày ${tag}`,
      publicSummary: "Yêu cầu kiểm thử toàn luồng chốt đơn và lưu trữ file sau nghiệm thu.",
      privateInstructions: "Hướng dẫn nội bộ cho bài kiểm thử chốt đơn & lưu file 7 ngày.",
      orderAmount: 500_000,
      deadlineAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    });
    createdOrderIds.push(draft.id);
    createdOrderCodes.push(draft.orderCode);

    await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
    await approveOrderForForum({ orderId: draft.id });
    await claimOrderAsMentor({ orderId: draft.id, mentorId: mentor.id });

    await sendOrderMessage({
      orderCode: draft.orderCode,
      senderId: client.id,
      text: "Chào cố vấn, nhờ gửi bản xem trước giúp mình.",
    });

    const pdfBuf = await makeSimplePdf("AssignMart Preview PDF Test");
    const finalBuf = Buffer.from("Final deliverable binary content", "utf8");
    const delivered = await uploadOrderDeliverable({
      orderCode: draft.orderCode,
      uploaderId: mentor.id,
      buffer: finalBuf,
      filename: "ban-hoan-chinh.zip",
      mimeType: "application/zip",
      previewPdf: {
        buffer: pdfBuf,
        filename: "xem-truoc.pdf",
        mimeType: "application/pdf",
      },
      caption: "Gửi bản xem trước và bản hoàn chỉnh.",
    });

    await acceptDeliverable({ orderCode: draft.orderCode, clientId: client.id });

    // 1. Chat room must be locked after settlement
    const room = await prisma.chatRoom.findUnique({ where: { orderId: draft.id } });
    expect(room?.isLocked).toBe(true);

    // Non-admin sending a message after settlement is blocked
    await expect(
      sendOrderMessage({
        orderCode: draft.orderCode,
        senderId: client.id,
        text: "Nhắn thêm sau khi chốt đơn",
      })
    ).rejects.toThrow(ChatAccessError);

    // 2. Admin can still inspect all preserved chat logs for dispute audit
    const adminLogs = await getOrderChatMessages({
      orderCode: draft.orderCode,
      requesterId: admin.id,
    });
    expect(adminLogs.messages.length).toBeGreaterThanOrEqual(2);

    // 3. Within 7 days, client can download the unlocked final file & preview file
    const downloadOk = await streamProtectedOrderFile({
      orderCode: draft.orderCode,
      fileId: delivered.deliverableFile.id,
      requesterId: client.id,
    });
    expect(downloadOk.buffer.length).toBeGreaterThan(0);

    // 4. Simulate 8 days after settlement: non-Admin receives 410 expiration error
    const eightDaysAgo = new Date(
      Date.now() - (SETTLED_FILE_RETENTION_DAYS + 1) * 24 * 60 * 60 * 1000
    );
    await prisma.order.update({
      where: { id: draft.id },
      data: { settledAt: eightDaysAgo },
    });

    await expect(
      streamProtectedOrderFile({
        orderCode: draft.orderCode,
        fileId: delivered.deliverableFile.id,
        requesterId: client.id,
      })
    ).rejects.toMatchObject({ statusCode: 410 });

    // 5. Purge sweep removes expired files while preserving chat logs for Admin
    const purgeResult = await purgeExpiredSettledOrderFiles(new Date());
    expect(purgeResult.purgedFilesCount).toBeGreaterThanOrEqual(2);

    const remainingFiles = await prisma.orderFile.count({
      where: { orderId: draft.id },
    });
    expect(remainingFiles).toBe(0);

    const preservedMessages = await prisma.chatMessage.count({
      where: { room: { orderId: draft.id } },
    });
    expect(preservedMessages).toBeGreaterThanOrEqual(2);
  });

  it("ensures every Sảnh đơn order (static showcase & community board) is Đang tìm cố vấn", async () => {
    expect(SHOWCASE_ORDERS.length).toBeGreaterThan(0);
    for (const item of SHOWCASE_ORDERS) {
      expect(item.status).toBe("open");
      expect(item.statusLabel).toBe("Đang tìm cố vấn");
    }

    const boardOrders = await listCommunityBoardOrders(30);
    expect(boardOrders.length).toBeGreaterThan(0);
    for (const order of boardOrders) {
      expect(order.status).toBe("PUBLISHED_OPEN");
      expect(order.statusLabelVi).toBe("Đang tìm cố vấn");
    }
  });

  it("configures CTV navigation tab correctly across VERIFIED, PENDING, and unregistered users", () => {
    const verifiedNav = getUnifiedWorkspaceNav({
      role: "MENTOR",
      mentorProfile: { verificationStatus: "VERIFIED" },
    });
    expect(verifiedNav.find((n) => n.href === "/mentor/kyc")?.label).toBe("CTV");

    const pendingNav = getUnifiedWorkspaceNav({
      role: "CLIENT",
      mentorProfile: { verificationStatus: "PENDING" },
    });
    expect(pendingNav.find((n) => n.href === "/mentor/kyc")?.label).toBe(
      "CTV · Chờ duyệt"
    );

    const noneNav = getUnifiedWorkspaceNav({
      role: "CLIENT",
      mentorProfile: null,
    });
    expect(noneNav.find((n) => n.href === "/mentor/kyc")?.label).toBe(
      "Đăng ký CTV"
    );
  });

  it("anchors homepage active orders around 50 with ±1..3 fluctuation every 10 minutes", () => {
    expect(LIVE_ORDERS_BASE).toBe(50);
    expect(LIVE_ORDERS_MIN).toBe(47);
    expect(LIVE_ORDERS_MAX).toBe(53);
    expect(LIVE_ORDERS_TICK_INTERVAL_MS).toBe(10 * 60 * 1000);
    expect(DEFAULT_SSR_LIVE_STATE.activeOrders).toBe(50);

    for (let bucket = 0; bucket < 24; bucket += 1) {
      const state = computeInitialLiveState(
        new Date(Date.UTC(2026, 11, 6, 0, 0, 0) + bucket * LIVE_ORDERS_TICK_INTERVAL_MS)
      );
      expect(state.activeOrders).toBeGreaterThanOrEqual(LIVE_ORDERS_MIN);
      expect(state.activeOrders).toBeLessThanOrEqual(LIVE_ORDERS_MAX);
    }

    let curr = DEFAULT_SSR_LIVE_STATE;
    for (let step = 0; step < 30; step += 1) {
      const next = applyTenMinuteOrderJitter(curr, (step * 0.37) % 1);
      const diff = Math.abs(next.activeOrders - curr.activeOrders);
      expect(diff).toBeGreaterThanOrEqual(1);
      expect(diff).toBeLessThanOrEqual(3);
      expect(next.activeOrders).toBeGreaterThanOrEqual(LIVE_ORDERS_MIN);
      expect(next.activeOrders).toBeLessThanOrEqual(LIVE_ORDERS_MAX);
      curr = next;
    }
  });
});
