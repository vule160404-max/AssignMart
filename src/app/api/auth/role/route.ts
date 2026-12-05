import { NextResponse } from "next/server";
import { requireRole, setSessionCookie, switchUserRole } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => null);
    const targetRole =
      body?.role === "MENTOR"
        ? "MENTOR"
        : body?.role === "CLIENT"
          ? "CLIENT"
          : null;

    if (!targetRole) {
      return NextResponse.json(
        {
          ok: false,
          error: "Vai trò chuyển đổi không hợp lệ (chỉ hỗ trợ Khách đặt bài hoặc Cộng tác viên).",
        },
        { status: 400 }
      );
    }

    const updated = await switchUserRole({
      userId: session.id,
      role: targetRole,
    });
    await setSessionCookie(updated.id);

    return NextResponse.json({
      ok: true,
      user: updated,
      redirectTo: updated.role === "MENTOR" ? "/mentor" : "/client",
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
