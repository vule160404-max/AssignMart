import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { fundOrderFromWallet } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const result = await fundOrderFromWallet({
      orderCode: orderCode.trim().toUpperCase(),
      clientId: user.id,
    });
    return NextResponse.json({ ok: true, order: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
