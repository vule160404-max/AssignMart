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
import { PlagiarismServiceError } from "@/modules/plagiarism/turnitin-sim.service";

export function apiErrorResponse(err: unknown) {
  if (err instanceof PlagiarismServiceError) {
    return NextResponse.json(
      {
        ok: false,
        code: err.code,
        error: err.message,
      },
      { status: err.statusCode }
    );
  }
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
  const rawMessage = err instanceof Error ? err.message : "";
  const isPrismaInternal =
    rawMessage.includes("Invalid `prisma.") ||
    rawMessage.includes("Transaction API error") ||
    rawMessage.includes("Transaction already closed") ||
    rawMessage.includes("PrismaClient");

  if (isPrismaInternal) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Hệ thống cơ sở dữ liệu đang bận xử lý giao dịch. Vui lòng thử bấm lại sau vài giây.",
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    { ok: false, error: "Đã xảy ra lỗi hệ thống nội bộ. Vui lòng thử lại sau." },
    { status: 500 }
  );
}
