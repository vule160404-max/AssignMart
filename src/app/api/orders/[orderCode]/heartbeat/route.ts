import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { submitHeartbeatCheckin } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || (body.stage !== 50 && body.stage !== 80 && body.stage !== "50" && body.stage !== "80")) {
      return NextResponse.json(
        { ok: false, error: "Mốc tiến độ chỉ nhận giá trị 50 hoặc 80." },
        { status: 400 }
      );
    }

    const result = await submitHeartbeatCheckin({
      orderCode: orderCode.trim().toUpperCase(),
      actorId: user.id,
      stage: body.stage,
      note: typeof body.note === "string" ? body.note : "",
    });
    return NextResponse.json({ ok: true, heartbeat: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
