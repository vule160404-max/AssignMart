import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { OrderPayClient } from "@/components/portal/OrderPayClient";

export const dynamic = "force-dynamic";

export default async function ClientOrderPayPage({
  params,
}: {
  params: Promise<{ orderCode: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "CLIENT" && user.role !== "ADMIN") return null;

  const { orderCode } = await params;
  const cleanCode = orderCode.trim().toUpperCase();

  const order = await prisma.order.findUnique({
    where: { orderCode: cleanCode },
  });

  if (!order) {
    notFound();
  }

  if (order.clientId !== user.id && user.role !== "ADMIN") {
    redirect("/client");
  }

  const orderAmount = toSafeVndNumber(order.orderAmount);
  const escrowLockedAmount = toSafeVndNumber(order.escrowLockedAmount);
  const orderUnfunded = Math.max(0, orderAmount - escrowLockedAmount);

  const latestIntent = await prisma.paymentIntent.findFirst({
    where: { orderId: order.id, purpose: "FUND_ORDER" },
    orderBy: { createdAt: "desc" },
  });
  const receivedAmount = toSafeVndNumber(latestIntent?.receivedAmount ?? 0n);
  const coveredByWalletPartial = Math.min(user.availableBalance, receivedAmount);
  const remainingShortfall =
    order.status === "DRAFT_UNPAID"
      ? Math.max(0, orderUnfunded - coveredByWalletPartial)
      : 0;

  return (
    <OrderPayClient
      initial={{
        orderCode: order.orderCode,
        paymentCode: order.paymentCode,
        title: order.title,
        status: order.status,
        orderAmount,
        escrowLockedAmount,
        receivedAmount,
        remainingShortfall,
        walletAvailableBalance: user.availableBalance,
      }}
    />
  );
}
