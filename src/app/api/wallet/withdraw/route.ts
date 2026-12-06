import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  createPinnedWithdrawalRequest,
  getUserLedgerEntries,
  getUserWalletSummary,
  listUserWithdrawalRequests,
} from "@/modules/ledger/wallet.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole();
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
      bankAccounts: user.bankAccounts,
      hasWithdrawalPin: user.hasWithdrawalPin,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Thông tin yêu cầu rút tiền không hợp lệ." },
        { status: 400 }
      );
    }

    const withdrawal = await createPinnedWithdrawalRequest({
      userId: user.id,
      amount: Number(body.amount),
      pin: typeof body.pin === "string" ? body.pin : "",
      bankAccountId:
        typeof body.bankAccountId === "string" ? body.bankAccountId : undefined,
    });

    const wallet = await getUserWalletSummary(user.id);

    return NextResponse.json(
      {
        ok: true,
        withdrawal,
        wallet,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
