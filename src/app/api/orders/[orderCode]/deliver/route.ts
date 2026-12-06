import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { submitDeliverable } from "@/modules/orders/order.service";
import { uploadOrderDeliverable } from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export const maxDuration = 30;

const MAX_DELIVERABLE_BYTES = 40 * 1024 * 1024;

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const cleanCode = orderCode.trim().toUpperCase();
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const previewFile = formData.get("previewFile");
      const useSamePdfAsPreview =
        String(formData.get("useSamePdfAsPreview") || "") === "true";
      const requireTwoFiles =
        String(formData.get("requireTwoFiles") || "") === "1";
      const deliveryNoteRaw = formData.get("deliveryNote");
      const deliveryNote =
        typeof deliveryNoteRaw === "string" ? deliveryNoteRaw : undefined;

      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_DELIVERABLE_BYTES) {
          return NextResponse.json(
            { ok: false, error: "Tệp bản hoàn chỉnh vượt quá giới hạn 40MB." },
            { status: 400 }
          );
        }

        const isMainPdf =
          file.name.toLowerCase().endsWith(".pdf") ||
          file.type.toLowerCase() === "application/pdf";

        let previewPdfPayload:
          | { buffer: Buffer; filename: string; mimeType: string }
          | undefined;

        if (previewFile instanceof File && previewFile.size > 0) {
          if (previewFile.size > MAX_DELIVERABLE_BYTES) {
            return NextResponse.json(
              { ok: false, error: "Tệp PDF xem trước vượt quá giới hạn 40MB." },
              { status: 400 }
            );
          }
          const isPreviewPdf =
            previewFile.name.toLowerCase().endsWith(".pdf") ||
            previewFile.type.toLowerCase().includes("pdf");
          if (!isPreviewPdf) {
            return NextResponse.json(
              {
                ok: false,
                error:
                  "Tệp xem trước bắt buộc phải là định dạng .pdf để giữ đúng font tiếng Việt và trình bày.",
              },
              { status: 400 }
            );
          }
          previewPdfPayload = {
            buffer: Buffer.from(await previewFile.arrayBuffer()),
            filename: previewFile.name || "preview.pdf",
            mimeType: previewFile.type || "application/pdf",
          };
        } else if (requireTwoFiles && !(isMainPdf && useSamePdfAsPreview)) {
          return NextResponse.json(
            {
              ok: false,
              error:
                "Vui lòng đính kèm 1 tệp PDF xem trước cho khách kiểm tra cùng với tệp bản hoàn chỉnh.",
            },
            { status: 400 }
          );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await uploadOrderDeliverable({
          orderCode: cleanCode,
          uploaderId: user.id,
          buffer,
          filename: file.name || "deliverable.bin",
          mimeType: file.type || "application/octet-stream",
          previewPdf: previewPdfPayload,
          deliveryNote,
        });
        return NextResponse.json({ ok: true, ...result });
      }

      const delivery = await submitDeliverable({
        orderCode: cleanCode,
        actorId: user.id,
        deliveryNote,
      });
      return NextResponse.json({ ok: true, delivery });
    }

    const body = await request.json().catch(() => ({}));
    const delivery = await submitDeliverable({
      orderCode: cleanCode,
      actorId: user.id,
      deliveryNote:
        typeof body?.deliveryNote === "string" ? body.deliveryNote : undefined,
    });
    return NextResponse.json({ ok: true, delivery });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
