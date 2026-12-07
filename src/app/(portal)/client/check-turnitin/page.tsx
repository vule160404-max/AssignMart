import { redirect } from "next/navigation";
import { getCurrentUser, isUserOnboardingComplete } from "@/lib/auth";
import { getMemberPrimaryBadgeVi } from "@/lib/member-tiers";
import {
  getUserPlagiarismQuota,
  GUEST_WORD_LIMIT,
} from "@/modules/plagiarism/turnitin-sim.service";
import { PortalTurnitinClient } from "@/components/portal/PortalTurnitinClient";
import type { QuotaApiResponse } from "@/components/v4-home/PlagiarismCheckerSection";

export const dynamic = "force-dynamic";

export default async function PortalCheckTurnitinPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/client/check-turnitin");
  }
  if (!isUserOnboardingComplete(user)) {
    redirect("/onboarding");
  }

  const quota = await getUserPlagiarismQuota(user.id, user.role);
  const memberBadgeLabel =
    user.memberBadgeLabel || getMemberPrimaryBadgeVi(user);

  const initialQuota: QuotaApiResponse = {
    ok: true,
    authenticated: true,
    serviceOnline: true,
    engineMode: "CLOUD_OPEN_SOURCE",
    openSourceProvidersCount: 8,
    guestWordLimit: GUEST_WORD_LIMIT,
    freeChecksLimit: quota.freeChecksLimit,
    freeChecksUsed: quota.freeChecksUsed,
    remainingFreeFullChecks: quota.remainingFreeFullChecks,
    paidChecksCount: quota.paidChecksCount,
    fullCheckPriceVnd: quota.fullCheckPriceVnd,
    availableBalance: quota.availableBalance,
    canAffordFullCheck: quota.canAffordFullCheck,
    isUnlimitedAdmin: quota.isUnlimitedAdmin,
    user: {
      publicCode: user.publicCode,
      username: user.username ?? null,
      displayAlias: user.displayAlias,
      role: user.role,
    },
    lastReport: quota.lastReport
      ? {
          reportId: quota.lastReport.reportId,
          originalFilename: quota.lastReport.originalFilename,
          submissionId: quota.lastReport.submissionId,
          submissionDate: quota.lastReport.submissionDate,
          overallSimilarityPct: quota.lastReport.overallSimilarityPct,
          aiDetectedPct: quota.lastReport.aiDetectedPct,
          aiBlockedForVietnameseFile: Boolean(
            quota.lastReport.aiBlockedForVietnameseFile
          ),
          totalWords: quota.lastReport.totalWords,
          createdAt: quota.lastReport.createdAt,
          similarityPdfViewUrl: `/api/plagiarism/reports/${quota.lastReport.reportId}?type=similarity`,
          similarityPdfDownloadUrl: `/api/plagiarism/reports/${quota.lastReport.reportId}?type=similarity&download=1`,
          aiPdfViewUrl: quota.lastReport.aiBlockedForVietnameseFile
            ? null
            : `/api/plagiarism/reports/${quota.lastReport.reportId}?type=ai`,
          aiPdfDownloadUrl: quota.lastReport.aiBlockedForVietnameseFile
            ? null
            : `/api/plagiarism/reports/${quota.lastReport.reportId}?type=ai&download=1`,
        }
      : null,
  };

  return (
    <PortalTurnitinClient
      memberBadgeLabel={memberBadgeLabel}
      publicCode={user.publicCode}
      initialQuota={initialQuota}
    />
  );
}
