import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { cancelOpenOrderByClient } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => ({}));

    const result = await cancelOpenOrderByClient({
      orderCode: orderCode.trim().toUpperCase(),
      clientId: user.id,
      reason: typeof body?.reason === "string" ? body.reason : undefined,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
