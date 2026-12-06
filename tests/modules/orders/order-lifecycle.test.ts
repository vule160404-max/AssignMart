import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import * as authLib from "@/lib/auth";
import { POST as createOrderPost } from "@/app/api/orders/route";
import { ORDER_STATUS_META } from "@/components/portal/formatters";
import { depositToWalletFromWebhook } from "@/modules/ledger/escrow.service";
import { getUserWalletSummary } from "@/modules/ledger/wallet.service";
import {
  OrderAlreadyClaimedError,
  OrderDomainError,
  acceptDeliverable,
  approveOrderForForum,
  cancelOpenOrderByClient,
  claimOrderAsMentor,
  claimOrderInHouseByAdmin,
  createOrderDraft,
  fundOrderFromWallet,
  rejectOrderAndRefund,
  submitDeliverable,
  submitHeartbeatCheckin,
  submitOrderReview,
} from "@/modules/orders/order.service";
import {
  getEscrowReceiptByCode,
  getMaskedWorkspaceOrder,
  getMentorDossierByCode,
  getPublicOrderByCode,
} from "@/modules/orders/dto-mapper";

async function createOrderTestActors() {
  const uid = crypto.randomUUID().slice(0, 8).toUpperCase();

  const category = await prisma.category.upsert({
    where: { slug: "test-order-cat" },
    update: {},
    create: {
      slug: "test-order-cat",
      name: "Chuyên mục Kiểm thử Đơn hàng",
    },
  });

  const client = await prisma.user.create({
    data: {
      email: `secret-client-${uid}@uniescrow.local`,
      passwordHash: "super-secret-hash-client",
      role: "CLIENT",
      publicCode: `K-T${uid}`,
      wallet: { create: {} },
    },
  });

  const mentorA = await prisma.user.create({
    data: {
      email: `secret-mentorA-${uid}@uniescrow.local`,
      passwordHash: "super-secret-hash-mentorA",
      role: "MENTOR",
      publicCode: `M-A${uid}`,
      wallet: { create: {} },
      mentorProfile: {
        create: {
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Tiến sĩ",
          verifiedBadgeLabel: "TS. Kinh tế học",
          specialties: JSON.stringify(["Stata", "R"]),
        },
      },
    },
  });

  const mentorB = await prisma.user.create({
    data: {
      email: `secret-mentorB-${uid}@uniescrow.local`,
      passwordHash: "super-secret-hash-mentorB",
      role: "MENTOR",
      publicCode: `M-B${uid}`,
      wallet: { create: {} },
      mentorProfile: {
        create: {
          verificationStatus: "VERIFIED",
          tier: "TIER_3_ELITE",
          degreeLevel: "Tiến sĩ",
          verifiedBadgeLabel: "TS. Khoa học Dữ liệu",
          specialties: JSON.stringify(["Python", "PyTorch"]),
        },
      },
    },
  });

  const unverifiedMentor = await prisma.user.create({
    data: {
      email: `pending-mentor-${uid}@uniescrow.local`,
      passwordHash: "hash",
      role: "MENTOR",
      publicCode: `M-P${uid}`,
      wallet: { create: { availableBalance: 1_000_000n } },
      mentorProfile: {
        create: {
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
        },
      },
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: `secret-admin-${uid}@uniescrow.local`,
      passwordHash: "super-secret-hash-admin",
      role: "ADMIN",
      publicCode: `M-001-${uid}`,
      wallet: { create: {} },
    },
  });

  await depositToWalletFromWebhook({
    userId: client.id,
    amount: 5_000_000n,
    referenceCode: `DEP-C-${uid}`,
  });
  await depositToWalletFromWebhook({
    userId: mentorA.id,
    amount: 1_000_000n,
    referenceCode: `DEP-MA-${uid}`,
  });
  await depositToWalletFromWebhook({
    userId: mentorB.id,
    amount: 1_000_000n,
    referenceCode: `DEP-MB-${uid}`,
  });

  return { category, client, mentorA, mentorB, unverifiedMentor, admin };
}

describe("Order Engine, Race-Safe Claiming & Zero-Leak DTO Mappers", () => {
  it("enforces 100% escrow funding before forum approval and refunds 100% on reject or client cancel", async () => {
    const { category, client, admin } = await createOrderTestActors();

    const draft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      academicLevel: "MASTER",
      title: "Phân tích hồi quy dữ liệu bảng GMM cho 100 doanh nghiệp",
      publicSummary: "Tóm tắt công khai hiển thị trên diễn đàn cho mọi thành viên.",
      privateInstructions: "Hướng dẫn chi tiết chỉ mở cho chuyên gia đã xác thực.",
      orderAmount: 1_000_000,
      deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
    });

    // Cannot approve an unpaid draft
    await expect(
      approveOrderForForum({ orderId: draft.id, adminId: admin.id })
    ).rejects.toThrow(OrderDomainError);

    // Fund 100% from wallet -> reject -> verify 100% automatic refund
    await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
    const rejected = await rejectOrderAndRefund({
      orderId: draft.id,
      adminId: admin.id,
      reason: "Đề bài thiếu mô tả cỡ mẫu dữ liệu",
    });
    expect(rejected.status).toBe("REJECTED_REFUNDED");
    expect(rejected.refundedAmount).toBe(1_000_000);

    const walletAfterReject = await getUserWalletSummary(client.id);
    expect(walletAfterReject.availableBalance).toBe(5_000_000);
    expect(walletAfterReject.lockedClientEscrow).toBe(0);

    // Create 2nd order -> fund -> approve -> client cancels before claim -> 100% refund
    const draft2 = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      title: "Đơn kiểm thử khách tự hủy trước khi có người nhận",
      publicSummary: "Tóm tắt công khai đơn số 2 đủ độ dài hợp lệ.",
      privateInstructions: "Hướng dẫn riêng tư đơn số 2 đủ độ dài hợp lệ.",
      orderAmount: 800_000,
      deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
    });
    await fundOrderFromWallet({ orderId: draft2.id, clientId: client.id });
    await approveOrderForForum({ orderId: draft2.id, adminId: admin.id });

    const cancelled = await cancelOpenOrderByClient({
      orderCode: draft2.orderCode,
      clientId: client.id,
    });
    expect(cancelled.status).toBe("CANCELLED_REFUNDED");
    expect(cancelled.refundedAmount).toBe(800_000);

    const walletAfterCancel = await getUserWalletSummary(client.id);
    expect(walletAfterCancel.availableBalance).toBe(5_000_000);
  });

  it("blocks unverified mentors and guarantees race-safe claiming when two mentors click simultaneously", async () => {
    const { category, client, mentorA, mentorB, unverifiedMentor, admin } =
      await createOrderTestActors();

    const draft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      title: "Đơn kiểm thử tranh chấp race-condition nhận đơn đồng thời",
      publicSummary: "Hai chuyên gia cùng bấm nhận đơn ở cùng một thời điểm.",
      privateInstructions: "Nội dung chi tiết bảo mật dành cho người nhận đơn.",
      orderAmount: 1_000_000,
      deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
    });
    await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
    await approveOrderForForum({ orderId: draft.id, adminId: admin.id });

    // Unverified mentor must be blocked
    await expect(
      claimOrderAsMentor({ orderId: draft.id, mentorId: unverifiedMentor.id })
    ).rejects.toThrow(OrderDomainError);

    // Simultaneous claim race between mentorA (15% bond = 150k) and mentorB (10% bond = 100k)
    const outcomes = await Promise.allSettled([
      claimOrderAsMentor({ orderId: draft.id, mentorId: mentorA.id }),
      claimOrderAsMentor({ orderId: draft.id, mentorId: mentorB.id }),
    ]);

    const succeeded = outcomes.filter((o) => o.status === "fulfilled");
    const failed = outcomes.filter(
      (o): o is PromiseRejectedResult => o.status === "rejected"
    );

    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].reason).toBeInstanceOf(OrderAlreadyClaimedError);

    const [walletA, walletB] = await Promise.all([
      getUserWalletSummary(mentorA.id),
      getUserWalletSummary(mentorB.id),
    ]);

    // Exactly one mentor has locked bond > 0, and the other mentor's 1,000,000đ is 100% untouched!
    const lockedBonds = [walletA.lockedMentorBond, walletB.lockedMentorBond].sort(
      (a, b) => a - b
    );
    expect(lockedBonds[0]).toBe(0);
    expect(lockedBonds[1]).toBeGreaterThan(0);
    expect(
      walletA.availableBalance === 1_000_000 ||
        walletB.availableBalance === 1_000_000
    ).toBe(true);
  });

  it("supports Admin In-House 0-bond fulfillment and enforces STRICT zero-identity-leak across all DTOs", async () => {
    const { category, client, mentorA, admin } = await createOrderTestActors();

    // Part A: Admin In-House Fulfillment with masked Ban Chuyên Môn alias
    const inHouseDraft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      title: "Đơn thực hiện bởi Ban Chuyên Môn Nội Bộ ẩn danh",
      publicSummary: "Tóm tắt công khai không chứa bất kỳ thông tin cá nhân nào.",
      privateInstructions: "Yêu cầu học thuật chi tiết cho Ban Chuyên Môn.",
      orderAmount: 1_200_000,
      deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
    });
    await fundOrderFromWallet({ orderId: inHouseDraft.id, clientId: client.id });

    const inHouseClaim = await claimOrderInHouseByAdmin({
      orderCode: inHouseDraft.orderCode,
      adminId: admin.id,
    });
    expect(inHouseClaim.fulfilledInHouse).toBe(true);
    expect(inHouseClaim.mentorBondLocked).toBe(0);
    expect(inHouseClaim.platformFeeBps).toBe(0);

    const clientViewOfInHouse = await getMaskedWorkspaceOrder(
      inHouseDraft.orderCode,
      { id: client.id, role: "CLIENT" }
    );
    expect(clientViewOfInHouse).not.toBeNull();
    expect(clientViewOfInHouse!.mentorAlias).toContain("Ban Chuyên Môn");
    const serializedInHouse = JSON.stringify(clientViewOfInHouse);
    expect(serializedInHouse).not.toContain(admin.email);
    expect(serializedInHouse).not.toContain(admin.id);
    expect(serializedInHouse).not.toContain("passwordHash");

    // Part B: Full Mentor Lifecycle + Deliverable Gate + Review + Zero-Leak Audit
    const fullDraft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      title: "Đơn kiểm thử trọn vẹn vòng đời và kiểm toán ẩn danh DTO",
      publicSummary: "Tóm tắt công khai kiểm thử nghiệm thu và đánh giá sao.",
      privateInstructions: "Hướng dẫn chi tiết dữ liệu bảng kiểm thử vòng đời.",
      orderAmount: 1_000_000,
      deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
    });
    await fundOrderFromWallet({ orderId: fullDraft.id, clientId: client.id });
    await approveOrderForForum({ orderId: fullDraft.id, adminId: admin.id });
    await claimOrderAsMentor({ orderId: fullDraft.id, mentorId: mentorA.id });

    await submitHeartbeatCheckin({
      orderCode: fullDraft.orderCode,
      actorId: mentorA.id,
      stage: 50,
      note: "Đã hoàn thành 50% phân tích mô hình cơ sở.",
    });

    // Attach locked original deliverable + unlocked watermarked preview
    await prisma.orderFile.createMany({
      data: [
        {
          orderId: fullDraft.id,
          uploadedById: mentorA.id,
          uploadedByRole: "MENTOR",
          fileStage: "FINAL_DELIVERABLE",
          sanitizedFilename: `${fullDraft.orderCode}_Deliverable.docx`,
          storageKey: `orders/${fullDraft.orderCode}/clean.docx`,
          mimeType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          byteSize: 24500,
          metadataStripped: true,
          isUnlockedForClient: false,
        },
        {
          orderId: fullDraft.id,
          uploadedById: mentorA.id,
          uploadedByRole: "MENTOR",
          fileStage: "WATERMARKED_PREVIEW",
          sanitizedFilename: `${fullDraft.orderCode}_Preview_Watermarked.pdf`,
          storageKey: `orders/${fullDraft.orderCode}/preview.pdf`,
          mimeType: "application/pdf",
          byteSize: 18200,
          metadataStripped: true,
          isUnlockedForClient: true,
        },
      ],
    });

    await submitDeliverable({
      orderCode: fullDraft.orderCode,
      actorId: mentorA.id,
      deliveryNote: "Nộp sản phẩm hoàn chỉnh kèm bản xem trước đóng dấu.",
    });

    // Before acceptance: Client sees FINAL_DELIVERABLE as locked!
    const preAcceptClientDto = await getMaskedWorkspaceOrder(fullDraft.orderCode, {
      id: client.id,
      role: "CLIENT",
    });
    const finalFilePre = preAcceptClientDto!.files.find(
      (f) => f.fileStage === "FINAL_DELIVERABLE"
    )!;
    const previewFilePre = preAcceptClientDto!.files.find(
      (f) => f.fileStage === "WATERMARKED_PREVIEW"
    )!;
    expect(finalFilePre.isUnlockedForClient).toBe(false);
    expect(finalFilePre.canViewerDownload).toBe(false);
    expect(previewFilePre.canViewerDownload).toBe(true);

    // Strict Zero-Leak Anonymity Check across Client view, Mentor view, Public Detail, Receipt, and Mentor Dossier
    const mentorWorkspaceDto = await getMaskedWorkspaceOrder(fullDraft.orderCode, {
      id: mentorA.id,
      role: "MENTOR",
    });
    const publicDetailDto = await getPublicOrderByCode(fullDraft.orderCode, null);
    const receiptDto = await getEscrowReceiptByCode(fullDraft.paymentCode);

    const clientJson = JSON.stringify(preAcceptClientDto);
    const mentorJson = JSON.stringify(mentorWorkspaceDto);
    const publicJson = JSON.stringify(publicDetailDto);
    const receiptJson = JSON.stringify(receiptDto);

    // Client JSON must NEVER contain mentor's email, passwordHash, or mentorA.id
    expect(clientJson).not.toContain(mentorA.email);
    expect(clientJson).not.toContain(mentorA.id);
    expect(clientJson).not.toContain("passwordHash");

    // Mentor JSON must NEVER contain client's email, passwordHash, client.id, or client's paymentCode
    expect(mentorJson).not.toContain(client.email);
    expect(mentorJson).not.toContain(client.id);
    expect(mentorJson).not.toContain(fullDraft.paymentCode);
    expect(mentorJson).not.toContain("passwordHash");

    // Public & Receipt JSON must NEVER leak emails, userIds, or privateInstructions
    expect(publicJson).not.toContain(client.email);
    expect(publicJson).not.toContain(mentorA.email);
    expect(publicJson).not.toContain("Hướng dẫn chi tiết dữ liệu bảng");
    expect(receiptJson).not.toContain(client.email);
    expect(receiptJson).not.toContain(mentorA.email);

    // Client accepts deliverable -> unlocks FINAL_DELIVERABLE & settles escrow
    const accepted = await acceptDeliverable({
      orderCode: fullDraft.orderCode,
      clientId: client.id,
    });
    expect(accepted.status).toBe("SETTLED");
    expect(accepted.settlement.mentorPayout).toBe(800_000);
    expect(accepted.settlement.bondReturned).toBe(150_000);

    const postAcceptClientDto = await getMaskedWorkspaceOrder(fullDraft.orderCode, {
      id: client.id,
      role: "CLIENT",
    });
    const finalFilePost = postAcceptClientDto!.files.find(
      (f) => f.fileStage === "FINAL_DELIVERABLE"
    )!;
    expect(finalFilePost.isUnlockedForClient).toBe(true);
    expect(finalFilePost.canViewerDownload).toBe(true);

    // Submit 5-star review -> updates Mentor Dossier cleanly without leaking emails
    await submitOrderReview({
      orderCode: fullDraft.orderCode,
      reviewerId: client.id,
      stars: 5,
      publicComment: "Bàn giao cực kỳ chất lượng, đúng hạn cam kết!",
    });

    const dossier = await getMentorDossierByCode(mentorA.publicCode);
    expect(dossier).not.toBeNull();
    expect(dossier!.completedOrdersCount).toBe(1);
    expect(dossier!.avgRating).toBe(5);
    expect(JSON.stringify(dossier)).not.toContain(mentorA.email);
    expect(JSON.stringify(dossier)).not.toContain(client.email);
  });

  it("keeps newly posted order in DRAFT_UNPAID ('Chờ cọc') when wallet lacks balance, and auto-funds when sufficient", async () => {
    expect(ORDER_STATUS_META.DRAFT_UNPAID.label).toBe("Chờ cọc");

    const uid = crypto.randomUUID().slice(0, 8).toUpperCase();
    const category = await prisma.category.upsert({
      where: { slug: "test-order-cat" },
      update: {},
      create: {
        slug: "test-order-cat",
        name: "Chuyên mục Kiểm thử Đơn hàng",
      },
    });

    const emptyWalletUser = await prisma.user.create({
      data: {
        email: `zero-bal-${uid}@uniescrow.local`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-Z${uid}`,
        wallet: { create: { availableBalance: 0n } },
      },
    });

    const authSpy = vi.spyOn(authLib, "requireRole").mockResolvedValueOnce({
      id: emptyWalletUser.id,
      email: emptyWalletUser.email,
      role: "CLIENT",
      status: "ACTIVE",
      publicCode: emptyWalletUser.publicCode,
      displayAlias: `Khách hàng #${emptyWalletUser.publicCode}`,
      availableBalance: 0,
      lockedClientEscrow: 0,
      lockedMentorBond: 0,
      pendingClearance: 0,
      mentorProfile: null,
    });

    const unpaidRes = await createOrderPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId: category.id,
          academicLevel: "MASTER",
          title: "Bài kiểm thử trạng thái Chờ cọc khi ví chưa đủ tiền",
          publicSummary: "Tóm tắt công khai kiểm thử đơn ở trạng thái Chờ cọc.",
          privateInstructions: "Hướng dẫn chi tiết kiểm thử đơn Chờ cọc.",
          orderAmount: 500_000,
          deadlineAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
          autoFundFromWallet: true,
        }),
      })
    );
    authSpy.mockRestore();

    expect(unpaidRes.status).toBe(201);
    const unpaidJson = await unpaidRes.json();
    expect(unpaidJson.ok).toBe(true);
    expect(unpaidJson.order.status).toBe("DRAFT_UNPAID");
    expect(unpaidJson.awaitingDeposit).toBe(true);
    expect(unpaidJson.fundedFromWallet).toBe(false);
    expect(unpaidJson.shortfallVnd).toBe(500_000);

    // Now top up 1,000,000đ -> posting with autoFundFromWallet: true immediately locks escrow
    await depositToWalletFromWebhook({
      userId: emptyWalletUser.id,
      amount: 1_000_000n,
      referenceCode: `DEP-Z-${uid}`,
    });

    const authSpy2 = vi.spyOn(authLib, "requireRole").mockResolvedValueOnce({
      id: emptyWalletUser.id,
      email: emptyWalletUser.email,
      role: "CLIENT",
      status: "ACTIVE",
      publicCode: emptyWalletUser.publicCode,
      displayAlias: `Khách hàng #${emptyWalletUser.publicCode}`,
      availableBalance: 1_000_000,
      lockedClientEscrow: 0,
      lockedMentorBond: 0,
      pendingClearance: 0,
      mentorProfile: null,
    });

    const fundedRes = await createOrderPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId: category.id,
          academicLevel: "MASTER",
          title: "Bài kiểm thử tự khóa cọc khi ví đủ số dư",
          publicSummary: "Tóm tắt công khai kiểm thử đơn khóa cọc ngay từ ví.",
          privateInstructions: "Hướng dẫn chi tiết kiểm thử khóa cọc ngay từ ví.",
          orderAmount: 500_000,
          deadlineAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
          autoFundFromWallet: true,
        }),
      })
    );
    authSpy2.mockRestore();

    expect(fundedRes.status).toBe(201);
    const fundedJson = await fundedRes.json();
    expect(fundedJson.ok).toBe(true);
    expect(fundedJson.order.status).toBe("FUNDED_PENDING_APPROVAL");
    expect(fundedJson.awaitingDeposit).toBe(false);
    expect(fundedJson.fundedFromWallet).toBe(true);
    expect(fundedJson.shortfallVnd).toBe(0);
  });
});
