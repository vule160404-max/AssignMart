import { NextResponse } from "next/server";
import { generateUniquePublicCode, requireRole } from "@/lib/auth";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import { recordUserActivity } from "@/modules/activity/activity.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { userId } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || !["APPROVE", "REJECT"].includes(body.action)) {
      return NextResponse.json(
        { ok: false, error: "Hành động KYC phải là APPROVE hoặc REJECT." },
        { status: 400 }
      );
    }

    const mentor = await prisma.user.findUnique({
      where: { id: userId },
      include: { mentorProfile: true },
    });

    if (!mentor) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy tài khoản thành viên." },
        { status: 404 }
      );
    }

    if (body.action === "REJECT" && !mentor.mentorProfile) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy hồ sơ đăng ký Cộng tác viên." },
        { status: 404 }
      );
    }

    const now = new Date();
    const validTiers = ["TIER_1_NOVICE", "TIER_2_VERIFIED", "TIER_3_ELITE"];
    const nextTier = validTiers.includes(body.tier)
      ? body.tier
      : mentor.mentorProfile?.tier || "TIER_2_VERIFIED";
    const note =
      typeof body.note === "string" && body.note.trim()
        ? body.note.trim()
        : body.action === "APPROVE"
          ? "Đã xác thực và cấp quyền Cộng tác viên"
          : "Hồ sơ bằng cấp chưa đạt yêu cầu xác minh";

    const isApprove = body.action === "APPROVE";
    const nextPublicCode =
      isApprove && mentor.role !== "ADMIN" && !mentor.publicCode.startsWith("M-")
        ? await generateUniquePublicCode("MENTOR")
        : mentor.publicCode;

    const updated = await prisma.$transaction(async (tx) => {
      const badgeLabel = isApprove
        ? typeof body.verifiedBadgeLabel === "string" &&
          body.verifiedBadgeLabel.trim()
          ? body.verifiedBadgeLabel.trim()
          : mentor.mentorProfile?.degreeLevel
            ? `${mentor.mentorProfile.degreeLevel} Xác thực`
            : "Cộng tác viên Chính thức"
        : "";

      if (isApprove && mentor.role !== "ADMIN") {
        await tx.user.update({
          where: { id: mentor.id },
          data: {
            role: "MENTOR",
            publicCode: nextPublicCode,
          },
        });
      }

      const syncUsername =
        mentor.username ?? mentor.mentorProfile?.username ?? null;

      const profile = await tx.mentorProfile.upsert({
        where: { userId: mentor.id },
        update: {
          verificationStatus: isApprove ? "VERIFIED" : "REJECTED",
          tier: isApprove ? nextTier : mentor.mentorProfile?.tier || "TIER_1_NOVICE",
          verifiedBadgeLabel: badgeLabel,
          ...(syncUsername ? { username: syncUsername } : {}),
        },
        create: {
          userId: mentor.id,
          ...(syncUsername ? { username: syncUsername } : {}),
          verificationStatus: "VERIFIED",
          tier: nextTier,
          degreeLevel: "Cử nhân",
          verifiedBadgeLabel: badgeLabel,
          bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
          specialties: JSON.stringify(["Kinh tế & Quản trị", "Phân tích dữ liệu"]),
        },
      });

      await tx.mentorKycDocument.updateMany({
        where: { mentorId: mentor.id, status: "PENDING" },
        data: {
          status: isApprove ? "APPROVED" : "REJECTED",
          reviewedBy: admin.id,
          reviewNote: note,
          reviewedAt: now,
        },
      });

      if (isApprove) {
        await tx.publicActivityEvent.create({
          data: {
            eventType: "MENTOR_VERIFIED",
            maskedMessage: `Hồ sơ #${nextPublicCode} đã được Ban Quản Trị xác thực (${badgeLabel})`,
          },
        });
      }

      return profile;
    }, DB_TX_OPTIONS);

    await recordUserActivity({
      userId: mentor.id,
      actorRole: "ADMIN",
      actionType: body.action === "APPROVE" ? "KYC_APPROVED" : "KYC_REJECTED",
      title:
        body.action === "APPROVE"
          ? `Đã duyệt hồ sơ Cộng tác viên (${updated.verifiedBadgeLabel})`
          : "Hồ sơ Cộng tác viên chưa đạt yêu cầu",
      detail: note,
    });

    return NextResponse.json({
      ok: true,
      mentorPublicCode: mentor.publicCode,
      verificationStatus: updated.verificationStatus,
      tier: updated.tier,
      verifiedBadgeLabel: updated.verifiedBadgeLabel,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
