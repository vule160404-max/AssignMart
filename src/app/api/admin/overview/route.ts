import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { getPlatformLedgerSummary } from "@/modules/ledger/escrow.service";
import { verifyWithdrawalIntegrity } from "@/modules/ledger/wallet.service";
import { buildPayoutQrForWithdrawal } from "@/modules/payments/pay-personal-client";
import { scanOverdueHeartbeats } from "@/modules/orders/heartbeat.service";
import {
  COMMUNITY_SEED_EMAIL_SUFFIX,
  isVirtualSeedEmail,
} from "@/modules/community/seed-orders.service";
import { SHOWCASE_EXPERT_EMAIL_SUFFIX } from "@/modules/community/seed-mentors.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);

    const [
      ledgerSummary,
      pendingOrders,
      openOrders,
      activeOrders,
      overdueHeartbeats,
      mentors,
      dlpIncidents,
      disputes,
      unmatchedPayments,
      pendingWithdrawals,
      recentNotifications,
      recentMembers,
    ] = await Promise.all([
      getPlatformLedgerSummary(),
      prisma.order.findMany({
        where: { status: "FUNDED_PENDING_APPROVAL" },
        include: {
          category: true,
          client: { select: { publicCode: true, username: true, email: true } },
          files: {
            where: { fileStage: "PROMPT_ATTACHMENT" },
            select: {
              id: true,
              sanitizedFilename: true,
              byteSize: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.order.findMany({
        where: {
          status: "PUBLISHED_OPEN",
          mentorId: null,
        },
        include: {
          category: true,
          client: { select: { publicCode: true, username: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.order.findMany({
        where: {
          status: {
            in: [
              "IN_PROGRESS",
              "DELIVERED_AWAITING_CLIENT",
              "REVISION_REQUESTED",
              "DISPUTED",
            ],
          },
          OR: [
            {
              client: {
                email: { not: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
              },
            },
            {
              mentorId: { not: null },
            },
          ],
        },
        include: {
          category: true,
          client: { select: { publicCode: true, username: true, email: true } },
          mentor: { select: { publicCode: true, username: true } },
        },
        orderBy: { deadlineAt: "asc" },
      }),
      scanOverdueHeartbeats(),
      prisma.user.findMany({
        where: {
          email: { not: { endsWith: SHOWCASE_EXPERT_EMAIL_SUFFIX } },
          OR: [
            { role: "MENTOR" },
            { mentorProfile: { isNot: null } },
          ],
        },
        include: {
          mentorProfile: true,
          kycDocuments: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.dlpIncident.findMany({
        include: {
          order: { select: { orderCode: true } },
          offender: { select: { publicCode: true, role: true, chatMutedUntil: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.dispute.findMany({
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              title: true,
              orderAmount: true,
              mentorBondAmount: true,
              mentorBondLocked: true,
              client: { select: { publicCode: true, email: true } },
              mentor: { select: { publicCode: true } },
            },
          },
          openedBy: { select: { publicCode: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.paymentTransaction.findMany({
        where: { matchStatus: "UNMATCHED" },
        orderBy: { processedAt: "desc" },
        take: 30,
      }),
      prisma.withdrawalRequest.findMany({
        where: { status: "PENDING" },
        include: {
          user: {
            select: {
              publicCode: true,
              role: true,
              username: true,
              mentorProfile: { select: { username: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.notificationLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.user.findMany({
        where: {
          role: { in: ["CLIENT", "MENTOR"] },
          AND: [
            { email: { not: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } } },
            { email: { not: { endsWith: SHOWCASE_EXPERT_EMAIL_SUFFIX } } },
          ],
        },
        select: {
          id: true,
          email: true,
          publicCode: true,
          username: true,
          role: true,
          telegramChatId: true,
          createdAt: true,
          wallet: { select: { availableBalance: true } },
          mentorProfile: {
            select: { username: true, verificationStatus: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ]);

    const verifiedMentorsList = mentors
      .filter(
        (m) =>
          m.status === "ACTIVE" &&
          m.mentorProfile?.verificationStatus === "VERIFIED"
      )
      .map((m) => ({
        userId: m.id,
        publicCode: m.publicCode,
        username: m.mentorProfile?.username ?? null,
        degreeLevel: m.mentorProfile?.degreeLevel ?? "",
        tier: m.mentorProfile?.tier ?? "TIER_1_NOVICE",
        verifiedBadgeLabel: m.mentorProfile?.verifiedBadgeLabel ?? "",
        completedOrdersCount: m.mentorProfile?.completedOrdersCount ?? 0,
        avgRating: m.mentorProfile?.avgRating ?? 5,
      }));

    return NextResponse.json({
      ok: true,
      ledgerSummary,
      pendingOrders: pendingOrders.map((o) => ({
        id: o.id,
        clientId: o.clientId,
        orderCode: o.orderCode,
        paymentCode: o.paymentCode,
        title: o.title,
        publicSummary: o.publicSummary,
        privateInstructions: o.privateInstructions,
        promptFiles: o.files,
        categoryName: o.category.name,
        academicLevel: o.academicLevel,
        clientAlias: `Khách #${o.client.publicCode}`,
        clientUsername: o.client.username ?? null,
        isVirtualSeed: isVirtualSeedEmail(o.client.email),
        orderAmount: toSafeVndNumber(o.orderAmount),
        escrowLockedAmount: toSafeVndNumber(o.escrowLockedAmount),
        deadlineAt: o.deadlineAt.toISOString(),
        createdAt: o.createdAt.toISOString(),
      })),
      openOrders: openOrders.map((o) => ({
        id: o.id,
        clientId: o.clientId,
        orderCode: o.orderCode,
        title: o.title,
        categoryName: o.category.name,
        academicLevel: o.academicLevel,
        clientAlias: `Khách #${o.client.publicCode}`,
        clientUsername: o.client.username ?? null,
        isVirtualSeed: isVirtualSeedEmail(o.client.email),
        orderAmount: toSafeVndNumber(o.orderAmount),
        mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
        deadlineAt: o.deadlineAt.toISOString(),
      })),
      activeOrders: activeOrders.map((o) => ({
        id: o.id,
        clientId: o.clientId,
        orderCode: o.orderCode,
        title: o.title,
        status: o.status,
        categoryName: o.category.name,
        clientAlias: `Khách #${o.client.publicCode.replace(/^#+/, "")}`,
        clientUsername: o.client.username ?? null,
        isVirtualSeed: isVirtualSeedEmail(o.client.email),
        mentorAlias: o.fulfilledInHouse
          ? `Chuyên gia #${o.mentor?.publicCode?.replace(/^#+/, "").startsWith("M-") ? o.mentor.publicCode.replace(/^#+/, "") : "M-001"} • Ban Chuyên Môn`
          : o.mentor
            ? `Chuyên gia #${o.mentor.publicCode.replace(/^#+/, "")}`
            : null,
        mentorUsername: o.mentor?.username ?? null,
        fulfilledInHouse: o.fulfilledInHouse,
        orderAmount: toSafeVndNumber(o.orderAmount),
        mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
        mentorBondLocked: o.mentorBondLocked,
        heartbeat50DoneAt: o.heartbeat50DoneAt?.toISOString() ?? null,
        heartbeat80DoneAt: o.heartbeat80DoneAt?.toISOString() ?? null,
        deadlineAt: o.deadlineAt.toISOString(),
      })),
      overdueHeartbeats,
      mentors: mentors.map((m) => {
        const dossierDoc = m.kycDocuments.find(
          (d) => d.docType === "KYC_DOSSIER"
        );
        let kycDossier: {
          fullName?: string;
          maskedIdNumber?: string;
          university?: string;
          degreeSerialNo?: string;
          credentialLookupUrl?: string;
          eduEmail?: string;
          verificationVideoUrl?: string;
          livenessCode?: string;
          note?: string;
        } | null = null;
        if (dossierDoc?.note) {
          try {
            const parsed = JSON.parse(dossierDoc.note);
            if (parsed && typeof parsed === "object") {
              kycDossier = parsed;
            }
          } catch {
            kycDossier = null;
          }
        }
        return {
          userId: m.id,
          publicCode: m.publicCode,
          username: m.username ?? m.mentorProfile?.username ?? null,
          verificationStatus: m.mentorProfile?.verificationStatus ?? "PENDING",
          tier: m.mentorProfile?.tier ?? "TIER_1_NOVICE",
          degreeLevel: m.mentorProfile?.degreeLevel ?? "",
          verifiedBadgeLabel: m.mentorProfile?.verifiedBadgeLabel ?? "",
          bio: m.mentorProfile?.bio ?? "",
          specialties: (() => {
            try {
              return JSON.parse(m.mentorProfile?.specialties ?? "[]");
            } catch {
              return [];
            }
          })(),
          completedOrdersCount: m.mentorProfile?.completedOrdersCount ?? 0,
          reputationScore: m.mentorProfile?.reputationScore ?? 100,
          kycDossier,
          documents: m.kycDocuments
            .filter((d) => d.docType !== "KYC_DOSSIER")
            .map((d) => ({
              id: d.id,
              docType: d.docType,
              note: d.note,
              status: d.status,
              hasFile: Boolean(
                d.privateStorageKey && !d.privateStorageKey.endsWith(".txt")
              ),
              createdAt: d.createdAt.toISOString(),
            })),
        };
      }),
      dlpIncidents: dlpIncidents.map((inc) => ({
        id: inc.id,
        orderCode: inc.order?.orderCode ?? "N/A",
        offenderAlias: `${inc.offender.role === "MENTOR" ? "Chuyên gia" : "Khách"} #${inc.offender.publicCode}`,
        matchedRule: inc.matchedRule,
        rawBlockedContent: inc.rawBlockedContent,
        normalizedSample: inc.normalizedSample,
        strikeNumber: inc.strikeNumber,
        isCurrentlyMuted: Boolean(
          inc.offender.chatMutedUntil && inc.offender.chatMutedUntil > new Date()
        ),
        createdAt: inc.createdAt.toISOString(),
      })),
      disputes: disputes.map((d) => ({
        id: d.id,
        orderId: d.order.id,
        orderCode: d.order.orderCode,
        orderTitle: d.order.title,
        orderAmount: toSafeVndNumber(d.order.orderAmount),
        mentorBondAmount: toSafeVndNumber(d.order.mentorBondAmount),
        mentorBondLocked: d.order.mentorBondLocked,
        clientAlias: `Khách #${d.order.client.publicCode.replace(/^#+/, "")}`,
        isVirtualSeed: isVirtualSeedEmail(d.order.client.email),
        mentorAlias: d.order.mentor
          ? `Chuyên gia #${d.order.mentor.publicCode.replace(/^#+/, "")}`
          : "N/A",
        openedByAlias: `${
          d.openedBy.role === "MENTOR"
            ? "Chuyên gia"
            : d.openedBy.role === "ADMIN"
              ? "Admin"
              : "Khách"
        } #${d.openedBy.publicCode.replace(/^#+/, "")}`,
        reason: d.reason,
        status: d.status,
        resolutionNote: d.resolutionNote,
        clientRefundAmount: toSafeVndNumber(d.clientRefundAmount),
        mentorPayoutAmount: toSafeVndNumber(d.mentorPayoutAmount),
        bondSlashed: d.bondSlashed,
        createdAt: d.createdAt.toISOString(),
      })),
      unmatchedPayments: unmatchedPayments.map((tx) => ({
        id: tx.id,
        externalTxId: tx.externalTxId,
        amount: toSafeVndNumber(tx.amount),
        rawDescription: tx.rawDescription,
        extractedCode: tx.extractedCode,
        bankCode: tx.bankCode,
        paidAt: tx.paidAt.toISOString(),
      })),
      pendingWithdrawals: pendingWithdrawals.map((w) => {
        const amountNum = toSafeVndNumber(w.amount);
        const addInfo = w.withdrawalCode
          ? `HOAN TIEN ${w.withdrawalCode}`
          : `HOAN TIEN ${w.id.slice(-8).toUpperCase()}`;
        let payoutQrUrl: string | null = null;
        try {
          payoutQrUrl = buildPayoutQrForWithdrawal({
            bankCode: w.bankCode,
            bankBin: w.bankBin,
            bankName: w.bankName,
            accountNumber: w.bankAccountNoEncrypted,
            accountHolder: w.bankAccountHolder,
            amount: amountNum,
            addInfo,
          }).qrImageUrl;
        } catch {
          payoutQrUrl = null;
        }

        return {
          id: w.id,
          userId: w.userId,
          withdrawalCode: w.withdrawalCode ?? null,
          userAlias: `#${w.user.publicCode.replace(/^#+/, "")} (${
            w.user.role === "MENTOR" ? "Chuyên gia" : "Khách"
          })`,
          userUsername: w.user.username ?? w.user.mentorProfile?.username ?? null,
          amount: amountNum,
          bankCode: w.bankCode ?? null,
          bankBin: w.bankBin ?? null,
          bankName: w.bankName,
          bankAccountNo: w.bankAccountNoEncrypted,
          bankAccountHolder: w.bankAccountHolder,
          addInfo,
          payoutQrUrl,
          telegramSent: w.telegramSent,
          telegramError: w.telegramError ?? null,
          reconciledBalanceBefore: w.reconciledBalanceBefore ?? null,
          integrityValid: verifyWithdrawalIntegrity(w),
          createdAt: w.createdAt.toISOString(),
        };
      }),
      mentorsList: verifiedMentorsList,
      memberDirectory: recentMembers.map((u) => ({
        userId: u.id,
        email: u.email,
        publicCode: u.publicCode.replace(/^#+/, ""),
        username: u.username ?? u.mentorProfile?.username ?? null,
        role: u.role,
        isVerifiedContributor:
          u.mentorProfile?.verificationStatus === "VERIFIED",
        availableBalance: toSafeVndNumber(u.wallet?.availableBalance ?? 0n),
        telegramConnected: Boolean(u.telegramChatId),
        createdAt: u.createdAt.toISOString(),
      })),
      recentNotifications: recentNotifications.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
