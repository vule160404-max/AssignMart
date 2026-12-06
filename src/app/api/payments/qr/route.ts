import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { toSafeVndNumber } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { findBank } from "@/modules/payments/banks";
import {
  buildDepositQrForTarget,
  buildPayoutQrForWithdrawal,
} from "@/modules/payments/pay-personal-client";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để lấy mã VietQR." },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const mode = (searchParams.get("mode") || "deposit").trim().toLowerCase();

  if (mode === "payout") {
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        {
          ok: false,
          error: "Chỉ Ban Quản Trị (ADMIN) mới được tạo mã QR giải ngân.",
        },
        { status: 403 },
      );
    }

    const requestId = searchParams.get("requestId")?.trim();
    if (!requestId) {
      return NextResponse.json(
        { ok: false, error: "Thiếu tham số requestId." },
        { status: 400 },
      );
    }

    const withdrawal = await prisma.withdrawalRequest.findUnique({
      where: { id: requestId },
    });

    if (!withdrawal) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy yêu cầu rút tiền." },
        { status: 404 },
      );
    }

    const wExtended = withdrawal as typeof withdrawal & {
      bankCode?: string | null;
      bankBin?: string | null;
      withdrawalCode?: string | null;
    };

    const resolvedBank = findBank(wExtended.bankCode || withdrawal.bankName);
    const amount = toSafeVndNumber(withdrawal.amount);
    const addInfo = wExtended.withdrawalCode
      ? `UE RUT ${wExtended.withdrawalCode}`
      : `UE RUT ${withdrawal.id.slice(-8).toUpperCase()}`;

    try {
      const payoutQr = buildPayoutQrForWithdrawal({
        bankCode: wExtended.bankCode || resolvedBank?.code || withdrawal.bankName,
        bankBin: wExtended.bankBin || resolvedBank?.bin,
        bankName: resolvedBank?.shortName || withdrawal.bankName,
        accountNumber: withdrawal.bankAccountNoEncrypted,
        accountHolder: withdrawal.bankAccountHolder,
        amount,
        addInfo,
      });

      return NextResponse.json(
        {
          ok: true,
          mode: "payout",
          requestId: withdrawal.id,
          withdrawalCode: wExtended.withdrawalCode ?? null,
          status: withdrawal.status,
          ...payoutQr,
        },
        { status: 200 },
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể tạo VietQR giải ngân.";
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }
  }

  if (mode !== "deposit") {
    return NextResponse.json(
      { ok: false, error: "mode phải là 'deposit' hoặc 'payout'." },
      { status: 400 },
    );
  }

  const orderCodeParam = searchParams.get("orderCode")?.trim();
  const amountRaw = searchParams.get("amount");
  const parsedAmount =
    amountRaw !== null && amountRaw !== "" ? Number(amountRaw) : undefined;

  if (
    parsedAmount !== undefined &&
    (!Number.isFinite(parsedAmount) ||
      !Number.isSafeInteger(parsedAmount) ||
      parsedAmount < 0 ||
      parsedAmount > 500_000_000)
  ) {
    return NextResponse.json(
      { ok: false, error: "Số tiền amount phải nằm trong khoảng 0..500.000.000đ." },
      { status: 400 },
    );
  }

  if (orderCodeParam) {
    const order = await prisma.order.findUnique({
      where: { orderCode: orderCodeParam },
      include: {
        paymentIntents: {
          where: { purpose: "FUND_ORDER" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy đơn hàng." },
        { status: 404 },
      );
    }

    if (order.clientId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { ok: false, error: "Bạn không có quyền truy cập mã QR của đơn này." },
        { status: 403 },
      );
    }

    const orderUnfunded = Math.max(
      0,
      toSafeVndNumber(order.orderAmount) -
        toSafeVndNumber(order.escrowLockedAmount),
    );
    const latestIntent = order.paymentIntents[0];
    const received = latestIntent
      ? toSafeVndNumber(latestIntent.receivedAmount)
      : 0;
    const effectiveShortfall =
      order.status === "DRAFT_UNPAID"
        ? Math.max(0, orderUnfunded - Math.min(user.availableBalance, received))
        : 0;

    const qrAmount =
      parsedAmount && parsedAmount > 0
        ? Math.round(parsedAmount)
        : effectiveShortfall > 0
          ? effectiveShortfall
          : toSafeVndNumber(order.orderAmount);

    const addInfo = `UE ${order.orderCode}`;
    const depositQr = await buildDepositQrForTarget({
      amount: qrAmount,
      addInfo,
    });

    return NextResponse.json(
      {
        ok: true,
        mode: "deposit",
        orderCode: order.orderCode,
        paymentCode: order.paymentCode,
        remainingShortfall: effectiveShortfall,
        ...depositQr,
      },
      { status: 200 },
    );
  }

  // Wallet top-up QR
  const compactPublicCode = user.publicCode
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  const addInfo = `NAPVI ${compactPublicCode}`;
  const depositQr = await buildDepositQrForTarget({
    amount: parsedAmount && parsedAmount > 0 ? Math.round(parsedAmount) : undefined,
    addInfo,
  });

  return NextResponse.json(
    {
      ok: true,
      mode: "deposit",
      publicCode: user.publicCode,
      ...depositQr,
    },
    { status: 200 },
  );
}
