import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { assignOrderToMentorByAdmin } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export const maxDuration = 30;

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);

    if (!body || typeof body.mentorUserId !== "string" || !body.mentorUserId.trim()) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng chọn Cố vấn hướng dẫn hợp lệ." },
        { status: 400 }
      );
    }

    const result = await assignOrderToMentorByAdmin({
      orderCode: orderCode.trim().toUpperCase(),
      mentorUserId: body.mentorUserId.trim(),
      adminUserId: admin.id,
      note: typeof body.note === "string" ? body.note.trim() : undefined,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
