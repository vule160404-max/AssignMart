import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { approveOrderForForum } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => ({}));

    const result = await approveOrderForForum({
      orderCode: orderCode.trim().toUpperCase(),
      adminId: admin.id,
      approvalNote:
        typeof body?.approvalNote === "string" ? body.approvalNote : undefined,
    });
    return NextResponse.json({ ok: true, order: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
