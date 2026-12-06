import { NextResponse } from "next/server";
import { getCurrentUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  calculateRequiredMentorBond,
  getTierFeeBps,
} from "@/config/brand";
import { listPublicForumOrders } from "@/modules/orders/dto-mapper";
import {
  createOrderDraft,
  fundOrderFromWallet,
} from "@/modules/orders/order.service";
import { uploadOrderPromptAttachment } from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  isVirtualSeedEmail,
  sanitizeSeedPrivateInstructionsForMentor,
} from "@/modules/community/seed-orders.service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope") || "public";

    if (scope === "client") {
      const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
      const orders = await prisma.order.findMany({
        where: { clientId: user.id },
        include: {
          category: true,
          mentor: {
            select: {
              publicCode: true,
              mentorProfile: { select: { verifiedBadgeLabel: true } },
            },
          },
          review: { select: { stars: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        ok: true,
        orders: orders.map((o) => ({
          id: o.id,
          orderCode: o.orderCode,
          paymentCode: o.paymentCode,
          title: o.title,
          publicSummary: o.publicSummary,
          privateInstructions: o.privateInstructions,
          categoryName: o.category.name,
          categorySlug: o.category.slug,
          academicLevel: o.academicLevel,
          status: o.status,
          orderAmount: toSafeVndNumber(o.orderAmount),
          escrowLockedAmount: toSafeVndNumber(o.escrowLockedAmount),
          mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
          mentorBondLocked: o.mentorBondLocked,
          fulfilledInHouse: o.fulfilledInHouse,
          mentorAlias: (() => {
            const rawCode = o.mentor?.publicCode?.replace(/^#+/, "") ?? "";
            const inHouseCode = rawCode.startsWith("M-") ? rawCode : "M-001";
            return o.fulfilledInHouse
              ? `Chuyên gia #${inHouseCode} • Ban Chuyên Môn`
              : o.mentor
                ? `Chuyên gia #${rawCode}${o.mentor.mentorProfile?.verifiedBadgeLabel ? ` • ${o.mentor.mentorProfile.verifiedBadgeLabel}` : ""}`
                : null;
          })(),
          deadlineAt: o.deadlineAt.toISOString(),
          createdAt: o.createdAt.toISOString(),
          hasReview: Boolean(o.review),
        })),
      });
    }

    if (scope === "mentor") {
      const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
      const orders = await prisma.order.findMany({
        where: { mentorId: user.id },
        include: {
          category: true,
          client: { select: { publicCode: true } },
        },
        orderBy: { updatedAt: "desc" },
      });

      return NextResponse.json({
        ok: true,
        orders: orders.map((o) => {
          const amount = toSafeVndNumber(o.orderAmount);
          const feeAmount = Math.floor((amount * o.platformFeeBps) / 10000);
          return {
            id: o.id,
            orderCode: o.orderCode,
            title: o.title,
            categoryName: o.category.name,
            academicLevel: o.academicLevel,
            status: o.status,
            clientAlias: `Khách hàng #${o.client.publicCode}`,
            orderAmount: amount,
            platformFeeBps: o.platformFeeBps,
            estimatedNetPayout: amount - feeAmount,
            mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
            mentorBondLocked: o.mentorBondLocked,
            deadlineAt: o.deadlineAt.toISOString(),
            heartbeat50DueAt: o.heartbeat50DueAt?.toISOString() ?? null,
            heartbeat50DoneAt: o.heartbeat50DoneAt?.toISOString() ?? null,
            heartbeat80DueAt: o.heartbeat80DueAt?.toISOString() ?? null,
            heartbeat80DoneAt: o.heartbeat80DoneAt?.toISOString() ?? null,
            deliveredAt: o.deliveredAt?.toISOString() ?? null,
          };
        }),
      });
    }

    if (scope === "market") {
      const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
      const isVerified =
        user.role === "ADMIN" ||
        user.mentorProfile?.verificationStatus === "VERIFIED";
      const tier = user.mentorProfile?.tier ?? "TIER_1_NOVICE";
      const feeBps = getTierFeeBps(tier);

      const orders = await prisma.order.findMany({
        where: {
          status: "PUBLISHED_OPEN",
          mentorId: null,
        },
        include: {
          category: true,
          client: { select: { publicCode: true, email: true } },
          files: {
            where: { fileStage: "PROMPT_ATTACHMENT" },
            select: { id: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        ok: true,
        isVerified,
        tier,
        orders: orders.map((o) => {
          const amount = toSafeVndNumber(o.orderAmount);
          const requiredBond = toSafeVndNumber(
            calculateRequiredMentorBond(o.orderAmount, tier)
          );
          const feeAmount = Math.floor((amount * feeBps) / 10000);
          const displayPrivateInstructions = isVirtualSeedEmail(o.client.email)
            ? sanitizeSeedPrivateInstructionsForMentor(
                o.privateInstructions,
                o.publicSummary
              )
            : o.privateInstructions;
          return {
            id: o.id,
            orderCode: o.orderCode,
            title: o.title,
            publicSummary: o.publicSummary,
            privateInstructions: isVerified ? displayPrivateInstructions : null,
            promptFilesCount: o.files.length,
            categoryName: o.category.name,
            categorySlug: o.category.slug,
            academicLevel: o.academicLevel,
            clientAlias: `Khách hàng #${o.client.publicCode}`,
            orderAmount: amount,
            feeBps,
            platformFeeAmount: feeAmount,
            estimatedNetPayout: amount - feeAmount,
            requiredMentorBond: requiredBond,
            deadlineAt: o.deadlineAt.toISOString(),
            createdAt: o.createdAt.toISOString(),
            isOwnOrder: o.clientId === user.id,
          };
        }),
      });
    }

    // Default: public forum orders
    const orders = await listPublicForumOrders({
      categorySlug: searchParams.get("category") || undefined,
      statusGroup: searchParams.get("statusGroup") || undefined,
      search: searchParams.get("search") || undefined,
    });
    const viewer = await getCurrentUser();
    return NextResponse.json({
      ok: true,
      viewerAlias: viewer?.displayAlias ?? null,
      orders,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const contentType = request.headers.get("content-type") || "";

    let categoryId: string | undefined;
    let categorySlug: string | undefined;
    let academicLevel = "UNDERGRAD";
    let title = "";
    let publicSummary = "";
    let privateInstructions = "";
    let orderAmount = NaN;
    let deadlineAt: string = "";
    let autoFundFromWallet = false;
    const uploadedFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawCatId = formData.get("categoryId");
      const rawCatSlug = formData.get("categorySlug");
      const rawLevel = formData.get("academicLevel");
      categoryId = typeof rawCatId === "string" && rawCatId.trim() ? rawCatId.trim() : undefined;
      categorySlug = typeof rawCatSlug === "string" && rawCatSlug.trim() ? rawCatSlug.trim() : undefined;
      academicLevel = typeof rawLevel === "string" && rawLevel.trim() ? rawLevel.trim() : "UNDERGRAD";
      title = String(formData.get("title") ?? "");
      publicSummary = String(formData.get("publicSummary") ?? "");
      privateInstructions = String(formData.get("privateInstructions") ?? "");
      orderAmount = Number(formData.get("orderAmount"));
      deadlineAt = String(formData.get("deadlineAt") ?? "");
      autoFundFromWallet = String(formData.get("autoFundFromWallet") ?? "") === "true";

      const entries = [...formData.getAll("files"), ...formData.getAll("file")];
      for (const entry of entries) {
        if (entry instanceof File && entry.size > 0) {
          uploadedFiles.push(entry);
        }
      }

      if (uploadedFiles.length > 5) {
        return NextResponse.json(
          { ok: false, error: "Tối đa 5 tệp đính kèm cho mỗi đề bài." },
          { status: 400 }
        );
      }
      for (const f of uploadedFiles) {
        if (f.size > 20 * 1024 * 1024) {
          return NextResponse.json(
            { ok: false, error: `Tệp "${f.name}" vượt quá giới hạn 20MB.` },
            { status: 400 }
          );
        }
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body) {
        return NextResponse.json(
          { ok: false, error: "Dữ liệu đơn hàng không hợp lệ." },
          { status: 400 }
        );
      }
      categoryId =
        typeof body.categoryId === "string" ? body.categoryId : undefined;
      categorySlug =
        typeof body.categorySlug === "string" ? body.categorySlug : undefined;
      academicLevel =
        typeof body.academicLevel === "string" ? body.academicLevel : "UNDERGRAD";
      title = typeof body.title === "string" ? body.title : "";
      publicSummary =
        typeof body.publicSummary === "string" ? body.publicSummary : "";
      privateInstructions =
        typeof body.privateInstructions === "string"
          ? body.privateInstructions
          : "";
      orderAmount = Number(body.orderAmount);
      deadlineAt = body.deadlineAt;
      autoFundFromWallet = Boolean(body.autoFundFromWallet);
    }

    const order = await createOrderDraft({
      clientId: user.id,
      categoryId,
      categorySlug,
      academicLevel,
      title,
      publicSummary,
      privateInstructions,
      orderAmount,
      deadlineAt,
    });

    const savedAttachments: Array<{
      id: string;
      sanitizedFilename: string;
      byteSize: number;
    }> = [];

    if (uploadedFiles.length > 0) {
      try {
        for (const f of uploadedFiles) {
          const buf = Buffer.from(await f.arrayBuffer());
          const saved = await uploadOrderPromptAttachment({
            orderId: order.id,
            orderCode: order.orderCode,
            clientId: user.id,
            clientPublicCode: user.publicCode,
            buffer: buf,
            filename: f.name || "brief.bin",
            mimeType: f.type || "application/octet-stream",
          });
          savedAttachments.push({
            id: saved.id,
            sanitizedFilename: saved.sanitizedFilename,
            byteSize: saved.byteSize,
          });
        }
      } catch (uploadErr) {
        // Roll back newly created draft order so no orphan draft remains on rejected attachment
        await prisma.order
          .delete({ where: { id: order.id } })
          .catch(() => undefined);
        throw uploadErr;
      }
    }

    // If caller opted in to lock deposit immediately from wallet, check live balance:
    // - Enough balance -> lock escrow now (FUNDED_PENDING_APPROVAL)
    // - Insufficient balance -> keep order cleanly in DRAFT_UNPAID ("Chờ cọc") so user sees it clearly!
    const walletRow = await prisma.wallet.findUnique({
      where: { userId: user.id },
      select: { availableBalance: true },
    });
    const walletAvailableBalance = toSafeVndNumber(
      walletRow?.availableBalance ?? 0n
    );
    let finalOrder = order;
    let fundedFromWallet = false;

    if (autoFundFromWallet && walletAvailableBalance >= order.orderAmount) {
      try {
        const funded = await fundOrderFromWallet({
          orderId: order.id,
          clientId: user.id,
        });
        finalOrder = {
          ...order,
          status: funded.status,
        };
        fundedFromWallet = true;
      } catch {
        // Balance changed concurrently -> keep order safely in DRAFT_UNPAID ("Chờ cọc")
        fundedFromWallet = false;
      }
    }

    const shortfallVnd = fundedFromWallet
      ? 0
      : Math.max(0, order.orderAmount - walletAvailableBalance);

    return NextResponse.json(
      {
        ok: true,
        order: finalOrder,
        attachments: savedAttachments,
        fundedFromWallet,
        awaitingDeposit: finalOrder.status === "DRAFT_UNPAID",
        walletAvailableBalance,
        shortfallVnd,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
