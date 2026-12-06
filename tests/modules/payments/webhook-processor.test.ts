import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import * as authLib from "@/lib/auth";
import { generateOrderCode, generatePaymentCode } from "@/lib/codes";
import {
  computeHmacSha256Signature,
  DEFAULT_WEBHOOK_SIGNATURE_HEADER,
  extractPaymentCode,
  extractWalletTopupPublicCode,
  hmacWebhookAdapter,
  payPersonalAdapter,
  processInboundPaymentSignal,
  WebhookPayloadError,
} from "@/modules/payments";
import { POST as paymentWebhookPost } from "@/app/api/webhooks/payment/route";
import { POST as paymentSimulatePost } from "@/app/api/payments/simulate/route";

const TEST_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET || "uniescrow-hmac-secret-2026";

describe("Payment Memo Parser, HMAC Adapter & Atomic Webhook Processor", () => {
  const createdUserIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdTxIds: string[] = [];
  let testCategoryId = "";

  beforeAll(async () => {
    const existingCat = await prisma.category.findFirst();
    if (existingCat) {
      testCategoryId = existingCat.id;
    } else {
      const cat = await prisma.category.create({
        data: {
          slug: `pay-test-cat-${Date.now()}`,
          name: "Kinh tế & Dữ liệu (Test)",
          sortOrder: 99,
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
    if (createdOrderIds.length > 0) {
      await prisma.publicActivityEvent.deleteMany({
        where: {
          orderCode: {
            in: (
              await prisma.order.findMany({
                where: { id: { in: createdOrderIds } },
                select: { orderCode: true },
              })
            ).map((o) => o.orderCode),
          },
        },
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

  async function createTestUser(role: "CLIENT" | "MENTOR" = "CLIENT") {
    const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const user = await prisma.user.create({
      data: {
        email: `paytest-${suffix}@uniescrow.local`,
        passwordHash: "not-used-in-webhook-test",
        role,
        publicCode: `${role === "CLIENT" ? "K" : "M"}-T${suffix}`,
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

  async function createDraftOrderWithIntent(
    clientId: string,
    amountVnd: bigint,
  ) {
    const orderCode = generateOrderCode();
    const paymentCode = generatePaymentCode("ORDER");
    const order = await prisma.order.create({
      data: {
        orderCode,
        paymentCode,
        clientId,
        categoryId: testCategoryId,
        academicLevel: "MASTER",
        title: `Test order ${orderCode} cho webhook`,
        publicSummary: "Mo ta cong khai cho kiem thu webhook thanh toan.",
        privateInstructions: "Huong dan rieng tu cho chuyen gia xac thuc.",
        orderAmount: amountVnd,
        escrowLockedAmount: 0n,
        mentorBondAmount: 50_000n,
        status: "DRAFT_UNPAID",
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      },
    });
    createdOrderIds.push(order.id);

    const intent = await prisma.paymentIntent.create({
      data: {
        userId: clientId,
        orderId: order.id,
        paymentCode,
        purpose: "FUND_ORDER",
        expectedAmount: amountBigOrSame(amountVnd),
        receivedAmount: 0n,
        status: "PENDING",
      },
    });

    return { order, intent };
  }

  function amountBigOrSame(v: bigint) {
    return v;
  }

  function nextTxId(label: string) {
    const id = `TEST-TX-${label}-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    createdTxIds.push(id);
    return id;
  }

  describe("extractPaymentCode()", () => {
    it("extracts lowercase payment code from messy Vietnamese VCB bank memo", () => {
      const code = extractPaymentCode(
        "MBVCB.738291.091234.ueord839201 CT tu NGUYEN VAN A",
      );
      expect(code).toBe("UEORD839201");
    });

    it("extracts UEWAL and UEORD across slash/comma/hyphen bank formats", () => {
      expect(extractPaymentCode("FT2433912345/UEWAL551029")).toBe(
        "UEWAL551029",
      );
      expect(
        extractPaymentCode("TKThe :012345678, ueord99aabb22 thanh toan"),
      ).toBe("UEORD99AABB22");
      expect(extractPaymentCode("chuyen tien ueord-839201 gap")).toBe(
        "UEORD839201",
      );
    });

    it("supports configurable white-label prefix", () => {
      expect(extractPaymentCode("ck tnord991122 nop coc", "TN")).toBe(
        "TNORD991122",
      );
      expect(extractPaymentCode("ck tnwal445566", "tn")).toBe("TNWAL445566");
    });

    it("returns null for memos without a payment code (does not match UE-YYMMDD-XXXX order codes)", () => {
      expect(
        extractPaymentCode("Chuyen khoan hoc phi UE-261204-8392"),
      ).toBeNull();
      expect(extractPaymentCode("850.000d thanh toan dich vu")).toBeNull();
      expect(extractPaymentCode("")).toBeNull();
    });

    it("extracts NAPVI wallet top-up codes across spaced, hyphenated, accented, and concatenated bank memos", () => {
      expect(extractWalletTopupPublicCode("NAPVI K9741")).toBe("K9741");
      expect(extractWalletTopupPublicCode("NAP VI K-9741")).toBe("K9741");
      expect(extractWalletTopupPublicCode("MBVCB.123.NAPVIK9741CT tu VU")).toBe(
        "K9741",
      );
      expect(extractWalletTopupPublicCode("Nạp ví M-002")).toBe("M002");
      expect(extractWalletTopupPublicCode("TOPUP K1204")).toBe("K1204");

      // Pay-Personal adapter combines content + description when distinct so description codes are never hidden
      const signal = payPersonalAdapter.parsePayload(
        JSON.stringify({
          id: "CAKE-COMBINED-1",
          gateway: "CAKE",
          transferType: "in",
          transferAmount: 200000,
          content: "[CAKE] Thong bao giao dich thanh cong Chao Le Doan Minh Vu",
          description:
            "Tai khoan nhan 0334438325 So tien +200.000 VND Noi dung giao dich NAPVI K9741",
        }),
      );
      expect(extractWalletTopupPublicCode(signal.rawDescription)).toBe("K9741");
    });
  });

  describe("hmacWebhookAdapter", () => {
    it("verifies valid raw-hex and sha256= prefixed HMAC-SHA256 signatures and rejects invalid ones", () => {
      const rawBody = JSON.stringify({
        externalTransactionId: "TX-SIGN-001",
        amount: 500000,
        rawDescription: "MBVCB.111.ueord839201",
      });
      const sig = computeHmacSha256Signature(rawBody, TEST_SECRET);

      expect(
        hmacWebhookAdapter.verifySignature(
          rawBody,
          new Headers({ [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: sig }),
          TEST_SECRET,
        ),
      ).toBe(true);

      expect(
        hmacWebhookAdapter.verifySignature(
          rawBody,
          new Headers({ [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: `sha256=${sig}` }),
          TEST_SECRET,
        ),
      ).toBe(true);

      expect(
        hmacWebhookAdapter.verifySignature(
          rawBody + " ",
          new Headers({ [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: sig }),
          TEST_SECRET,
        ),
      ).toBe(false);

      expect(
        hmacWebhookAdapter.verifySignature(
          rawBody,
          new Headers({ [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: "deadbeef" }),
          TEST_SECRET,
        ),
      ).toBe(false);

      expect(
        hmacWebhookAdapter.verifySignature(rawBody, new Headers(), TEST_SECRET),
      ).toBe(false);
    });

    it("parses valid payloads and throws WebhookPayloadError on malformed JSON", () => {
      const signal = hmacWebhookAdapter.parsePayload(
        JSON.stringify({
          externalTransactionId: "VCB-999",
          amount: 850000,
          rawDescription: "MBVCB.738291.ueord839201 CT tu NGUYEN VAN A",
          paidAt: "2026-12-04T10:00:00.000Z",
          bankCode: "VCB",
        }),
      );

      expect(signal.externalTransactionId).toBe("VCB-999");
      expect(signal.amount).toBe(850000);
      expect(signal.extractedCode).toBe("UEORD839201");
      expect(signal.bankCode).toBe("VCB");
      expect(signal.paidAt).toBeInstanceOf(Date);

      expect(() => hmacWebhookAdapter.parsePayload("{not-json")).toThrow(
        WebhookPayloadError,
      );
    });
  });

  describe("processInboundPaymentSignal()", () => {
    it("matches exact order payment, locks 100% escrow, advances to FUNDED_PENDING_APPROVAL, and handles duplicate idempotently", async () => {
      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        500_000n,
      );
      const txId = nextTxId("EXACT");

      const signal = {
        externalTransactionId: txId,
        amount: 500_000,
        rawDescription: `MBVCB.99812.09123.${intent.paymentCode.toLowerCase()} CT tu NGUYEN VAN A`,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        bankCode: "VCB",
        rawPayload: { source: "test-exact" },
      };

      const res = await processInboundPaymentSignal(signal);
      expect(res.status).toBe("MATCHED");
      expect(res.alreadyProcessed).toBe(false);
      expect(res.orderId).toBe(order.id);
      expect(res.orderCode).toBe(order.orderCode);
      expect(res.lockedEscrowAmount).toBe(500_000);
      expect(res.creditedWalletAmount).toBe(0);
      expect(res.remainingShortfall).toBe(0);

      const updatedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(updatedOrder.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(updatedOrder.escrowLockedAmount).toBe(500_000n);

      const wallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: client.id },
      });
      expect(wallet.availableBalance).toBe(0n);
      expect(wallet.lockedClientEscrow).toBe(500_000n);

      const updatedIntent = await prisma.paymentIntent.findUniqueOrThrow({
        where: { id: intent.id },
      });
      expect(updatedIntent.status).toBe("COMPLETED");
      expect(updatedIntent.receivedAmount).toBe(500_000n);

      // Replay exact same externalTransactionId -> must be idempotent DUPLICATE
      const dupRes = await processInboundPaymentSignal(signal);
      expect(dupRes.status).toBe("DUPLICATE");
      expect(dupRes.alreadyProcessed).toBe(true);
      expect(dupRes.creditedWalletAmount).toBe(0);
      expect(dupRes.lockedEscrowAmount).toBe(0);

      const walletAfterDup = await prisma.wallet.findUniqueOrThrow({
        where: { userId: client.id },
      });
      expect(walletAfterDup.availableBalance).toBe(0n);
      expect(walletAfterDup.lockedClientEscrow).toBe(500_000n);
    });

    it("locks exact order amount and credits excess to Wallet.availableBalance on OVERPAID", async () => {
      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        500_000n,
      );
      const txId = nextTxId("OVER");

      const res = await processInboundPaymentSignal({
        externalTransactionId: txId,
        amount: 600_000,
        rawDescription: `CK ${intent.paymentCode} du tien`,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        bankCode: "TCB",
        rawPayload: { source: "test-overpaid" },
      });

      expect(res.status).toBe("OVERPAID");
      expect(res.lockedEscrowAmount).toBe(500_000);
      expect(res.creditedWalletAmount).toBe(100_000);
      expect(res.remainingShortfall).toBe(0);

      const updatedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(updatedOrder.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(updatedOrder.escrowLockedAmount).toBe(500_000n);

      const wallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: client.id },
      });
      expect(wallet.lockedClientEscrow).toBe(500_000n);
      expect(wallet.availableBalance).toBe(100_000n);
    });

    it("credits partial payment to Wallet.availableBalance, marks PARTIAL, and completes when remainder arrives", async () => {
      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        500_000n,
      );

      // Transfer 1: 300k (underpaid by 200k)
      const res1 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("UNDER-1"),
        amount: 300_000,
        rawDescription: `CK dot 1 ${intent.paymentCode}`,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        rawPayload: { step: 1 },
      });

      expect(res1.status).toBe("UNDERPAID");
      expect(res1.creditedWalletAmount).toBe(300_000);
      expect(res1.lockedEscrowAmount).toBe(0);
      expect(res1.remainingShortfall).toBe(200_000);

      const orderAfter1 = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(orderAfter1.status).toBe("DRAFT_UNPAID");
      expect(orderAfter1.escrowLockedAmount).toBe(0n);

      const intentAfter1 = await prisma.paymentIntent.findUniqueOrThrow({
        where: { id: intent.id },
      });
      expect(intentAfter1.status).toBe("PARTIAL");
      expect(intentAfter1.receivedAmount).toBe(300_000n);

      const walletAfter1 = await prisma.wallet.findUniqueOrThrow({
        where: { userId: client.id },
      });
      expect(walletAfter1.availableBalance).toBe(300_000n);

      // Transfer 2: remaining 200k completes the order
      const res2 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("UNDER-2"),
        amount: 200_000,
        rawDescription: `CK bu dot 2 ${intent.paymentCode}`,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        rawPayload: { step: 2 },
      });

      expect(res2.status).toBe("MATCHED");
      expect(res2.lockedEscrowAmount).toBe(500_000);
      expect(res2.remainingShortfall).toBe(0);

      const orderAfter2 = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(orderAfter2.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(orderAfter2.escrowLockedAmount).toBe(500_000n);

      const walletAfter2 = await prisma.wallet.findUniqueOrThrow({
        where: { userId: client.id },
      });
      expect(walletAfter2.availableBalance).toBe(0n);
      expect(walletAfter2.lockedClientEscrow).toBe(500_000n);
    });

    it("completes 3rd+ partial installment cleanly even if wallet balance changed between installments (FUND_ORDER & BOOST_ORDER)", async () => {
      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        800_000n,
      );

      // 1) Deposit 300k partial
      const r1 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("3STEP-1"),
        amount: 300_000,
        rawDescription: intent.paymentCode,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(r1.status).toBe("UNDERPAID");
      expect(r1.remainingShortfall).toBe(500_000);

      // Simulate spending 100k from availableBalance -> 200k remains
      await prisma.wallet.update({
        where: { userId: client.id },
        data: { availableBalance: { decrement: 100_000n } },
      });

      // 2) Deposit 500k -> wallet reaches 700k (< 800k) -> still UNDERPAID by 100k even though receivedAmount == 800k
      const r2 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("3STEP-2"),
        amount: 500_000,
        rawDescription: intent.paymentCode,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(r2.status).toBe("UNDERPAID");
      expect(r2.remainingShortfall).toBe(100_000);

      // 3) Deposit final 100k -> wallet reaches 800k -> MUST lock 800k and advance order!
      const r3 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("3STEP-3"),
        amount: 100_000,
        rawDescription: intent.paymentCode,
        extractedCode: intent.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(r3.status).toBe("MATCHED");
      expect(r3.lockedEscrowAmount).toBe(800_000);
      expect(r3.creditedWalletAmount).toBe(0);
      expect(r3.remainingShortfall).toBe(0);

      const fundedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(fundedOrder.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(fundedOrder.escrowLockedAmount).toBe(800_000n);

      // Also verify 3-step partial BOOST_ORDER when wallet changes in between
      const boostCode = generatePaymentCode("ORDER");
      await prisma.paymentIntent.create({
        data: {
          userId: client.id,
          orderId: order.id,
          paymentCode: boostCode,
          purpose: "BOOST_ORDER",
          expectedAmount: 200_000n,
          receivedAmount: 0n,
          status: "PENDING",
        },
      });

      const b1 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("B3-1"),
        amount: 100_000,
        rawDescription: boostCode,
        extractedCode: boostCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(b1.status).toBe("UNDERPAID");
      expect(b1.remainingShortfall).toBe(100_000);

      await prisma.wallet.update({
        where: { userId: client.id },
        data: { availableBalance: { decrement: 50_000n } },
      });

      const b2 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("B3-2"),
        amount: 100_000,
        rawDescription: boostCode,
        extractedCode: boostCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(b2.status).toBe("UNDERPAID");
      expect(b2.remainingShortfall).toBe(50_000);

      const b3 = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("B3-3"),
        amount: 50_000,
        rawDescription: boostCode,
        extractedCode: boostCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(b3.status).toBe("MATCHED");
      expect(b3.lockedEscrowAmount).toBe(200_000);

      const boostedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(boostedOrder.orderAmount).toBe(1_000_000n);
      expect(boostedOrder.escrowLockedAmount).toBe(1_000_000n);
    });

    it("credits full amount to Wallet.availableBalance for TOPUP_WALLET (UEWAL...)", async () => {
      const mentor = await createTestUser("MENTOR");
      const topupCode = generatePaymentCode("WALLET");
      const intent = await prisma.paymentIntent.create({
        data: {
          userId: mentor.id,
          paymentCode: topupCode,
          purpose: "TOPUP_WALLET",
          expectedAmount: 1_000_000n,
          receivedAmount: 0n,
          status: "PENDING",
        },
      });

      const res = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("TOPUP"),
        amount: 1_000_000,
        rawDescription: `MBVCB.12009.${topupCode.toLowerCase()}`,
        extractedCode: topupCode,
        paidAt: new Date(),
        rawPayload: { topup: true },
      });

      expect(res.status).toBe("MATCHED");
      expect(res.creditedWalletAmount).toBe(1_000_000);
      expect(res.lockedEscrowAmount).toBe(0);

      const wallet = await prisma.wallet.findUniqueOrThrow({
        where: { userId: mentor.id },
      });
      expect(wallet.availableBalance).toBe(1_000_000n);

      const updatedIntent = await prisma.paymentIntent.findUniqueOrThrow({
        where: { id: intent.id },
      });
      expect(updatedIntent.status).toBe("COMPLETED");
    });

    it("locks boost delta and increases Order.orderAmount for BOOST_ORDER", async () => {
      const client = await createTestUser("CLIENT");
      const { order } = await createDraftOrderWithIntent(client.id, 500_000n);

      // Fund initial order first
      await processInboundPaymentSignal({
        externalTransactionId: nextTxId("BOOST-INIT"),
        amount: 500_000,
        rawDescription: order.paymentCode,
        extractedCode: order.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });

      const boostCode = generatePaymentCode("ORDER");
      await prisma.paymentIntent.create({
        data: {
          userId: client.id,
          orderId: order.id,
          paymentCode: boostCode,
          purpose: "BOOST_ORDER",
          expectedAmount: 200_000n,
          receivedAmount: 0n,
          status: "PENDING",
        },
      });

      const boostRes = await processInboundPaymentSignal({
        externalTransactionId: nextTxId("BOOST-DELTA"),
        amount: 200_000,
        rawDescription: `Tang ngan sach ${boostCode}`,
        extractedCode: boostCode,
        paidAt: new Date(),
        rawPayload: { boost: 200_000 },
      });

      expect(boostRes.status).toBe("MATCHED");
      expect(boostRes.lockedEscrowAmount).toBe(200_000);

      const boostedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(boostedOrder.orderAmount).toBe(700_000n);
      expect(boostedOrder.escrowLockedAmount).toBe(700_000n);
    });

    it("persists UNMATCHED transactions with rawPayload when memo lacks a valid code", async () => {
      const txId = nextTxId("UNMATCHED");
      const rawPayload = { bankRef: txId, note: "Khach quen ghi ma" };

      const res = await processInboundPaymentSignal({
        externalTransactionId: txId,
        amount: 450_000,
        rawDescription: "NGUYEN VAN B chuyen tien khong ghi ma",
        extractedCode: null,
        paidAt: new Date(),
        bankCode: "BIDV",
        rawPayload,
      });

      expect(res.status).toBe("UNMATCHED");
      expect(res.creditedWalletAmount).toBe(0);
      expect(res.lockedEscrowAmount).toBe(0);

      const saved = await prisma.paymentTransaction.findUniqueOrThrow({
        where: { externalTxId: txId },
      });
      expect(saved.matchStatus).toBe("UNMATCHED");
      expect(JSON.parse(saved.rawPayload)).toEqual(rawPayload);
    });
  });

  describe("POST /api/webhooks/payment route handler", () => {
    it("returns 401 on invalid signature, 400 on malformed JSON, and 200 on valid signed webhook", async () => {
      const badSigRes = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: "0".repeat(64),
          },
          body: JSON.stringify({
            externalTransactionId: "BAD-SIG",
            amount: 100000,
          }),
        }),
      );
      expect(badSigRes.status).toBe(401);

      const badJsonBody = "{invalid-json";
      const badJsonSig = computeHmacSha256Signature(badJsonBody, TEST_SECRET);
      const badJsonRes = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: badJsonSig,
          },
          body: badJsonBody,
        }),
      );
      expect(badJsonRes.status).toBe(400);

      // Valid signed request matching a real draft order
      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        750_000n,
      );
      const txId = nextTxId("HTTP");
      const validBody = JSON.stringify({
        externalTransactionId: txId,
        amount: 750_000,
        rawDescription: `MBVCB.55511.${intent.paymentCode.toLowerCase()} CT tu CLIENT`,
        bankCode: "VCB",
      });
      const validSig = computeHmacSha256Signature(validBody, TEST_SECRET);

      const okRes = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: validSig,
          },
          body: validBody,
        }),
      );
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson.ok).toBe(true);
      expect(okJson.status).toBe("MATCHED");
      expect(okJson.orderCode).toBe(order.orderCode);

      // Replay returns 200 DUPLICATE
      const dupRes = await paymentWebhookPost(
        new Request("http://localhost/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [DEFAULT_WEBHOOK_SIGNATURE_HEADER]: validSig,
          },
          body: validBody,
        }),
      );
      expect(dupRes.status).toBe(200);
      const dupJson = await dupRes.json();
      expect(dupJson.status).toBe("DUPLICATE");
      expect(dupJson.alreadyProcessed).toBe(true);
    });
  });

  describe("POST /api/payments/simulate route handler", () => {
    it("rejects unauthenticated requests with 401 and simulates signed webhook for authenticated client", async () => {
      const unauthSpy = vi
        .spyOn(authLib, "getCurrentUser")
        .mockResolvedValueOnce(null);

      const unauthRes = await paymentSimulatePost(
        new Request("http://localhost/api/payments/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ paymentCode: "UEORD1234", amount: 500000 }),
        }),
      );
      expect(unauthRes.status).toBe(401);
      unauthSpy.mockRestore();

      const client = await createTestUser("CLIENT");
      const { order, intent } = await createDraftOrderWithIntent(
        client.id,
        650_000n,
      );

      const authSpy = vi.spyOn(authLib, "getCurrentUser").mockResolvedValueOnce({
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

      const simRes = await paymentSimulatePost(
        new Request("http://localhost/api/payments/simulate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paymentCode: intent.paymentCode,
            amount: 650_000,
          }),
        }),
      );
      authSpy.mockRestore();

      expect(simRes.status).toBe(200);
      const simJson = await simRes.json();
      expect(simJson.ok).toBe(true);
      expect(simJson.status).toBe("MATCHED");
      expect(simJson.orderCode).toBe(order.orderCode);
      expect(simJson.simulatedExternalTxId).toMatch(/^SIM-/);
      createdTxIds.push(simJson.simulatedExternalTxId);

      const updatedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(updatedOrder.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(updatedOrder.escrowLockedAmount).toBe(650_000n);
    });
  });
});
