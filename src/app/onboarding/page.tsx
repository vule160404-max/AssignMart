import { redirect } from "next/navigation";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { getCurrentUser } from "@/lib/auth";
import { OnboardingClient } from "@/components/portal/OnboardingClient";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/onboarding");
  }
  if (user.role === "ADMIN") {
    redirect("/admin");
  }
  if (user.onboardingCompleted && user.username && user.phone) {
    redirect(user.role === "MENTOR" ? "/mentor" : "/client");
  }

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        <OnboardingClient user={user} />
      </main>
      <Footer />
    </div>
  );
}
