import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { TelegramPromptModal } from "@/components/portal/TelegramPromptModal";
import { RoleSwitchButton } from "@/components/portal/RoleSwitchButton";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MentorPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/mentor");
  }

  const allowed = user.role === "MENTOR" || user.role === "ADMIN";

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        {allowed ? (
          <>
            <TelegramPromptModal user={user} />
            {children}
          </>
        ) : (
          <div className="wrap py-14">
          <div className="mx-auto max-w-xl rounded-[20px] border border-[#DCE5FA] bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-lg font-bold text-[#06162D]">
              Trang này chỉ dành cho Người nhận bài
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Bạn đang sử dụng tài khoản ở vai trò {user.displayAlias}. Hãy bấm
              nút bên dưới để chuyển sang vai trò{" "}
              <strong>Cộng tác viên nhận bài</strong> và nộp bằng cấp nhận đơn.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/marketplace"
                className="rounded-xl border border-[#DCE5FA] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Về Sảnh tìm bài
              </Link>
              <RoleSwitchButton
                targetRole="MENTOR"
                label="Đổi sang Cộng tác viên nhận bài"
              />
            </div>
          </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
