import crypto from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  addLockedBankAccount,
  authenticateOrCreateGoogleUser,
  completeUserOnboarding,
  setUserUsername,
  switchUserRole,
  updateUserProfileAndBankSettings,
} from "@/lib/auth";
import { POST as roleRoutePost } from "@/app/api/auth/role/route";
import { createPinnedWithdrawalRequest } from "@/modules/ledger/wallet.service";
import { processInboundPaymentSignal } from "@/modules/payments/webhook-processor";
import { SHOWCASE_ORDERS } from "@/data/showcase-orders";

describe("Account Security: Immutable Username, Locked Single Role, Locked Bank Accounts (Max 2) & Permanent 6-Digit PIN", () => {
  const tag = crypto.randomBytes(3).toString("hex");
  const cleanupUserIds: string[] = [];

  afterAll(async () => {
    if (cleanupUserIds.length > 0) {
      await prisma.userActivityLog.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.withdrawalRequest.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.userBankAccount.deleteMany({
        where: { userId: { in: cleanupUserIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { wallet: { userId: { in: cleanupUserIds } } },
      });
      await prisma.paymentTransaction.deleteMany({
        where: { paymentIntent: { userId: { in: cleanupUserIds } } },
      });
      await prisma.paymentIntent.deleteMany({
        where: { userId: { in: cleanupUserIds } },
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

  it("enforces immutable username, single locked role, max-2 locked banks, permanent 6-digit PIN, and PIN-only withdrawals", async () => {
    const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
    const prevTgChat = process.env.TELEGRAM_WITHDRAW_CHAT_ID;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_WITHDRAW_CHAT_ID;

    try {
      // 1. Role switch API route ALWAYS returns 403
      const roleRes = await roleRoutePost();
      expect(roleRes.status).toBe(403);

      // 2. Create 2 Google accounts
      const userAInit = await authenticateOrCreateGoogleUser({
        googleId: `g-sec-a-${tag}`,
        email: `sec-a-${tag}@gmail.com`,
        name: "User A",
        emailVerified: true,
      });
      const userBInit = await authenticateOrCreateGoogleUser({
        googleId: `g-sec-b-${tag}`,
        email: `sec-b-${tag}@gmail.com`,
        name: "User B",
        emailVerified: true,
      });
      cleanupUserIds.push(userAInit.id, userBInit.id);

      // 3. Initial onboarding locks single role + immutable username
      const userA = await completeUserOnboarding({
        userId: userAInit.id,
        role: "MENTOR",
        phone: "0901112233",
        username: `mentorlock${tag}`,
      });
      expect(userA.role).toBe("MENTOR");
      expect(userA.username).toBe(`mentorlock${tag}`);
      expect(userA.hasWithdrawalPin).toBe(false);
      expect(userA.bankAccounts).toHaveLength(0);

      // Trying to switch role via switchUserRole OR re-onboarding MUST fail with 403
      await expect(
        switchUserRole({ userId: userA.id, role: "CLIENT" })
      ).rejects.toThrow(/1 vai trò cố định/);

      await expect(
        completeUserOnboarding({
          userId: userA.id,
          role: "CLIENT",
          phone: "0901112233",
          username: `mentorlock${tag}`,
        })
      ).rejects.toThrow(/khóa cố định/);

      // Trying to change username via setUserUsername OR updateUserProfileAndBankSettings MUST fail (403)
      await expect(
        setUserUsername({ userId: userA.id, username: `newname${tag}` })
      ).rejects.toThrow(/không thể thay đổi/);

      await expect(
        updateUserProfileAndBankSettings({
          userId: userA.id,
          username: `newname${tag}`,
        })
      ).rejects.toThrow(/không thể thay đổi/);

      // Updating phone alone still works
      const phoneUpdated = await updateUserProfileAndBankSettings({
        userId: userA.id,
        phone: "0988776655",
      });
      expect(phoneUpdated.phone).toBe("0988776655");

      // Fund userA wallet via real ledger deposit so anti-cheat balance matches
      const codeCompact = userA.publicCode.replace(/[^A-Za-z0-9]/g, "");
      await processInboundPaymentSignal({
        externalTransactionId: `PIN-DEP-${tag}`,
        amount: 500_000,
        rawDescription: `MBVCB NAPVI ${codeCompact}`,
        extractedCode: `NAPVI ${codeCompact}`,
        paidAt: new Date(),
        bankCode: "MB",
        rawPayload: {},
      });

      // 4. Withdrawal before bank + PIN setup MUST fail
      await expect(
        createPinnedWithdrawalRequest({
          userId: userA.id,
          amount: 100_000,
          pin: "123456",
        })
      ).rejects.toThrow(/thiết lập tài khoản ngân hàng/);

      // 5. Setting 1st bank account validates 6-digit PIN + confirmation
      await expect(
        addLockedBankAccount({
          userId: userA.id,
          bankCode: "VCB",
          accountNumber: "1038889999",
          accountHolder: "NGUYEN VAN A",
          pin: "1234",
          confirmPin: "1234",
        })
      ).rejects.toThrow(/6 chữ số/);

      await expect(
        addLockedBankAccount({
          userId: userA.id,
          bankCode: "VCB",
          accountNumber: "1038889999",
          accountHolder: "NGUYEN VAN A",
          pin: "246810",
          confirmPin: "246811",
        })
      ).rejects.toThrow(/không khớp/);

      const firstRes = await addLockedBankAccount({
        userId: userA.id,
        bankCode: "VCB",
        accountNumber: "1038889999",
        accountHolder: "NGUYEN VAN A",
        pin: "246810",
        confirmPin: "246810",
      });
      expect(firstRes.bankAccount.isPrimary).toBe(true);
      expect(firstRes.user.hasWithdrawalPin).toBe(true);
      expect(firstRes.user.bankAccounts).toHaveLength(1);

      // Direct bank overwrite via settings MUST be blocked
      await expect(
        updateUserProfileAndBankSettings({
          userId: userA.id,
          bankCode: "MB",
          bankAccountNo: "9999888877",
          bankAccountHolder: "HACKER",
        })
      ).rejects.toThrow(/khóa cố định/);

      // 6. Adding 2nd bank account requires verifying existing 6-digit PIN
      await expect(
        addLockedBankAccount({
          userId: userA.id,
          bankCode: "MB",
          accountNumber: "090123456789",
          accountHolder: "NGUYEN VAN A",
          pin: "000000",
        })
      ).rejects.toThrow(/không chính xác/);

      const secondRes = await addLockedBankAccount({
        userId: userA.id,
        bankCode: "MB",
        accountNumber: "090123456789",
        accountHolder: "NGUYEN VAN A",
        pin: "246810",
      });
      expect(secondRes.bankAccount.isPrimary).toBe(false);
      expect(secondRes.user.bankAccounts).toHaveLength(2);

      // 7. Adding 3rd bank account MUST be blocked (max 2)
      await expect(
        addLockedBankAccount({
          userId: userA.id,
          bankCode: "TCB",
          accountNumber: "1903555666",
          accountHolder: "NGUYEN VAN A",
          pin: "246810",
        })
      ).rejects.toThrow(/tối đa 2/);

      // Create bank on userB to test cross-user bankAccountId isolation
      const userBBank = await addLockedBankAccount({
        userId: userBInit.id,
        bankCode: "TCB",
        accountNumber: "1903999111",
        accountHolder: "TRAN THI B",
        pin: "654321",
        confirmPin: "654321",
      });

      // 8. Simplified PIN Withdrawal: wrong PIN blocked, foreign bankAccountId blocked, valid PIN + locked bank #2 succeeds!
      await expect(
        createPinnedWithdrawalRequest({
          userId: userA.id,
          amount: 150_000,
          pin: "999999",
          bankAccountId: secondRes.bankAccount.id,
        })
      ).rejects.toThrow(/không chính xác/);

      await expect(
        createPinnedWithdrawalRequest({
          userId: userA.id,
          amount: 150_000,
          pin: "246810",
          bankAccountId: userBBank.bankAccount.id,
        })
      ).rejects.toThrow(/không thuộc tài khoản/);

      const wd = await createPinnedWithdrawalRequest({
        userId: userA.id,
        amount: 150_000,
        pin: "246810",
        bankAccountId: secondRes.bankAccount.id,
      });
      expect(wd.amount).toBe(150_000);
      expect(wd.bankCode).toBe("MB");
      expect(wd.bankAccountNo).toBe("090123456789");
      expect(wd.availableBalanceAfter).toBe(350_000);

      // 9. Public Sảnh đơn demo showcase sanity check
      expect(SHOWCASE_ORDERS.length).toBeGreaterThanOrEqual(10);
      for (const item of SHOWCASE_ORDERS) {
        expect(item.studentBrief.length).toBeGreaterThan(30);
        expect(item.workerStakeVnd).toBe(Math.round(item.priceVnd * 0.15));
      }
    } finally {
      if (prevTgToken) process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
      if (prevTgChat) process.env.TELEGRAM_WITHDRAW_CHAT_ID = prevTgChat;
    }
  });
});
