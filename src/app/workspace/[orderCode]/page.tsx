import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { getMaskedWorkspaceOrder } from "@/modules/orders/dto-mapper";
import { getOrderChatMessages } from "@/modules/chat/chat.service";
import { WorkspaceClient } from "@/components/portal/WorkspaceClient";
import { PageTransitionShell } from "@/components/portal/PageTransitionShell";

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
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  const order = await getMaskedWorkspaceOrder(cleanCode, {
    id: user.id,
    role: user.role,
  });

  if (!order) {
    return (
      <div className="site-shell flex min-h-screen flex-col">
        <Navbar initialUser={user} />
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12">
          <div className="w-full rounded-2xl border border-[#DCE5FA] bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-lg font-bold text-[#06162D]">
              Không thể mở phòng làm việc #{cleanCode}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Yêu cầu không tồn tại hoặc tài khoản {user.displayAlias} không phải người đặt yêu cầu / cố vấn phụ trách đơn này.
            </p>
            <div className="mt-5">
              <Link
                href="/marketplace"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2447E5] px-4 py-2.5 text-xs font-bold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Về Sảnh tìm bài
              </Link>
            </div>
          </div>
        </main>
        <Footer />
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
      : order.isViewerMentor
        ? "/mentor"
        : "/client";

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        <PageTransitionShell userId={user.id}>
          <WorkspaceClient
            initialOrder={order}
            initialThread={thread}
            backHref={backHref}
          />
        </PageTransitionShell>
      </main>
      <Footer />
    </div>
  );
}
