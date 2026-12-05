import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatVnd, toSafeVndNumber } from "@/lib/codes";
import {
  depositToWalletFromWebhook,
  ensureWallet,
  lockClientOrderEscrow,
} from "@/modules/ledger/escrow.service";
import { OrderDomainError } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json().catch(() => null);
    if (
      !body ||
      typeof body.transactionId !== "string" ||
      !body.transactionId.trim() ||
      typeof body.orderCode !== "string" ||
      !body.orderCode.trim()
    ) {
      throw new OrderDomainError(
        "Vui lòng chọn giao dịch và nhập mã đơn hàng cần gán.",
        400
      );
    }

    const cleanTxId = body.transactionId.trim();
    const cleanOrderCode = body.orderCode.trim().replace(/^#/, "").toUpperCase();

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

      const order = await tx.order.findUnique({
        where: { orderCode: cleanOrderCode },
      });
      if (!order) {
        throw new OrderDomainError(
          `Không tìm thấy đơn hàng ${cleanOrderCode}.`,
          404
        );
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
        transactionId: paymentTx.id,
        orderCode: order.orderCode,
        orderStatus: "FUNDED_PENDING_APPROVAL",
        matchStatus,
        creditedAmount: toSafeVndNumber(paymentTx.amount),
        lockedAmount,
        remainingShortfall: 0,
      };
    });

    return NextResponse.json({ ok: true, matched: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
