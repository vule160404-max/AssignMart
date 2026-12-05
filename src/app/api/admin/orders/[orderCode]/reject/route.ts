import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { rejectOrderAndRefund } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => ({}));

    const result = await rejectOrderAndRefund({
      orderCode: orderCode.trim().toUpperCase(),
      adminId: admin.id,
      reason:
        typeof body?.reason === "string" && body.reason.trim()
          ? body.reason
          : "Nội dung hoặc ngân sách chưa đạt quy chuẩn kiểm duyệt.",
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
