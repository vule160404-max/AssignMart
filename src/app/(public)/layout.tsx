import { getCurrentUser } from "@/lib/auth";
import { LiveMetricsProvider } from "@/components/LiveMetricsProvider";
import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <LiveMetricsProvider>
      <div className="site-shell flex min-h-screen flex-col" id="top">
        <MegaNavbar initialUser={user} />
        <main id="main-content" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
      </div>
    </LiveMetricsProvider>
  );
}
