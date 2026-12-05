import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { buildDepositQrForTarget } from "@/modules/payments/pay-personal-client";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const user = await requireRole();
    const body = await request.json().catch(() => null);
    const rawAmount = Number(body?.amount);

    if (
      !Number.isFinite(rawAmount) ||
      !Number.isInteger(rawAmount) ||
      rawAmount < 10_000 ||
      rawAmount > 500_000_000
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Số tiền nạp ví phải là số nguyên từ 10.000đ đến 500.000.000đ.",
        },
        { status: 400 }
      );
    }

    const publicCodeNoDash = user.publicCode
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase();
    const addInfo = `NAPVI ${publicCodeNoDash}`;

    const qr = await buildDepositQrForTarget({
      amount: rawAmount,
      addInfo,
    });

    return NextResponse.json({
      ok: true,
      publicCode: user.publicCode,
      ...qr,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
