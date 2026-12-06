import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  computeTelegramWebhookSecret,
  ensureUserTelegramLinkToken,
  handleInboundTelegramUpdate,
  verifyTelegramWebhookSecretHeader,
} from "@/modules/notifications/telegram.service";
import { POST as telegramWebhookPost } from "@/app/api/webhooks/telegram/route";
import {
  acceptDeliverable,
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
  submitDeliverable,
} from "@/modules/orders/order.service";

describe("Telegram Customer & Mentor Order Notification Bot", () => {
  const cleanupUserIds: string[] = [];
  const cleanupOrderIds: string[] = [];

  afterAll(async () => {
    if (cleanupOrderIds.length > 0) {
      await prisma.notificationLog.deleteMany({
        where: { relatedOrderId: { in: cleanupOrderIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.chatMessage.deleteMany({
        where: { room: { orderId: { in: cleanupOrderIds } } },
      });
      await prisma.chatRoom.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.publicActivityEvent.deleteMany({
        where: { orderCode: { startsWith: "UE-" } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: cleanupOrderIds } },
      });
    }
    if (cleanupUserIds.length > 0) {
      await prisma.ledgerEntry.deleteMany({
        where: { wallet: { userId: { in: cleanupUserIds } } },
      });
      await prisma.mentorProfile.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: cleanupUserIds } },
      });
    }
  });

  it("blocks /start linking without web username, links once username is set, and verifies HMAC header", async () => {
    const tag = crypto.randomBytes(3).toString("hex");
    const user = await prisma.user.create({
      data: {
        email: `tg-client-${tag}@example.edu.vn`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-TG${tag.toUpperCase()}`,
        wallet: { create: { availableBalance: 0n } },
      },
    });
    cleanupUserIds.push(user.id);

    const token = await ensureUserTelegramLinkToken(user.id);
    expect(token.startsWith("am_tg_")).toBe(true);

    const fakeBotToken = "123456789:AAFakeBotTokenForHmacVerificationTest";
    const validSecret = computeTelegramWebhookSecret(fakeBotToken);
    expect(verifyTelegramWebhookSecretHeader(fakeBotToken, validSecret)).toBe(
      true
    );
    expect(verifyTelegramWebhookSecretHeader(fakeBotToken, "tampered")).toBe(
      false
    );
    // Multi-byte UTF-8 secret with matching char length must safely return false (never throw RangeError)
    expect(
      verifyTelegramWebhookSecretHeader(fakeBotToken, "đ".repeat(validSecret.length))
    ).toBe(false);

    // Rejects unauthorized webhook POST when bot token configured in setting
    await prisma.systemSetting.upsert({
      where: { key: "NOTIFICATION_CONFIG" },
      update: {
        value: JSON.stringify({ telegramBotToken: fakeBotToken }),
      },
      create: {
        key: "NOTIFICATION_CONFIG",
        value: JSON.stringify({ telegramBotToken: fakeBotToken }),
      },
    });

    const badRes = await telegramWebhookPost(
      new Request("http://localhost/api/webhooks/telegram", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": "wrong-secret",
        },
        body: JSON.stringify({}),
      })
    );
    expect(badRes.status).toBe(401);

    // Clear test setting so outbound notifications log deterministically as LOGGED_DEV
    await prisma.systemSetting.deleteMany({
      where: { key: "NOTIFICATION_CONFIG" },
    });

    // 1. Bare /start without secret token must NOT link any user
    const startInbound = await handleInboundTelegramUpdate({
      update_id: 991000,
      message: {
        chat: { id: 8877665544, type: "private" },
        from: { username: "sinhvien_bk" },
        text: `/start`,
      },
    });
    expect(startInbound.handled).toBe(true);
    expect(startInbound.linkedUserId).toBeUndefined();

    // 2. Typing a public web username MUST NOT link/hijack the victim's Telegram alerts
    await prisma.user.update({
      where: { id: user.id },
      data: { username: `client${tag}` },
    });
    const hijackAttempt = await handleInboundTelegramUpdate({
      update_id: 991001,
      message: {
        chat: { id: 999111222, type: "private" },
        from: { username: "attacker_tg" },
        text: `client${tag}`,
      },
    });
    expect(hijackAttempt.handled).toBe(true);
    expect(hijackAttempt.linkedUserId).toBeUndefined();

    // 3. Using the authenticated single-use cryptographic /start <token> links cleanly
    const inbound = await handleInboundTelegramUpdate({
      update_id: 991002,
      message: {
        chat: { id: 8877665544, type: "private" },
        from: { username: "sinhvien_bk" },
        text: `/start ${token}`,
      },
    });
    expect(inbound.handled).toBe(true);
    expect(inbound.linkedUserId).toBe(user.id);

    const refreshed = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(refreshed.telegramChatId).toBe("8877665544");
    expect(refreshed.telegramUsername).toBe("sinhvien_bk");
    expect(refreshed.notifyTelegram).toBe(true);
    expect(refreshed.telegramLinkToken).toBeNull();

    // 4. Replaying the same single-use token from another chat must fail
    const replayAttempt = await handleInboundTelegramUpdate({
      update_id: 991003,
      message: {
        chat: { id: 777000111, type: "private" },
        from: { username: "replay_attacker" },
        text: `/start ${token}`,
      },
    });
    expect(replayAttempt.linkedUserId).toBeUndefined();
    const stillVictim = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stillVictim.telegramChatId).toBe("8877665544");
  });

  it("dispatches TELEGRAM-only alerts (zero EMAIL) to Client & Mentor with web usernames across order lifecycle", async () => {
    const tag = crypto.randomBytes(3).toString("hex");
    const cat = await prisma.category.upsert({
      where: { slug: "thong-ke-kinh-te-luong" },
      update: {},
      create: {
        slug: "thong-ke-kinh-te-luong",
        name: "Thống kê & Kinh tế lượng",
        sortOrder: 1,
      },
    });

    const client = await prisma.user.create({
      data: {
        email: `tg-ord-client-${tag}@example.edu.vn`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-C${tag.toUpperCase()}`,
        username: `khach${tag}`,
        telegramChatId: "111222333",
        telegramUsername: "khach_dat_bai",
        notifyEmail: true,
        notifyTelegram: true,
        wallet: { create: { availableBalance: 2_000_000n } },
      },
    });
    const mentor = await prisma.user.create({
      data: {
        email: `tg-ord-mentor-${tag}@example.edu.vn`,
        passwordHash: "hash",
        role: "MENTOR",
        publicCode: `M-M${tag.toUpperCase()}`,
        username: `mentor${tag}`,
        telegramChatId: "444555666",
        telegramUsername: "chuyen_gia_stata",
        notifyEmail: true,
        notifyTelegram: true,
        wallet: { create: { availableBalance: 1_000_000n } },
        mentorProfile: {
          create: {
            username: `mentor${tag}`,
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
            degreeLevel: "Thạc sĩ",
          },
        },
      },
    });
    cleanupUserIds.push(client.id, mentor.id);

    const draft = await createOrderDraft({
      clientId: client.id,
      categoryId: cat.id,
      title: "Kiểm thử thông báo đơn hàng song song Email và Telegram",
      publicSummary: "Tóm tắt công khai kiểm thử bot Telegram.",
      privateInstructions: "Hướng dẫn chi tiết nội bộ.",
      orderAmount: 500_000,
      deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
    });
    cleanupOrderIds.push(draft.id);

    await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
    await approveOrderForForum({ orderId: draft.id });
    await claimOrderAsMentor({ orderId: draft.id, mentorId: mentor.id });
    await submitDeliverable({
      orderId: draft.id,
      actorId: mentor.id,
      deliveryNote: "Nộp bản thảo hoàn chỉnh",
    });
    await acceptDeliverable({ orderId: draft.id, clientId: client.id });

    const logs = await prisma.notificationLog.findMany({
      where: { relatedOrderId: draft.id },
    });

    const hasLog = (channel: string, eventType: string) =>
      logs.some((l) => l.channel === channel && l.eventType === eventType);

    expect(hasLog("TELEGRAM", "ORDER_FUNDED_CLIENT")).toBe(true);
    expect(hasLog("TELEGRAM", "ORDER_APPROVED_CLIENT")).toBe(true);
    expect(hasLog("TELEGRAM", "ORDER_CLAIMED_CLIENT")).toBe(true);
    expect(hasLog("TELEGRAM", "ORDER_ASSIGNED_MENTOR")).toBe(true);
    expect(hasLog("TELEGRAM", "ORDER_DELIVERED_CLIENT")).toBe(true);
    expect(hasLog("TELEGRAM", "ORDER_SETTLED_MENTOR")).toBe(true);
    // Customer/Mentor Email notifications must be completely disabled (Telegram-only)
    expect(logs.some((l) => l.channel === "EMAIL")).toBe(false);
  });
});
