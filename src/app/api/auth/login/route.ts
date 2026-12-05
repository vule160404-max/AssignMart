import { NextResponse } from "next/server";
import { authenticateWithPassword, setSessionCookie } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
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
