import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  authenticateOrCreateGoogleUser,
  completeUserOnboarding,
  getSessionUserById,
  isConfiguredVerifiedMentorEmail,
  isUserOnboardingComplete,
} from "@/lib/auth";
import { getUnifiedWorkspaceNav } from "@/config/navigation";
import {
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
} from "@/modules/orders/order.service";
import { getMaskedWorkspaceOrder } from "@/modules/orders/dto-mapper";

describe("Unified Member Account (Post Orders + Contributor KYC -> Claim Orders)", () => {
  const tag = crypto.randomBytes(3).toString("hex");
  const cleanupUserIds: string[] = [];
  const cleanupOrderIds: string[] = [];

  afterAll(async () => {
    if (cleanupOrderIds.length > 0) {
      await prisma.orderFile.deleteMany({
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
      await prisma.mentorKycDocument.deleteMany({
        where: { mentorId: { in: cleanupUserIds } },
      });
      await prisma.mentorProfile.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { wallet: { userId: { in: cleanupUserIds } } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: cleanupUserIds } },
      });
    }
  });

  it("allows a single unified member to post orders AND claim other members' orders once KYC-verified, while blocking self-claim", async () => {
    const memberAInit = await authenticateOrCreateGoogleUser({
      googleId: `g-uni-a-${tag}`,
      email: `uni-a-${tag}@gmail.com`,
      name: "Unified Member A",
      emailVerified: true,
    });
    const memberBInit = await authenticateOrCreateGoogleUser({
      googleId: `g-uni-b-${tag}`,
      email: `uni-b-${tag}@gmail.com`,
      name: "Unified Member B",
      emailVerified: true,
    });
    cleanupUserIds.push(memberAInit.id, memberBInit.id);

    // Before onboarding, mandatory gate MUST return false
    expect(isUserOnboardingComplete(memberAInit)).toBe(false);

    // Complete onboarding WITHOUT choosing any role (username + phone only)
    const memberA = await completeUserOnboarding({
      userId: memberAInit.id,
      phone: "0901234561",
      username: `unimembera${tag}`,
    });
    const memberB = await completeUserOnboarding({
      userId: memberBInit.id,
      phone: "0901234562",
      username: `unimemberb${tag}`,
    });
    expect(isUserOnboardingComplete(memberA)).toBe(true);
    expect(isUserOnboardingComplete(memberB)).toBe(true);

    // Fund both unified wallets
    await prisma.wallet.update({
      where: { userId: memberA.id },
      data: { availableBalance: 2_000_000n },
    });
    await prisma.wallet.update({
      where: { userId: memberB.id },
      data: { availableBalance: 2_000_000n },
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

    // Member A posts Order A, Member B posts Order B
    const orderA = await createOrderDraft({
      clientId: memberA.id,
      categoryId: category.id,
      title: `Đơn của Thành viên A (${tag})`,
      publicSummary: "Hướng dẫn chạy kiểm định SPSS và trình bày bảng chuẩn APA.",
      privateInstructions: "Dữ liệu gồm 200 quan sát khảo sát hành vi tiêu dùng.",
      orderAmount: 500_000,
      deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
    });
    const orderB = await createOrderDraft({
      clientId: memberB.id,
      categoryId: category.id,
      title: `Đơn của Thành viên B (${tag})`,
      publicSummary: "Hướng dẫn hồi quy dữ liệu bảng trên Stata 18 kèm giải thích.",
      privateInstructions: "Áp dụng mô hình FEM/REM và kiểm định Hausman.",
      orderAmount: 600_000,
      deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
    });
    cleanupOrderIds.push(orderA.id, orderB.id);

    await fundOrderFromWallet({ orderId: orderA.id, clientId: memberA.id });
    await approveOrderForForum({ orderId: orderA.id });
    await fundOrderFromWallet({ orderId: orderB.id, clientId: memberB.id });
    await approveOrderForForum({ orderId: orderB.id });

    // Before KYC approval, Member A CANNOT claim Order B (403)
    await expect(
      claimOrderAsMentor({ orderId: orderB.id, mentorId: memberA.id })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Member A submits Contributor KYC and Admin approves -> VERIFIED (even though User.role stays "CLIENT"!)
    await prisma.mentorProfile.create({
      data: {
        userId: memberA.id,
        username: memberA.username,
        verificationStatus: "VERIFIED",
        tier: "TIER_2_VERIFIED",
        degreeLevel: "Thạc sĩ",
        verifiedBadgeLabel: "Thạc sĩ Xác thực",
        specialties: JSON.stringify(["Stata", "SPSS"]),
      },
    });

    // Even when VERIFIED, Member A CANNOT self-claim their own Order A (400)
    await expect(
      claimOrderAsMentor({ orderId: orderA.id, mentorId: memberA.id })
    ).rejects.toMatchObject({ statusCode: 400 });

    // Verified Member A CAN claim Member B's Order B!
    const claimed = await claimOrderAsMentor({
      orderId: orderB.id,
      mentorId: memberA.id,
    });
    expect(claimed.status).toBe("IN_PROGRESS");

    // Verify strict per-order perspective in Workspace DTO (never BOTH client & mentor at once!)
    const viewOwnOrderA = await getMaskedWorkspaceOrder(orderA.orderCode, {
      id: memberA.id,
      role: memberA.role,
    });
    expect(viewOwnOrderA?.isViewerClient).toBe(true);
    expect(viewOwnOrderA?.isViewerMentor).toBe(false);

    const viewClaimedOrderB = await getMaskedWorkspaceOrder(orderB.orderCode, {
      id: memberA.id,
      role: memberA.role,
    });
    expect(viewClaimedOrderB?.isViewerClient).toBe(false);
    expect(viewClaimedOrderB?.isViewerMentor).toBe(true);
  });

  it("auto-grants Verified CTV role to configured email (leevu160404@gmail.com) and unlocks Mentor workspace nav", async () => {
    expect(isConfiguredVerifiedMentorEmail("leevu160404@gmail.com")).toBe(true);

    const prevEnv = process.env.VERIFIED_MENTOR_EMAILS;
    const testEmail = `prectv-${tag}@gmail.com`;
    process.env.VERIFIED_MENTOR_EMAILS = `leevu160404@gmail.com,${testEmail}`;
    try {
      const u = await authenticateOrCreateGoogleUser({
        googleId: `g-prectv-${tag}`,
        email: testEmail,
        name: "Pre-Verified CTV",
        emailVerified: true,
      });
      cleanupUserIds.push(u.id);

      expect(u.role).toBe("MENTOR");
      expect(u.publicCode.startsWith("M-")).toBe(true);
      expect(u.mentorProfile?.verificationStatus).toBe("VERIFIED");
      expect(u.mentorProfile?.tier).toBe("TIER_2_VERIFIED");

      // Completing onboarding preserves Verified CTV role
      const onboarded = await completeUserOnboarding({
        userId: u.id,
        phone: "0901234599",
        username: `prectv${tag}`,
      });
      expect(onboarded.role).toBe("MENTOR");
      expect(onboarded.mentorProfile?.verificationStatus).toBe("VERIFIED");

      // Reloading session keeps full Mentor workspace navigation (including Sảnh nhận bài)
      const reloaded = await getSessionUserById(u.id);
      const navLabels = getUnifiedWorkspaceNav(reloaded!).map((n) => n.label);
      expect(navLabels).toContain("Sảnh nhận bài");
      expect(navLabels).toContain("Đơn nhận làm");
    } finally {
      if (prevEnv === undefined) {
        delete process.env.VERIFIED_MENTOR_EMAILS;
      } else {
        process.env.VERIFIED_MENTOR_EMAILS = prevEnv;
      }
    }
  });
});
