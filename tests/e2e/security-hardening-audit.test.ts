import crypto from "node:crypto";
import JSZip from "jszip";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createSignedSessionToken,
  verifySignedSessionToken,
} from "@/lib/auth";
import {
  assertPinNotLocked,
  clearPinFailures,
  recordPinFailure,
} from "@/lib/pin-rate-limit";
import { verifyWithdrawalIntegrity } from "@/modules/ledger/wallet.service";
import { toPublicOrderDetailDto } from "@/modules/orders/dto-mapper";
import {
  DocumentSanitizationError,
  sanitizeAnyDeliverableBuffer,
  sanitizeDocumentBuffer,
} from "@/modules/dlp/doc-sanitizer";
import { POST as simulatePaymentPost } from "@/app/api/payments/simulate/route";

describe("Final Security Hardening Regression Suite", () => {
  const cleanupGuardUserIds: string[] = [];

  afterAll(async () => {
    for (const uid of cleanupGuardUserIds) {
      await clearPinFailures(uid);
    }
  });

  it("issues versioned expiring v2 session tokens isolated from PAYMENT_WEBHOOK_SECRET", () => {
    const token = createSignedSessionToken("user_sec_test_123");
    expect(token.startsWith("v2.")).toBe(true);
    expect(verifySignedSessionToken(token)).toBe("user_sec_test_123");

    // Legacy v1 token signed with default PAYMENT_WEBHOOK_SECRET must be rejected
    const forgedV1Sig = crypto
      .createHmac("sha256", "uniescrow-hmac-secret-2026")
      .update("user_sec_test_123")
      .digest("hex");
    expect(verifySignedSessionToken(`user_sec_test_123.${forgedV1Sig}`)).toBeNull();

    // Tampered v2 token must be rejected
    expect(verifySignedSessionToken(`${token.slice(0, -2)}00`)).toBeNull();
  });

  it("hard-blocks /api/payments/simulate when NODE_ENV=production even if ALLOW_PAYMENT_SIMULATOR=true", async () => {
    const env = process.env as Record<string, string | undefined>;
    const prevNodeEnv = env.NODE_ENV;
    const prevAllow = env.ALLOW_PAYMENT_SIMULATOR;
    try {
      env.NODE_ENV = "production";
      env.ALLOW_PAYMENT_SIMULATOR = "true";
      const res = await simulatePaymentPost(
        new Request("https://assignmart.forum/api/payments/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "WALLET_TOPUP", amount: 500000 }),
        })
      );
      expect(res.status).toBe(403);
    } finally {
      env.NODE_ENV = prevNodeEnv;
      env.ALLOW_PAYMENT_SIMULATOR = prevAllow;
    }
  });

  it("fails closed when withdrawal integrityHmac is missing or null", () => {
    const ok = verifyWithdrawalIntegrity({
      id: "wd_test_1",
      withdrawalCode: "WD-TEST01",
      userId: "user_1",
      amount: 500_000n,
      bankCode: "MB",
      bankBin: "970422",
      bankName: "MBBank",
      bankAccountNoEncrypted: "0123456789",
      bankAccountHolder: "NGUYEN VAN A",
      integrityHmac: null,
    });
    expect(ok).toBe(false);
  });

  it("locks withdrawal PIN verification after 5 consecutive failures", async () => {
    const uid = `pin-lock-test-${crypto.randomBytes(4).toString("hex")}`;
    cleanupGuardUserIds.push(uid);

    await assertPinNotLocked(uid);
    for (let i = 0; i < 4; i += 1) {
      const r = await recordPinFailure(uid);
      expect(r.locked).toBe(false);
    }
    const fifth = await recordPinFailure(uid);
    expect(fifth.locked).toBe(true);

    await expect(assertPinNotLocked(uid)).rejects.toMatchObject({
      statusCode: 429,
    });

    await clearPinFailures(uid);
    await assertPinNotLocked(uid);
  });

  it("blocks unassigned verified mentors from reading privateInstructions on IN_PROGRESS or SETTLED orders", () => {
    const baseOrder = {
      id: "ord_idor_1",
      orderCode: "UE-261206-9999",
      title: "Kiểm thử bảo mật IDOR",
      publicSummary: "Tóm tắt công khai",
      privateInstructions: "SECRET_PRIVATE_DATA_DO_NOT_LEAK",
      orderAmount: 500_000n,
      escrowLockedAmount: 500_000n,
      mentorBondAmount: 75_000n,
      mentorBondLocked: true,
      platformFeeBps: 1000,
      academicLevel: "UNDERGRAD",
      deadlineAt: new Date(Date.now() + 86400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      clientId: "client_owner_1",
      mentorId: "mentor_assigned_1",
      fulfilledInHouse: false,
      category: { id: "cat_1", slug: "test", name: "Test" },
      client: { publicCode: "K-1111", email: "realclient@gmail.com" },
      mentor: { publicCode: "M-2222", mentorProfile: null },
      review: null,
    };

    const otherVerifiedMentor = {
      id: "mentor_other_99",
      role: "MENTOR" as const,
      status: "ACTIVE" as const,
      mentorProfile: { verificationStatus: "VERIFIED" as const },
    };

    // Unassigned verified mentor CANNOT see privateInstructions on IN_PROGRESS or SETTLED orders
    const inProgressDto = toPublicOrderDetailDto(
      { ...baseOrder, status: "IN_PROGRESS" } as never,
      otherVerifiedMentor
    );
    expect(inProgressDto.privateInstructions).toBeUndefined();

    const settledDto = toPublicOrderDetailDto(
      { ...baseOrder, status: "SETTLED" } as never,
      otherVerifiedMentor
    );
    expect(settledDto.privateInstructions).toBeUndefined();

    // Unassigned verified mentor CAN preview privateInstructions on open unassigned orders
    const openDto = toPublicOrderDetailDto(
      { ...baseOrder, status: "PUBLISHED_OPEN", mentorId: null } as never,
      otherVerifiedMentor
    );
    expect(openDto.privateInstructions).toBe("SECRET_PRIVATE_DATA_DO_NOT_LEAK");
  });

  it("blocks macro Office files, active scripts/HTML/SVG, renamed PE/ELF binaries, and embedded VBA macros", async () => {
    for (const badName of ["payload.docm", "sheet.xlsm", "xss.svg", "phish.html", "run.js", "shortcut.lnk"]) {
      await expect(
        sanitizeAnyDeliverableBuffer(
          Buffer.from("dummy content"),
          badName,
          "application/octet-stream",
          "test_base"
        )
      ).rejects.toThrow(DocumentSanitizationError);
    }

    // Renamed Windows PE executable (.zip extension, MZ magic bytes)
    await expect(
      sanitizeAnyDeliverableBuffer(
        Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]),
        "archive.zip",
        "application/zip",
        "test_pe"
      )
    ).rejects.toThrow(DocumentSanitizationError);

    // Renamed Linux ELF executable
    await expect(
      sanitizeAnyDeliverableBuffer(
        Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]),
        "data.sav",
        "application/octet-stream",
        "test_elf"
      )
    ).rejects.toThrow(DocumentSanitizationError);

    // DOCX carrying embedded VBA macro (word/vbaProject.bin) must be rejected fail-closed
    const macroZip = new JSZip();
    macroZip.file("[Content_Types].xml", '<?xml version="1.0"?><Types/>');
    macroZip.file("word/document.xml", '<?xml version="1.0"?><w:document/>');
    macroZip.file("word/vbaProject.bin", Buffer.from("fake-macro-binary"));
    const macroBuf = await macroZip.generateAsync({ type: "nodebuffer" });

    await expect(
      sanitizeDocumentBuffer(macroBuf, "docx", "test_macro")
    ).rejects.toThrow(DocumentSanitizationError);
  });

  it("ensures prisma connection remains healthy after guard checks", async () => {
    const count = await prisma.category.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});
