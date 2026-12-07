import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  consumePlagiarismQuotaForBrowserScan,
  PlagiarismServiceError,
} from "@/modules/plagiarism/turnitin-sim.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new PlagiarismServiceError(
        "Vui lòng đăng nhập để thanh toán 25.000đ/lần kiểm tra toàn bài và xuất báo cáo PDF.",
        401,
        "AUTH_REQUIRED"
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      throw new PlagiarismServiceError("Dữ liệu gửi lên không hợp lệ.", 400, "INVALID_JSON");
    }

    const originalFilename =
      typeof body.originalFilename === "string" && body.originalFilename.trim()
        ? body.originalFilename.trim().slice(0, 120)
        : "Tai_Lieu.docx";
    const totalWords =
      typeof body.totalWords === "number" && Number.isFinite(body.totalWords)
        ? Math.max(1, Math.trunc(body.totalWords))
        : 0;
    const isVietnameseFile = Boolean(body.isVietnameseFile);
    const idempotencyKey =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : undefined;

    const consumed = await consumePlagiarismQuotaForBrowserScan({
      user: { id: user.id, role: user.role },
      originalFilename,
      totalWords,
      isVietnameseFile,
      idempotencyKey,
    });

    return NextResponse.json(
      { ok: true, ...consumed },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
