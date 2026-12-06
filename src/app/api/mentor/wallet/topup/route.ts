import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { generatePaymentCode, toSafeVndNumber } from "@/lib/codes";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole(["MENTOR", "CLIENT", "ADMIN"]);
    const intents = await prisma.paymentIntent.findMany({
      where: { userId: user.id, purpose: "TOPUP_WALLET" },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return NextResponse.json({
      ok: true,
      intents: intents.map((i) => ({
        id: i.id,
        paymentCode: i.paymentCode,
        expectedAmount: toSafeVndNumber(i.expectedAmount),
        receivedAmount: toSafeVndNumber(i.receivedAmount),
        status: i.status,
        createdAt: i.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["MENTOR", "CLIENT", "ADMIN"]);
    const body = await request.json().catch(() => null);
    const amount = Number(body?.amount);

    if (
      !Number.isFinite(amount) ||
      !Number.isInteger(amount) ||
      !Number.isSafeInteger(amount) ||
      amount < 50_000 ||
      amount > 500_000_000
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Số tiền nạp ví phải là số nguyên từ 50.000đ đến 500.000.000đ.",
        },
        { status: 400 }
      );
    }

    const pendingCount = await prisma.paymentIntent.count({
      where: { userId: user.id, purpose: "TOPUP_WALLET", status: "PENDING" },
    });
    if (pendingCount >= 20) {
      return NextResponse.json(
        {
          ok: false,
          error: "Bạn có quá nhiều mã nạp ví đang chờ. Vui lòng dùng mã hiện có.",
        },
        { status: 429 }
      );
    }

    const paymentCode = generatePaymentCode("WALLET");
    const intent = await prisma.paymentIntent.create({
      data: {
        userId: user.id,
        paymentCode,
        purpose: "TOPUP_WALLET",
        expectedAmount: BigInt(amount),
        receivedAmount: 0n,
        status: "PENDING",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return NextResponse.json(
      {
        ok: true,
        intent: {
          id: intent.id,
          paymentCode: intent.paymentCode,
          expectedAmount: toSafeVndNumber(intent.expectedAmount),
          receivedAmount: toSafeVndNumber(intent.receivedAmount),
          status: intent.status,
          expiresAt: intent.expiresAt?.toISOString() ?? null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
