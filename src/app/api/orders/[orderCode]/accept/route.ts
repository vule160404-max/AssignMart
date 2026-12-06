import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { acceptDeliverable } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export const maxDuration = 30;

export async function POST(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const result = await acceptDeliverable({
      orderCode: orderCode.trim().toUpperCase(),
      clientId: user.id,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
