import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { submitDeliverable } from "@/modules/orders/order.service";
import { uploadOrderDeliverable } from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const cleanCode = orderCode.trim().toUpperCase();
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const deliveryNoteRaw = formData.get("deliveryNote");
      const deliveryNote =
        typeof deliveryNoteRaw === "string" ? deliveryNoteRaw : undefined;

      if (file instanceof File && file.size > 0) {
        if (file.size > 15 * 1024 * 1024) {
          return NextResponse.json(
            { ok: false, error: "Tệp bài làm không được vượt quá 15 MB." },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await uploadOrderDeliverable({
          orderCode: cleanCode,
          uploaderId: user.id,
          buffer,
          filename: file.name || "deliverable.pdf",
          mimeType: file.type || "application/octet-stream",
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
