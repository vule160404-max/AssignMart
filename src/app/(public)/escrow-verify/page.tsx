import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function EscrowVerifyRedirectPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/theo-doi-don");
  }
  redirect("/theo-doi-don");
}
