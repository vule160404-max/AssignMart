import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { submitOrderReview } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { ok: false, error: "Thiếu dữ liệu đánh giá." },
        { status: 400 }
      );
    }

    const result = await submitOrderReview({
      orderCode: orderCode.trim().toUpperCase(),
      reviewerId: user.id,
      stars: Number(body.stars),
      qualityScore:
        body.qualityScore !== undefined ? Number(body.qualityScore) : undefined,
      timelinessScore:
        body.timelinessScore !== undefined
          ? Number(body.timelinessScore)
          : undefined,
      publicComment:
        typeof body.publicComment === "string" ? body.publicComment : "",
    });
    return NextResponse.json({ ok: true, review: result }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
