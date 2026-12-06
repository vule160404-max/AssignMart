import { redirect } from "next/navigation";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";

export const dynamic = "force-dynamic";

function resolveSafeModalTab(raw: string | undefined): string {
  if (raw === "profile" || raw === "preferences" || raw === "topup" || raw === "withdraw") {
    return raw;
  }
  return "withdraw";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) {
    redirect("/login?redirect=/settings");
  }
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  const modalTab = resolveSafeModalTab(params.tab);
  const homePath = user.role === "ADMIN" ? "/admin" : "/client";
  redirect(`${homePath}?open_settings=${modalTab}`);
}
