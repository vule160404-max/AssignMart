import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { boostOrderBudget } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);
    const additionalAmount = Number(body?.additionalAmount);

    if (!Number.isFinite(additionalAmount) || additionalAmount <= 0) {
      return NextResponse.json(
        { ok: false, error: "Số tiền tăng ngân sách không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await boostOrderBudget({
      orderCode: orderCode.trim().toUpperCase(),
      clientId: user.id,
      additionalAmount,
    });
    return NextResponse.json({ ok: true, order: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
