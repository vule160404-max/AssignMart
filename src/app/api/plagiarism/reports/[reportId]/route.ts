import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  fetchProxiedPlagiarismPdf,
  PlagiarismServiceError,
} from "@/modules/plagiarism/turnitin-sim.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new PlagiarismServiceError(
        "Vui lòng đăng nhập để xem và tải báo cáo PDF đầy đủ.",
        401,
        "AUTH_REQUIRED"
      );
    }

    const { reportId } = await context.params;
    const { searchParams } = new URL(request.url);
    const rawType = (searchParams.get("type") || "similarity").toLowerCase();
    if (rawType !== "similarity" && rawType !== "ai") {
      throw new PlagiarismServiceError(
        "Loại báo cáo không hợp lệ (chỉ chấp nhận 'similarity' hoặc 'ai').",
        400,
        "INVALID_REPORT_TYPE"
      );
    }

    const isAttachment = searchParams.get("download") === "1";

    const { buffer, downloadFilename } = await fetchProxiedPlagiarismPdf({
      reportId,
      type: rawType,
      requester: { id: user.id, role: user.role },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(buffer.length),
        "Content-Disposition": `${isAttachment ? "attachment" : "inline"}; filename="${downloadFilename}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
