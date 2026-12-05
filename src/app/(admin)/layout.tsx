import Link from "next/link";
import { redirect } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const allowed = user.role === "ADMIN";

  return (
    <div className="site-shell flex min-h-screen flex-col bg-[#FAFBFD]">
      <MegaNavbar initialUser={user} />
      <main id="main-content" className="flex-1">
        {allowed ? (
          children
        ) : (
          <div className="wrap py-14">
          <div className="mx-auto max-w-lg rounded-[20px] border border-[#0B1528]/12 bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AmIcon name="shield-alert" cushion="none" size={24} />
            </div>
            <h1 className="mt-4 text-lg font-bold tracking-tight text-[#0B1528]">
              Trang này chỉ dành cho Quản trị viên sàn
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Tài khoản hiện tại của bạn ({user.displayAlias}) chưa có quyền quản trị.
              Hãy chọn <strong>Quản trị viên (#M-001)</strong> trên thanh chuyển tài khoản
              nhanh ở góc trên để vào bảng điều khiển.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/marketplace"
                className="am-btn-soft am-btn-sm"
              >
                Về Sảnh tìm bài
              </Link>
              <Link
                href="/login?redirect=/admin"
                className="am-btn-navy am-btn-sm"
              >
                Đăng nhập tài khoản khác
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
