import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getMemberPrimaryBadgeVi } from "@/lib/member-tiers";
import { listCommunityBoardOrders } from "@/modules/community/seed-orders.service";
import { ClientOrderBoardClient } from "@/components/portal/ClientOrderBoardClient";

export const dynamic = "force-dynamic";

export default async function ClientOrderHallPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/client/sanh-don");
  }

  const orders = await listCommunityBoardOrders(60);
  const viewerBadgeLabel =
    user.memberBadgeLabel || getMemberPrimaryBadgeVi(user);
  const isVerifiedContributor =
    user.role === "ADMIN" ||
    user.mentorProfile?.verificationStatus === "VERIFIED";

  return (
    <ClientOrderBoardClient
      viewerBadgeLabel={viewerBadgeLabel}
      isVerifiedContributor={isVerifiedContributor}
      orders={orders}
    />
  );
}
