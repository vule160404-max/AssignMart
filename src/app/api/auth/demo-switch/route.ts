import { NextResponse } from "next/server";
import { switchDemoPersonaByEmail } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const isProd = process.env.NODE_ENV === "production";
    const demoAllowedInProd =
      process.env.ENABLE_DEMO_SWITCH === "true" &&
      process.env.DISABLE_DEMO_SWITCH !== "true";
    if (
      process.env.DISABLE_DEMO_SWITCH === "true" ||
      (isProd && !demoAllowedInProd)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Chức năng chuyển nhanh tài khoản dùng thử đang tắt trên hệ thống.",
        },
        { status: 403 }
      );
    }

    const rl = checkRateLimit({
      scope: "auth:demo-switch",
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
    if (!body || typeof body.email !== "string" || !body.email.trim()) {
      return NextResponse.json(
        { ok: false, error: "Thiếu địa chỉ email tài khoản demo." },
        { status: 400 }
      );
    }

    const user = await switchDemoPersonaByEmail(body.email);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
