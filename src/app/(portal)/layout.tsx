import { redirect } from "next/navigation";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { TelegramPromptModal } from "@/components/portal/TelegramPromptModal";
import { PageTransitionShell } from "@/components/portal/PageTransitionShell";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function UnifiedPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    // Allow child page/sub-layout to execute its exact `/login?redirect=<path>` redirect
    return <>{children}</>;
  }
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex flex-1 flex-col">
        <TelegramPromptModal user={user} />
        <PageTransitionShell userId={user.id}>{children}</PageTransitionShell>
      </main>
      <Footer />
    </div>
  );
}
