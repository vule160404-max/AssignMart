import { NextResponse } from "next/server";
import {
  completeUserOnboarding,
  requireRole,
  setSessionCookie,
} from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => null);
    if (!body || typeof body.phone !== "string") {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập đầy đủ số điện thoại liên hệ." },
        { status: 400 }
      );
    }

    const explicitRole =
      body.role === "MENTOR"
        ? ("MENTOR" as const)
        : body.role === "CLIENT"
          ? ("CLIENT" as const)
          : undefined;
    const specialties = Array.isArray(body.specialties)
      ? body.specialties.filter((s: unknown): s is string => typeof s === "string")
      : typeof body.specialties === "string"
        ? body.specialties
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean)
        : undefined;

    const updated = await completeUserOnboarding({
      userId: session.id,
      role: explicitRole,
      phone: body.phone,
      username: typeof body.username === "string" ? body.username : undefined,
      degreeLevel:
        typeof body.degreeLevel === "string" ? body.degreeLevel : undefined,
      bio: typeof body.bio === "string" ? body.bio : undefined,
      specialties,
    });

    await setSessionCookie(updated.id);

    const redirectTo =
      updated.role === "ADMIN"
        ? "/admin"
        : updated.mentorProfile?.verificationStatus === "VERIFIED"
          ? "/mentor"
          : explicitRole === "MENTOR"
            ? "/mentor/kyc"
            : "/client";

    return NextResponse.json({
      ok: true,
      user: updated,
      redirectTo,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
