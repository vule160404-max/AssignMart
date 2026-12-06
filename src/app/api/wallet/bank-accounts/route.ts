import { NextResponse } from "next/server";
import {
  addLockedBankAccount,
  MAX_LOCKED_BANK_ACCOUNTS,
  requireRole,
} from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole();
    return NextResponse.json({
      ok: true,
      hasWithdrawalPin: user.hasWithdrawalPin,
      bankAccounts: user.bankAccounts,
      maxAccounts: MAX_LOCKED_BANK_ACCOUNTS,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Thông tin tài khoản ngân hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await addLockedBankAccount({
      userId: session.id,
      bankCode: String(body.bankCode ?? ""),
      accountNumber: String(body.accountNumber ?? ""),
      accountHolder: String(body.accountHolder ?? ""),
      pin: String(body.pin ?? ""),
      confirmPin:
        typeof body.confirmPin === "string" ? body.confirmPin : undefined,
    });

    return NextResponse.json(
      {
        ok: true,
        bankAccount: result.bankAccount,
        bankAccounts: result.user.bankAccounts,
        hasWithdrawalPin: result.user.hasWithdrawalPin,
        user: result.user,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
