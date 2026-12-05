import { NextResponse } from "next/server";
import {
  requireRole,
  updateUserProfileAndBankSettings,
} from "@/lib/auth";
import {
  getUserWalletSummary,
  listUserWithdrawalRequests,
} from "@/modules/ledger/wallet.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole();
    const [wallet, withdrawals] = await Promise.all([
      getUserWalletSummary(user.id),
      listUserWithdrawalRequests(user.id),
    ]);

    return NextResponse.json({
      ok: true,
      user,
      wallet,
      withdrawals,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu cập nhật cài đặt không hợp lệ." },
        { status: 400 }
      );
    }

    const updated = await updateUserProfileAndBankSettings({
      userId: session.id,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      notifyEmail:
        typeof body.notifyEmail === "boolean" ? body.notifyEmail : undefined,
      notifyTelegram:
        typeof body.notifyTelegram === "boolean"
          ? body.notifyTelegram
          : undefined,
      disconnectTelegram: body.disconnectTelegram === true,
      username: typeof body.username === "string" ? body.username : undefined,
      bankCode: typeof body.bankCode === "string" ? body.bankCode : undefined,
      bankAccountNo:
        typeof body.bankAccountNo === "string" ? body.bankAccountNo : undefined,
      bankAccountHolder:
        typeof body.bankAccountHolder === "string"
          ? body.bankAccountHolder
          : undefined,
    });

    return NextResponse.json({
      ok: true,
      user: updated,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
