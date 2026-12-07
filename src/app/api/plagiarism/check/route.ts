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
const MAX_CHECKS_PER_IP_WINDOW = 20;
const MAX_PASTED_TEXT_CHARS = 200_000;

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

    const user = await getCurrentUser();
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    let buffer: Buffer;
    let originalFilename = "Van_Ban_Kiem_Tra.txt";
    let authorInput = "";
    let tagsInput = "";
    let inputSource: "paste" | "file" = "paste";

    if (contentType.includes("application/json")) {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        throw new PlagiarismServiceError(
          "Dữ liệu JSON gửi lên không hợp lệ.",
          400,
          "INVALID_JSON"
        );
      }
      if ("file" in body && body.file) {
        throw new PlagiarismServiceError(
          "Công cụ ngoài trang chủ chỉ hỗ trợ dán hoặc nhập văn bản trực tiếp (không tải tệp lên).",
          400,
          "FILE_UPLOAD_DISABLED_ON_LANDING"
        );
      }
      const rawText = typeof body.text === "string" ? body.text.trim() : "";
      if (!rawText) {
        throw new PlagiarismServiceError(
          "Vui lòng dán hoặc nhập nội dung văn bản cần kiểm tra đạo văn & AI.",
          400,
          "MISSING_TEXT"
        );
      }
      if (rawText.length > MAX_PASTED_TEXT_CHARS) {
        throw new PlagiarismServiceError(
          "Văn bản dán trực tiếp vượt quá độ dài tối đa 200.000 ký tự.",
          413,
          "TEXT_TOO_LONG"
        );
      }
      buffer = Buffer.from(rawText, "utf8");
      authorInput = typeof body.author === "string" ? body.author : "";
      tagsInput = typeof body.tags === "string" ? body.tags : "";
      inputSource = "paste";
    } else {
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        throw new PlagiarismServiceError(
          "Vui lòng gửi văn bản trực tiếp dưới dạng JSON hoặc biểu mẫu hợp lệ.",
          400,
          "INVALID_BODY"
        );
      }

      const uploadedFile = formData.get("file");
      if (uploadedFile && typeof uploadedFile !== "string" && "arrayBuffer" in uploadedFile) {
        if (!user) {
          throw new PlagiarismServiceError(
            "Công cụ ngoài trang chủ chỉ hỗ trợ dán hoặc nhập văn bản trực tiếp (vui lòng đăng nhập để tải tệp kiểm tra toàn bài).",
            400,
            "FILE_UPLOAD_DISABLED_ON_LANDING"
          );
        }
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
        inputSource = "file";
      } else {
        const pasted = formData.get("text");
        const rawText = typeof pasted === "string" ? pasted.trim() : "";
        if (!rawText) {
          throw new PlagiarismServiceError(
            "Vui lòng dán hoặc nhập nội dung văn bản cần kiểm tra đạo văn & AI.",
            400,
            "MISSING_TEXT"
          );
        }
        if (rawText.length > MAX_PASTED_TEXT_CHARS) {
          throw new PlagiarismServiceError(
            "Văn bản dán trực tiếp vượt quá độ dài tối đa 200.000 ký tự.",
            413,
            "TEXT_TOO_LONG"
          );
        }
        buffer = Buffer.from(rawText, "utf8");
        inputSource = "paste";
      }

      const a = formData.get("author");
      authorInput = typeof a === "string" ? a : "";
      const t = formData.get("tags");
      tagsInput = typeof t === "string" ? t : "";
    }

    const author =
      authorInput.trim() ||
      (user ? user.displayAlias : "Khách kiểm tra AssignMart");
    const tags =
      tagsInput.trim() || "AssignMart,Giả lập Turnitin,Kiểm tra nguồn mở";

    const result = await runPlagiarismAndAiCheck({
      buffer,
      originalFilename,
      author,
      tags,
      inputSource,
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
