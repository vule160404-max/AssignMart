import { NextResponse } from "next/server";
import { getCurrentUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  calculateRequiredMentorBond,
  getTierFeeBps,
} from "@/config/brand";
import { listPublicForumOrders } from "@/modules/orders/dto-mapper";
import { createOrderDraft } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope") || "public";

    if (scope === "client") {
      const user = await requireRole(["CLIENT", "ADMIN"]);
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
      const user = await requireRole(["MENTOR", "ADMIN"]);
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
      const user = await requireRole(["MENTOR", "ADMIN"]);
      const isVerified =
        user.role === "ADMIN" ||
        user.mentorProfile?.verificationStatus === "VERIFIED";
      const tier = user.mentorProfile?.tier ?? "TIER_1_NOVICE";
      const customFeeBps = user.mentorProfile?.customFeeBps ?? null;
      const customBondBps = user.mentorProfile?.customBondBps ?? null;
      const feeBps = getTierFeeBps(tier, customFeeBps);

      const orders = await prisma.order.findMany({
        where: {
          status: "PUBLISHED_OPEN",
          mentorId: null,
        },
        include: {
          category: true,
          client: { select: { publicCode: true } },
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
            calculateRequiredMentorBond(o.orderAmount, tier, customBondBps)
          );
          const feeAmount = Math.floor((amount * feeBps) / 10000);
          return {
            id: o.id,
            orderCode: o.orderCode,
            title: o.title,
            publicSummary: o.publicSummary,
            privateInstructions: isVerified ? o.privateInstructions : null,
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
    const user = await requireRole(["CLIENT", "ADMIN"]);
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu đơn hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const order = await createOrderDraft({
      clientId: user.id,
      categoryId:
        typeof body.categoryId === "string" ? body.categoryId : undefined,
      categorySlug:
        typeof body.categorySlug === "string" ? body.categorySlug : undefined,
      academicLevel:
        typeof body.academicLevel === "string" ? body.academicLevel : "UNDERGRAD",
      title: typeof body.title === "string" ? body.title : "",
      publicSummary:
        typeof body.publicSummary === "string" ? body.publicSummary : "",
      privateInstructions:
        typeof body.privateInstructions === "string"
          ? body.privateInstructions
          : "",
      orderAmount: Number(body.orderAmount),
      deadlineAt: body.deadlineAt,
    });

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
