import { redirect } from "next/navigation";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { OnboardingClient } from "@/components/portal/OnboardingClient";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) {
    redirect("/login?redirect=/onboarding");
  }
  if (user.role === "ADMIN") {
    redirect("/admin");
  }
  if (isUserOnboardingComplete(user) && params.step !== "telegram") {
    redirect("/client");
  }

  return (
    <OnboardingClient
      user={user}
      initialStep={
        isUserOnboardingComplete(user) && params.step === "telegram"
          ? "telegram"
          : "identity"
      }
    />
  );
}
