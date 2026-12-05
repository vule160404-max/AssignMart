import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { getCurrentUser } from "@/lib/auth";
import { BRAND_CONFIG } from "@/config/brand";
import { prisma } from "@/lib/db";
import { autoAcceptExpiredDeliverables } from "@/modules/orders/order.service";
import { getMaskedWorkspaceOrder } from "@/modules/orders/dto-mapper";
import { getOrderChatMessages } from "@/modules/chat/chat.service";
import { WorkspaceClient } from "@/components/portal/WorkspaceClient";

export const dynamic = "force-dynamic";

export default async function OrderWorkspacePage({
  params,
}: {
  params: Promise<{ orderCode: string }>;
}) {
  const { orderCode } = await params;
  const cleanCode = orderCode.trim().toUpperCase();
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?redirect=/workspace/${cleanCode}`);
  }

  try {
    const maybeExpired = await prisma.order.findUnique({
      where: { orderCode: cleanCode },
      select: { status: true, deliveredAt: true },
    });
    if (
      maybeExpired?.status === "DELIVERED_AWAITING_CLIENT" &&
      maybeExpired.deliveredAt &&
      Date.now() - maybeExpired.deliveredAt.getTime() >
        BRAND_CONFIG.autoAcceptHours * 60 * 60 * 1000
    ) {
      await autoAcceptExpiredDeliverables();
    }
  } catch {
    // Non-blocking lazy settlement fallback
  }

  const order = await getMaskedWorkspaceOrder(cleanCode, {
    id: user.id,
    role: user.role,
  });

  if (!order) {
    return (
      <div className="site-shell flex min-h-screen flex-col bg-[#FAFBFD]">
        <MegaNavbar initialUser={user} />
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12">
          <div className="w-full rounded-2xl border border-[#0B1528]/12 bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AmIcon name="shield-alert" cushion="none" size={24} />
            </div>
            <h1 className="mt-3 text-lg font-bold text-[#0B1528]">
              Không thể mở phòng làm việc #{cleanCode}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Bài đăng không tồn tại hoặc tài khoản {user.displayAlias} không phải người gửi bài / người nhận làm bài này.
            </p>
            <div className="mt-5 flex justify-center">
              <Link
                href="/marketplace"
                className="am-btn-navy am-btn-sm"
              >
                <AmIcon name="arrow-left" cushion="none" size={14} /> Về Sảnh tìm bài
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (order.status === "DRAFT_UNPAID") {
    redirect(`/client/orders/${order.orderCode}/pay`);
  }

  const thread = await getOrderChatMessages({
    orderCode: order.orderCode,
    requesterId: user.id,
  });

  if (!thread) {
    notFound();
  }

  const backHref =
    user.role === "ADMIN"
      ? "/admin"
      : user.role === "MENTOR"
        ? "/mentor"
        : "/client";

  return (
    <div className="site-shell flex min-h-screen flex-col bg-[#FAFBFD]">
      <MegaNavbar initialUser={user} />
      <main id="main-content" className="flex-1">
        <WorkspaceClient
          initialOrder={order}
          initialThread={thread}
          backHref={backHref}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
