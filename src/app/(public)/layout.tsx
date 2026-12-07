import { LiveMetricsProvider } from "@/components/LiveMetricsProvider";
import { MegaNavbar } from "@/components/MegaNavbar";
import { SiteFooter } from "@/components/SiteFooter";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <LiveMetricsProvider>
      <div className="site-shell flex min-h-screen flex-col" id="top">
        <MegaNavbar />
        <main id="main-content" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter />
      </div>
    </LiveMetricsProvider>
  );
}
