import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { claimOrderInHouseByAdmin } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export const maxDuration = 30;

export async function POST(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { orderCode } = await context.params;

    const result = await claimOrderInHouseByAdmin({
      orderCode: orderCode.trim().toUpperCase(),
      adminId: admin.id,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
