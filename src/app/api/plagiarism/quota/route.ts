import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  checkTurnitinServiceHealth,
  FREE_FULL_CHECKS_PER_USER,
  FULL_REPORT_CHECK_PRICE_VND,
  getUserPlagiarismQuota,
  GUEST_WORD_LIMIT,
} from "@/modules/plagiarism/turnitin-sim.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [user, health] = await Promise.all([
      getCurrentUser(),
      checkTurnitinServiceHealth(),
    ]);

    if (!user) {
      return NextResponse.json(
        {
          ok: true,
          authenticated: false,
          serviceOnline: health.online,
          engineMode: health.pythonOnline ? "LOCAL_PYTHON" : "CLOUD_OPEN_SOURCE",
          openSourceProvidersCount: health.openSourceProvidersCount,
          guestWordLimit: GUEST_WORD_LIMIT,
          freeChecksLimit: FREE_FULL_CHECKS_PER_USER,
          freeChecksUsed: 0,
          remainingFreeFullChecks: 0,
          paidChecksCount: 0,
          fullCheckPriceVnd: FULL_REPORT_CHECK_PRICE_VND,
          availableBalance: 0,
          canAffordFullCheck: false,
          isUnlimitedAdmin: false,
          user: null,
          lastReport: null,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const quota = await getUserPlagiarismQuota(user.id, user.role);

    return NextResponse.json(
      {
        ok: true,
        authenticated: true,
        serviceOnline: health.online,
        engineMode: health.pythonOnline ? "LOCAL_PYTHON" : "CLOUD_OPEN_SOURCE",
        openSourceProvidersCount: health.openSourceProvidersCount,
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
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
