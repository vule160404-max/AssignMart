import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import {
  AntiCheatBalanceError,
} from "@/modules/ledger/wallet.service";
import {
  EscrowInvariantError,
  InsufficientBalanceError,
} from "@/modules/ledger/escrow.service";
import {
  OrderAlreadyClaimedError,
  OrderDomainError,
} from "@/modules/orders/order.service";
import {
  ChatAccessError,
  ChatDlpBlockedError,
  ChatTemporarilyMutedError,
  ChatValidationError,
} from "@/modules/chat/chat.service";

export function apiErrorResponse(err: unknown) {
  if (err instanceof ChatDlpBlockedError) {
    return NextResponse.json(
      {
        ok: false,
        dlpBlocked: true,
        error: err.message,
        violations: err.violations,
        strikeNumber: err.strikeNumber,
        mutedUntil: err.mutedUntil,
        matchedSnippets: err.matchedSnippets,
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ChatTemporarilyMutedError) {
    return NextResponse.json(
      {
        ok: false,
        muted: true,
        error: err.message,
        mutedUntil: err.mutedUntil,
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof AntiCheatBalanceError) {
    return NextResponse.json(
      { ok: false, antiCheatBlocked: true, error: err.message },
      { status: err.statusCode }
    );
  }

  if (
    err instanceof AuthError ||
    err instanceof OrderAlreadyClaimedError ||
    err instanceof OrderDomainError ||
    err instanceof InsufficientBalanceError ||
    err instanceof EscrowInvariantError ||
    err instanceof ChatAccessError ||
    err instanceof ChatValidationError
  ) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: err.statusCode }
    );
  }

  console.error("[AssignMart API Error]", err);
  const message =
    process.env.NODE_ENV === "production"
      ? "Hệ thống đang gặp sự cố tạm thời, vui lòng thử lại sau."
      : err instanceof Error
        ? err.message
        : "Hệ thống đang gặp sự cố tạm thời, vui lòng thử lại sau.";
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}
