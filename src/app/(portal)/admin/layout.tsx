import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminSubLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/admin");
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="wrap flex flex-1 items-center justify-center py-14">
        <div className="mx-auto max-w-lg rounded-[20px] border border-[#DCE5FA] bg-white p-8 text-center shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight text-[#06162D]">
            Trang này chỉ dành cho Quản trị viên sàn
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Khu vực này chỉ dành riêng cho tài khoản Quản trị viên hệ thống. Tài
            khoản hiện tại của bạn ({user.displayAlias}) không có quyền truy cập
            bảng điều khiển quản trị.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/client"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Về Đơn của tôi
            </Link>
            <Link
              href="/login?redirect=/admin"
              className="inline-flex items-center justify-center rounded-lg border border-[#2447E5] bg-[#2447E5] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_3px_0_#1532B5] transition-colors hover:-translate-y-px hover:bg-[#1D3ED4] active:translate-y-px"
            >
              Đăng nhập tài khoản khác
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
