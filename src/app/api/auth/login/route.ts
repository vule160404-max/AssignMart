import { NextResponse } from "next/server";
import { authenticateWithPassword, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const rl = checkRateLimit({
      scope: "auth:login",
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
        { ok: false, error: "Vui lòng nhập đầy đủ email và mật khẩu." },
        { status: 400 }
      );
    }

    const user = await authenticateWithPassword(body.email, body.password);
    await setSessionCookie(user.id);

    return NextResponse.json({ ok: true, user });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
