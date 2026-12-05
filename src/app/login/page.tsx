import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { getCurrentUser } from "@/lib/auth";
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
    "ma-don"?: string;
    google_setup?: string;
    google_error?: string;
  }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const initialRole = resolveInitialRole(params["vai-tro"]);
  const maDon = params["ma-don"]?.trim().toUpperCase();
  const computedRedirect =
    params.redirect ||
    (maDon
      ? `/workspace/${encodeURIComponent(maDon)}`
      : params["muc-gia"]
        ? `/client/orders/new?muc-gia=${encodeURIComponent(params["muc-gia"])}`
        : undefined);

  return (
    <div className="site-shell auth-page-shell flex min-h-screen flex-col bg-[#FAFBFD]">
      <MegaNavbar initialUser={user} />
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
      <SiteFooter />
    </div>
  );
}
