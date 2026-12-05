import { NextResponse } from "next/server";
import {
  requireRole,
  updateUserProfileAndBankSettings,
} from "@/lib/auth";
import {
  createWithdrawalRequest,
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

    const withdrawal = await createWithdrawalRequest({
      userId: user.id,
      amount: Number(body.amount),
      bankCode: typeof body.bankCode === "string" ? body.bankCode : undefined,
      bankName: typeof body.bankName === "string" ? body.bankName : undefined,
      bankAccountNo: String(body.bankAccountNo || ""),
      bankAccountHolder: String(body.bankAccountHolder || ""),
    });

    if (body.saveBankAsDefault) {
      await updateUserProfileAndBankSettings({
        userId: user.id,
        bankCode: withdrawal.bankCode || body.bankCode || body.bankName,
        bankAccountNo: withdrawal.bankAccountNo,
        bankAccountHolder: withdrawal.bankAccountHolder,
      }).catch(() => undefined);
    }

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
