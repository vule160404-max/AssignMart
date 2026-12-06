import { NextResponse } from "next/server";
import { requireSessionUserId } from "@/lib/auth";
import {
  getOrderChatMessages,
  sendOrderMessage,
  type UploadedFileInput,
} from "@/modules/chat/chat.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const userId = await requireSessionUserId();
    const { orderCode } = await context.params;
    const url = new URL(request.url);
    const afterIso = url.searchParams.get("after") || undefined;
    const thread = await getOrderChatMessages({
      orderCode: orderCode.trim().toUpperCase(),
      requesterId: userId,
      afterIso,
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
    const userId = await requireSessionUserId();
    const { orderCode } = await context.params;
    const cleanCode = orderCode.trim().toUpperCase();
    const contentType = request.headers.get("content-type") || "";

    let text: string | undefined;
    let attachment: UploadedFileInput | undefined;

const MAX_CHAT_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15MB ceiling

    if (contentType.includes("multipart/form-data")) {
      const contentLen = Number(request.headers.get("content-length") || "0");
      if (Number.isFinite(contentLen) && contentLen > MAX_CHAT_ATTACHMENT_BYTES + 1_000_000) {
        return NextResponse.json(
          { ok: false, error: "Tệp đính kèm tin nhắn vượt quá giới hạn tối đa 15MB." },
          { status: 413 }
        );
      }
      const formData = await request.formData();
      const rawText = formData.get("text");
      text = typeof rawText === "string" ? rawText : undefined;

      const file = formData.get("file");
      // Never allow arbitrary fileStage spoofing (e.g. Client forging FINAL_DELIVERABLE via chat)
      const stage = "CHAT_ATTACHMENT" as const;

      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_CHAT_ATTACHMENT_BYTES) {
          return NextResponse.json(
            { ok: false, error: "Tệp đính kèm tin nhắn vượt quá giới hạn tối đa 15MB." },
            { status: 413 }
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
      senderId: userId,
      text,
      attachment,
    });

    return NextResponse.json({ ok: true, message }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
