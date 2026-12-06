import { NextResponse } from "next/server";
import { getCurrentUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  getMaskedWorkspaceOrder,
  getPublicOrderByCode,
} from "@/modules/orders/dto-mapper";
import { updateOpenOrderByClient } from "@/modules/orders/order.service";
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu cập nhật đề bài không hợp lệ." },
        { status: 400 }
      );
    }

    const updated = await updateOpenOrderByClient({
      orderCode: orderCode.trim().toUpperCase(),
      clientId: user.id,
      title: typeof body.title === "string" ? body.title : undefined,
      publicSummary:
        typeof body.publicSummary === "string" ? body.publicSummary : undefined,
      privateInstructions:
        typeof body.privateInstructions === "string"
          ? body.privateInstructions
          : undefined,
      academicLevel:
        typeof body.academicLevel === "string" ? body.academicLevel : undefined,
      deadlineAt:
        typeof body.deadlineAt === "string" ? body.deadlineAt : undefined,
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
