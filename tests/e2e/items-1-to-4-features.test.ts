import crypto from "node:crypto";
import vm from "node:vm";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  authenticateOrCreateGoogleUser,
  completeUserOnboarding,
  setUserUsername,
} from "@/lib/auth";
import {
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
  submitDeliverable,
  updateOpenOrderByClient,
} from "@/modules/orders/order.service";
import {
  streamProtectedOrderFile,
  uploadOrderPromptAttachment,
} from "@/modules/chat/chat.service";
import { runScheduledOrderSweep } from "@/modules/orders/heartbeat.service";
import { POST as cronRemindersPost } from "@/app/api/cron/reminders/route";
import { generateGoogleAppsScriptBridgeCode } from "@/modules/payments/gas-bridge-template";

describe("Items 1–4 Feature Suite (Brief Upload, Telegram Reminder Cron, Open-Order Edit, Admin Search)", () => {
  const tag = crypto.randomBytes(3).toString("hex");
  const cleanupUserIds: string[] = [];
  const cleanupOrderIds: string[] = [];

  afterAll(async () => {
    if (cleanupOrderIds.length > 0) {
      await prisma.notificationLog.deleteMany({
        where: { relatedOrderId: { in: cleanupOrderIds } },
      });
      await prisma.chatMessage.deleteMany({
        where: { room: { orderId: { in: cleanupOrderIds } } },
      });
      await prisma.chatRoom.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.orderFile.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.paymentIntent.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: cleanupOrderIds } },
      });
    }
    if (cleanupUserIds.length > 0) {
      await prisma.userActivityLog.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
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

  it("covers Mục 1 (prompt PDF upload & verified mentor preview gate), Mục 3 (open-order edit + post-claim lock), Mục 2 (deduped Telegram reminders + 72h auto-settle + GAS HMAC cron), and Mục 4 (admin member/username query)", async () => {
    const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
    const prevCronSecret = process.env.CRON_SECRET;
    delete process.env.TELEGRAM_BOT_TOKEN;
    process.env.CRON_SECRET = "test-cron-secret-2026";

    try {
      const client = await authenticateOrCreateGoogleUser({
        googleId: `g-f14-client-${tag}`,
        email: `f14-client-${tag}@gmail.com`,
        name: "Client F14",
        emailVerified: true,
      });
      const verifiedMentorInit = await authenticateOrCreateGoogleUser({
        googleId: `g-f14-vmentor-${tag}`,
        email: `f14-vmentor-${tag}@gmail.com`,
        name: "Verified Mentor F14",
        emailVerified: true,
      });
      const pendingMentorInit = await authenticateOrCreateGoogleUser({
        googleId: `g-f14-pmentor-${tag}`,
        email: `f14-pmentor-${tag}@gmail.com`,
        name: "Pending Mentor F14",
        emailVerified: true,
      });
      cleanupUserIds.push(client.id, verifiedMentorInit.id, pendingMentorInit.id);

      const verifiedMentor = await completeUserOnboarding({
        userId: verifiedMentorInit.id,
        role: "MENTOR",
        phone: "0912345671",
        username: `ctvf${tag}`,
      });
      const pendingMentor = await completeUserOnboarding({
        userId: pendingMentorInit.id,
        role: "MENTOR",
        phone: "0912345672",
        username: `pctvf${tag}`,
      });

      await setUserUsername({ userId: client.id, username: `khachf${tag}` });

      await prisma.user.update({
        where: { id: verifiedMentor.id },
        data: {
          telegramChatId: `7788${tag}`,
          telegramUsername: `tg_ctv_${tag}`,
          notifyTelegram: true,
        },
      });
      await prisma.mentorProfile.update({
        where: { userId: verifiedMentor.id },
        data: {
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Thạc sĩ",
        },
      });

      // Fund client & verified mentor wallets
      await prisma.wallet.update({
        where: { userId: client.id },
        data: { availableBalance: 3_000_000n },
      });
      await prisma.wallet.update({
        where: { userId: verifiedMentor.id },
        data: { availableBalance: 1_000_000n },
      });

      const category = await prisma.category.upsert({
        where: { slug: "thong-ke-kinh-te-luong" },
        update: {},
        create: {
          slug: "thong-ke-kinh-te-luong",
          name: "Thống kê & Kinh tế lượng",
          sortOrder: 1,
        },
      });

      // --- MỤC 1: Create draft + attach sanitized PDF prompt brief ---
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        academicLevel: "MASTER",
        title: `Đề tài kiểm thử đính kèm tệp (${tag})`,
        publicSummary: "Hướng dẫn chạy mô hình hồi quy bảng dữ liệu tài chính.",
        privateInstructions: "Yêu cầu xuất bảng kết quả Stata chuẩn học thuật.",
        orderAmount: 600_000,
        deadlineAt: new Date(Date.now() + 24 * 3600 * 1000),
      });
      cleanupOrderIds.push(draft.id);

      const pdfDoc = await PDFDocument.create();
      pdfDoc.setAuthor("Nguyen Van Real Name");
      pdfDoc.addPage([400, 400]);
      const rawPdfBuf = Buffer.from(await pdfDoc.save());

      const uploadedBrief = await uploadOrderPromptAttachment({
        orderId: draft.id,
        orderCode: draft.orderCode,
        clientId: client.id,
        clientPublicCode: client.publicCode,
        buffer: rawPdfBuf,
        filename: "de-bai-goc.pdf",
        mimeType: "application/pdf",
      });
      expect(uploadedBrief.fileStage).toBe("PROMPT_ATTACHMENT");
      expect(uploadedBrief.metadataStripped).toBe(true);

      // --- MỤC 3: Client edits open order details BEFORE mentor claims ---
      const edited = await updateOpenOrderByClient({
        orderCode: draft.orderCode,
        clientId: client.id,
        title: `Đề tài đã bổ sung yêu cầu (${tag})`,
        publicSummary: "Bổ sung phân tích kiểm định Hausman và phương sai sai số thay đổi.",
        privateInstructions: "Bổ sung thêm biểu đồ mô tả chuỗi thời gian 2019–2024.",
      });
      expect(edited.title).toContain("đã bổ sung");

      // Contact leak inside edit MUST be blocked
      await expect(
        updateOpenOrderByClient({
          orderCode: draft.orderCode,
          clientId: client.id,
          privateInstructions: "Gọi qua zalo 0912345678 để gửi thêm file nhé",
        })
      ).rejects.toThrow();

      // Fund & publish order -> PROMPT_ATTACHMENT stays strictly private BEFORE claim:
      // Client owner CAN download, while unassigned verified mentor & pending mentor are BOTH blocked (403)
      await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
      await approveOrderForForum({ orderId: draft.id });

      const ownerBriefStream = await streamProtectedOrderFile({
        orderCode: draft.orderCode,
        fileId: uploadedBrief.id,
        requesterId: client.id,
      });
      expect(ownerBriefStream.byteSize).toBeGreaterThan(0);

      await expect(
        streamProtectedOrderFile({
          orderCode: draft.orderCode,
          fileId: uploadedBrief.id,
          requesterId: verifiedMentor.id,
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      await expect(
        streamProtectedOrderFile({
          orderCode: draft.orderCode,
          fileId: uploadedBrief.id,
          requesterId: pendingMentor.id,
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      // Mentor claims order -> Assigned verified mentor NOW unlocks PROMPT_ATTACHMENT,
      // while pending/unassigned mentor stays blocked (403) and Client edit is blocked (409)
      await claimOrderAsMentor({
        orderId: draft.id,
        mentorId: verifiedMentor.id,
      });

      const assignedBriefStream = await streamProtectedOrderFile({
        orderCode: draft.orderCode,
        fileId: uploadedBrief.id,
        requesterId: verifiedMentor.id,
      });
      expect(assignedBriefStream.byteSize).toBeGreaterThan(0);

      await expect(
        streamProtectedOrderFile({
          orderCode: draft.orderCode,
          fileId: uploadedBrief.id,
          requesterId: pendingMentor.id,
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      await expect(
        updateOpenOrderByClient({
          orderCode: draft.orderCode,
          clientId: client.id,
          title: "Cố tình sửa sau khi đã có người nhận",
        })
      ).rejects.toMatchObject({ statusCode: 409 });

      // --- MỤC 2: Scheduled Telegram reminder sweep + deduplication + GAS HMAC Cron ---
      const soonDue = new Date(Date.now() + 2 * 3600 * 1000); // 2 hours away (inside 4h heartbeat & 6h deadline windows)
      await prisma.order.update({
        where: { id: draft.id },
        data: {
          heartbeat50DueAt: soonDue,
          deadlineAt: soonDue,
        },
      });

      // Also create a second order delivered >72h ago to verify auto-settlement in the same sweep
      const oldDelivered = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        title: `Đơn quá 72 giờ tự quyết toán (${tag})`,
        publicSummary: "Kiểm thử tự động nghiệm thu sau 72 giờ giao bản thảo.",
        privateInstructions: "Chi tiết đơn kiểm thử tự động nghiệm thu.",
        orderAmount: 400_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      cleanupOrderIds.push(oldDelivered.id);
      await fundOrderFromWallet({ orderId: oldDelivered.id, clientId: client.id });
      await approveOrderForForum({ orderId: oldDelivered.id });
      await claimOrderAsMentor({
        orderId: oldDelivered.id,
        mentorId: verifiedMentor.id,
      });
      await submitDeliverable({
        orderId: oldDelivered.id,
        actorId: verifiedMentor.id,
        deliveryNote: "Đã nộp bài hoàn chỉnh.",
      });
      await prisma.order.update({
        where: { id: oldDelivered.id },
        data: {
          deliveredAt: new Date(Date.now() - 80 * 3600 * 1000),
        },
      });

      const sweep1 = await runScheduledOrderSweep(new Date());
      expect(sweep1.settledCodes).toContain(oldDelivered.orderCode);
      const kinds1 = sweep1.reminders
        .filter((r) => r.orderCode === draft.orderCode)
        .map((r) => r.reminderKind);
      expect(kinds1).toContain("HEARTBEAT_50_SOON");
      expect(kinds1).toContain("DEADLINE_6H_SOON");

      // Second sweep MUST NOT send duplicate reminders for the same order/milestones
      const sweep2 = await runScheduledOrderSweep(new Date());
      const dupReminders = sweep2.reminders.filter(
        (r) => r.orderCode === draft.orderCode
      );
      expect(dupReminders.length).toBe(0);

      // Verify GAS runThirtyMinuteAssignMartCron() signs HMAC accepted by POST /api/cron/reminders
      const secret =
        process.env.PAY_PERSONAL_WEBHOOK_SECRET ||
        process.env.PAYMENT_WEBHOOK_SECRET ||
        "uniescrow-hmac-secret-2026";
      const gasCode = generateGoogleAppsScriptBridgeCode({
        assignMartBaseUrl: "http://localhost:3000",
        webhookSecret: secret,
        shopBankCode: "MB",
        shopAccountNumber: "0901234567",
      });
      expect(gasCode).toContain("runThirtyMinuteAssignMartCron");

      let cronHeaders: Record<string, string> = {};
      let cronPayload = "";
      const sandbox: Record<string, unknown> = {
        Logger: { log: () => {} },
        Utilities: {
          Charset: { UTF_8: "UTF_8" },
          computeHmacSha256Signature: (input: string, s: string) => {
            const buf = crypto.createHmac("sha256", s).update(input, "utf8").digest();
            return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
          },
        },
        UrlFetchApp: {
          fetch: (_url: string, opts: { headers?: Record<string, string>; payload?: string }) => {
            cronHeaders = opts.headers ?? {};
            cronPayload = opts.payload ?? "";
            return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' };
          },
        },
        ScriptApp: {
          getProjectTriggers: () => [],
          deleteTrigger: () => {},
          newTrigger: () => ({
            timeBased: () => ({ everyMinutes: () => ({ create: () => {} }) }),
          }),
        },
        GmailApp: { getUserLabelByName: () => ({}), createLabel: () => ({}) },
      };
      vm.createContext(sandbox);
      new vm.Script(gasCode).runInContext(sandbox);
      (sandbox.runThirtyMinuteAssignMartCron as () => void)();

      // Reject unauthorized request without secret/HMAC
      const unauthRes = await cronRemindersPost(
        new Request("http://localhost/api/cron/reminders", { method: "POST" })
      );
      expect(unauthRes.status).toBe(401);

      // Accept HMAC-signed GAS cron call
      const signedRes = await cronRemindersPost(
        new Request("http://localhost/api/cron/reminders", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...cronHeaders,
          },
          body: cronPayload,
        })
      );
      expect(signedRes.status).toBe(200);
      const signedJson = await signedRes.json();
      expect(signedJson.ok).toBe(true);

      // --- MỤC 4: Activity log recorded ORDER_UPDATED for Admin audit lookup ---
      const updatedLog = await prisma.userActivityLog.findFirst({
        where: { userId: client.id, actionType: "ORDER_UPDATED" },
      });
      expect(updatedLog).not.toBeNull();
    } finally {
      if (prevTgToken !== undefined) process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
      if (prevCronSecret !== undefined) {
        process.env.CRON_SECRET = prevCronSecret;
      } else {
        delete process.env.CRON_SECRET;
      }
    }
  });
});
