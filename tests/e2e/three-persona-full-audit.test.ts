import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  authenticateOrCreateGoogleUser,
  completeUserOnboarding,
  setUserUsername,
  switchUserRole,
} from "@/lib/auth";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import {
  ensureUserTelegramLinkToken,
  handleInboundTelegramUpdate,
} from "@/modules/notifications/telegram.service";
import { processInboundPaymentSignal } from "@/modules/payments/webhook-processor";
import {
  acceptDeliverable,
  approveOrderForForum,
  boostOrderBudget,
  cancelOpenOrderByClient,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
  openDispute,
  rejectOrderAndRefund,
  requestRevision,
  resolveDisputeByAdmin,
  submitDeliverable,
  submitHeartbeatCheckin,
  submitOrderReview,
} from "@/modules/orders/order.service";
import {
  sendOrderMessage,
  ChatDlpBlockedError,
} from "@/modules/chat/chat.service";
import {
  createWithdrawalRequest,
  getUserWalletSummary,
  processWithdrawalRequest,
} from "@/modules/ledger/wallet.service";
import { getUserFullActivityAudit } from "@/modules/activity/activity.service";
import {
  VN_ACADEMIC_SEASON_CALENDAR,
  calculateAssignmentSeasonPlan,
} from "@/modules/season/season-calculator";

describe("Independent 3-Persona Full-Project E2E Audit (Client, Mentor, Admin)", () => {
  const tag = crypto.randomBytes(3).toString("hex");
  const cleanupUserIds: string[] = [];
  const cleanupOrderIds: string[] = [];

  afterAll(async () => {
    if (cleanupOrderIds.length > 0) {
      await prisma.notificationLog.deleteMany({
        where: { relatedOrderId: { in: cleanupOrderIds } },
      });
      await prisma.orderReview.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.dispute.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.dlpIncident.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.chatMessage.deleteMany({
        where: { room: { orderId: { in: cleanupOrderIds } } },
      });
      await prisma.chatRoom.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: cleanupOrderIds } },
      });
      await prisma.paymentTransaction.deleteMany({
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
      await prisma.withdrawalRequest.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { wallet: { userId: { in: cleanupUserIds } } },
      });
      await prisma.mentorKycDocument.deleteMany({
        where: { mentorId: { in: cleanupUserIds } },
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

  it("blocks external password signup/login (Google-only) and runs complete Client + Mentor + Admin independent lifecycle", async () => {
    // 0. Ensure Notification config doesn't trigger external HTTP during audit test
    const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
    const prevTgChat = process.env.TELEGRAM_WITHDRAW_CHAT_ID;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_WITHDRAW_CHAT_ID;

    try {
      // 1. Auth Security Guard: /api/auth/register and /api/auth/login MUST return 403 (Google-only)
      const regRes = await registerPost();
      expect(regRes.status).toBe(403);
      const loginRes = await loginPost();
      expect(loginRes.status).toBe(403);

      // 2. Three Independent Google Accounts: Client, Mentor (via role-switch), and Admin
      const client = await authenticateOrCreateGoogleUser({
        googleId: `g-client-${tag}`,
        email: `audit-client-${tag}@gmail.com`,
        name: "Audit Client",
        emailVerified: true,
      });
      const mentorInit = await authenticateOrCreateGoogleUser({
        googleId: `g-mentor-${tag}`,
        email: `audit-mentor-${tag}@gmail.com`,
        name: "Audit Mentor",
        emailVerified: true,
      });
      const admin = await authenticateOrCreateGoogleUser({
        googleId: `g-admin-vule160404`,
        email: "vule160404@gmail.com",
        name: "Admin AssignMart",
        emailVerified: true,
      });
      cleanupUserIds.push(client.id, mentorInit.id);

      expect(admin.role).toBe("ADMIN");
      expect(client.role).toBe("CLIENT");
      expect(mentorInit.role).toBe("CLIENT");

      // Mentor selects permanent role MENTOR + fixed username during initial onboarding
      const clientUsername = `khach${tag}`;
      const mentorUsername = `ctv${tag}`;
      const mentor = await completeUserOnboarding({
        userId: mentorInit.id,
        role: "MENTOR",
        phone: "0912345678",
        username: mentorUsername,
      });
      expect(mentor.role).toBe("MENTOR");
      expect(mentor.publicCode.startsWith("M-")).toBe(true);

      // 3. Mandatory Web Username Setup for Client + Cryptographic single-use Telegram /start <token> linking
      await setUserUsername({ userId: client.id, username: clientUsername });
      const [clientTgToken, mentorTgToken] = await Promise.all([
        ensureUserTelegramLinkToken(client.id),
        ensureUserTelegramLinkToken(mentor.id),
      ]);

      const linkClient = await handleInboundTelegramUpdate({
        update_id: 77001,
        message: {
          chat: { id: 9001001, type: "private" },
          from: { username: "tg_khach_audit" },
          text: `/start ${clientTgToken}`,
        },
      });
      expect(linkClient.linkedUserId).toBe(client.id);

      const linkMentor = await handleInboundTelegramUpdate({
        update_id: 77002,
        message: {
          chat: { id: 9001002, type: "private" },
          from: { username: "tg_ctv_audit" },
          text: `/start ${mentorTgToken}`,
        },
      });
      expect(linkMentor.linkedUserId).toBe(mentor.id);

      // 4. Client & Mentor Top-up Wallets via Inbound Payment Webhook (3 deposits for Mentor/Client audit check)
      const clientCodeCompact = client.publicCode.replace(/[^A-Za-z0-9]/g, "");
      const mentorCodeCompact = mentor.publicCode.replace(/[^A-Za-z0-9]/g, "");

      await processInboundPaymentSignal({
        externalTransactionId: `AUD-C1-${tag}`,
        amount: 3_000_000,
        rawDescription: `MBVCB NAPVI ${clientCodeCompact}`,
        extractedCode: `NAPVI ${clientCodeCompact}`,
        paidAt: new Date(),
        bankCode: "MB",
        rawPayload: {},
      });
      await processInboundPaymentSignal({
        externalTransactionId: `AUD-M1-${tag}`,
        amount: 400_000,
        rawDescription: `MBVCB NAPVI ${mentorCodeCompact}`,
        extractedCode: `NAPVI ${mentorCodeCompact}`,
        paidAt: new Date(),
        bankCode: "MB",
        rawPayload: {},
      });
      await processInboundPaymentSignal({
        externalTransactionId: `AUD-M2-${tag}`,
        amount: 300_000,
        rawDescription: `MBVCB NAPVI ${mentorCodeCompact}`,
        extractedCode: `NAPVI ${mentorCodeCompact}`,
        paidAt: new Date(),
        bankCode: "VCB",
        rawPayload: {},
      });

      const clientWallet1 = await getUserWalletSummary(client.id);
      const mentorWallet1 = await getUserWalletSummary(mentor.id);
      expect(clientWallet1.availableBalance).toBe(3_000_000);
      expect(mentorWallet1.availableBalance).toBe(700_000);

      // 5. Mentor KYC submission & Admin Approval -> TIER_2_VERIFIED (15% bond, 20% fee)
      await prisma.mentorKycDocument.create({
        data: {
          mentorId: mentor.id,
          docType: "DEGREE",
          privateStorageKey: `kyc/audit-${tag}.pdf`,
          note: "Bằng Thạc sĩ Kinh tế lượng",
          status: "PENDING",
        },
      });
      await prisma.mentorProfile.update({
        where: { userId: mentor.id },
        data: {
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Thạc sĩ",
          verifiedBadgeLabel: "ThS. Kinh tế lượng",
        },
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

      // 6. Order #1 Full Happy + Revision + Review + Settlement Flow
      const o1 = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        academicLevel: "MASTER",
        title: `Phân tích hồi quy bảng dữ liệu tài chính (${tag})`,
        publicSummary: "Hướng dẫn chạy Stata kiểm định FEM/REM và diễn giải bảng kết quả.",
        privateInstructions: "Dữ liệu 50 doanh nghiệp niêm yết 2019-2024, xuất bảng APA.",
        orderAmount: 900_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });
      cleanupOrderIds.push(o1.id);

      await fundOrderFromWallet({ orderId: o1.id, clientId: client.id });
      await boostOrderBudget({
        orderId: o1.id,
        clientId: client.id,
        additionalAmount: 100_000,
      }); // Total now 1,000,000đ

      await approveOrderForForum({ orderId: o1.id, adminId: admin.id });
      const claimed1 = await claimOrderAsMentor({
        orderId: o1.id,
        mentorId: mentor.id,
      });
      expect(claimed1.status).toBe("IN_PROGRESS");
      expect(claimed1.mentorBondLocked).toBe(150_000); // 15% of 1,000,000đ

      // Role switching is permanently locked for every account (403)
      await expect(
        switchUserRole({ userId: mentor.id, role: "CLIENT" })
      ).rejects.toThrow(/1 vai trò cố định/);

      // Workspace Chat: Normal message succeeds, phone/Zalo contact leak blocked!
      const okMsg = await sendOrderMessage({
        orderId: o1.id,
        senderId: client.id,
        text: "Chào bạn, nhớ kiểm tra giúp mình kiểm định Hausman nhé.",
      });
      expect(okMsg.content).toContain("Hausman");

      await expect(
        sendOrderMessage({
          orderId: o1.id,
          senderId: mentor.id,
          text: "Nhắn qua zalo 0912345678 cho nhanh nhé bạn",
        })
      ).rejects.toThrow(ChatDlpBlockedError);

      // 50% & 80% Progress Check-ins
      await submitHeartbeatCheckin({
        orderId: o1.id,
        actorId: mentor.id,
        stage: 50,
        note: "Đã làm sạch dữ liệu và chạy xong thống kê mô tả.",
      });
      await submitHeartbeatCheckin({
        orderId: o1.id,
        actorId: mentor.id,
        stage: 80,
        note: "Đã hoàn tất bảng hồi quy FEM/REM và kiểm định Hausman.",
      });

      // Deliver -> Revision -> Re-deliver -> Accept & Settle
      await submitDeliverable({
        orderId: o1.id,
        actorId: mentor.id,
        deliveryNote: "Gửi bản thảo lần 1 để khách kiểm tra.",
      });
      await requestRevision({
        orderId: o1.id,
        clientId: client.id,
        reason: "Bổ sung thêm phần giải thích ý nghĩa kinh tế biến ROA.",
      });
      await submitDeliverable({
        orderId: o1.id,
        actorId: mentor.id,
        deliveryNote: "Đã bổ sung phần giải thích ROA theo yêu cầu.",
      });
      const settled = await acceptDeliverable({
        orderId: o1.id,
        clientId: client.id,
      });
      expect(settled.status).toBe("SETTLED");
      expect(settled.settlement.mentorPayout).toBe(800_000); // 80% of 1,000,000đ

      await submitOrderReview({
        orderId: o1.id,
        reviewerId: client.id,
        stars: 5,
        publicComment: "Hướng dẫn chi tiết, đúng hẹn, bảng số liệu chuẩn.",
      });

      // Mentor wallet should now have: 700k initial + 800k earning = 1,500,000đ (bond 150k released back!)
      const mentorAfterSettle = await getUserWalletSummary(mentor.id);
      expect(mentorAfterSettle.availableBalance).toBe(1_500_000);
      expect(mentorAfterSettle.lockedMentorBond).toBe(0);

      // 7. Order #2: Client Cancel before Claim -> 100% instant refund
      const o2 = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        title: `Bài mẫu hủy sớm kiểm thử hoàn tiền (${tag})`,
        publicSummary: "Mô tả ngắn kiểm tra hoàn 100% khi khách hủy trước khi có người nhận.",
        privateInstructions: "Hướng dẫn chi tiết kiểm thử hủy đơn.",
        orderAmount: 400_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });
      cleanupOrderIds.push(o2.id);
      await fundOrderFromWallet({ orderId: o2.id, clientId: client.id });
      const cancelled = await cancelOpenOrderByClient({
        orderId: o2.id,
        clientId: client.id,
      });
      expect(cancelled.refundedAmount).toBe(400_000);

      // 8. Order #3: Admin Rejects Order -> 100% Refund + Telegram Notification
      const o3 = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        title: `Đơn chờ Admin từ chối kiểm thử hoàn tiền (${tag})`,
        publicSummary: "Mô tả ngắn kiểm tra quy trình Admin từ chối duyệt đơn.",
        privateInstructions: "Nội dung yêu cầu kiểm thử Admin reject.",
        orderAmount: 300_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });
      cleanupOrderIds.push(o3.id);
      await fundOrderFromWallet({ orderId: o3.id, clientId: client.id });
      const rejected = await rejectOrderAndRefund({
        orderId: o3.id,
        adminId: admin.id,
        reason: "Đề bài thiếu dữ liệu đầu vào cần bổ sung.",
      });
      expect(rejected.refundedAmount).toBe(300_000);

      // 9. Order #4: Dispute Open & Admin SPLIT Resolution
      const o4 = await createOrderDraft({
        clientId: client.id,
        categoryId: category.id,
        title: `Đơn kiểm thử quy trình khiếu nại hòa giải (${tag})`,
        publicSummary: "Mô tả ngắn kiểm thử mở tranh chấp và chia tỷ lệ 50/50.",
        privateInstructions: "Chi tiết kiểm thử phân xử tranh chấp.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });
      cleanupOrderIds.push(o4.id);
      await fundOrderFromWallet({ orderId: o4.id, clientId: client.id });
      await approveOrderForForum({ orderId: o4.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: o4.id, mentorId: mentor.id });

      const disp = await openDispute({
        orderId: o4.id,
        openedById: client.id,
        reason: "Bản thảo mới hoàn thành 50% khối lượng so với yêu cầu ban đầu.",
      });
      const resolved = await resolveDisputeByAdmin({
        disputeId: disp.disputeId,
        adminId: admin.id,
        resolution: "SPLIT",
        clientRefundAmount: 250_000,
        resolutionNote: "Hòa giải chia 50/50 theo phần công việc thực tế.",
      });
      expect(resolved.status).toBe("RESOLVED_SPLIT");

      // 10. Mentor Withdrawal + Activity Audit Verification + Admin Approval
      const wd = await createWithdrawalRequest({
        userId: mentor.id,
        amount: 500_000,
        bankCode: "MB",
        bankAccountNo: "0988776655",
        bankAccountHolder: "NGUYEN MINH KHOA",
      });
      expect(wd.withdrawalCode).toMatch(/^WD-/);

      const audit = await getUserFullActivityAudit(mentor.id);
      expect(audit).not.toBeNull();
      expect(audit!.user.username).toBe(mentorUsername);
      expect(audit!.recentDeposits.length).toBeGreaterThanOrEqual(2);
      expect(audit!.activityLogs.length).toBeGreaterThanOrEqual(3);
      expect(audit!.withdrawalRequests.length).toBe(1);

      const approvedWd = await processWithdrawalRequest({
        requestId: wd.id,
        adminId: admin.id,
        action: "APPROVE",
        note: "Đã chuyển khoản qua VietQR",
      });
      expect(approvedWd.status).toBe("APPROVED_PAID");

      // 11. Season Calculator sanity verification (12 months)
      expect(VN_ACADEMIC_SEASON_CALENDAR.length).toBe(12);
      const season = calculateAssignmentSeasonPlan({
        month: 12,
        baseMonthlyOrders: 120,
        avgOrderValueVnd: 850_000,
        activeVerifiedMentors: 18,
        avgOrdersPerMentorPerMonth: 8,
        adminInHouseCapacityOrders: 20,
      });
      expect(season.seasonTier).toBe("PEAK_OVERLOAD");
      expect(season.projectedOrders).toBeGreaterThan(120);

      // 12. Verify ZERO customer/mentor EMAIL notifications were dispatched (Telegram-only policy)
      const allOrderNotifs = await prisma.notificationLog.findMany({
        where: { relatedOrderId: { in: cleanupOrderIds } },
      });
      expect(allOrderNotifs.some((n) => n.channel === "EMAIL")).toBe(false);
      expect(allOrderNotifs.some((n) => n.channel === "TELEGRAM")).toBe(true);
    } finally {
      if (prevTgToken !== undefined) process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
      if (prevTgChat !== undefined) process.env.TELEGRAM_WITHDRAW_CHAT_ID = prevTgChat;
    }
  });
});
