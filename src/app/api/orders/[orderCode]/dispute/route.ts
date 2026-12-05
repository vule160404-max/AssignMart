import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { openDispute } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);
    const result = await openDispute({
      orderCode: orderCode.trim().toUpperCase(),
      openedById: user.id,
      reason: typeof body?.reason === "string" ? body.reason : "",
    });
    return NextResponse.json({ ok: true, dispute: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
