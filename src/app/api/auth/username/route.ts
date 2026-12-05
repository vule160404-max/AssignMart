import { NextResponse } from "next/server";
import { requireRole, setUserUsername } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => null);
    if (!body || typeof body.username !== "string") {
      return NextResponse.json(
        {
          ok: false,
          error: "Vui lòng nhập Username tiếng Anh hợp lệ (3–24 ký tự a-z, 0-9).",
        },
        { status: 400 }
      );
    }

    const updated = await setUserUsername({
      userId: session.id,
      username: body.username,
    });

    return NextResponse.json({
      ok: true,
      user: updated,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
