import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { apiErrorResponse } from "@/components/portal/api-error";
import {
  MAX_PLAGIARISM_FILE_BYTES,
  PlagiarismServiceError,
  runPlagiarismAndAiCheck,
} from "@/modules/plagiarism/turnitin-sim.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CHECKS_PER_IP_WINDOW = 15;
const MAX_PASTED_TEXT_CHARS = 300_000;

const ipBuckets = new Map<string, number[]>();

function enforceCheckRateLimit(ip: string): void {
  const now = Date.now();
  if (ipBuckets.size > 2000) {
    for (const [k, stamps] of ipBuckets) {
      const fresh = stamps.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) ipBuckets.delete(k);
      else ipBuckets.set(k, fresh);
    }
  }
  const history = (ipBuckets.get(ip) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (history.length >= MAX_CHECKS_PER_IP_WINDOW) {
    throw new PlagiarismServiceError(
      "Bạn đã gửi quá nhiều yêu cầu kiểm tra liên tiếp. Vui lòng đợi vài phút rồi thử lại.",
      429,
      "RATE_LIMITED"
    );
  }
  history.push(now);
  ipBuckets.set(ip, history);
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export async function POST(request: Request) {
  try {
    enforceCheckRateLimit(getClientIp(request));

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number.parseInt(contentLengthHeader, 10);
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_PLAGIARISM_FILE_BYTES + 512 * 1024
      ) {
        throw new PlagiarismServiceError(
          "Dung lượng tải lên vượt quá giới hạn tối đa 15MB.",
          413,
          "PAYLOAD_TOO_LARGE"
        );
      }
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new PlagiarismServiceError(
        "Dữ liệu gửi lên không đúng định dạng biểu mẫu (multipart/form-data).",
        400,
        "INVALID_FORM_DATA"
      );
    }

    const uploadedFile = formData.get("file");
    const pastedText = formData.get("text");
    const authorField = formData.get("author");
    const tagsField = formData.get("tags");

    let buffer: Buffer;
    let originalFilename: string;

    if (uploadedFile && typeof uploadedFile === "object" && "arrayBuffer" in uploadedFile) {
      const fileObj = uploadedFile as File;
      if (fileObj.size === 0) {
        throw new PlagiarismServiceError("Tệp tải lên đang trống.", 400, "EMPTY_FILE");
      }
      if (fileObj.size > MAX_PLAGIARISM_FILE_BYTES) {
        throw new PlagiarismServiceError(
          "Tệp vượt quá giới hạn tối đa 15MB.",
          413,
          "FILE_TOO_LARGE"
        );
      }
      buffer = Buffer.from(await fileObj.arrayBuffer());
      originalFilename = fileObj.name || "Tai_Lieu.docx";
    } else if (typeof pastedText === "string" && pastedText.trim().length > 0) {
      const cleaned = pastedText.trim();
      if (cleaned.length > MAX_PASTED_TEXT_CHARS) {
        throw new PlagiarismServiceError(
          "Đoạn văn bản dán trực tiếp vượt quá độ dài cho phép (300.000 ký tự). Vui lòng tải lên dưới dạng tệp .docx hoặc .pdf.",
          413,
          "TEXT_TOO_LONG"
        );
      }
      buffer = Buffer.from(cleaned, "utf8");
      originalFilename = "Van_Ban_Truc_Tiep.txt";
    } else {
      throw new PlagiarismServiceError(
        "Vui lòng chọn tệp (.docx, .pdf, .txt, .md) hoặc dán nội dung văn bản cần kiểm tra.",
        400,
        "MISSING_INPUT"
      );
    }

    const user = await getCurrentUser();
    const author =
      typeof authorField === "string" && authorField.trim()
        ? authorField.trim()
        : user
          ? user.displayAlias
          : "Khách xem trước AssignMart";
    const tags =
      typeof tagsField === "string" && tagsField.trim()
        ? tagsField.trim()
        : "AssignMart,Giả lập Turnitin,Kiểm tra học thuật";

    const result = await runPlagiarismAndAiCheck({
      buffer,
      originalFilename,
      author,
      tags,
      user: user
        ? {
            id: user.id,
            role: user.role,
            username: user.username,
            publicCode: user.publicCode,
          }
        : null,
    });

    return NextResponse.json(
      { ok: true, result },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
