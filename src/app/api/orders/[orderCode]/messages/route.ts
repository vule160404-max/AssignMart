import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  getOrderChatMessages,
  sendOrderMessage,
  type UploadedFileInput,
} from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const thread = await getOrderChatMessages({
      orderCode: orderCode.trim().toUpperCase(),
      requesterId: user.id,
    });
    return NextResponse.json({ ok: true, ...thread });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const { orderCode } = await context.params;
    const cleanCode = orderCode.trim().toUpperCase();
    const contentType = request.headers.get("content-type") || "";

    let text: string | undefined;
    let attachment: UploadedFileInput | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawText = formData.get("text");
      text = typeof rawText === "string" ? rawText : undefined;

      const file = formData.get("file");
      const rawStage = formData.get("fileStage");
      const stage =
        rawStage === "PROMPT_ATTACHMENT" ||
        rawStage === "HEARTBEAT_PROOF" ||
        rawStage === "FINAL_DELIVERABLE" ||
        rawStage === "CHAT_ATTACHMENT"
          ? rawStage
          : "CHAT_ATTACHMENT";

      if (file instanceof File && file.size > 0) {
        if (file.size > 15 * 1024 * 1024) {
          return NextResponse.json(
            { ok: false, error: "Tệp đính kèm không được vượt quá 15 MB." },
            { status: 400 }
          );
        }
        attachment = {
          buffer: Buffer.from(await file.arrayBuffer()),
          filename: file.name || "attachment.bin",
          mimeType: file.type || "application/octet-stream",
          fileStage: stage,
        };
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body || (typeof body.text !== "string" && !body.attachment)) {
        return NextResponse.json(
          { ok: false, error: "Nội dung tin nhắn không hợp lệ." },
          { status: 400 }
        );
      }
      text = typeof body.text === "string" ? body.text : undefined;
    }

    const message = await sendOrderMessage({
      orderCode: cleanCode,
      senderId: user.id,
      text,
      attachment,
    });

    return NextResponse.json({ ok: true, message }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
