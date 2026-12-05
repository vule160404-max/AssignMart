import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { slashMentorBond } from "@/modules/ledger/escrow.service";
import { resolveDisputeByAdmin } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ disputeId: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { disputeId } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { ok: false, error: "Thiếu dữ liệu xử lý tranh chấp." },
        { status: 400 }
      );
    }

    // Direct mentor bond slash for overdue/ghosted orders
    if (body.action === "SLASH_BOND" || disputeId === "slash-order") {
      if (typeof body.orderId !== "string" || !body.orderId) {
        return NextResponse.json(
          { ok: false, error: "Thiếu orderId để thực hiện cắt cọc trách nhiệm." },
          { status: 400 }
        );
      }

      const slashResult = await slashMentorBond({
        orderId: body.orderId,
        clientCompensationBps:
          typeof body.clientCompensationBps === "number"
            ? body.clientCompensationBps
            : 5000,
        refundClientOrder: body.refundClientOrder !== false,
        reason:
          typeof body.reason === "string" && body.reason.trim()
            ? body.reason.trim()
            : "Tịch thu cọc trách nhiệm 50/50 do trễ hạn Heartbeat / bùng đơn",
      });

      return NextResponse.json({ ok: true, slashResult });
    }

    if (!["REFUND_CLIENT", "PAY_MENTOR", "SPLIT"].includes(body.resolution)) {
      return NextResponse.json(
        { ok: false, error: "Phương án phán quyết không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await resolveDisputeByAdmin({
      disputeId,
      adminId: admin.id,
      resolution: body.resolution,
      slashBond: Boolean(body.slashBond),
      clientRefundAmount:
        body.clientRefundAmount !== undefined
          ? Number(body.clientRefundAmount)
          : undefined,
      resolutionNote:
        typeof body.resolutionNote === "string" ? body.resolutionNote : "",
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
