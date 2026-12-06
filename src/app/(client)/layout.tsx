import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { TelegramPromptModal } from "@/components/portal/TelegramPromptModal";
import { PageTransitionShell } from "@/components/portal/PageTransitionShell";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/client");
  }

  const allowed = user.role === "CLIENT" || user.role === "ADMIN";

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        {allowed ? (
          <>
            <TelegramPromptModal user={user} />
            <PageTransitionShell userId={user.id}>{children}</PageTransitionShell>
          </>
        ) : (
          <div className="wrap py-14">
            <div className="mx-auto max-w-xl rounded-[20px] border border-[#DCE5FA] bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h1 className="mt-3 text-lg font-bold text-[#06162D]">
                Khu vực này dành riêng cho Khách hàng đặt bài
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Tài khoản {user.displayAlias} của bạn đã được khóa cố định ở vai
                trò <strong>Cộng tác viên / Cố vấn học tập</strong> và không thể
                chuyển đổi vai trò.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/mentor"
                  className="v4-btn-solid v4-btn-sm"
                >
                  Về bàn làm việc Cộng tác viên
                </Link>
                <Link
                  href="/theo-doi-don"
                  className="v4-btn-outline v4-btn-sm"
                >
                  Theo dõi đơn hàng
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
