import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminCommandClient } from "@/components/portal/AdminCommandClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    if (!user) redirect("/login?redirect=/admin");
    return null;
  }

  return <AdminCommandClient />;
}
