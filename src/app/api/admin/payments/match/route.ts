import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import { formatVnd, toSafeVndNumber } from "@/lib/codes";
import {
  depositToWalletFromWebhook,
  ensureWallet,
  lockClientOrderEscrow,
} from "@/modules/ledger/escrow.service";
import { recordUserActivity } from "@/modules/activity/activity.service";
import { sendWalletDepositCreditedTelegram } from "@/modules/notifications/telegram.service";
import { OrderDomainError } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json().catch(() => null);
    if (
      !body ||
      typeof body.transactionId !== "string" ||
      !body.transactionId.trim()
    ) {
      throw new OrderDomainError(
        "Vui lòng chọn giao dịch ngân hàng cần xử lý.",
        400
      );
    }

    const cleanTxId = body.transactionId.trim();
    const action =
      typeof body.action === "string" ? body.action.trim().toUpperCase() : "MATCH";

    // Option 1: Mark noise / outgoing / non-AssignMart row as IGNORED
    if (action === "IGNORE") {
      const updated = await prisma.paymentTransaction.updateMany({
        where: { id: cleanTxId, matchStatus: "UNMATCHED" },
        data: {
          matchStatus: "IGNORED",
          matchedByAdminId: admin.id,
        },
      });
      if (updated.count === 0) {
        const existing = await prisma.paymentTransaction.findUnique({
          where: { id: cleanTxId },
        });
        if (!existing) {
          throw new OrderDomainError("Không tìm thấy giao dịch ngân hàng.", 404);
        }
        throw new OrderDomainError("Giao dịch này đã được xử lý trước đó.", 409);
      }

      return NextResponse.json({
        ok: true,
        ignored: true,
        transactionId: cleanTxId,
      });
    }

    const rawTarget =
      typeof body.targetCode === "string" && body.targetCode.trim()
        ? body.targetCode.trim()
        : typeof body.orderCode === "string"
          ? body.orderCode.trim()
          : "";

    if (!rawTarget) {
      throw new OrderDomainError(
        "Vui lòng nhập mã đơn hàng (VD: UE-...) hoặc mã/email/@username thành viên cần cộng ví.",
        400
      );
    }

    const cleanUpper = rawTarget.replace(/^#/, "").toUpperCase();
    const cleanCompactCode = cleanUpper.replace(/[^A-Z0-9]/g, "");
    const cleanHandle = rawTarget.replace(/^@/, "").trim().toLowerCase();

    const result = await prisma.$transaction(async (tx) => {
      const paymentTx = await tx.paymentTransaction.findUnique({
        where: { id: cleanTxId },
      });
      if (!paymentTx) {
        throw new OrderDomainError("Không tìm thấy giao dịch ngân hàng.", 404);
      }
      if (paymentTx.matchStatus !== "UNMATCHED") {
        throw new OrderDomainError("Giao dịch này đã được đối soát trước đó.", 409);
      }

      // First try matching an Order by orderCode
      const order = await tx.order.findUnique({
        where: { orderCode: cleanUpper },
      });

      if (!order) {
        // Fallback: match directly to a Member's Wallet (by #K-xxxx / #M-xxx, @username, or email)
        let targetUser = await tx.user.findFirst({
          where: {
            OR: [
              { publicCode: cleanUpper },
              { publicCode: `#${cleanUpper}` },
              { username: cleanHandle },
              { email: cleanHandle },
            ],
          },
          select: { id: true, publicCode: true, email: true, username: true },
        });

        // Case-insensitive & compact publicCode fallback (works identically on SQLite & Postgres)
        if (!targetUser) {
          const allUsers = await tx.user.findMany({
            select: { id: true, publicCode: true, email: true, username: true },
          });
          targetUser =
            allUsers.find((u) => {
              const normCode = u.publicCode
                .replace(/[^A-Za-z0-9]/g, "")
                .toUpperCase();
              return (
                normCode === cleanCompactCode ||
                u.email.toLowerCase() === cleanHandle ||
                (u.username ? u.username.toLowerCase() === cleanHandle : false)
              );
            }) ?? null;
        }

        if (!targetUser) {
          throw new OrderDomainError(
            `Không tìm thấy đơn hàng hoặc thành viên khớp với "${rawTarget}".`,
            404
          );
        }

        const claimed = await tx.paymentTransaction.updateMany({
          where: { id: paymentTx.id, matchStatus: "UNMATCHED" },
          data: {
            extractedCode: targetUser.publicCode,
            matchStatus: "MATCHED",
            matchedByAdminId: admin.id,
          },
        });
        if (claimed.count === 0) {
          throw new OrderDomainError(
            "Giao dịch này đã được đối soát trước đó.",
            409
          );
        }

        const deposit = await depositToWalletFromWebhook(
          {
            userId: targetUser.id,
            amount: paymentTx.amount,
            referenceCode: paymentTx.externalTxId,
            note: `Admin khớp thủ công giao dịch nạp ví (${paymentTx.externalTxId}) cho #${targetUser.publicCode}`,
          },
          tx
        );

        return {
          mode: "WALLET_TOPUP" as const,
          transactionId: paymentTx.id,
          externalTxId: paymentTx.externalTxId,
          userId: targetUser.id,
          publicCode: targetUser.publicCode,
          email: targetUser.email,
          username: targetUser.username,
          matchStatus: "MATCHED" as const,
          creditedAmount: deposit.creditedAmount,
          availableBalance: deposit.availableBalance,
          lockedAmount: 0,
          remainingShortfall: 0,
        };
      }

      if (order.status !== "DRAFT_UNPAID") {
        throw new OrderDomainError(
          `Đơn hàng #${order.orderCode} đang ở trạng thái ${order.status}, chỉ có thể gán giao dịch vào đơn DRAFT_UNPAID.`,
          409
        );
      }

      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: paymentTx.id, matchStatus: "UNMATCHED" },
        data: {
          orderId: order.id,
          extractedCode: order.paymentCode,
          matchedByAdminId: admin.id,
        },
      });
      if (claimed.count === 0) {
        throw new OrderDomainError("Giao dịch này đã được đối soát trước đó.", 409);
      }

      await depositToWalletFromWebhook(
        {
          userId: order.clientId,
          amount: paymentTx.amount,
          referenceCode: paymentTx.externalTxId,
          orderId: order.id,
          note: `Admin khớp thủ công giao dịch lệch mã (${paymentTx.externalTxId}) vào đơn #${order.orderCode}`,
        },
        tx
      );

      const wallet = await ensureWallet(tx, order.clientId);
      const orderNeeded =
        order.orderAmount > order.escrowLockedAmount
          ? order.orderAmount - order.escrowLockedAmount
          : 0n;

      const intent = await tx.paymentIntent.findFirst({
        where: {
          orderId: order.id,
          purpose: "FUND_ORDER",
          status: { in: ["PENDING", "PARTIAL"] },
        },
        orderBy: { createdAt: "desc" },
      });

      // Underpayment: keep funds safely in availableBalance without premature partial escrow lock
      if (orderNeeded > 0n && wallet.availableBalance < orderNeeded) {
        const shortfall = orderNeeded - wallet.availableBalance;
        if (intent) {
          await tx.paymentIntent.update({
            where: { id: intent.id },
            data: {
              receivedAmount: { increment: paymentTx.amount },
              status: "PARTIAL",
            },
          });
        }
        await tx.paymentTransaction.update({
          where: { id: paymentTx.id },
          data: { matchStatus: "UNDERPAID" },
        });

        return {
          mode: "ORDER_MATCH" as const,
          transactionId: paymentTx.id,
          orderCode: order.orderCode,
          orderStatus: order.status,
          matchStatus: "UNDERPAID" as const,
          creditedAmount: toSafeVndNumber(paymentTx.amount),
          lockedAmount: 0,
          remainingShortfall: toSafeVndNumber(shortfall),
        };
      }

      let lockedAmount = 0;
      if (orderNeeded > 0n) {
        await lockClientOrderEscrow(
          {
            clientId: order.clientId,
            orderId: order.id,
            amount: orderNeeded,
            referenceCode: order.paymentCode,
            note: `Khóa cọc 100% từ giao dịch Admin khớp thủ công #${order.orderCode}`,
          },
          tx
        );
        lockedAmount = toSafeVndNumber(orderNeeded);
      }

      await tx.order.update({
        where: { id: order.id },
        data: { status: "FUNDED_PENDING_APPROVAL" },
      });

      if (intent) {
        await tx.paymentIntent.update({
          where: { id: intent.id },
          data: {
            receivedAmount: { increment: paymentTx.amount },
            status: "COMPLETED",
          },
        });
      }

      await tx.publicActivityEvent.create({
        data: {
          eventType: "ORDER_FUNDED",
          orderCode: order.orderCode,
          amountVnd: order.orderAmount,
          maskedMessage: `Đơn #${order.orderCode} đã xác nhận ký quỹ 100% (${formatVnd(order.orderAmount)})`,
        },
      });

      const matchStatus = paymentTx.amount > orderNeeded ? "OVERPAID" : "MATCHED";
      await tx.paymentTransaction.update({
        where: { id: paymentTx.id },
        data: { matchStatus },
      });

      return {
        mode: "ORDER_MATCH" as const,
        transactionId: paymentTx.id,
        orderCode: order.orderCode,
        orderStatus: "FUNDED_PENDING_APPROVAL",
        matchStatus,
        creditedAmount: toSafeVndNumber(paymentTx.amount),
        lockedAmount,
        remainingShortfall: 0,
      };
    }, DB_TX_OPTIONS);

    if (result.mode === "WALLET_TOPUP") {
      await Promise.all([
        recordUserActivity({
          userId: result.userId,
          actionType: "WALLET_DEPOSIT",
          title: `Nạp tiền vào ví +${result.creditedAmount.toLocaleString("vi-VN")}đ`,
          detail: `Admin khớp thủ công giao dịch ngân hàng (${result.externalTxId}) vào ví #${result.publicCode}`,
          amountVnd: result.creditedAmount,
        }).catch(() => undefined),
        sendWalletDepositCreditedTelegram({
          userId: result.userId,
          amount: result.creditedAmount,
          availableBalance: result.availableBalance,
          referenceCode: result.externalTxId,
        }).catch(() => undefined),
      ]);
    }

    return NextResponse.json({ ok: true, matched: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
