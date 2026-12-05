import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { generateOrderCode, generatePaymentCode } from "@/lib/codes";
import {
  InsufficientBalanceError,
  depositToWalletFromWebhook,
  getPlatformLedgerSummary,
  lockClientOrderEscrow,
  lockMentorBond,
  settleCompletedOrder,
  slashMentorBond,
} from "@/modules/ledger/escrow.service";
import {
  createWithdrawalRequest,
  getUserWalletSummary,
  processWithdrawalRequest,
} from "@/modules/ledger/wallet.service";

async function createIsolatedTestFixture() {
  const uid = crypto.randomUUID().slice(0, 8).toUpperCase();

  const category = await prisma.category.upsert({
    where: { slug: "test-ledger-cat" },
    update: {},
    create: {
      slug: "test-ledger-cat",
      name: "Chuyên mục Kiểm thử Sổ cái",
    },
  });

  const client = await prisma.user.create({
    data: {
      email: `client-ledger-${uid}@test.local`,
      passwordHash: "hash",
      role: "CLIENT",
      publicCode: `K-L${uid}`,
      wallet: { create: {} },
    },
  });

  const mentor = await prisma.user.create({
    data: {
      email: `mentor-ledger-${uid}@test.local`,
      passwordHash: "hash",
      role: "MENTOR",
      publicCode: `M-L${uid}`,
      wallet: { create: {} },
      mentorProfile: {
        create: {
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Thạc sĩ",
          verifiedBadgeLabel: "ThS. Kiểm thử",
        },
      },
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: `admin-ledger-${uid}@test.local`,
      passwordHash: "hash",
      role: "ADMIN",
      publicCode: `M-A${uid}`,
      wallet: { create: {} },
    },
  });

  return { uid, category, client, mentor, admin };
}

describe("Dual-Escrow Ledger & Settlement Engine", () => {
  it("settles standard order: returns 100% mentor bond + 80% net payout and books 20% platform fee", async () => {
    const { category, client, mentor } = await createIsolatedTestFixture();
    const summaryBefore = await getPlatformLedgerSummary();

    await depositToWalletFromWebhook({
      userId: client.id,
      amount: 1_000_000n,
      referenceCode: "TX-CLIENT-1",
    });
    await depositToWalletFromWebhook({
      userId: mentor.id,
      amount: 200_000n,
      referenceCode: "TX-MENTOR-1",
    });

    const order = await prisma.order.create({
      data: {
        orderCode: `${generateOrderCode()}-A`,
        paymentCode: generatePaymentCode("ORDER"),
        clientId: client.id,
        mentorId: mentor.id,
        categoryId: category.id,
        title: "Kiểm thử quyết toán ký quỹ kép",
        publicSummary: "Tóm tắt kiểm thử",
        privateInstructions: "Hướng dẫn chi tiết",
        orderAmount: 1_000_000n,
        platformFeeBps: 2000, // 20%
        status: "IN_PROGRESS",
        deadlineAt: new Date(Date.now() + 86400000),
      },
    });

    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: order.id,
      amount: 1_000_000n,
    });

    await lockMentorBond({
      mentorId: mentor.id,
      orderId: order.id,
      bondAmount: 150_000n,
    });

    const midClient = await getUserWalletSummary(client.id);
    const midMentor = await getUserWalletSummary(mentor.id);
    expect(midClient.availableBalance).toBe(0);
    expect(midClient.lockedClientEscrow).toBe(1_000_000);
    expect(midMentor.availableBalance).toBe(50_000);
    expect(midMentor.lockedMentorBond).toBe(150_000);

    const settled = await settleCompletedOrder({ orderId: order.id });
    expect(settled.bondReturned).toBe(150_000);
    expect(settled.mentorPayout).toBe(800_000);
    expect(settled.platformFee).toBe(200_000);
    expect(settled.inHouseRevenue).toBe(0);

    const afterClient = await getUserWalletSummary(client.id);
    const afterMentor = await getUserWalletSummary(mentor.id);
    expect(afterClient.lockedClientEscrow).toBe(0);
    expect(afterMentor.lockedMentorBond).toBe(0);
    // 50,000 remaining + 150,000 returned bond + 800,000 net payout = 1,000,000
    expect(afterMentor.availableBalance).toBe(1_000_000);

    const summaryAfter = await getPlatformLedgerSummary();
    expect(summaryAfter.platformFeeRevenue - summaryBefore.platformFeeRevenue).toBe(
      200_000
    );
  });

  it("slashes mentor bond 50/50: preserves 100% client deposit on rescue OR refunds 100% + compensation on cancel", async () => {
    const { category, client, mentor } = await createIsolatedTestFixture();
    const summaryBefore = await getPlatformLedgerSummary();

    await depositToWalletFromWebhook({
      userId: client.id,
      amount: 2_000_000n,
      referenceCode: "TX-CLIENT-SLASH",
    });
    await depositToWalletFromWebhook({
      userId: mentor.id,
      amount: 300_000n,
      referenceCode: "TX-MENTOR-SLASH",
    });

    // Subcase A: Rescue mode (preserve client's 1,000,000 escrow locked on order)
    const orderRescue = await prisma.order.create({
      data: {
        orderCode: `${generateOrderCode()}-S1`,
        paymentCode: generatePaymentCode("ORDER"),
        clientId: client.id,
        mentorId: mentor.id,
        categoryId: category.id,
        title: "Đơn kiểm thử phạt cọc giữ nguyên đơn",
        publicSummary: "Tóm tắt",
        privateInstructions: "Chi tiết",
        orderAmount: 1_000_000n,
        status: "IN_PROGRESS",
        deadlineAt: new Date(Date.now() + 86400000),
      },
    });
    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: orderRescue.id,
      amount: 1_000_000n,
    });
    await lockMentorBond({
      mentorId: mentor.id,
      orderId: orderRescue.id,
      bondAmount: 150_000n,
    });

    const slashRescue = await slashMentorBond({
      orderId: orderRescue.id,
      clientCompensationBps: 5000,
      refundClientOrder: false,
      reason: "Bỏ lỡ mốc tiến độ Heartbeat 50%",
    });

    expect(slashRescue.bondSlashed).toBe(150_000);
    expect(slashRescue.clientCompensation).toBe(75_000);
    expect(slashRescue.platformIncidentFund).toBe(75_000);

    const clientAfterRescue = await getUserWalletSummary(client.id);
    // 1,000,000 remaining + 75,000 compensation = 1,075,000 available, while 1,000,000 stays locked!
    expect(clientAfterRescue.availableBalance).toBe(1_075_000);
    expect(clientAfterRescue.lockedClientEscrow).toBe(1_000_000);

    // Subcase B: Full refund mode (slash 150,000 bond 50/50 AND refund 1,000,000 client order)
    const orderCancel = await prisma.order.create({
      data: {
        orderCode: `${generateOrderCode()}-S2`,
        paymentCode: generatePaymentCode("ORDER"),
        clientId: client.id,
        mentorId: mentor.id,
        categoryId: category.id,
        title: "Đơn kiểm thử phạt cọc hoàn tiền 100%",
        publicSummary: "Tóm tắt",
        privateInstructions: "Chi tiết",
        orderAmount: 1_000_000n,
        status: "IN_PROGRESS",
        deadlineAt: new Date(Date.now() + 86400000),
      },
    });
    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: orderCancel.id,
      amount: 1_000_000n,
    });
    await lockMentorBond({
      mentorId: mentor.id,
      orderId: orderCancel.id,
      bondAmount: 150_000n,
    });

    const slashCancel = await slashMentorBond({
      orderId: orderCancel.id,
      clientCompensationBps: 5000,
      refundClientOrder: true,
      reason: "Chuyên gia bùng đơn sát hạn",
    });

    expect(slashCancel.refundedOrderAmount).toBe(1_000_000);
    expect(slashCancel.clientCompensation).toBe(75_000);

    const mentorFinal = await getUserWalletSummary(mentor.id);
    expect(mentorFinal.lockedMentorBond).toBe(0);
    expect(mentorFinal.availableBalance).toBe(0);

    const summaryAfter = await getPlatformLedgerSummary();
    expect(
      summaryAfter.incidentFundRevenue - summaryBefore.incidentFundRevenue
    ).toBe(150_000);
  });

  it("books 100% In-House Revenue with 0 bond and 0 intermediary fee on Admin fulfillment", async () => {
    const { category, client, admin } = await createIsolatedTestFixture();
    const summaryBefore = await getPlatformLedgerSummary();

    await depositToWalletFromWebhook({
      userId: client.id,
      amount: 1_000_000n,
      referenceCode: "TX-INHOUSE-1",
    });

    const order = await prisma.order.create({
      data: {
        orderCode: `${generateOrderCode()}-IH`,
        paymentCode: generatePaymentCode("ORDER"),
        clientId: client.id,
        mentorId: admin.id,
        fulfilledInHouse: true,
        categoryId: category.id,
        title: "Đơn thực hiện nội bộ Ban Chuyên Môn",
        publicSummary: "Tóm tắt",
        privateInstructions: "Chi tiết",
        orderAmount: 1_000_000n,
        platformFeeBps: 0,
        mentorBondAmount: 0n,
        status: "IN_PROGRESS",
        deadlineAt: new Date(Date.now() + 86400000),
      },
    });

    await lockClientOrderEscrow({
      clientId: client.id,
      orderId: order.id,
      amount: 1_000_000n,
    });

    const res = await settleCompletedOrder({ orderId: order.id });
    expect(res.inHouseRevenue).toBe(1_000_000);
    expect(res.platformFee).toBe(0);
    expect(res.mentorPayout).toBe(0);
    expect(res.bondReturned).toBe(0);

    const summaryAfter = await getPlatformLedgerSummary();
    expect(summaryAfter.inHouseRevenue - summaryBefore.inHouseRevenue).toBe(
      1_000_000
    );
  });

  it("rejects insufficient balance with InsufficientBalanceError and handles withdrawal refund cleanly", async () => {
    const { category, client, admin } = await createIsolatedTestFixture();

    await depositToWalletFromWebhook({
      userId: client.id,
      amount: 300_000n,
      referenceCode: "TX-LOW",
    });

    const order = await prisma.order.create({
      data: {
        orderCode: `${generateOrderCode()}-LOW`,
        paymentCode: generatePaymentCode("ORDER"),
        clientId: client.id,
        categoryId: category.id,
        title: "Đơn thiếu số dư",
        publicSummary: "Tóm tắt",
        privateInstructions: "Chi tiết",
        orderAmount: 1_000_000n,
        status: "DRAFT_UNPAID",
        deadlineAt: new Date(Date.now() + 86400000),
      },
    });

    await expect(
      lockClientOrderEscrow({
        clientId: client.id,
        orderId: order.id,
        amount: 1_000_000n,
      })
    ).rejects.toThrow(InsufficientBalanceError);

    const walletUnchanged = await getUserWalletSummary(client.id);
    expect(walletUnchanged.availableBalance).toBe(300_000);
    expect(walletUnchanged.lockedClientEscrow).toBe(0);

    // Withdrawal create + reject refund
    const wd = await createWithdrawalRequest({
      userId: client.id,
      amount: 200_000,
      bankName: "Vietcombank",
      bankAccountNo: "007100999888",
      bankAccountHolder: "NGUYEN VAN K",
    });
    expect(wd.availableBalanceAfter).toBe(100_000);

    await processWithdrawalRequest({
      requestId: wd.id,
      adminId: admin.id,
      action: "REJECT",
      note: "Sai tên chủ tài khoản",
    });
    const walletRestored = await getUserWalletSummary(client.id);
    expect(walletRestored.availableBalance).toBe(300_000);
  });
});
