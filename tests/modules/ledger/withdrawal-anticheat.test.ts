import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import {
  depositToWalletFromWebhook,
  EscrowInvariantError,
} from "@/modules/ledger/escrow.service";
import {
  AntiCheatBalanceError,
  computeReconciledAvailableBalance,
  createWithdrawalRequest,
  getUserWalletSummary,
  processWithdrawalRequest,
} from "@/modules/ledger/wallet.service";
import {
  validateMentorEnglishUsername,
  validateVietnamesePhone,
  registerUserAccount,
} from "@/lib/auth";
import {
  createOrderDraft,
  fundOrderFromWallet,
  assignOrderToMentorByAdmin,
} from "@/modules/orders/order.service";

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${Date.now()}-${seq}`;
}

async function createVerifiedUserWithLedgerBalance(
  role: "CLIENT" | "MENTOR" | "ADMIN",
  depositVnd: number
) {
  const tag = uid(role.toLowerCase());
  const randSuffix = `${Date.now().toString(36).slice(-4).toUpperCase()}${seq}`;
  const user = await prisma.user.create({
    data: {
      email: `${tag}@test-anticheat.local`,
      passwordHash: "hashed",
      role,
      status: "ACTIVE",
      publicCode: `${role === "CLIENT" ? "K" : "M"}-AC${randSuffix}`,
      username: `userac${randSuffix.toLowerCase()}`,
      telegramChatId: `999${seq}`,
      notifyTelegram: true,
      phone: `090${String(1000000 + seq).slice(-7)}`,
      emailVerified: true,
      onboardingCompleted: true,
      wallet: {
        create: {
          availableBalance: 0n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      },
      ...(role === "MENTOR"
        ? {
            mentorProfile: {
              create: {
                username: `mentorac${randSuffix.toLowerCase()}`,
                verificationStatus: "VERIFIED",
                tier: "TIER_2_VERIFIED",
                degreeLevel: "Thạc sĩ",
                verifiedBadgeLabel: "ThS. Kinh tế lượng",
                specialties: JSON.stringify(["Stata", "Python"]),
              },
            },
          }
        : {}),
    },
    include: { wallet: true },
  });

  if (depositVnd > 0) {
    await depositToWalletFromWebhook({
      userId: user.id,
      amount: depositVnd,
      referenceCode: `TX-${tag}`,
      note: "Nạp đối soát hợp lệ qua webhook",
    });
  }

  return user;
}

describe("Anti-Cheat Withdrawal Guard, Validation & Admin Order Assignment", () => {
  beforeEach(() => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_ADMIN_CHAT_ID;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_WEBHOOK_URL;
  });

  it("(a) blocks withdrawal when Wallet.availableBalance is inflated without matching LedgerEntry and logs ANTICHEAT_ALERT", async () => {
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 200_000);

    // Simulate direct DB balance tampering (+5,000,000đ without any LedgerEntry)
    await prisma.wallet.update({
      where: { userId: mentor.id },
      data: { availableBalance: 5_200_000n },
    });

    await expect(
      createWithdrawalRequest({
        userId: mentor.id,
        amount: 500_000,
        bankCode: "VCB",
        bankAccountNo: "0071001234567",
        bankAccountHolder: "NGUYEN VAN MINH",
      })
    ).rejects.toThrow(AntiCheatBalanceError);

    const alertLogs = await prisma.notificationLog.findMany({
      where: {
        eventType: "ANTICHEAT_ALERT",
        recipient: mentor.id,
      },
    });
    expect(alertLogs.length).toBeGreaterThanOrEqual(1);
    expect(alertLogs[0].channel).toBe("SECURITY");
  });

  it("(b) serializes 5 concurrent withdrawal requests racing on 1,000,000đ with zero double-spend", async () => {
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 1_000_000);

    // 5 concurrent bursts of 450,000đ each against 1,000,000đ -> at most 2 (900,000đ) can succeed
    const settled = await Promise.allSettled(
      Array.from({ length: 5 }, (_, idx) =>
        createWithdrawalRequest({
          userId: mentor.id,
          amount: 450_000,
          bankCode: "TCB",
          bankAccountNo: `19038889990${idx}`,
          bankAccountHolder: "LE MINH KHOA",
        })
      )
    );

    const fulfilled = settled.filter((r) => r.status === "fulfilled");
    const rejected = settled.filter((r) => r.status === "rejected");

    expect(fulfilled.length).toBe(2);
    expect(rejected.length).toBe(3);

    const summary = await getUserWalletSummary(mentor.id);
    expect(summary.availableBalance).toBe(100_000);

    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: mentor.id },
    });
    const reconciled = await computeReconciledAvailableBalance(prisma, wallet.id);
    expect(reconciled).toBe(100_000);
  });

  it("(c) detects tampered bankAccountNoEncrypted via integrityHmac and blocks Admin APPROVE", async () => {
    const admin = await createVerifiedUserWithLedgerBalance("ADMIN", 0);
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 600_000);

    const wd = await createWithdrawalRequest({
      userId: mentor.id,
      amount: 300_000,
      bankCode: "MB",
      bankAccountNo: "0987654321",
      bankAccountHolder: "TRAN VAN AN",
    });

    expect(wd.withdrawalCode).toMatch(/^WD-\d{8}-[A-F0-9]{6}$/);

    // Attacker modifies destination account number directly in DB after creation
    await prisma.withdrawalRequest.update({
      where: { id: wd.id },
      data: { bankAccountNoEncrypted: "9999999999" },
    });

    await expect(
      processWithdrawalRequest({
        requestId: wd.id,
        adminId: admin.id,
        action: "APPROVE",
        note: "Duyệt chi",
      })
    ).rejects.toThrow(AntiCheatBalanceError);

    const unchanged = await prisma.withdrawalRequest.findUniqueOrThrow({
      where: { id: wd.id },
    });
    expect(unchanged.status).toBe("PENDING");
  });

  it("(d) rejects invalid bank code, < 50,000đ, negative, and float withdrawal amounts", async () => {
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 1_000_000);

    // Invalid bank code not in 42 NAPAS banks
    await expect(
      createWithdrawalRequest({
        userId: mentor.id,
        amount: 100_000,
        bankCode: "FAKEBANK999",
        bankAccountNo: "123456789",
        bankAccountHolder: "LE MINH KHOA",
      })
    ).rejects.toThrow(EscrowInvariantError);

    // Below minimum 50,000đ
    await expect(
      createWithdrawalRequest({
        userId: mentor.id,
        amount: 49_000,
        bankCode: "VCB",
        bankAccountNo: "123456789",
        bankAccountHolder: "LE MINH KHOA",
      })
    ).rejects.toThrow(EscrowInvariantError);

    // Negative amount
    await expect(
      createWithdrawalRequest({
        userId: mentor.id,
        amount: -100_000,
        bankCode: "VCB",
        bankAccountNo: "123456789",
        bankAccountHolder: "LE MINH KHOA",
      })
    ).rejects.toThrow(EscrowInvariantError);

    // Fractional float amount
    await expect(
      createWithdrawalRequest({
        userId: mentor.id,
        amount: 100_000.5,
        bankCode: "VCB",
        bankAccountNo: "123456789",
        bankAccountHolder: "LE MINH KHOA",
      })
    ).rejects.toThrow(EscrowInvariantError);
  });

  it("(e) refunds balance and writes WITHDRAWAL_REJECT_REFUND ledger entry on Admin REJECT", async () => {
    const admin = await createVerifiedUserWithLedgerBalance("ADMIN", 0);
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 500_000);

    const wd = await createWithdrawalRequest({
      userId: mentor.id,
      amount: 250_000,
      bankCode: "ACB",
      bankAccountNo: "88997766",
      bankAccountHolder: "PHAM KHANH LINH",
    });

    const midSummary = await getUserWalletSummary(mentor.id);
    expect(midSummary.availableBalance).toBe(250_000);

    const processed = await processWithdrawalRequest({
      requestId: wd.id,
      adminId: admin.id,
      action: "REJECT",
      adminNote: "Sai tên chủ tài khoản nhận",
    });
    expect(processed.status).toBe("REJECTED");

    const afterSummary = await getUserWalletSummary(mentor.id);
    expect(afterSummary.availableBalance).toBe(500_000);

    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: mentor.id },
    });
    const reconciled = await computeReconciledAvailableBalance(prisma, wallet.id);
    expect(reconciled).toBe(500_000);

    const refundEntry = await prisma.ledgerEntry.findFirst({
      where: {
        walletId: wallet.id,
        entryType: "WITHDRAWAL_REJECT_REFUND",
        referenceCode: wd.withdrawalCode ?? wd.id,
      },
    });
    expect(refundEntry).not.toBeNull();
    expect(refundEntry?.direction).toBe("CREDIT");
    expect(Number(refundEntry?.amount)).toBe(250_000);
  });

  it("(f) enforces strict English alphanumeric Mentor username rules", async () => {
    expect(validateMentorEnglishUsername("minhkhoa98")).toEqual({
      valid: true,
      normalized: "minhkhoa98",
    });
    expect(validateMentorEnglishUsername("LinhData24")).toEqual({
      valid: true,
      normalized: "linhdata24",
    });

    expect(validateMentorEnglishUsername("minh khoa").valid).toBe(false);
    expect(validateMentorEnglishUsername("minh_khoa").valid).toBe(false);
    expect(validateMentorEnglishUsername("minhkhóa").valid).toBe(false);
    expect(validateMentorEnglishUsername("ab").valid).toBe(false);
    expect(validateMentorEnglishUsername("admin").valid).toBe(false);

    // Strict registration also enforces phone + English username for MENTOR
    const uniqueName = `mentorok${Date.now().toString().slice(-6)}`;
    const registered = await registerUserAccount({
      email: `${uniqueName}@test-anticheat.local`,
      password: "password123",
      role: "MENTOR",
      phone: "+84912345678",
      username: uniqueName,
      strictOnboarding: true,
    });
    expect(registered.mentorUsername).toBe(uniqueName);
    expect(registered.phone).toBe("0912345678");
  });

  it("(g) validates and normalizes Vietnamese mobile phone numbers", () => {
    expect(validateVietnamesePhone("0901234567")).toEqual({
      valid: true,
      normalized: "0901234567",
    });
    expect(validateVietnamesePhone("+84901234567")).toEqual({
      valid: true,
      normalized: "0901234567",
    });
    expect(validateVietnamesePhone("12345").valid).toBe(false);
    expect(validateVietnamesePhone("0123456789").valid).toBe(false);
  });

  it("(h) assignOrderToMentorByAdmin transitions order to IN_PROGRESS and logs Client + Mentor Telegram notifications", async () => {
    const admin = await createVerifiedUserWithLedgerBalance("ADMIN", 0);
    const client = await createVerifiedUserWithLedgerBalance("CLIENT", 2_000_000);
    const mentor = await createVerifiedUserWithLedgerBalance("MENTOR", 1_000_000);

    const catSlug = `cat-${uid("assign")}`;
    const category = await prisma.category.create({
      data: {
        slug: catSlug,
        name: "Kinh tế lượng kiểm thử",
        description: "Danh mục test điều phối",
        sortOrder: 99,
      },
    });

    const draft = await createOrderDraft({
      clientId: client.id,
      categoryId: category.id,
      academicLevel: "MASTER",
      title: "Kiểm định mô hình hồi quy bảng dữ liệu doanh nghiệp niêm yết",
      publicSummary:
        "Xử lý dữ liệu bảng cân bằng 100 doanh nghiệp giai đoạn 2018-2025 và xuất bảng kết quả chuẩn học thuật.",
      privateInstructions:
        "Chạy POLS, FEM, REM và System-GMM hai bước kèm giải thích kinh tế.",
      orderAmount: 1_000_000,
      deadlineAt: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    });

    await fundOrderFromWallet({
      orderId: draft.id,
      clientId: client.id,
    });

    const assigned = await assignOrderToMentorByAdmin({
      orderId: draft.id,
      mentorUserId: mentor.id,
      adminUserId: admin.id,
      note: "Ưu tiên chuyên gia Stata xử lý gấp",
    });

    expect(assigned.status).toBe("IN_PROGRESS");
    expect(assigned.mentorBondLocked).toBeGreaterThan(0);

    const logs = await prisma.notificationLog.findMany({
      where: { relatedOrderId: draft.id },
    });
    const eventTypes = logs.map((l) => l.eventType);
    expect(eventTypes).toContain("ORDER_CLAIMED_CLIENT");
    expect(eventTypes).toContain("ORDER_ASSIGNED_MENTOR");
  });
});
