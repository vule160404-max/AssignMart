import Link from "next/link";
import { redirect } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";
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
    <div className="site-shell flex min-h-screen flex-col bg-[#FAFBFD]">
      <MegaNavbar initialUser={user} />
      <main id="main-content" className="flex-1">
        {allowed ? (
          children
        ) : (
          <div className="wrap py-14">
          <div className="mx-auto max-w-xl rounded-[20px] border border-[#0B1528]/12 bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AmIcon name="shield-alert" cushion="none" size={24} />
            </div>
            <h1 className="mt-3 text-lg font-bold text-[#0B1528]">
              Trang này chỉ dành cho Người nhận bài
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Bạn đang đăng nhập với tài khoản {user.displayAlias}. Hãy bấm nút{" "}
              <strong>Đổi vai trò</strong> ở thanh trên cùng và chọn{" "}
              <strong>Người nhận bài uy tín</strong> để vào khu vực này.
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <Link
                href="/marketplace"
                className="am-btn-soft am-btn-sm"
              >
                Về Sảnh tìm bài
              </Link>
              <Link
                href="/client"
                className="am-btn-navy am-btn-sm"
              >
                Sang trang Khách gửi bài
              </Link>
            </div>
          </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
