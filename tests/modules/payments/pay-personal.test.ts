import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as authLib from "@/lib/auth";
import { generateOrderCode, generatePaymentCode } from "@/lib/codes";
import { prisma } from "@/lib/db";
import {
  buildPayPersonalQrUrl,
  buildVietQRImageUrl,
  computeCrc16CcittFalse,
  computeHmacSha256Signature,
  findBank,
  generateVietQRPayload,
  getBankByCodeOrBin,
  payPersonalAdapter,
  processInboundPaymentSignal,
  verifyPayPersonalHeaders,
  VIETQR_BANKS,
} from "@/modules/payments";
import { POST as paymentWebhookPost } from "@/app/api/webhooks/payment/route";
import { POST as paymentSimulatePost } from "@/app/api/payments/simulate/route";
import { GET as paymentQrGet } from "@/app/api/payments/qr/route";

const TEST_SECRET =
  process.env.PAY_PERSONAL_WEBHOOK_SECRET ||
  process.env.PAYMENT_WEBHOOK_SECRET ||
  "uniescrow-hmac-secret-2026";

describe("Pay-Personal Integration, VietQR, NAPAS Banks & Anti-Cheat Guards", () => {
  const createdUserIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdTxIds: string[] = [];
  const createdWithdrawalIds: string[] = [];
  let testCategoryId = "";

  beforeAll(async () => {
    const existingCat = await prisma.category.findFirst();
    if (existingCat) {
      testCategoryId = existingCat.id;
    } else {
      const cat = await prisma.category.create({
        data: {
          slug: `pp-test-cat-${Date.now()}`,
          name: "Pay-Personal Test Category",
          sortOrder: 98,
        },
      });
      testCategoryId = cat.id;
    }
  });

  afterAll(async () => {
    if (createdTxIds.length > 0) {
      await prisma.paymentTransaction.deleteMany({
        where: { externalTxId: { in: createdTxIds } },
      });
    }
    if (createdWithdrawalIds.length > 0) {
      await prisma.withdrawalRequest.deleteMany({
        where: { id: { in: createdWithdrawalIds } },
      });
    }
    if (createdOrderIds.length > 0) {
      const orders = await prisma.order.findMany({
        where: { id: { in: createdOrderIds } },
        select: { orderCode: true },
      });
      await prisma.publicActivityEvent.deleteMany({
        where: { orderCode: { in: orders.map((o) => o.orderCode) } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.paymentIntent.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    if (createdUserIds.length > 0) {
      const wallets = await prisma.wallet.findMany({
        where: { userId: { in: createdUserIds } },
        select: { id: true },
      });
      if (wallets.length > 0) {
        await prisma.ledgerEntry.deleteMany({
          where: { walletId: { in: wallets.map((w) => w.id) } },
        });
      }
      await prisma.paymentIntent.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  function nextId(prefix: string) {
    const id = `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    return id;
  }

  async function createTestUser(opts?: {
    email?: string;
    role?: "CLIENT" | "MENTOR" | "ADMIN";
    publicCode?: string;
  }) {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const role = opts?.role ?? "CLIENT";
    const user = await prisma.user.create({
      data: {
        email: opts?.email ?? `pptest-${suffix}@uniescrow.local`,
        passwordHash: "not-used",
        role,
        publicCode: opts?.publicCode ?? `${role === "MENTOR" ? "M" : "K"}-${suffix}`,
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
    createdUserIds.push(user.id);
    return user;
  }

  describe("VIETQR_BANKS directory", () => {
    it("contains 42 deduplicated NAPAS banks with valid VietQR logos and lookup helpers", () => {
      expect(VIETQR_BANKS.length).toBe(42);
      const bins = new Set(VIETQR_BANKS.map((b) => b.bin));
      expect(bins.size).toBe(42);

      const vcb = findBank("VCB");
      expect(vcb?.bin).toBe("970436");
      expect(vcb?.logo).toBe("https://api.vietqr.io/img/VCB.png");

      const mb = findBank("970422");
      expect(mb?.code).toBe("MB");

      const tcb = findBank("techcombank");
      expect(tcb?.code).toBe("TCB");
      expect(tcb?.bin).toBe("970407");

      const agri = findBank("Ngân hàng Nông Nghiệp");
      expect(agri?.code).toBe("VBA");

      const vbb = findBank("VBB");
      expect(vbb?.bin).toBe("970433");

      expect(getBankByCodeOrBin("970416")?.code).toBe("ACB");
    });
  });

  describe("EMVCo VietQR payload & image URL builders", () => {
    it("generates valid EMVCo payload with NAPAS 247 AID and CRC-16/CCITT-FALSE", () => {
      const payload = generateVietQRPayload({
        bin: "970422",
        accountNumber: "0901 234 567",
        amount: 850000,
        addInfo: "NAPVI K101",
      });

      expect(payload.startsWith("000201010212")).toBe(true);
      expect(payload).toContain("A000000727");
      expect(payload).toContain("QRIBFTTA");
      expect(payload).toContain("5303704");
      expect(payload).toContain("5406850000");
      expect(payload).toContain("5802VN");
      expect(payload).toContain("NAPVI K101");

      const bodyWithoutCrc = payload.slice(0, -4);
      const crc = payload.slice(-4);
      expect(bodyWithoutCrc.endsWith("6304")).toBe(true);
      expect(crc).toBe(computeCrc16CcittFalse(bodyWithoutCrc));
    });

    it("builds VietQR image URL and switches to pay-personal /img URL when baseUrl is set", () => {
      const fallbackUrl = buildVietQRImageUrl({
        bankCode: "MB",
        accountNumber: "0901234567",
        accountHolder: "ASSIGNMART ESCROW",
        amount: 500000,
        addInfo: "UE UE-261205-1234",
      });
      expect(fallbackUrl).toContain(
        "https://img.vietqr.io/image/MB-0901234567-compact2.png",
      );
      expect(fallbackUrl).toContain("amount=500000");

      const ppUrl = buildPayPersonalQrUrl({
        baseUrl: "https://pay.example.com/",
        bankCode: "VCB",
        accountNumber: "1020304050",
        amount: 250000,
        addInfo: "NAPVI K101",
      });
      expect(ppUrl).toContain("https://pay.example.com/img?");
      expect(ppUrl).toContain("bank=VCB");
      expect(ppUrl).toContain("acc=1020304050");
      expect(ppUrl).toContain("amount=250000");
    });
  });

  describe("payPersonalAdapter header verification & 3 payload formats", () => {
    it("verifies X-SePay-Signature (+timestamp freshness), X-Signature, and Authorization Apikey", () => {
      const body = JSON.stringify({ id: "SP-1", transferAmount: 100000 });
      const nowSec = Math.floor(Date.now() / 1000);
      const sepaySig = computeHmacSha256Signature(
        `${nowSec}.${body}`,
        TEST_SECRET,
      );

      expect(
        verifyPayPersonalHeaders(
          body,
          new Headers({
            "x-sepay-signature": `sha256=${sepaySig}`,
            "x-sepay-timestamp": String(nowSec),
          }),
          { secret: TEST_SECRET },
        ),
      ).toBe(true);

      // Expired >10 min timestamp must be rejected
      const staleSec = nowSec - 700;
      const staleSig = computeHmacSha256Signature(
        `${staleSec}.${body}`,
        TEST_SECRET,
      );
      expect(
        verifyPayPersonalHeaders(
          body,
          new Headers({
            "x-sepay-signature": `sha256=${staleSig}`,
            "x-sepay-timestamp": String(staleSec),
          }),
          { secret: TEST_SECRET },
        ),
      ).toBe(false);

      // X-Signature
      const xSig = computeHmacSha256Signature(body, TEST_SECRET);
      expect(
        verifyPayPersonalHeaders(
          body,
          new Headers({ "x-signature": `sha256=${xSig}` }),
          { secret: TEST_SECRET },
        ),
      ).toBe(true);

      // Authorization: Apikey
      expect(
        verifyPayPersonalHeaders(
          body,
          new Headers({ authorization: "Apikey my-pp-key-123" }),
          { secret: TEST_SECRET, apiKey: "my-pp-key-123" },
        ),
      ).toBe(true);

      expect(
        verifyPayPersonalHeaders(
          body,
          new Headers({ authorization: "Apikey wrong-key" }),
          { secret: TEST_SECRET, apiKey: "my-pp-key-123" },
        ),
      ).toBe(false);
    });

    it("parses sepay, standard, and OpenAPI event formats and ignores outgoing out/debit transfers", () => {
      const sepayIn = payPersonalAdapter.parsePayload(
        JSON.stringify({
          id: 900123,
          gateway: "MBBank",
          transactionDate: "2026-12-05 10:15:00",
          accountNumber: "0901234567",
          content: "MBVCB.112233.NAPVI K101",
          transferType: "in",
          description: "BankAPINotify",
          transferAmount: 450000,
          referenceCode: "FT261205999",
        }),
      );
      expect(sepayIn.ignored).toBe(false);
      expect(sepayIn.direction).toBe("IN");
      expect(sepayIn.amount).toBe(450000);
      expect(sepayIn.externalTransactionId).toBe("900123");

      const sepayOut = payPersonalAdapter.parsePayload(
        JSON.stringify({
          id: 900124,
          gateway: "MBBank",
          transferType: "out",
          transferAmount: 500000,
          content: "Giai ngan cho NAPVI K101",
        }),
      );
      expect(sepayOut.ignored).toBe(true);
      expect(sepayOut.ignoreReason).toBe("OUTGOING_TRANSFER_IGNORED");

      const standardCredit = payPersonalAdapter.parsePayload(
        JSON.stringify({
          id: "STD-100",
          order_id: "UEORD998877",
          reference_code: "REF100",
          amount: 700000,
          bank_code: "VCB",
          account_number: "12345678",
          sender_name: "NGUYEN VAN A",
          transaction_type: "credit",
          transaction_date: "2026-12-05T10:20:00Z",
          description: "Thanh toan don",
        }),
      );
      expect(standardCredit.ignored).toBe(false);
      expect(standardCredit.amount).toBe(700000);
      expect(standardCredit.extractedCode).toBe("UEORD998877");

      const openApiDebit = payPersonalAdapter.parsePayload(
        JSON.stringify({
          event_id: "EVT-555",
          type: "transaction.created",
          data: {
            id: "STD-101",
            amount: 300000,
            transaction_type: "debit",
            description: "NAPVI K101",
          },
        }),
      );
      expect(openApiDebit.ignored).toBe(true);
      expect(openApiDebit.ignoreReason).toBe("OUTGOING_TRANSFER_IGNORED");
    });
  });

  describe("Wallet top-up (NAPVI <publicCode>) & outgoing webhook protection", () => {
    it("credits Wallet + LedgerEntry idempotently on NAPVI K101 and returns success: true", async () => {
      const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
      const user = await createTestUser({
        publicCode: `K-101${suffix}`,
      });
      const compactCode = user.publicCode.replace("-", "");
      const txId = nextId("PP-NAPVI");
      createdTxIds.push(txId);

      const rawBody = JSON.stringify({
        id: txId,
        gateway: "MBBank",
        transactionDate: new Date().toISOString(),
        accountNumber: "0901234567",
        content: `MBVCB.778899.NAPVI ${compactCode} CT tu NGUYEN VAN A`,
        transferType: "in",
        transferAmount: 550000,
        referenceCode: txId,
      });
      const xSig = computeHmacSha256Signature(rawBody, TEST_SECRET);

      const res = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-signature": `sha256=${xSig}`,
          },
          body: rawBody,
        }),
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.success).toBe(true);
      expect(json.status).toBe("MATCHED");
      expect(json.creditedWalletAmount).toBe(550000);
      expect(json.walletTopupUserId).toBe(user.id);

      const wallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: user.id },
      });
      expect(wallet.availableBalance).toBe(550_000n);

      const ledger = await prisma.ledgerEntry.findFirst({
        where: {
          walletId: wallet.id,
          entryType: "DEPOSIT_WEBHOOK",
          referenceCode: txId,
        },
      });
      expect(ledger).not.toBeNull();
      expect(ledger?.bucket).toBe("AVAILABLE");
      expect(ledger?.direction).toBe("CREDIT");
      expect(ledger?.amount).toBe(550_000n);
      expect(ledger?.idempotencyKey).toBe(`webhook:${txId}`);

      // Replay duplicate -> no second credit
      const dupRes = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-signature": `sha256=${xSig}`,
          },
          body: rawBody,
        }),
      );
      expect(dupRes.status).toBe(200);
      const dupJson = await dupRes.json();
      expect(dupJson.success).toBe(true);
      expect(dupJson.status).toBe("DUPLICATE");

      const walletAfterDup = await prisma.wallet.findUniqueOrThrow({
        where: { userId: user.id },
      });
      expect(walletAfterDup.availableBalance).toBe(550_000n);
    });

    it("ignores outgoing transferType='out' via HTTP webhook without crediting user", async () => {
      const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
      const user = await createTestUser({ publicCode: `K-OUT${suffix}` });
      const compactCode = user.publicCode.replace("-", "");

      const rawBody = JSON.stringify({
        id: nextId("PP-OUT"),
        gateway: "MBBank",
        transferType: "out",
        transferAmount: 900000,
        content: `NAPVI ${compactCode}`,
      });
      const xSig = computeHmacSha256Signature(rawBody, TEST_SECRET);

      const res = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-signature": `sha256=${xSig}`,
          },
          body: rawBody,
        }),
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.ignored).toBe(true);
      expect(json.reason).toBe("OUTGOING_TRANSFER_IGNORED");

      const wallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: user.id },
      });
      expect(wallet.availableBalance).toBe(0n);
    });

    it("funds a draft order via 'UE <orderCode>' memo in pay-personal webhook", async () => {
      const client = await createTestUser();
      const orderCode = generateOrderCode();
      const paymentCode = generatePaymentCode("ORDER");
      const order = await prisma.order.create({
        data: {
          orderCode,
          paymentCode,
          clientId: client.id,
          categoryId: testCategoryId,
          academicLevel: "UNDERGRAD",
          title: `PayPersonal Order ${orderCode}`,
          publicSummary: "Mo ta don test pay-personal UE orderCode.",
          privateInstructions: "Huong dan chi tiet don test.",
          orderAmount: 400_000n,
          escrowLockedAmount: 0n,
          mentorBondAmount: 50_000n,
          status: "DRAFT_UNPAID",
          deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
        },
      });
      createdOrderIds.push(order.id);

      await prisma.paymentIntent.create({
        data: {
          userId: client.id,
          orderId: order.id,
          paymentCode,
          purpose: "FUND_ORDER",
          expectedAmount: 400_000n,
          receivedAmount: 0n,
          status: "PENDING",
        },
      });

      const txId = nextId("PP-ORDCODE");
      createdTxIds.push(txId);
      const result = await processInboundPaymentSignal({
        externalTransactionId: txId,
        amount: 400_000,
        rawDescription: `MBVCB.8899.UE ${orderCode} CT tu KHACH`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: { orderCode },
      });

      expect(result.status).toBe("MATCHED");
      expect(result.orderCode).toBe(orderCode);
      expect(result.lockedEscrowAmount).toBe(400_000);

      const funded = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(funded.status).toBe("FUNDED_PENDING_APPROVAL");
    });
  });

  describe("Anti-cheat POST /api/payments/simulate & GET /api/payments/qr", () => {
    it("returns 403 for real registered users on /api/payments/simulate, and allows demo WALLET_TOPUP", async () => {
      const realUser = await createTestUser({
        email: `real.student.${Date.now()}@gmail.com`,
        role: "CLIENT",
      });

      const spyReal = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
        id: realUser.id,
        email: realUser.email,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: realUser.publicCode,
        displayAlias: `Khách hàng #${realUser.publicCode}`,
        availableBalance: 0,
        lockedClientEscrow: 0,
        lockedMentorBond: 0,
        pendingClearance: 0,
        mentorProfile: null,
      });

      const forbiddenRes = await paymentSimulatePost(
        new Request("http://localhost/api/payments/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "WALLET_TOPUP", amount: 500000 }),
        }),
      );
      spyReal.mockRestore();
      expect(forbiddenRes.status).toBe(403);

      // Demo account CAN simulate WALLET_TOPUP
      const demoUser = await createTestUser({
        publicCode: `K-DM${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      });
      const spyDemo = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
        id: demoUser.id,
        email: demoUser.email,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: demoUser.publicCode,
        displayAlias: `Khách hàng #${demoUser.publicCode}`,
        availableBalance: 0,
        lockedClientEscrow: 0,
        lockedMentorBond: 0,
        pendingClearance: 0,
        mentorProfile: null,
      });

      const okRes = await paymentSimulatePost(
        new Request("http://localhost/api/payments/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "WALLET_TOPUP", amount: 300000 }),
        }),
      );
      spyDemo.mockRestore();
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.ok).toBe(true);
      expect(okJson.status).toBe("MATCHED");
      expect(okJson.creditedWalletAmount).toBe(300000);
      createdTxIds.push(okJson.simulatedExternalTxId);
    });

    it("returns deposit VietQR for logged-in user and guards payout QR to ADMIN only", async () => {
      const client = await createTestUser();
      const admin = await createTestUser({ role: "ADMIN" });
      const withdrawal = await prisma.withdrawalRequest.create({
        data: {
          userId: client.id,
          amount: 200_000n,
          bankName: "Techcombank",
          bankAccountNoEncrypted: "19033445566",
          bankAccountHolder: "NGUYEN VAN A",
          status: "PENDING",
        },
      });
      createdWithdrawalIds.push(withdrawal.id);

      // Client can get wallet deposit QR
      const spyClient = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
        id: client.id,
        email: client.email,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: client.publicCode,
        displayAlias: `Khách hàng #${client.publicCode}`,
        availableBalance: 0,
        lockedClientEscrow: 0,
        lockedMentorBond: 0,
        pendingClearance: 0,
        mentorProfile: null,
      });
      const depositRes = await paymentQrGet(
        new Request("http://localhost/api/payments/qr?mode=deposit&amount=250000"),
      );
      spyClient.mockRestore();
      expect(depositRes.status).toBe(200);
      const depositJson = await depositRes.json();
      expect(depositJson.ok).toBe(true);
      expect(depositJson.addInfo).toBe(
        `NAPVI ${client.publicCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}`,
      );
      expect(depositJson.qrPayload).toContain("A000000727");

      // Non-admin blocked from mode=payout
      const spyNonAdmin = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
        id: client.id,
        email: client.email,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: client.publicCode,
        displayAlias: `Khách hàng #${client.publicCode}`,
        availableBalance: 0,
        lockedClientEscrow: 0,
        lockedMentorBond: 0,
        pendingClearance: 0,
        mentorProfile: null,
      });
      const deniedRes = await paymentQrGet(
        new Request(
          `http://localhost/api/payments/qr?mode=payout&requestId=${withdrawal.id}`,
        ),
      );
      spyNonAdmin.mockRestore();
      expect(deniedRes.status).toBe(403);

      // Admin succeeds on mode=payout
      const spyAdmin = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
        id: admin.id,
        email: admin.email,
        role: "ADMIN",
        status: "ACTIVE",
        publicCode: admin.publicCode,
        displayAlias: `Admin #${admin.publicCode}`,
        availableBalance: 0,
        lockedClientEscrow: 0,
        lockedMentorBond: 0,
        pendingClearance: 0,
        mentorProfile: null,
      });
      const payoutRes = await paymentQrGet(
        new Request(
          `http://localhost/api/payments/qr?mode=payout&requestId=${withdrawal.id}`,
        ),
      );
      spyAdmin.mockRestore();
      expect(payoutRes.status).toBe(200);
      const payoutJson = await payoutRes.json();
      expect(payoutJson.ok).toBe(true);
      expect(payoutJson.bankCode).toBe("TCB");
      expect(payoutJson.bankBin).toBe("970407");
      expect(payoutJson.accountNumber).toBe("19033445566");
      expect(payoutJson.amount).toBe(200000);
      expect(payoutJson.qrImageUrl).toContain("TCB-19033445566-compact2.png");
    });
  });
});
