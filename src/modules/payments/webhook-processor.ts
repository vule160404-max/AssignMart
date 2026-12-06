import { calculateRequiredMentorBond } from "@/config/brand";
import { formatVnd, toSafeVndNumber } from "@/lib/codes";
import { prisma } from "@/lib/db";
import {
  depositToWalletFromWebhook,
  ensureWallet,
  lockClientOrderEscrow,
} from "@/modules/ledger/escrow.service";
import { extractPaymentCode } from "./memo-parser";
import type { NormalizedPaymentSignal, PaymentProcessResult } from "./types";

export class PaymentProcessingError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "PaymentProcessingError";
    this.statusCode = statusCode;
  }
}

function serializeRawPayload(rawPayload: unknown): string {
  try {
    return JSON.stringify(rawPayload ?? {});
  } catch {
    return "{}";
  }
}

export function extractOrderCodeFromMemo(rawMemo: string): string | null {
  if (typeof rawMemo !== "string" || !rawMemo.trim()) {
    return null;
  }
  const match = rawMemo.match(
    /(?<![A-Z0-9])([A-Z]{2,4}-\d{6}-\d{4})(?![A-Z0-9])/i,
  );
  return match && match[1] ? match[1].toUpperCase() : null;
}

export function extractWalletTopupPublicCode(rawMemo: string): string | null {
  if (typeof rawMemo !== "string" || !rawMemo.trim()) {
    return null;
  }
  const normalized = rawMemo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

  const match = normalized.match(
    /(?<![A-Z0-9])(?:NAP\s*VI|TOPUP|UE\s*NAP)\s*[-_:.\s]*([KM])\s*-?\s*([A-Z0-9]{1,12})(?![A-Z0-9])/i,
  );
  if (!match || !match[1] || !match[2]) {
    return null;
  }

  const prefix = match[1].toUpperCase();
  let codeBody = match[2].toUpperCase();

  // Strip common Vietnamese bank memo suffixes glued right after numeric user codes (e.g. NAPVIK9741CT)
  const gluedBankSuffix = codeBody.match(
    /^(\d{2,6})(?:CT|GD|TU|ND|CK|CHUYEN|NAP|FT)$/,
  );
  if (gluedBankSuffix && gluedBankSuffix[1]) {
    codeBody = gluedBankSuffix[1];
  }

  return `${prefix}${codeBody}`;
}

export async function processInboundPaymentSignal(
  signal: NormalizedPaymentSignal,
): Promise<PaymentProcessResult> {
  if (signal.ignored || signal.direction === "OUT") {
    return {
      status: "IGNORED",
      alreadyProcessed: false,
      ignored: true,
      reason: signal.ignoreReason || "OUTGOING_TRANSFER_IGNORED",
      paymentCode: null,
      creditedWalletAmount: 0,
      lockedEscrowAmount: 0,
      remainingShortfall: 0,
    };
  }
  if (!signal.externalTransactionId || !signal.externalTransactionId.trim()) {
    throw new PaymentProcessingError("externalTransactionId is required");
  }
  if (!Number.isFinite(signal.amount) || signal.amount <= 0) {
    throw new PaymentProcessingError("amount must be a positive number");
  }

  const externalTxId = signal.externalTransactionId.trim();
  const amountBig = BigInt(Math.round(signal.amount));
  const normalizedCode = signal.extractedCode
    ? signal.extractedCode.trim().toUpperCase()
    : extractPaymentCode(signal.rawDescription);
  const rawPayloadJson = serializeRawPayload(signal.rawPayload);

  return prisma.$transaction(async (tx) => {
    // 1. Idempotency check
    const existingTx = await tx.paymentTransaction.findUnique({
      where: { externalTxId },
      include: {
        paymentIntent: {
          include: { order: true },
        },
      },
    });

    if (existingTx) {
      let orderCode = existingTx.paymentIntent?.order?.orderCode;
      const orderId =
        existingTx.orderId ?? existingTx.paymentIntent?.orderId ?? undefined;
      if (!orderCode && orderId) {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          select: { orderCode: true },
        });
        orderCode = order?.orderCode;
      }

      return {
        status: "DUPLICATE",
        alreadyProcessed: true,
        orderId,
        orderCode,
        paymentCode:
          existingTx.extractedCode ??
          existingTx.paymentIntent?.paymentCode ??
          null,
        creditedWalletAmount: 0,
        lockedEscrowAmount: 0,
        remainingShortfall: 0,
        transactionId: existingTx.id,
      };
    }

    // 2. Lookup PaymentIntent by extracted UEORD/UEWAL code, or fallback via orderCode in memo
    let intent = normalizedCode
      ? await tx.paymentIntent.findUnique({
          where: { paymentCode: normalizedCode },
          include: { order: true },
        })
      : null;

    if (!intent) {
      const orderCodeFromMemo = extractOrderCodeFromMemo(signal.rawDescription);
      if (orderCodeFromMemo) {
        const orderByCode = await tx.order.findUnique({
          where: { orderCode: orderCodeFromMemo },
        });
        if (orderByCode) {
          intent = await tx.paymentIntent.findFirst({
            where: {
              orderId: orderByCode.id,
              purpose: "FUND_ORDER",
              status: { in: ["PENDING", "PARTIAL", "COMPLETED"] },
            },
            orderBy: { createdAt: "desc" },
            include: { order: true },
          });
        }
      }
    }

    // 3. Check NAPVI / TOPUP / UE NAP <publicCode> wallet topup memo if no intent matched
    if (!intent) {
      const topupCompactCode = extractWalletTopupPublicCode(signal.rawDescription);
      if (topupCompactCode) {
        const prefix = topupCompactCode.charAt(0);
        const candidates = await tx.user.findMany({
          where: {
            OR: [
              { publicCode: { startsWith: prefix } },
              { publicCode: { startsWith: `#${prefix}` } },
            ],
          },
          select: { id: true, publicCode: true },
        });

        let topupUser = candidates.find(
          (u) =>
            u.publicCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase() ===
            topupCompactCode,
        );

        // Fallback if a bank concatenated an unknown suffix right onto a numeric publicCode (e.g. NAPVIK9741MB)
        if (!topupUser) {
          const numericPrefixMatch = topupCompactCode.match(/^([KM]\d{2,6})[A-Z]+$/);
          if (numericPrefixMatch && numericPrefixMatch[1]) {
            const numericOnly = numericPrefixMatch[1];
            topupUser = candidates.find(
              (u) =>
                u.publicCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase() ===
                numericOnly,
            );
          }
        }

        if (topupUser) {
          const wallet = await ensureWallet(tx, topupUser.id);
          const updatedWallet = await tx.wallet.update({
            where: { id: wallet.id },
            data: {
              availableBalance: { increment: amountBig },
            },
          });

          await tx.ledgerEntry.create({
            data: {
              walletId: wallet.id,
              orderId: null,
              entryType: "DEPOSIT_WEBHOOK",
              bucket: "AVAILABLE",
              direction: "CREDIT",
              amount: amountBig,
              balanceAfter: updatedWallet.availableBalance,
              referenceCode: externalTxId,
              idempotencyKey: `webhook:${externalTxId}`,
              note: `Nạp Ví tự động qua Webhook (${topupUser.publicCode}) - ${signal.rawDescription.slice(0, 80)}`,
            },
          });

          const createdTx = await tx.paymentTransaction.create({
            data: {
              externalTxId,
              paymentIntentId: null,
              orderId: null,
              amount: amountBig,
              rawDescription: signal.rawDescription,
              extractedCode: topupCompactCode,
              bankCode: signal.bankCode ?? null,
              matchStatus: "MATCHED",
              rawPayload: rawPayloadJson,
              paidAt: signal.paidAt,
            },
          });

          return {
            status: "MATCHED",
            alreadyProcessed: false,
            paymentCode: topupUser.publicCode,
            walletTopupUserId: topupUser.id,
            walletTopupPublicCode: topupUser.publicCode,
            creditedWalletAmount: toSafeVndNumber(amountBig),
            lockedEscrowAmount: 0,
            remainingShortfall: 0,
            transactionId: createdTx.id,
          };
        }
      }

      // Unmatched transaction -> persist for Admin manual matching
      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: null,
          orderId: null,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus: "UNMATCHED",
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: "UNMATCHED",
        alreadyProcessed: false,
        paymentCode: normalizedCode,
        creditedWalletAmount: 0,
        lockedEscrowAmount: 0,
        remainingShortfall: 0,
        transactionId: createdTx.id,
      };
    }

    // 4. TOPUP_WALLET (UEWAL...)
    if (intent.purpose === "TOPUP_WALLET") {
      await depositToWalletFromWebhook(
        {
          userId: intent.userId,
          amount: amountBig,
          referenceCode: intent.paymentCode,
          note: `Nạp Ví tự động qua Webhook (${intent.paymentCode})`,
        },
        tx,
      );

      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: {
          receivedAmount: { increment: amountBig },
          status: "COMPLETED",
        },
      });

      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: intent.id,
          orderId: null,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus: "MATCHED",
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: "MATCHED",
        alreadyProcessed: false,
        paymentCode: intent.paymentCode,
        creditedWalletAmount: toSafeVndNumber(amountBig),
        lockedEscrowAmount: 0,
        remainingShortfall: 0,
        transactionId: createdTx.id,
      };
    }

    // 5. BOOST_ORDER
    if (intent.purpose === "BOOST_ORDER" && intent.order) {
      const order = intent.order;

      await depositToWalletFromWebhook(
        {
          userId: intent.userId,
          amount: amountBig,
          referenceCode: intent.paymentCode,
          orderId: order.id,
          note: `Nhận tiền tăng ngân sách đơn #${order.orderCode} qua Webhook`,
        },
        tx,
      );

      const canApplyBoost = ["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"].includes(
        order.status,
      );
      const boostNeeded =
        intent.status !== "COMPLETED" && canApplyBoost
          ? intent.expectedAmount
          : 0n;

      if (intent.status === "COMPLETED" || !canApplyBoost || boostNeeded === 0n) {
        await tx.paymentIntent.update({
          where: { id: intent.id },
          data: {
            receivedAmount: { increment: amountBig },
            status: "COMPLETED",
          },
        });

        const createdTx = await tx.paymentTransaction.create({
          data: {
            externalTxId,
            paymentIntentId: intent.id,
            orderId: order.id,
            amount: amountBig,
            rawDescription: signal.rawDescription,
            extractedCode: normalizedCode,
            bankCode: signal.bankCode ?? null,
            matchStatus: "OVERPAID",
            rawPayload: rawPayloadJson,
            paidAt: signal.paidAt,
          },
        });

        return {
          status: "OVERPAID",
          alreadyProcessed: false,
          orderId: order.id,
          orderCode: order.orderCode,
          paymentCode: intent.paymentCode,
          creditedWalletAmount: toSafeVndNumber(amountBig),
          lockedEscrowAmount: 0,
          remainingShortfall: 0,
          transactionId: createdTx.id,
        };
      }

      const wallet = await ensureWallet(tx, order.clientId);

      if (wallet.availableBalance >= boostNeeded) {
        const balanceBeforeDeposit = wallet.availableBalance - amountBig;
        const neededFromDeposit =
          balanceBeforeDeposit >= boostNeeded
            ? boostNeeded
            : boostNeeded - balanceBeforeDeposit;
        const excess =
          amountBig > neededFromDeposit ? amountBig - neededFromDeposit : 0n;
        const matchStatus = excess > 0n ? "OVERPAID" : "MATCHED";

        await lockClientOrderEscrow(
          {
            clientId: order.clientId,
            orderId: order.id,
            amount: boostNeeded,
            referenceCode: intent.paymentCode,
            note: `Khóa bổ sung tăng ngân sách đơn #${order.orderCode}`,
          },
          tx,
        );

        const newOrderAmount = order.orderAmount + boostNeeded;
        const newBondAmount = calculateRequiredMentorBond(
          newOrderAmount,
          "TIER_2_VERIFIED",
        );

        await tx.order.update({
          where: { id: order.id },
          data: {
            orderAmount: newOrderAmount,
            mentorBondAmount: newBondAmount,
          },
        });

        await tx.publicActivityEvent.create({
          data: {
            eventType: "ORDER_FUNDED",
            orderCode: order.orderCode,
            amountVnd: newOrderAmount,
            maskedMessage: `Khách hàng vừa tăng ngân sách đơn #${order.orderCode} lên ${formatVnd(newOrderAmount)}`,
          },
        });

        await tx.paymentIntent.update({
          where: { id: intent.id },
          data: {
            receivedAmount: { increment: amountBig },
            status: "COMPLETED",
          },
        });

        const createdTx = await tx.paymentTransaction.create({
          data: {
            externalTxId,
            paymentIntentId: intent.id,
            orderId: order.id,
            amount: amountBig,
            rawDescription: signal.rawDescription,
            extractedCode: normalizedCode,
            bankCode: signal.bankCode ?? null,
            matchStatus,
            rawPayload: rawPayloadJson,
            paidAt: signal.paidAt,
          },
        });

        return {
          status: matchStatus,
          alreadyProcessed: false,
          orderId: order.id,
          orderCode: order.orderCode,
          paymentCode: intent.paymentCode,
          creditedWalletAmount: toSafeVndNumber(excess),
          lockedEscrowAmount: toSafeVndNumber(boostNeeded),
          remainingShortfall: 0,
          transactionId: createdTx.id,
        };
      }

      // Underpaid boost
      const shortfall = boostNeeded - wallet.availableBalance;
      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: {
          receivedAmount: { increment: amountBig },
          status: "PARTIAL",
        },
      });

      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: intent.id,
          orderId: order.id,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus: "UNDERPAID",
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: "UNDERPAID",
        alreadyProcessed: false,
        orderId: order.id,
        orderCode: order.orderCode,
        paymentCode: intent.paymentCode,
        creditedWalletAmount: toSafeVndNumber(amountBig),
        lockedEscrowAmount: 0,
        remainingShortfall: toSafeVndNumber(shortfall),
        transactionId: createdTx.id,
      };
    }

    // 6. FUND_ORDER (UEORD...)
    if (!intent.order) {
      // Fallback: intent without attached order behaves like wallet topup
      await depositToWalletFromWebhook(
        {
          userId: intent.userId,
          amount: amountBig,
          referenceCode: intent.paymentCode,
          note: `Nạp tiền qua mã ${intent.paymentCode}`,
        },
        tx,
      );
      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: {
          receivedAmount: { increment: amountBig },
          status: "COMPLETED",
        },
      });
      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: intent.id,
          orderId: null,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus: "MATCHED",
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: "MATCHED",
        alreadyProcessed: false,
        paymentCode: intent.paymentCode,
        creditedWalletAmount: toSafeVndNumber(amountBig),
        lockedEscrowAmount: 0,
        remainingShortfall: 0,
        transactionId: createdTx.id,
      };
    }

    const order = intent.order;
    const orderNeeded =
      order.status === "DRAFT_UNPAID" && order.orderAmount > order.escrowLockedAmount
        ? order.orderAmount - order.escrowLockedAmount
        : 0n;

    // Always record inbound deposit first so funds are accounted for in the double-entry ledger
    await depositToWalletFromWebhook(
      {
        userId: order.clientId,
        amount: amountBig,
        referenceCode: intent.paymentCode,
        orderId: order.id,
        note: `Nhận chuyển khoản tự động mã ${intent.paymentCode} cho đơn #${order.orderCode}`,
      },
      tx,
    );

    // Only exit early as OVERPAID when the order is no longer DRAFT_UNPAID or nothing remains to lock
    if (order.status !== "DRAFT_UNPAID" || orderNeeded === 0n) {
      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: {
          receivedAmount: { increment: amountBig },
          status: "COMPLETED",
        },
      });

      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: intent.id,
          orderId: order.id,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus: "OVERPAID",
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: "OVERPAID",
        alreadyProcessed: false,
        orderId: order.id,
        orderCode: order.orderCode,
        paymentCode: intent.paymentCode,
        creditedWalletAmount: toSafeVndNumber(amountBig),
        lockedEscrowAmount: 0,
        remainingShortfall: 0,
        transactionId: createdTx.id,
      };
    }

    const wallet = await ensureWallet(tx, order.clientId);

    if (wallet.availableBalance >= orderNeeded) {
      const balanceBeforeDeposit = wallet.availableBalance - amountBig;
      const neededFromDeposit =
        balanceBeforeDeposit >= orderNeeded
          ? orderNeeded
          : orderNeeded - balanceBeforeDeposit;
      const excess =
        amountBig > neededFromDeposit ? amountBig - neededFromDeposit : 0n;
      const matchStatus = excess > 0n ? "OVERPAID" : "MATCHED";

      await lockClientOrderEscrow(
        {
          clientId: order.clientId,
          orderId: order.id,
          amount: orderNeeded,
          referenceCode: intent.paymentCode,
          note: `Khóa 100% ký quỹ đơn #${order.orderCode} từ Webhook (${intent.paymentCode})`,
        },
        tx,
      );

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "FUNDED_PENDING_APPROVAL",
        },
      });

      await tx.publicActivityEvent.create({
        data: {
          eventType: "ORDER_FUNDED",
          orderCode: order.orderCode,
          amountVnd: order.orderAmount,
          maskedMessage: `Đơn #${order.orderCode} (${order.title.slice(0, 52)}) đã khóa ký quỹ 100% (${formatVnd(order.orderAmount)})`,
        },
      });

      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: {
          receivedAmount: { increment: amountBig },
          status: "COMPLETED",
        },
      });

      const createdTx = await tx.paymentTransaction.create({
        data: {
          externalTxId,
          paymentIntentId: intent.id,
          orderId: order.id,
          amount: amountBig,
          rawDescription: signal.rawDescription,
          extractedCode: normalizedCode,
          bankCode: signal.bankCode ?? null,
          matchStatus,
          rawPayload: rawPayloadJson,
          paidAt: signal.paidAt,
        },
      });

      return {
        status: matchStatus,
        alreadyProcessed: false,
        orderId: order.id,
        orderCode: order.orderCode,
        paymentCode: intent.paymentCode,
        creditedWalletAmount: toSafeVndNumber(excess),
        lockedEscrowAmount: toSafeVndNumber(orderNeeded),
        remainingShortfall: 0,
        transactionId: createdTx.id,
      };
    }

    // Underpayment: keep funds safely in Wallet.availableBalance and mark intent PARTIAL
    const shortfall = orderNeeded - wallet.availableBalance;

    await tx.paymentIntent.update({
      where: { id: intent.id },
      data: {
        receivedAmount: { increment: amountBig },
        status: "PARTIAL",
      },
    });

    const createdTx = await tx.paymentTransaction.create({
      data: {
        externalTxId,
        paymentIntentId: intent.id,
        orderId: order.id,
        amount: amountBig,
        rawDescription: signal.rawDescription,
        extractedCode: normalizedCode,
        bankCode: signal.bankCode ?? null,
        matchStatus: "UNDERPAID",
        rawPayload: rawPayloadJson,
        paidAt: signal.paidAt,
      },
    });

    return {
      status: "UNDERPAID",
      alreadyProcessed: false,
      orderId: order.id,
      orderCode: order.orderCode,
      paymentCode: intent.paymentCode,
      creditedWalletAmount: toSafeVndNumber(amountBig),
      lockedEscrowAmount: 0,
      remainingShortfall: toSafeVndNumber(shortfall),
      transactionId: createdTx.id,
    };
  });
}
