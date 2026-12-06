import { NextResponse } from "next/server";
import { generateUniquePublicCode, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  COMMUNITY_SEED_EMAIL_SUFFIX,
  createSeedCommunityOrder,
  decodeSeedMeta,
  generateAvailableSeedUsername,
  generateBatchNaturalSeedOrders,
  releaseVirtualSeedOrderClaim,
} from "@/modules/community/seed-orders.service";
import type { TierLevelNumber } from "@/lib/member-tiers";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const url = new URL(request.url);

    if (url.searchParams.get("suggest") === "1") {
      const [suggestedUsername, suggestedPublicCode] = await Promise.all([
        generateAvailableSeedUsername(),
        generateUniquePublicCode("CLIENT"),
      ]);
      return NextResponse.json({
        ok: true,
        suggestedUsername,
        suggestedPublicCode,
      });
    }

    const [categories, seedOrders, suggestedUsername, suggestedPublicCode] =
      await Promise.all([
        prisma.category.findMany({
          orderBy: { sortOrder: "asc" },
          select: { id: true, slug: true, name: true },
        }),
        prisma.order.findMany({
          where: {
            client: { email: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
          },
          include: {
            category: { select: { slug: true, name: true } },
            client: { select: { id: true, publicCode: true, username: true } },
            mentor: { select: { id: true, publicCode: true, username: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 80,
        }),
        generateAvailableSeedUsername(),
        generateUniquePublicCode("CLIENT"),
      ]);

    return NextResponse.json({
      ok: true,
      suggestedUsername,
      suggestedPublicCode,
      categories,
      seedOrders: seedOrders.map((o) => {
        const meta = decodeSeedMeta(o.approvalNote);
        return {
          id: o.id,
          orderCode: o.orderCode,
          title: o.title,
          publicSummary: o.publicSummary,
          categoryName: o.category.name,
          academicLevel: o.academicLevel,
          orderAmount: toSafeVndNumber(o.orderAmount),
          status: o.status,
          publicCode: o.client.publicCode,
          username: o.client.username,
          clientTierLevel: meta?.clientTierLevel ?? 1,
          claimedByRealMentor: Boolean(o.mentorId),
          claimedMentorAlias: o.mentor
            ? `Chuyên gia #${o.mentor.publicCode.replace(/^#+/, "")}${o.mentor.username ? ` (@${o.mentor.username})` : ""}`
            : null,
          mentorBondAmount: toSafeVndNumber(o.mentorBondAmount),
          mentorBondLocked: o.mentorBondLocked,
          createdAt: o.createdAt.toISOString(),
        };
      }),
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (body.mode === "release_claim") {
      const orderCode = String(body.orderCode ?? "").trim();
      if (!orderCode) {
        return NextResponse.json(
          { error: "Thiếu mã đơn ảo cần hủy nhận & hoàn cọc." },
          { status: 400 }
        );
      }
      const released = await releaseVirtualSeedOrderClaim({
        orderCode,
        adminId: admin.id,
        reopen: Boolean(body.reopen),
        note: typeof body.note === "string" ? body.note : undefined,
      });
      return NextResponse.json({
        ok: true,
        released,
      });
    }

    if (body.mode === "batch") {
      const count = Number(body.count ?? 5);
      const created = await generateBatchNaturalSeedOrders(count);
      return NextResponse.json({
        ok: true,
        createdCount: created.length,
        created,
      });
    }

    const tierRaw = Number(body.clientTierLevel ?? 1);
    const clientTierLevel: TierLevelNumber =
      tierRaw === 2 || tierRaw === 3 ? tierRaw : 1;
    const statusRaw = String(body.status ?? "PUBLISHED_OPEN");
    const allowedStatus =
      statusRaw === "FUNDED_PENDING_APPROVAL" ||
      statusRaw === "IN_PROGRESS" ||
      statusRaw === "DELIVERED_AWAITING_CLIENT" ||
      statusRaw === "SETTLED"
        ? statusRaw
        : "PUBLISHED_OPEN";

    const created = await createSeedCommunityOrder({
      customUsername:
        typeof body.username === "string" ? body.username : undefined,
      customPublicCode:
        typeof body.publicCode === "string" ? body.publicCode : undefined,
      clientTierLevel,
      categorySlug: String(body.categorySlug ?? "kinh-te-quan-tri"),
      academicLevel: String(body.academicLevel ?? "UNDERGRAD"),
      title: String(body.title ?? ""),
      publicSummary: String(body.publicSummary ?? ""),
      orderAmount: Number(body.orderAmount ?? 450_000),
      status: allowedStatus,
      minutesAgoCreated:
        body.minutesAgoCreated !== undefined
          ? Number(body.minutesAgoCreated)
          : undefined,
    });

    return NextResponse.json({
      ok: true,
      created,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const url = new URL(request.url);
    const orderCode = (url.searchParams.get("orderCode") ?? "").trim();
    if (!orderCode) {
      return NextResponse.json(
        { error: "Thiếu mã đơn hàng cần xóa." },
        { status: 400 }
      );
    }

    const target = await prisma.order.findUnique({
      where: { orderCode },
      include: { client: { select: { id: true, email: true } } },
    });

    if (!target || !target.client.email.endsWith(COMMUNITY_SEED_EMAIL_SUFFIX)) {
      return NextResponse.json(
        { error: "Chỉ cho phép xóa các bài đăng Seed cộng đồng." },
        { status: 400 }
      );
    }

    // Safety guard: if a real Contributor (CTV) currently has a locked bond on this virtual order,
    // automatically refund 100% of their bond first so no funds can ever be orphaned!
    if (target.mentorId && target.mentorBondLocked && target.mentorBondAmount > 0n) {
      await releaseVirtualSeedOrderClaim({
        orderCode: target.orderCode,
        adminId: admin.id,
        reopen: false,
        note: "Đơn ảo đã được quản trị viên gỡ khỏi bảng tin và hoàn 100% tiền cọc cam kết về ví CTV.",
      });
    }

    // Delete the order only — keep the User row (`publicCode` & `username`) reserved so no future user ever reuses that alias
    await prisma.order.delete({ where: { id: target.id } });

    return NextResponse.json({ ok: true, deletedOrderCode: orderCode });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
