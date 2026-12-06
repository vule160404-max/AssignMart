import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { claimOrderAsMentor } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export const maxDuration = 30;

export async function POST(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const result = await claimOrderAsMentor({
      orderCode: orderCode.trim().toUpperCase(),
      mentorId: user.id,
    });
    return NextResponse.json({ ok: true, claim: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
