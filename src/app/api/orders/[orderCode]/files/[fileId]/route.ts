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

    // Final deliverables & non-preview docs are strictly download-only;
    // ONLY watermarked PDF previews & Sharp-reencoded raster images open inline.
    const safeFilename = file.filename.replace(/["\r\n\\]/g, "_");
    const isRasterImage =
      file.mimeType === "image/png" ||
      file.mimeType === "image/jpeg" ||
      file.mimeType === "image/webp";
    const isPreviewPdf =
      file.fileStage === "WATERMARKED_PREVIEW" &&
      file.mimeType === "application/pdf";
    const isInlineView = isPreviewPdf || (file.fileStage !== "FINAL_DELIVERABLE" && isRasterImage);

    const responseMime = isInlineView
      ? file.mimeType
      : "application/octet-stream";

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": responseMime,
        "Content-Length": String(file.byteSize),
        "Content-Disposition": `${isInlineView ? "inline" : "attachment"}; filename="${safeFilename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": isInlineView
          ? "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'"
          : "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
