import { WorkspaceRouteSkeleton } from "@/components/portal/WorkspaceRouteSkeleton";

export default function OrderTrackingLoading() {
  return (
    <div className="site-shell flex min-h-screen flex-col">
      <div className="h-[72px] w-full border-b border-[#E5ECF9] bg-white/90" />
      <main className="flex-1">
        <WorkspaceRouteSkeleton />
      </main>
    </div>
  );
}
