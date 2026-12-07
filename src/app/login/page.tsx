import { redirect } from "next/navigation";
import { Navbar } from "@/components/forum/Navbar";
import { Footer } from "@/components/forum/Footer";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { LoginForm } from "@/components/portal/LoginForm";

export const dynamic = "force-dynamic";

function resolveInitialRole(raw: string | undefined): "CLIENT" | "MENTOR" {
  if (raw === "nguoi-lam" || raw === "mentor") return "MENTOR";
  return "CLIENT";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    redirect?: string;
    "vai-tro"?: string;
    "muc-gia"?: string;
    google_setup?: string;
    google_error?: string;
  }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const safeParamRedirect =
    typeof params.redirect === "string" &&
    /^\/(?!\/|\\)/.test(params.redirect)
      ? params.redirect
      : undefined;
  if (user) {
    if (!isUserOnboardingComplete(user)) {
      redirect("/onboarding");
    }
    redirect(safeParamRedirect || (user.role === "ADMIN" ? "/admin" : "/client"));
  }
  const initialRole = resolveInitialRole(params["vai-tro"]);
  const computedRedirect =
    safeParamRedirect ||
    (params["muc-gia"]
      ? `/client/orders/new?muc-gia=${encodeURIComponent(params["muc-gia"])}`
      : undefined);

  return (
    <div className="site-shell auth-page-shell flex min-h-screen flex-col">
      <Navbar initialUser={user} />
      <main id="main-content" className="auth-main flex-1">
        <div className="wrap">
          <LoginForm
            redirectTo={computedRedirect}
            initialRole={initialRole}
            googleSetupNotice={params.google_setup === "1"}
            googleError={params.google_error}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
