import { NextResponse } from "next/server";
import { registerUserAccount, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const rl = checkRateLimit({
      scope: "auth:register",
      key: getClientIp(request),
      limit: process.env.NODE_ENV === "test" ? 200 : 30,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.",
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập email và mật khẩu hợp lệ." },
        { status: 400 }
      );
    }

    const role = body.role === "MENTOR" ? "MENTOR" : "CLIENT";
    const specialties = Array.isArray(body.specialties)
      ? body.specialties.filter((s: unknown): s is string => typeof s === "string")
      : typeof body.specialties === "string"
        ? body.specialties
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];

    const user = await registerUserAccount({
      email: body.email,
      password: body.password,
      role,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      username: typeof body.username === "string" ? body.username : undefined,
      strictOnboarding: Boolean(body.strictOnboarding),
      degreeLevel:
        typeof body.degreeLevel === "string" ? body.degreeLevel.trim() : undefined,
      specialties,
    });

    await setSessionCookie(user.id);
    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
