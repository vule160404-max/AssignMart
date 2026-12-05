import crypto from "node:crypto";
import JSZip from "jszip";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  authenticateOrCreateGoogleUser,
  completeUserOnboarding,
  createSignedSessionToken,
  hashPassword,
  revokeSessionToken,
  switchDemoPersonaByEmail,
  verifySignedSessionToken,
} from "@/lib/auth";
import { POST as simulatePaymentPost } from "@/app/api/payments/simulate/route";
import { verifyWithdrawalIntegrity } from "@/modules/ledger/wallet.service";
import { sanitizeDocumentBuffer } from "@/modules/dlp/doc-sanitizer";
import { scanChatMessageForLeaks } from "@/modules/dlp/text-dlp";
import {
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
  openDispute,
  requestRevision,
  resolveDisputeByAdmin,
  submitDeliverable,
} from "@/modules/orders/order.service";
import { uploadOrderDeliverable } from "@/modules/chat/chat.service";

const RUN_TAG = crypto.randomBytes(4).toString("hex");
let categoryId = "";
let clientId = "";
let mentorId = "";
let adminId = "";

function restoreEnv(key: string, prev: string | undefined) {
  if (prev === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = prev;
  }
}

describe("Security (SEC-01..12) & Functional (FUNC-01..15) Regression Suite", () => {
  beforeAll(async () => {
    const cat = await prisma.category.findFirst();
    if (!cat) {
      throw new Error("Missing seeded Category in test DB");
    }
    categoryId = cat.id;

    const pwHash = await hashPassword("TestPass123!");
    const suffix = RUN_TAG;

    const client = await prisma.user.create({
      data: {
        email: `sec-client-${suffix}@test.local`,
        passwordHash: pwHash,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: `K-S${suffix.slice(0, 4)}`,
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 5_000_000n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
      },
    });
    clientId = client.id;

    const mentor = await prisma.user.create({
      data: {
        email: `sec-mentor-${suffix}@test.local`,
        passwordHash: pwHash,
        role: "MENTOR",
        status: "ACTIVE",
        publicCode: `M-S${suffix.slice(0, 4)}`,
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 2_000_000n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
        mentorProfile: {
          create: {
            username: `secmentor${suffix}`,
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
            degreeLevel: "Thạc sĩ",
            verifiedBadgeLabel: "Thạc sĩ",
            specialties: JSON.stringify(["Stata"]),
          },
        },
      },
    });
    mentorId = mentor.id;

    const admin = await prisma.user.create({
      data: {
        email: `sec-admin-${suffix}@test.local`,
        passwordHash: pwHash,
        role: "ADMIN",
        status: "ACTIVE",
        publicCode: `M-A${suffix.slice(0, 4)}`,
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
      },
    });
    adminId = admin.id;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("SEC-01: blocks switchDemoPersonaByEmail by default in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.ENABLE_DEMO_SWITCH;
    delete process.env.DISABLE_DEMO_SWITCH;

    await expect(
      switchDemoPersonaByEmail("client@uniescrow.local")
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("SEC-02 & SEC-12: verifyWithdrawalIntegrity fails closed when integrityHmac is missing", () => {
    expect(
      verifyWithdrawalIntegrity({
        id: "wd-1",
        withdrawalCode: "WD-001",
        userId: clientId,
        amount: 500_000,
        bankCode: "MB",
        bankBin: "970422",
        bankName: "MBBank",
        bankAccountNoEncrypted: "0901234567",
        bankAccountHolder: "NGUYEN VAN A",
        integrityHmac: null,
      })
    ).toBe(false);
  });

  it("SEC-03: blocks role switching after onboardingCompleted and rejects unverified Google email", async () => {
    await expect(
      completeUserOnboarding({
        userId: clientId,
        role: "MENTOR",
        phone: "0912345678",
        username: `blocked${RUN_TAG}`,
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      authenticateOrCreateGoogleUser({
        googleId: `gid-unverified-${RUN_TAG}`,
        email: `unverified-${RUN_TAG}@gmail.com`,
        emailVerified: false,
      })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("SEC-04: session token embeds exp & jti and is rejected after revocation", () => {
    const token = createSignedSessionToken(clientId);
    expect(token.split(".").length).toBe(4);
    expect(verifySignedSessionToken(token)).toBe(clientId);

    revokeSessionToken(token);
    expect(verifySignedSessionToken(token)).toBeNull();
  });

  it("SEC-05: POST /api/payments/simulate returns 403 in production by default", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSim = process.env.ALLOW_PAYMENT_SIMULATOR;
    try {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ALLOW_PAYMENT_SIMULATOR;

      const req = new Request("http://localhost:3000/api/payments/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "WALLET_TOPUP", amount: 200000 }),
      });
      const res = await simulatePaymentPost(req);
      expect(res.status).toBe(403);
    } finally {
      restoreEnv("ALLOW_PAYMENT_SIMULATOR", prevSim);
      restoreEnv("NODE_ENV", prevNodeEnv);
    }
  });

  it("SEC-06: rejects ZIP bombs with >500 entries fail-closed", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types></Types>");
    for (let i = 0; i < 505; i++) {
      zip.file(`word/part_${i}.xml`, "<w:p/>");
    }
    const buf = await zip.generateAsync({ type: "nodebuffer" });

    await expect(
      sanitizeDocumentBuffer(buf, "docx", "BombTest")
    ).rejects.toMatchObject({ code: "ZIP_BOMB_ENTRIES" });
  });

  it("SEC-09: detects Cyrillic/Greek homoglyph obfuscated phone numbers and text handles", () => {
    // Uses Cyrillic 'о', 'а', 'е' inside contact solicitation / phone obfuscation
    const res = scanChatMessageForLeaks("Zаlо 0987 654 321 nhе");
    expect(res.allowed).toBe(false);
    expect(res.violations.length).toBeGreaterThan(0);

    // Uses Cyrillic 'а', 'о', 'і' inside social/email text without digits
    const textOnly = scanChatMessageForLeaks("Lien he z\u0430l\u043e gma\u0456l.c\u043em");
    expect(textOnly.allowed).toBe(false);
    expect(textOnly.violations).toContain("SOCIAL_HANDLE");
    expect(textOnly.violations).toContain("EMAIL");
  });

  it("FUNC-03 & FUNC-06 & FUNC-07: enforces 3-revision cap, image deliverable watermark preview, and keeps file locked on 100% SPLIT refund", async () => {
    const futureDeadline = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const created = await createOrderDraft({
      clientId,
      categoryId,
      academicLevel: "MASTER",
      title: `Regression Order ${RUN_TAG}`,
      publicSummary: "Phân tích dữ liệu định lượng Stata và kiểm định mô hình.",
      privateInstructions:
        "Thực hiện chạy hồi quy OLS, FEM, REM và xuất bảng kết quả chi tiết.",
      orderAmount: 500_000,
      deadlineAt: futureDeadline,
    });

    await fundOrderFromWallet({ orderId: created.id, clientId });
    await approveOrderForForum({ orderId: created.id, adminId });
    await claimOrderAsMentor({ orderId: created.id, mentorId });

    // FUNC-07: upload image deliverable -> creates WATERMARKED_PREVIEW while primary stays locked
    const pngBuffer = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 240, g: 245, b: 255 },
      },
    })
      .png()
      .toBuffer();

    const uploadRes = await uploadOrderDeliverable({
      orderCode: created.orderCode,
      uploaderId: mentorId,
      buffer: pngBuffer,
      filename: "chart-result.png",
      mimeType: "image/png",
      deliveryNote: "Nộp ảnh kết quả kiểm định.",
    });

    expect(uploadRes.deliverableFile.isUnlockedForClient).toBe(false);
    expect(uploadRes.previewFile).not.toBeNull();
    expect(uploadRes.previewFile?.sanitizedFilename).toContain("_PREVIEW.png");

    // FUNC-06: 3 revisions allowed, 4th blocked
    for (let i = 1; i <= 3; i++) {
      await requestRevision({
        orderId: created.id,
        clientId,
        reason: `Yêu cầu chỉnh sửa lần ${i}`,
      });
      await submitDeliverable({
        orderId: created.id,
        actorId: mentorId,
        deliveryNote: `Đã sửa lần ${i}`,
      });
    }

    await expect(
      requestRevision({
        orderId: created.id,
        clientId,
        reason: "Yêu cầu chỉnh sửa lần 4 vượt giới hạn",
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    // FUNC-03: open dispute and resolve SPLIT with 100% refund to client -> primary deliverable stays locked!
    const dispute = await openDispute({
      orderId: created.id,
      openedById: clientId,
      reason: "Bài làm chưa đúng yêu cầu ban đầu sau 3 lần sửa.",
    });

    await resolveDisputeByAdmin({
      disputeId: dispute.disputeId,
      adminId,
      resolution: "SPLIT",
      clientRefundAmount: 500_000,
      resolutionNote: "Hoàn 100% tiền cho khách.",
    });

    const primaryFileAfter = await prisma.orderFile.findUnique({
      where: { id: uploadRes.deliverableFile.id },
    });
    expect(primaryFileAfter?.isUnlockedForClient).toBe(false);
  });
});
