import { NextResponse } from "next/server";
import { switchDemoPersonaByEmail } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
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
