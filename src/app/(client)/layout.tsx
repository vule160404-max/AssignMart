import { redirect } from "next/navigation";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { TelegramPromptModal } from "@/components/portal/TelegramPromptModal";
import { PageTransitionShell } from "@/components/portal/PageTransitionShell";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/client");
  }
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  return (
    <div className="site-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="flex-1">
        <TelegramPromptModal user={user} />
        <PageTransitionShell userId={user.id}>{children}</PageTransitionShell>
      </main>
      <Footer />
    </div>
  );
}
