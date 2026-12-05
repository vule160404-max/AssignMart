import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  createWithdrawalRequest,
  getUserLedgerEntries,
  getUserWalletSummary,
  listUserWithdrawalRequests,
} from "@/modules/ledger/wallet.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole(["MENTOR", "CLIENT", "ADMIN"]);
    const [wallet, ledger, withdrawals] = await Promise.all([
      getUserWalletSummary(user.id),
      getUserLedgerEntries(user.id, 30),
      listUserWithdrawalRequests(user.id),
    ]);

    return NextResponse.json({
      ok: true,
      wallet,
      ledger,
      withdrawals,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["MENTOR", "CLIENT"]);
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { ok: false, error: "Thông tin lệnh rút tiền không hợp lệ." },
        { status: 400 }
      );
    }

    const req = await createWithdrawalRequest({
      userId: user.id,
      amount: Number(body.amount),
      bankCode: typeof body.bankCode === "string" ? body.bankCode : undefined,
      bankName: typeof body.bankName === "string" ? body.bankName : undefined,
      bankAccountNo: String(body.bankAccountNo || ""),
      bankAccountHolder: String(body.bankAccountHolder || ""),
    });

    return NextResponse.json({ ok: true, withdrawal: req }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
