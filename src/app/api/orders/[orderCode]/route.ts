import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  getMaskedWorkspaceOrder,
  getPublicOrderByCode,
} from "@/modules/orders/dto-mapper";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode } = await context.params;
    const cleanCode = orderCode.trim().toUpperCase();
    const user = await getCurrentUser();

    if (user) {
      const workspaceOrder = await getMaskedWorkspaceOrder(cleanCode, {
        id: user.id,
        role: user.role,
      });

      if (workspaceOrder) {
        let paymentIntent: {
          paymentCode: string;
          expectedAmount: number;
          receivedAmount: number;
          remainingShortfall: number;
          status: string;
          expiresAt: string | null;
        } | null = null;

        if (workspaceOrder.isViewerClient || workspaceOrder.isViewerAdmin) {
          const [intent, ownerWallet] = await Promise.all([
            prisma.paymentIntent.findFirst({
              where: {
                orderId: workspaceOrder.id,
                purpose: "FUND_ORDER",
              },
              orderBy: { createdAt: "desc" },
            }),
            prisma.wallet.findUnique({
              where: { userId: user.id },
              select: { availableBalance: true },
            }),
          ]);
          const orderUnfunded = Math.max(
            0,
            workspaceOrder.orderAmount - workspaceOrder.escrowLockedAmount
          );
          const ownerAvailable = toSafeVndNumber(
            ownerWallet?.availableBalance ?? 0n
          );

          if (intent) {
            const expectedAmount = toSafeVndNumber(intent.expectedAmount);
            const receivedAmount = toSafeVndNumber(intent.receivedAmount);
            const coveredByWalletPartial = Math.min(
              ownerAvailable,
              receivedAmount
            );
            const remainingShortfall =
              workspaceOrder.status === "DRAFT_UNPAID"
                ? Math.max(0, orderUnfunded - coveredByWalletPartial)
                : 0;
            paymentIntent = {
              paymentCode: intent.paymentCode,
              expectedAmount,
              receivedAmount,
              remainingShortfall,
              status: intent.status,
              expiresAt: intent.expiresAt?.toISOString() ?? null,
            };
          }
        }

        return NextResponse.json({
          ok: true,
          mode: "workspace",
          order: workspaceOrder,
          paymentIntent,
          walletAvailableBalance: user.availableBalance,
        });
      }
    }

    const publicOrder = await getPublicOrderByCode(cleanCode, user);
    if (!publicOrder) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy đơn hàng hoặc bạn không có quyền xem." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "public",
      order: publicOrder,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
