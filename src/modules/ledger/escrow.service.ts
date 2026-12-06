import type { Prisma } from "@prisma/client";
import { calculateRequiredMentorBond } from "@/config/brand";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { computeClientLoyaltyCashbackVnd } from "@/lib/member-tiers";
import { recalculateMentorReputation } from "@/modules/reputation/reputation.service";
import { recordUserActivity } from "@/modules/activity/activity.service";
import { sendWalletDepositCreditedTelegram } from "@/modules/notifications/telegram.service";

export class InsufficientBalanceError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Số dư Ví khả dụng không đủ để thực hiện giao dịch này.") {
    super(message);
    this.name = "InsufficientBalanceError";
  }
}

export class EscrowInvariantError extends Error {
  public readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = "EscrowInvariantError";
  }
}

function toPositiveBigInt(value: bigint | number, fieldName = "amount"): bigint {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new EscrowInvariantError(`Giá trị ${fieldName} không phải số hợp lệ.`);
  }
  const big = typeof value === "bigint" ? value : BigInt(Math.round(value));
  if (big <= 0n) {
    throw new EscrowInvariantError(`Giá trị ${fieldName} phải lớn hơn 0 VNĐ.`);
  }
  return big;
}

function toNonNegativeBigInt(value: bigint | number): bigint {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new EscrowInvariantError("Số tiền không phải số hợp lệ.");
  }
  const big = typeof value === "bigint" ? value : BigInt(Math.round(value));
  if (big < 0n) {
    throw new EscrowInvariantError("Số tiền không được âm.");
  }
  return big;
}

export async function ensureWallet(
  db: Prisma.TransactionClient,
  userId: string
) {
  return db.wallet.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      availableBalance: 0n,
      lockedClientEscrow: 0n,
      lockedMentorBond: 0n,
      pendingClearance: 0n,
    },
  });
}

export async function depositToWalletFromWebhook(
  params: {
    userId: string;
    amount: bigint | number;
    referenceCode: string;
    orderId?: string | null;
    note?: string;
  },
  tx?: Prisma.TransactionClient
) {
  const amountBig = toPositiveBigInt(params.amount, "depositAmount");

  const execute = async (db: Prisma.TransactionClient) => {
    const wallet = await ensureWallet(db, params.userId);
    const updated = await db.wallet.update({
      where: { id: wallet.id },
      data: {
        availableBalance: { increment: amountBig },
      },
    });

    await db.ledgerEntry.create({
      data: {
        walletId: wallet.id,
        orderId: params.orderId ?? null,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: amountBig,
        balanceAfter: updated.availableBalance,
        referenceCode: params.referenceCode,
        note: params.note ?? "Nạp tiền tự động qua chuyển khoản ngân hàng",
      },
    });

    return {
      walletId: updated.id,
      creditedAmount: toSafeVndNumber(amountBig),
      availableBalance: toSafeVndNumber(updated.availableBalance),
    };
  };

  const result = await (tx
    ? execute(tx)
    : prisma.$transaction(execute, DB_TX_OPTIONS));

  if (!tx) {
    await Promise.all([
      recordUserActivity({
        userId: params.userId,
        actionType: "WALLET_DEPOSIT",
        title: `Nạp tiền vào ví +${result.creditedAmount.toLocaleString("vi-VN")}đ`,
        detail: `${params.note ?? "Nạp tiền tự động qua chuyển khoản ngân hàng"} (Mã GD: ${params.referenceCode})`,
        amountVnd: result.creditedAmount,
        relatedOrderId: params.orderId ?? null,
      }),
      sendWalletDepositCreditedTelegram({
        userId: params.userId,
        amount: result.creditedAmount,
        availableBalance: result.availableBalance,
        referenceCode: params.referenceCode,
      }).catch(() => undefined),
    ]);
  }

  return result;
}

export async function lockClientOrderEscrow(
  params: {
    clientId: string;
    orderId: string;
    amount: bigint | number;
    referenceCode?: string;
    note?: string;
  },
  tx?: Prisma.TransactionClient
) {
  const amountBig = toPositiveBigInt(params.amount, "escrowAmount");

  const execute = async (db: Prisma.TransactionClient) => {
    const wallet = await ensureWallet(db, params.clientId);

    const moved = await db.wallet.updateMany({
      where: {
        id: wallet.id,
        availableBalance: { gte: amountBig },
      },
      data: {
        availableBalance: { decrement: amountBig },
        lockedClientEscrow: { increment: amountBig },
      },
    });

    if (moved.count === 0) {
      throw new InsufficientBalanceError(
        "Số dư Ví khả dụng của Khách hàng không đủ để khóa ký quỹ 100% giá trị đơn."
      );
    }

    const [updatedWallet, order] = await Promise.all([
      db.wallet.findUniqueOrThrow({
        where: { id: wallet.id },
      }),
      db.order.update({
        where: { id: params.orderId },
        data: {
          escrowLockedAmount: { increment: amountBig },
        },
      }),
    ]);

    await db.ledgerEntry.create({
      data: {
        walletId: wallet.id,
        orderId: params.orderId,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: amountBig,
        balanceAfter: updatedWallet.availableBalance,
        referenceCode: params.referenceCode ?? order.orderCode,
        note:
          params.note ??
          `Sàn giữ hộ đủ 100% tiền cho đơn #${order.orderCode}`,
      },
    });

    return {
      lockedAmount: toSafeVndNumber(amountBig),
      availableBalance: toSafeVndNumber(updatedWallet.availableBalance),
      lockedClientEscrow: toSafeVndNumber(updatedWallet.lockedClientEscrow),
      orderEscrowLockedAmount: toSafeVndNumber(order.escrowLockedAmount),
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute, DB_TX_OPTIONS);
}

export async function refundClientOrderEscrow(
  params: {
    orderId: string;
    reason?: string;
    refundAmount?: bigint | number;
  },
  tx?: Prisma.TransactionClient
) {
  const execute = async (db: Prisma.TransactionClient) => {
    const order = await db.order.findUnique({
      where: { id: params.orderId },
    });
    if (!order) {
      throw new EscrowInvariantError("Không tìm thấy đơn hàng để hoàn ký quỹ.");
    }

    const amountBig =
      params.refundAmount !== undefined
        ? toPositiveBigInt(params.refundAmount, "refundAmount")
        : order.escrowLockedAmount > 0n
          ? order.escrowLockedAmount
          : order.orderAmount;

    if (amountBig <= 0n || order.escrowLockedAmount < amountBig) {
      throw new EscrowInvariantError(
        "Đơn hàng chưa khóa đủ ký quỹ hoặc đã được hoàn trả trước đó."
      );
    }

    const wallet = await ensureWallet(db, order.clientId);
    const unlocked = await db.wallet.updateMany({
      where: {
        id: wallet.id,
        lockedClientEscrow: { gte: amountBig },
      },
      data: {
        lockedClientEscrow: { decrement: amountBig },
        availableBalance: { increment: amountBig },
      },
    });

    if (unlocked.count === 0) {
      throw new EscrowInvariantError(
        "Số dư ký quỹ đang phong tỏa không khớp với giá trị hoàn trả."
      );
    }

    const orderUpdated = await db.order.updateMany({
      where: {
        id: order.id,
        escrowLockedAmount: { gte: amountBig },
      },
      data: {
        escrowLockedAmount: { decrement: amountBig },
      },
    });
    if (orderUpdated.count === 0) {
      throw new EscrowInvariantError(
        "Đơn hàng không đủ số dư ký quỹ để hoàn trả hoặc đã được hoàn trước đó."
      );
    }

    const updatedWallet = await db.wallet.findUniqueOrThrow({
      where: { id: wallet.id },
    });

    await db.ledgerEntry.create({
      data: {
        walletId: wallet.id,
        orderId: order.id,
        entryType: "REFUND_ORDER_ESCROW",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: amountBig,
        balanceAfter: updatedWallet.availableBalance,
        referenceCode: order.orderCode,
        note:
          params.reason ??
          `Hoàn lại đủ 100% tiền gửi giữ hộ đơn #${order.orderCode} về Ví`,
      },
    });

    return {
      refundedAmount: toSafeVndNumber(amountBig),
      availableBalance: toSafeVndNumber(updatedWallet.availableBalance),
      lockedClientEscrow: toSafeVndNumber(updatedWallet.lockedClientEscrow),
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute, DB_TX_OPTIONS);
}

export async function lockMentorBond(
  params: {
    mentorId: string;
    orderId: string;
    bondAmount: bigint | number;
    referenceCode?: string;
    note?: string;
  },
  tx?: Prisma.TransactionClient
) {
  const bondBig = toNonNegativeBigInt(params.bondAmount);

  const execute = async (db: Prisma.TransactionClient) => {
    const wallet = await ensureWallet(db, params.mentorId);

    if (bondBig === 0n) {
      await db.order.update({
        where: { id: params.orderId },
        data: {
          mentorBondAmount: 0n,
          mentorBondLocked: false,
        },
      });
      return {
        lockedBond: 0,
        availableBalance: toSafeVndNumber(wallet.availableBalance),
        lockedMentorBond: toSafeVndNumber(wallet.lockedMentorBond),
      };
    }

    const moved = await db.wallet.updateMany({
      where: {
        id: wallet.id,
        availableBalance: { gte: bondBig },
      },
      data: {
        availableBalance: { decrement: bondBig },
        lockedMentorBond: { increment: bondBig },
      },
    });

    if (moved.count === 0) {
      throw new InsufficientBalanceError(
        "Số dư Ví khả dụng của Chuyên gia không đủ để khóa Cọc Trách Nhiệm nhận đơn."
      );
    }

    const [updatedWallet, order] = await Promise.all([
      db.wallet.findUniqueOrThrow({
        where: { id: wallet.id },
      }),
      db.order.update({
        where: { id: params.orderId },
        data: {
          mentorBondAmount: bondBig,
          mentorBondLocked: true,
        },
      }),
    ]);

    await db.ledgerEntry.create({
      data: {
        walletId: wallet.id,
        orderId: order.id,
        entryType: "LOCK_MENTOR_BOND",
        bucket: "MENTOR_BOND",
        direction: "DEBIT",
        amount: bondBig,
        balanceAfter: updatedWallet.availableBalance,
        referenceCode: params.referenceCode ?? order.orderCode,
        note:
          params.note ??
          `Đặt cọc cam kết giao bài đúng hẹn cho đơn #${order.orderCode}`,
      },
    });

    return {
      lockedBond: toSafeVndNumber(bondBig),
      availableBalance: toSafeVndNumber(updatedWallet.availableBalance),
      lockedMentorBond: toSafeVndNumber(updatedWallet.lockedMentorBond),
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute, DB_TX_OPTIONS);
}

export async function settleCompletedOrder(
  params: { orderId: string },
  tx?: Prisma.TransactionClient
) {
  const execute = async (db: Prisma.TransactionClient) => {
    const order = await db.order.findUnique({
      where: { id: params.orderId },
    });
    if (!order) {
      throw new EscrowInvariantError("Không tìm thấy đơn hàng để quyết toán.");
    }
    if (order.status === "SETTLED") {
      throw new EscrowInvariantError("Đơn hàng này đã được quyết toán trước đó.");
    }

    const escrowBig = order.escrowLockedAmount;
    if (escrowBig <= 0n) {
      throw new EscrowInvariantError("Không có tiền ký quỹ đang khóa để quyết toán.");
    }

    const now = new Date();

    // Atomically claim the settlement transition FIRST so concurrent accept/cron calls can never double-settle
    const claimedSettlement = await db.order.updateMany({
      where: {
        id: order.id,
        status: { not: "SETTLED" },
        escrowLockedAmount: { gte: escrowBig },
      },
      data: {
        status: "SETTLED",
        escrowLockedAmount: 0n,
        mentorBondLocked: false,
        acceptedAt: order.acceptedAt ?? now,
        settledAt: now,
      },
    });
    if (claimedSettlement.count === 0) {
      throw new EscrowInvariantError(
        "Đơn hàng này đã được quyết toán hoặc đang xử lý đồng thời."
      );
    }

    const clientWallet = await ensureWallet(db, order.clientId);
    const clientReleased = await db.wallet.updateMany({
      where: {
        id: clientWallet.id,
        lockedClientEscrow: { gte: escrowBig },
      },
      data: {
        lockedClientEscrow: { decrement: escrowBig },
      },
    });

    if (clientReleased.count === 0) {
      throw new EscrowInvariantError(
        "Số dư ký quỹ đang khóa của Khách hàng không đủ để giải ngân quyết toán."
      );
    }

    // Calculate prior settled spend for Client loyalty cashback (Tier 2: +2%, Tier 3: +4%)
    const priorSettledAgg = await db.order.aggregate({
      where: {
        clientId: order.clientId,
        status: "SETTLED",
        id: { not: order.id },
      },
      _sum: { orderAmount: true },
    });
    const priorSettledSpendVnd = toSafeVndNumber(
      priorSettledAgg._sum.orderAmount ?? 0n
    );

    // Branch 1: Admin In-House Fulfillment -> 0 bond, 0 fee, 100% In-House Revenue (minus any Client Loyalty Cashback)
    if (order.fulfilledInHouse) {
      const { tier: clientTier, cashbackVnd } = computeClientLoyaltyCashbackVnd({
        priorSettledSpendVnd,
        orderAmountVnd: toSafeVndNumber(escrowBig),
        platformFeeVnd: toSafeVndNumber(escrowBig),
      });
      const cashbackBig = BigInt(cashbackVnd);
      const netInHouseBig = escrowBig - cashbackBig;

      if (cashbackBig > 0n) {
        const freshClientWallet = await ensureWallet(db, order.clientId);
        await db.wallet.update({
          where: { id: freshClientWallet.id },
          data: { availableBalance: { increment: cashbackBig } },
        });
        await db.ledgerEntry.create({
          data: {
            walletId: freshClientWallet.id,
            orderId: order.id,
            entryType: "LOYALTY_CASHBACK",
            bucket: "AVAILABLE",
            direction: "CREDIT",
            amount: cashbackBig,
            balanceAfter: freshClientWallet.availableBalance + cashbackBig,
            referenceCode: order.orderCode,
            idempotencyKey: `settle-cb:${order.id}`,
            note: `Hoàn tiền ưu đãi ${clientTier.badgeVi} (+${clientTier.cashbackBps / 100}%) đơn #${order.orderCode}`,
          },
        });
      }

      await db.ledgerEntry.create({
        data: {
          walletId: null,
          orderId: order.id,
          entryType: "IN_HOUSE_REVENUE",
          bucket: "IN_HOUSE_REVENUE",
          direction: "CREDIT",
          amount: netInHouseBig,
          balanceAfter: 0n,
          referenceCode: order.orderCode,
          idempotencyKey: `settle-inhouse:${order.id}`,
          note: `Thu nhập trọn gói từ đơn tự thực hiện #${order.orderCode}`,
        },
      });

      return {
        orderCode: order.orderCode,
        mentorPayout: 0,
        bondReturned: 0,
        platformFee: 0,
        clientCashback: cashbackVnd,
        inHouseRevenue: toSafeVndNumber(netInHouseBig),
      };
    }

    // Branch 2: Verified Mentor Fulfillment
    if (!order.mentorId) {
      throw new EscrowInvariantError(
        "Đơn hàng chưa có Chuyên gia đảm nhận, không thể quyết toán."
      );
    }

    const feeBps = BigInt(order.platformFeeBps);
    const platformFeeBig = (escrowBig * feeBps) / 10000n;
    const mentorPayoutBig = escrowBig - platformFeeBig;
    const bondReturnedBig = order.mentorBondLocked ? order.mentorBondAmount : 0n;

    const mentorWallet = await ensureWallet(db, order.mentorId);
    const balanceBefore = mentorWallet.availableBalance;

    if (bondReturnedBig > 0n) {
      const bondUnlocked = await db.wallet.updateMany({
        where: {
          id: mentorWallet.id,
          lockedMentorBond: { gte: bondReturnedBig },
        },
        data: {
          lockedMentorBond: { decrement: bondReturnedBig },
          availableBalance: { increment: bondReturnedBig + mentorPayoutBig },
        },
      });
      if (bondUnlocked.count === 0) {
        throw new EscrowInvariantError(
          "Khoản Cọc Trách Nhiệm của Chuyên gia không khớp để hoàn trả."
        );
      }

      await db.ledgerEntry.create({
        data: {
          walletId: mentorWallet.id,
          orderId: order.id,
          entryType: "RELEASE_MENTOR_BOND",
          bucket: "AVAILABLE",
          direction: "CREDIT",
          amount: bondReturnedBig,
          balanceAfter: balanceBefore + bondReturnedBig,
          referenceCode: order.orderCode,
          idempotencyKey: `settle-bond:${order.id}`,
          note: `Hoàn lại 100% tiền cọc cam kết đúng hẹn đơn #${order.orderCode}`,
        },
      });
    } else {
      await db.wallet.update({
        where: { id: mentorWallet.id },
        data: {
          availableBalance: { increment: mentorPayoutBig },
        },
      });
    }

    await db.ledgerEntry.create({
      data: {
        walletId: mentorWallet.id,
        orderId: order.id,
        entryType: "PAYOUT_EARNING",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: mentorPayoutBig,
        balanceAfter: balanceBefore + bondReturnedBig + mentorPayoutBig,
        referenceCode: order.orderCode,
        idempotencyKey: `settle-pay:${order.id}`,
        note: `Trả tiền công hoàn thành bài (${100 - order.platformFeeBps / 100}%) đơn #${order.orderCode}`,
      },
    });

    const { tier: clientTier, cashbackVnd } = computeClientLoyaltyCashbackVnd({
      priorSettledSpendVnd,
      orderAmountVnd: toSafeVndNumber(escrowBig),
      platformFeeVnd: toSafeVndNumber(platformFeeBig),
    });
    const cashbackBig = BigInt(cashbackVnd);
    const netPlatformFeeBig = platformFeeBig - cashbackBig;

    if (cashbackBig > 0n) {
      const freshClientWallet = await ensureWallet(db, order.clientId);
      await db.wallet.update({
        where: { id: freshClientWallet.id },
        data: { availableBalance: { increment: cashbackBig } },
      });
      await db.ledgerEntry.create({
        data: {
          walletId: freshClientWallet.id,
          orderId: order.id,
          entryType: "LOYALTY_CASHBACK",
          bucket: "AVAILABLE",
          direction: "CREDIT",
          amount: cashbackBig,
          balanceAfter: freshClientWallet.availableBalance + cashbackBig,
          referenceCode: order.orderCode,
          idempotencyKey: `settle-cb:${order.id}`,
          note: `Hoàn tiền ưu đãi ${clientTier.badgeVi} (+${clientTier.cashbackBps / 100}%) đơn #${order.orderCode}`,
        },
      });
    }

    if (netPlatformFeeBig > 0n) {
      await db.ledgerEntry.create({
        data: {
          walletId: null,
          orderId: order.id,
          entryType: "PLATFORM_FEE",
          bucket: "PLATFORM_FEE",
          direction: "CREDIT",
          amount: netPlatformFeeBig,
          balanceAfter: 0n,
          referenceCode: order.orderCode,
          idempotencyKey: `settle-fee:${order.id}`,
          note: `Phí dịch vụ trung gian (${order.platformFeeBps / 100}%${cashbackBig > 0n ? ` trừ hoàn tiền ${clientTier.badgeVi}` : ""}) đơn #${order.orderCode}`,
        },
      });
    }

    return {
      orderCode: order.orderCode,
      mentorPayout: toSafeVndNumber(mentorPayoutBig),
      bondReturned: toSafeVndNumber(bondReturnedBig),
      platformFee: toSafeVndNumber(netPlatformFeeBig),
      clientCashback: cashbackVnd,
      inHouseRevenue: 0,
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute, DB_TX_OPTIONS);
}

export async function slashMentorBond(
  params: {
    orderId: string;
    clientCompensationBps?: number;
    refundClientOrder?: boolean;
    reason?: string;
  },
  tx?: Prisma.TransactionClient
) {
  const compBps = params.clientCompensationBps ?? 5000; // Default 50/50 split
  if (
    !Number.isFinite(compBps) ||
    !Number.isInteger(compBps) ||
    compBps < 0 ||
    compBps > 10000
  ) {
    throw new EscrowInvariantError("Tỷ lệ đền bù phải là số nguyên trong khoảng 0..10000 bps.");
  }

  const execute = async (db: Prisma.TransactionClient) => {
    const order = await db.order.findUnique({
      where: { id: params.orderId },
    });
    if (!order) {
      throw new EscrowInvariantError("Không tìm thấy đơn hàng để xử lý phạt cọc.");
    }
    if (!order.mentorId || !order.mentorBondLocked || order.mentorBondAmount <= 0n) {
      throw new EscrowInvariantError(
        "Đơn hàng không có Cọc Trách Nhiệm Chuyên gia đang khóa để tịch thu."
      );
    }

    const claimedSlash = await db.order.updateMany({
      where: {
        id: order.id,
        mentorBondLocked: true,
        mentorBondAmount: { gt: 0n },
      },
      data: {
        mentorBondLocked: false,
      },
    });
    if (claimedSlash.count === 0) {
      throw new EscrowInvariantError(
        "Cọc Trách Nhiệm của đơn hàng này đã được xử lý trước đó."
      );
    }

    const bondBig = order.mentorBondAmount;
    const clientCompBig = (bondBig * BigInt(compBps)) / 10000n;
    const platformIncidentBig = bondBig - clientCompBig;

    const mentorWallet = await ensureWallet(db, order.mentorId);
    const slashed = await db.wallet.updateMany({
      where: {
        id: mentorWallet.id,
        lockedMentorBond: { gte: bondBig },
      },
      data: {
        lockedMentorBond: { decrement: bondBig },
      },
    });

    if (slashed.count === 0) {
      throw new EscrowInvariantError(
        "Không thể tịch thu Cọc Trách Nhiệm do số dư khóa không khớp."
      );
    }

    await db.ledgerEntry.create({
      data: {
        walletId: mentorWallet.id,
        orderId: order.id,
        entryType: "SLASH_MENTOR_BOND",
        bucket: "MENTOR_BOND",
        direction: "DEBIT",
        amount: bondBig,
        balanceAfter: mentorWallet.availableBalance,
        referenceCode: order.orderCode,
        note:
          params.reason ??
          `Tịch thu 100% Cọc Trách Nhiệm đơn #${order.orderCode} do vi phạm cam kết`,
      },
    });

    // Credit client compensation into Client's available wallet
    const clientWallet = await ensureWallet(db, order.clientId);
    let updatedClientAvailable = clientWallet.availableBalance;
    if (clientCompBig > 0n) {
      const updatedClient = await db.wallet.update({
        where: { id: clientWallet.id },
        data: {
          availableBalance: { increment: clientCompBig },
        },
      });
      updatedClientAvailable = updatedClient.availableBalance;

      await db.ledgerEntry.create({
        data: {
          walletId: clientWallet.id,
          orderId: order.id,
          entryType: "COMPENSATION_CREDIT",
          bucket: "AVAILABLE",
          direction: "CREDIT",
          amount: clientCompBig,
          balanceAfter: updatedClientAvailable,
          referenceCode: order.orderCode,
          note: `Đền bù trễ hạn/vi phạm (${compBps / 100}% cọc CTV) từ đơn #${order.orderCode}`,
        },
      });
    }

    if (platformIncidentBig > 0n) {
      await db.ledgerEntry.create({
        data: {
          walletId: null,
          orderId: order.id,
          entryType: "INCIDENT_FUND",
          bucket: "INCIDENT_FUND",
          direction: "CREDIT",
          amount: platformIncidentBig,
          balanceAfter: 0n,
          referenceCode: order.orderCode,
          note: `Quỹ bảo hiểm sự cố & điều phối lại đơn #${order.orderCode}`,
        },
      });
    }

    const slashedMentorId = order.mentorId;

    let refundedOrderAmount = 0;
    if (params.refundClientOrder) {
      const refundRes = await refundClientOrderEscrow(
        {
          orderId: order.id,
          reason:
            params.reason ??
            `Hoàn trả 100% tiền gốc đơn #${order.orderCode} sau khi xử lý phạt cọc Chuyên gia`,
        },
        db
      );
      refundedOrderAmount = refundRes.refundedAmount;
      updatedClientAvailable = BigInt(refundRes.availableBalance);
    }

    const reopenedReferenceBond = params.refundClientOrder
      ? 0n
      : calculateRequiredMentorBond(order.orderAmount, "TIER_2_VERIFIED");

    await db.order.update({
      where: { id: order.id },
      data: {
        mentorId: null,
        fulfilledInHouse: false,
        mentorBondAmount: reopenedReferenceBond,
        mentorBondLocked: false,
        status: params.refundClientOrder ? "CANCELLED_REFUNDED" : "PUBLISHED_OPEN",
        claimedAt: null,
        heartbeat50DueAt: null,
        heartbeat50DoneAt: null,
        heartbeat50Note: null,
        heartbeat80DueAt: null,
        heartbeat80DoneAt: null,
        heartbeat80Note: null,
        deliveredAt: null,
        deliveryNote: null,
      },
    });

    if (!params.refundClientOrder) {
      await db.chatRoom.updateMany({
        where: { orderId: order.id },
        data: {
          mentorAlias: "Chờ Chuyên gia nhận đơn",
        },
      });
    }

    await recalculateMentorReputation(slashedMentorId, db);

    return {
      orderCode: order.orderCode,
      bondSlashed: toSafeVndNumber(bondBig),
      clientCompensation: toSafeVndNumber(clientCompBig),
      platformIncidentFund: toSafeVndNumber(platformIncidentBig),
      refundedOrderAmount,
      clientAvailableBalance: toSafeVndNumber(updatedClientAvailable),
    };
  };

  return tx ? execute(tx) : prisma.$transaction(execute, DB_TX_OPTIONS);
}

export async function getPlatformLedgerSummary() {
  const [
    walletAgg,
    mentorWalletAgg,
    clientWalletAgg,
    platformFeeAgg,
    inHouseAgg,
    incidentAgg,
  ] = await Promise.all([
    prisma.wallet.aggregate({
      _sum: {
        lockedClientEscrow: true,
        lockedMentorBond: true,
      },
    }),
    prisma.wallet.aggregate({
      where: { user: { role: "MENTOR" } },
      _sum: {
        availableBalance: true,
      },
    }),
    prisma.wallet.aggregate({
      where: { user: { role: "CLIENT" } },
      _sum: {
        availableBalance: true,
      },
    }),
    prisma.ledgerEntry.aggregate({
      where: { entryType: "PLATFORM_FEE" },
      _sum: { amount: true },
    }),
    prisma.ledgerEntry.aggregate({
      where: { entryType: "IN_HOUSE_REVENUE" },
      _sum: { amount: true },
    }),
    prisma.ledgerEntry.aggregate({
      where: { entryType: "INCIDENT_FUND" },
      _sum: { amount: true },
    }),
  ]);

  const clientEscrowHolding = toSafeVndNumber(walletAgg._sum.lockedClientEscrow ?? 0n);
  const mentorBondHolding = toSafeVndNumber(walletAgg._sum.lockedMentorBond ?? 0n);
  const mentorPayableAvailable = toSafeVndNumber(
    mentorWalletAgg._sum.availableBalance ?? 0n
  );
  const clientAvailableBalance = toSafeVndNumber(
    clientWalletAgg._sum.availableBalance ?? 0n
  );
  const platformFeeRevenue = toSafeVndNumber(platformFeeAgg._sum.amount ?? 0n);
  const inHouseRevenue = toSafeVndNumber(inHouseAgg._sum.amount ?? 0n);
  const incidentFundRevenue = toSafeVndNumber(incidentAgg._sum.amount ?? 0n);

  return {
    clientEscrowHolding,
    mentorBondHolding,
    mentorPayableAvailable,
    clientAvailableBalance,
    platformFeeRevenue,
    inHouseRevenue,
    incidentFundRevenue,
    totalNetRevenue: platformFeeRevenue + inHouseRevenue + incidentFundRevenue,
  };
}
