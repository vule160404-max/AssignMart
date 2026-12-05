import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { processWithdrawalRequest } from "@/modules/ledger/wallet.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { requestId } = await context.params;
    const body = await request.json().catch(() => null);

    if (!body || !["APPROVE", "REJECT"].includes(body.action)) {
      return NextResponse.json(
        { ok: false, error: "Hành động xử lý rút tiền phải là APPROVE hoặc REJECT." },
        { status: 400 }
      );
    }

    const result = await processWithdrawalRequest({
      requestId,
      adminId: admin.id,
      action: body.action,
      note: typeof body.note === "string" ? body.note.trim() : undefined,
    });

    return NextResponse.json({ ok: true, withdrawal: result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
