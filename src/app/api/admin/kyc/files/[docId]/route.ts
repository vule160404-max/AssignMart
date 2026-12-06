import path from "node:path";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getStorageObject,
  normalizeStorageKey,
  StorageKeyError,
} from "@/modules/storage/r2-storage.service";
import { apiErrorResponse } from "@/components/portal/api-error";

function guessContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".pdf") return "application/pdf";
  return "application/octet-stream";
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    await requireRole(["ADMIN"]);
    const { docId } = await context.params;
    const doc = await prisma.mentorKycDocument.findUnique({
      where: { id: docId },
    });

    if (!doc || !doc.privateStorageKey || doc.docType === "KYC_DOSSIER") {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy tệp hồ sơ xác minh." },
        { status: 404 }
      );
    }

    let safeKey: string;
    try {
      safeKey = normalizeStorageKey(doc.privateStorageKey);
    } catch (err) {
      if (err instanceof StorageKeyError) {
        return NextResponse.json(
          { ok: false, error: "Đường dẫn tệp không hợp lệ." },
          { status: 400 }
        );
      }
      throw err;
    }

    let buf: Buffer;
    try {
      buf = await getStorageObject(safeKey);
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Tệp minh chứng không còn trên hệ thống lưu trữ (hoặc hồ sơ gửi dạng mô tả văn bản).",
        },
        { status: 404 }
      );
    }

    const filename = path.basename(safeKey);
    const mime = guessContentType(filename);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${filename.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
