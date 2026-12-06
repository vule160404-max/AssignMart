import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { assertUsernameAvailable, getSessionUserById } from "@/lib/auth";
import {
  computeClientLoyaltyCashbackVnd,
  computeClientTierProgress,
  getMemberPrimaryBadgeVi,
  resolveClientTierBySpend,
} from "@/lib/member-tiers";
import {
  COMMUNITY_SEED_EMAIL_SUFFIX,
  createSeedCommunityOrder,
  listCommunityBoardOrders,
  releaseVirtualSeedOrderClaim,
} from "@/modules/community/seed-orders.service";
import {
  acceptDeliverable,
  approveOrderForForum,
  autoAcceptExpiredDeliverables,
  claimOrderAsMentor,
  rejectOrderAndRefund,
} from "@/modules/orders/order.service";
import { getMaskedWorkspaceOrder } from "@/modules/orders/dto-mapper";
import {
  getPlatformLedgerSummary,
  lockClientOrderEscrow,
  settleCompletedOrder,
} from "@/modules/ledger/escrow.service";
import { computeReconciledAvailableBalance } from "@/modules/ledger/wallet.service";

describe("Client/Contributor Tiers, Loyalty Cashback & DB-Locked Seed Board", () => {
  const createdOrderIds: string[] = [];
  const createdUserIds: string[] = [];

  afterAll(async () => {
    if (createdOrderIds.length > 0) {
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.wallet.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.mentorProfile.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  it("computes Client Tier 1/2/3 and Contributor Tier 1/2/3 badges & cashback accurately", () => {
    expect(resolveClientTierBySpend(0).badgeVi).toBe("Khách hàng cấp 1");
    expect(resolveClientTierBySpend(2_490_000).badgeVi).toBe("Khách hàng cấp 1");
    expect(resolveClientTierBySpend(2_500_000).badgeVi).toBe("Khách hàng cấp 2");
    expect(resolveClientTierBySpend(8_000_000).badgeVi).toBe("Khách hàng cấp 3");

    expect(
      getMemberPrimaryBadgeVi({
        role: "CLIENT",
        totalClientSpentVnd: 3_200_000,
        mentorProfile: null,
      })
    ).toBe("Khách hàng cấp 2");

    expect(
      getMemberPrimaryBadgeVi({
        role: "MENTOR",
        totalClientSpentVnd: 9_000_000,
        mentorProfile: {
          verificationStatus: "VERIFIED",
          tier: "TIER_3_ELITE",
        },
      })
    ).toBe("Cộng tác viên cấp 3");

    // Non-verified pending CTV remains Client Tier badge
    expect(
      getMemberPrimaryBadgeVi({
        role: "CLIENT",
        totalClientSpentVnd: 500_000,
        mentorProfile: {
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
        },
      })
    ).toBe("Khách hàng cấp 1");

    const prog = computeClientTierProgress(1_000_000);
    expect(prog.current.level).toBe(1);
    expect(prog.next?.level).toBe(2);
    expect(prog.remainingToNextVnd).toBe(1_500_000);

    // Cashback caps safely at tier cap & <= 50% of platform fee
    const cbTier2 = computeClientLoyaltyCashbackVnd({
      priorSettledSpendVnd: 3_000_000,
      orderAmountVnd: 1_000_000,
      platformFeeVnd: 200_000,
    });
    expect(cbTier2.cashbackVnd).toBe(20_000); // 2% of 1,000,000đ

    const cbTier3 = computeClientLoyaltyCashbackVnd({
      priorSettledSpendVnd: 9_500_000,
      orderAmountVnd: 2_000_000,
      platformFeeVnd: 400_000,
    });
    expect(cbTier3.cashbackVnd).toBe(80_000); // 4% of 2,000,000đ
  });

  it("reserves seeded #K-xxxx publicCode and @username permanently in DB and keeps real ledger untouched", async () => {
    const ledgerBefore = await getPlatformLedgerSummary();

    const uniqueSuffix = Date.now().toString().slice(-6);
    const customUname = `linhtest${uniqueSuffix}`;

    const seeded = await createSeedCommunityOrder({
      customUsername: customUname,
      clientTierLevel: 2,
      categorySlug: "thong-ke-kinh-te-luong",
      academicLevel: "UNDERGRAD",
      title: "Cần b hướng dẫn chạy lại EFA trên SPSS bài khảo sát 210 mẫu",
      publicSummary:
        "mình gom đủ 210 phiếu rồi mà chạy cronbach alpha vs EFA bị gộp biến, cần người hướng dẫn xử lý lại bộ data giúp m ạ",
      orderAmount: 650_000,
      status: "PUBLISHED_OPEN",
      minutesAgoCreated: 3,
    });

    const dbOrder = await prisma.order.findUniqueOrThrow({
      where: { orderCode: seeded.orderCode },
      include: { client: true },
    });
    createdOrderIds.push(dbOrder.id);
    createdUserIds.push(dbOrder.clientId);

    expect(dbOrder.client.email.endsWith(COMMUNITY_SEED_EMAIL_SUFFIX)).toBe(true);
    expect(dbOrder.client.username).toBe(customUname);
    expect(dbOrder.client.publicCode).toMatch(/^K-\d+$/);

    // Future real user CANNOT register the same username -> throws 409 conflict!
    await expect(assertUsernameAvailable(customUname)).rejects.toThrow();

    // Real platform ledger summary MUST remain 100% unchanged by showcase seed orders
    const ledgerAfter = await getPlatformLedgerSummary();
    expect(ledgerAfter.clientEscrowHolding).toBe(ledgerBefore.clientEscrowHolding);
    expect(ledgerAfter.platformFeeRevenue).toBe(ledgerBefore.platformFeeRevenue);

    // Appears on Sảnh đơn with exact username, publicCode, and Tier 2 badge
    const board = await listCommunityBoardOrders(100);
    const found = board.find((b) => b.orderCode === seeded.orderCode);
    expect(found).toBeDefined();
    expect(found?.buyerUsername).toBe(`@${customUname}`);
    expect(found?.buyerTierBadgeVi).toBe("Khách hàng cấp 2");
  });

  it("automatically credits +2% LOYALTY_CASHBACK on settlement once Client reaches Tier 2 (>= 2.500.000đ) while preserving anti-cheat reconciliation", async () => {
    const cat =
      (await prisma.category.findFirst()) ??
      (await prisma.category.create({
        data: {
          slug: `test-cat-${Date.now()}`,
          name: "Kinh tế kiểm thử",
        },
      }));

    const stamp = Date.now();
    const client = await prisma.user.create({
      data: {
        email: `tier2.buyer.${stamp}@example.com`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-9${String(stamp).slice(-4)}`,
        username: `buyer${String(stamp).slice(-6)}`,
        phone: "0912345678",
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 4_000_000n,
          },
        },
      },
      include: { wallet: true },
    });
    createdUserIds.push(client.id);

    await prisma.ledgerEntry.create({
      data: {
        walletId: client.wallet!.id,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 4_000_000n,
        balanceAfter: 4_000_000n,
        note: "Initial test deposit",
      },
    });

    const mentor = await prisma.user.create({
      data: {
        email: `tier2.mentor.${stamp}@example.com`,
        passwordHash: "hash",
        role: "MENTOR",
        publicCode: `M-9${String(stamp).slice(-3)}`,
        username: `mentor${String(stamp).slice(-6)}`,
        phone: "0987654321",
        onboardingCompleted: true,
        wallet: { create: { availableBalance: 0n } },
        mentorProfile: {
          create: {
            username: `mentor${String(stamp).slice(-6)}`,
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
          },
        },
      },
      include: { wallet: true },
    });
    createdUserIds.push(mentor.id);

    // Order #1: 2,600,000đ settled -> elevates Client from Tier 1 (0đ prior) to Tier 2 (2,600,000đ settled)!
    const order1 = await prisma.order.create({
      data: {
        orderCode: `UE-T1-${String(stamp).slice(-5)}`,
        paymentCode: `UEORDT1${String(stamp).slice(-6)}`,
        clientId: client.id,
        mentorId: mentor.id,
        categoryId: cat.id,
        title: "Đơn tích lũy lên Khách hàng cấp 2",
        publicSummary: "Tóm tắt đơn 1",
        privateInstructions: "Chi tiết đơn 1",
        orderAmount: 2_600_000n,
        platformFeeBps: 2000,
        status: "DRAFT_UNPAID",
        deadlineAt: new Date(Date.now() + 86400_000),
      },
    });
    createdOrderIds.push(order1.id);

    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: order1.id,
      amount: 2_600_000n,
    });
    await prisma.order.update({
      where: { id: order1.id },
      data: { status: "DELIVERED_AWAITING_CLIENT" },
    });
    const res1 = await settleCompletedOrder({ orderId: order1.id });
    expect(res1.clientCashback).toBe(0); // Was Tier 1 before Order #1 settled

    const sessionAfter1 = await getSessionUserById(client.id);
    expect(sessionAfter1?.memberBadgeLabel).toBe("Khách hàng cấp 2");
    expect(sessionAfter1?.totalClientSpentVnd).toBe(2_600_000);

    // Order #2: 1,000,000đ -> Client is now Tier 2, so settlement automatically credits +2% = 20,000đ cashback!
    const order2 = await prisma.order.create({
      data: {
        orderCode: `UE-T2-${String(stamp).slice(-5)}`,
        paymentCode: `UEORDT2${String(stamp).slice(-6)}`,
        clientId: client.id,
        mentorId: mentor.id,
        categoryId: cat.id,
        title: "Đơn nhận ưu đãi hoàn tiền +2% Khách hàng cấp 2",
        publicSummary: "Tóm tắt đơn 2",
        privateInstructions: "Chi tiết đơn 2",
        orderAmount: 1_000_000n,
        platformFeeBps: 2000,
        status: "DRAFT_UNPAID",
        deadlineAt: new Date(Date.now() + 86400_000),
      },
    });
    createdOrderIds.push(order2.id);

    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: order2.id,
      amount: 1_000_000n,
    });
    await prisma.order.update({
      where: { id: order2.id },
      data: { status: "DELIVERED_AWAITING_CLIENT" },
    });
    const res2 = await settleCompletedOrder({ orderId: order2.id });
    expect(res2.clientCashback).toBe(20_000);
    expect(res2.platformFee).toBe(180_000); // 200k gross fee - 20k loyalty cashback
    expect(res2.mentorPayout).toBe(800_000);

    // Verify Client wallet balance & Anti-Cheat ledger reconciliation match 100%
    // 4,000,000 initial - 2,600,000 - 1,000,000 + 20,000 cashback = 420,000đ
    const freshClientWallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: client.id },
    });
    expect(Number(freshClientWallet.availableBalance)).toBe(420_000);
    const reconciled = await computeReconciledAvailableBalance(
      prisma,
      freshClientWallet.id
    );
    expect(reconciled).toBe(420_000);
  });

  it("allows Verified CTV to claim virtual orders normally, exposes isVirtualSeed ONLY to Admin, blocks auto-settlement, and refunds 100% CTV bond cleanly", async () => {
    const stamp = Date.now();
    const admin = await prisma.user.create({
      data: {
        email: `admin.seedtest.${stamp}@example.com`,
        passwordHash: "hash",
        role: "ADMIN",
        publicCode: `A-${String(stamp).slice(-4)}`,
        username: `adminseed${String(stamp).slice(-5)}`,
        onboardingCompleted: true,
        wallet: { create: { availableBalance: 0n } },
      },
    });
    createdUserIds.push(admin.id);

    const mentor = await prisma.user.create({
      data: {
        email: `ctv.seedtest.${stamp}@example.com`,
        passwordHash: "hash",
        role: "MENTOR",
        publicCode: `M-8${String(stamp).slice(-3)}`,
        username: `ctvseed${String(stamp).slice(-5)}`,
        phone: "0912000999",
        onboardingCompleted: true,
        wallet: { create: { availableBalance: 500_000n } },
        mentorProfile: {
          create: {
            username: `ctvseed${String(stamp).slice(-5)}`,
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
          },
        },
      },
      include: { wallet: true },
    });
    createdUserIds.push(mentor.id);

    await prisma.ledgerEntry.create({
      data: {
        walletId: mentor.wallet!.id,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 500_000n,
        balanceAfter: 500_000n,
        note: "Mentor bond deposit for virtual order claim test",
      },
    });

    // 1. Create a virtual order in FUNDED_PENDING_APPROVAL -> Admin approves cleanly without real escrow!
    const pendingVirtual = await createSeedCommunityOrder({
      customUsername: `svvirt${String(stamp).slice(-5)}`,
      clientTierLevel: 1,
      categorySlug: "kinh-te-quan-tri",
      title: "Cần b hướng dẫn chỉnh lại báo cáo phân tích SWOT môn quản trị chiến lược",
      publicSummary:
        "mình đã viết gần xong phần khung rồi nhưng cần người góp ý bổ sung lập luận ma trận SWOT và định dạng gọn đẹp giúp m ạ",
      orderAmount: 400_000,
      status: "FUNDED_PENDING_APPROVAL",
    });
    const virtualOrderRow = await prisma.order.findUniqueOrThrow({
      where: { orderCode: pendingVirtual.orderCode },
    });
    createdOrderIds.push(virtualOrderRow.id);
    createdUserIds.push(virtualOrderRow.clientId);

    const approved = await approveOrderForForum({
      orderCode: pendingVirtual.orderCode,
      adminId: admin.id,
    });
    expect(approved.status).toBe("PUBLISHED_OPEN");

    // 2. Verified CTV claims the virtual order just like a normal real order (locks 15% = 60,000đ bond)
    const claimed = await claimOrderAsMentor({
      orderCode: pendingVirtual.orderCode,
      mentorId: mentor.id,
    });
    expect(claimed.status).toBe("IN_PROGRESS");
    expect(claimed.mentorBondLocked).toBe(60_000);

    // 3. Workspace DTO hides isVirtualSeed from CTV, shows isVirtualSeed=true ONLY to Admin!
    const ctvWorkspace = await getMaskedWorkspaceOrder(
      pendingVirtual.orderCode,
      { id: mentor.id, role: "MENTOR" }
    );
    expect(ctvWorkspace?.isVirtualSeed).toBeUndefined();
    expect(ctvWorkspace?.isClientEscrow100Locked).toBe(true);

    const adminWorkspace = await getMaskedWorkspaceOrder(
      pendingVirtual.orderCode,
      { id: admin.id, role: "ADMIN" }
    );
    expect(adminWorkspace?.isVirtualSeed).toBe(true);

    // 4. Even if marked delivered & past auto-accept window, cron NEVER auto-settles virtual orders & direct accept is blocked!
    await prisma.order.update({
      where: { id: virtualOrderRow.id },
      data: {
        status: "DELIVERED_AWAITING_CLIENT",
        deliveredAt: new Date(Date.now() - 200 * 60 * 60 * 1000),
      },
    });
    const sweep = await autoAcceptExpiredDeliverables(new Date());
    expect(sweep.settledCodes).not.toContain(pendingVirtual.orderCode);
    await expect(
      acceptDeliverable({
        orderCode: pendingVirtual.orderCode,
        clientId: admin.id,
      })
    ).rejects.toThrow();

    // 5. Admin clicks "Hủy đơn ảo & Hoàn 100% cọc CTV" -> Mentor gets exact 500,000đ back & reconciliation matches 100%!
    const released = await releaseVirtualSeedOrderClaim({
      orderCode: pendingVirtual.orderCode,
      adminId: admin.id,
    });
    expect(released.status).toBe("CANCELLED_REFUNDED");
    expect(released.refundedBondVnd).toBe(60_000);

    const freshMentorWallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: mentor.id },
    });
    expect(Number(freshMentorWallet.availableBalance)).toBe(500_000);
    expect(Number(freshMentorWallet.lockedMentorBond)).toBe(0);
    const reconciledMentor = await computeReconciledAvailableBalance(
      prisma,
      freshMentorWallet.id
    );
    expect(reconciledMentor).toBe(500_000);

    // 6. Admin can also reject an unapproved virtual order cleanly without real escrow errors
    const rejectableVirtual = await createSeedCommunityOrder({
      customUsername: `svrej${String(stamp).slice(-5)}`,
      clientTierLevel: 1,
      categorySlug: "kinh-te-quan-tri",
      title: "Nhờ xem lại đề cương tiểu luận hành vi người tiêu dùng trong tối nay",
      publicSummary:
        "em mới lên sơ bộ 3 chương cho bài tiểu luận 2000 từ mà chưa rõ cách đặt câu hỏi nghiên cứu sao cho chặt chẽ ạ",
      orderAmount: 300_000,
      status: "FUNDED_PENDING_APPROVAL",
    });
    const rejectRow = await prisma.order.findUniqueOrThrow({
      where: { orderCode: rejectableVirtual.orderCode },
    });
    createdOrderIds.push(rejectRow.id);
    createdUserIds.push(rejectRow.clientId);

    const rejected = await rejectOrderAndRefund({
      orderCode: rejectableVirtual.orderCode,
      adminId: admin.id,
      reason: "Không duyệt đơn ảo này",
    });
    expect(rejected.status).toBe("REJECTED_REFUNDED");
    expect(rejected.refundedAmount).toBe(0);
  });
});
