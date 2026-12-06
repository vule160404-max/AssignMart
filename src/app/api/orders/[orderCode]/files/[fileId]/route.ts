import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { streamProtectedOrderFile } from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderCode: string; fileId: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode, fileId } = await context.params;

    const file = await streamProtectedOrderFile({
      orderCode: orderCode.trim().toUpperCase(),
      fileId,
      requesterId: user.id,
    });

    // Final deliverables are strictly download-only (never rendered inline);
    // Watermarked PDF previews & images open inline inside the embedded viewer.
    const isFinalDeliverable = file.fileStage === "FINAL_DELIVERABLE";
    const isInlineView =
      !isFinalDeliverable &&
      (file.mimeType === "application/pdf" || file.mimeType.startsWith("image/"));

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Length": String(file.byteSize),
        "Content-Disposition": `${isInlineView ? "inline" : "attachment"}; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
