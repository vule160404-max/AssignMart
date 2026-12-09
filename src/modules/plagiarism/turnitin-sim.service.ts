import crypto from "node:crypto";
import path from "node:path";
import JSZip from "jszip";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import { recordUserActivity } from "@/modules/activity/activity.service";
import {
  renderFallbackTurnitinSimPdf,
  runCloudOpenSourceAndAiAnalysis,
  type CloudReportPdfSnapshot,
} from "./open-source-fallback";
import {
  isVietnameseDocumentText,
  VIETNAMESE_FILE_AI_BLOCKED_MESSAGE,
} from "./language-utils";
import type {
  PdfAiSpan,
  PdfSimilaritySpan,
  RichDocBlock,
} from "./turnitin-pdf-builder";

export { isVietnameseDocumentText, VIETNAMESE_FILE_AI_BLOCKED_MESSAGE };

export const GUEST_WORD_LIMIT = 250;
export const MAX_PLAGIARISM_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const FULL_REPORT_CHECK_PRICE_VND = 25_000;
export const FREE_FULL_CHECKS_PER_USER = 0;
export const ALLOWED_CHECK_EXTENSIONS = new Set([".docx", ".pdf", ".txt", ".md"]);
export const OPEN_SOURCE_PROVIDERS_COUNT = 16;

const CHECK_TIMEOUT_MS = 45_000;
const PDF_PROXY_TIMEOUT_MS = 15_000;
const HEALTH_PROBE_TIMEOUT_MS = 1_800;

export class PlagiarismServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "PLAGIARISM_ERROR") {
    super(message);
    this.name = "PlagiarismServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface MicroserviceTopSource {
  id?: number;
  name: string;
  category: string;
  pct: number;
  matched_words?: number;
  url?: string;
}

export interface MicroserviceCategory {
  label: string;
  pct: number;
}

export interface MicroserviceMatchGroup {
  name?: string;
  label?: string;
  code?: string;
  pct: number;
  count?: number;
  matched_words?: number;
}

export interface MicroserviceIntegrityFlag {
  flag_type: string;
  severity: string;
  count: number;
  description: string;
  page_count?: number;
  suspect_chars?: number;
}

export interface MicroserviceAiDetection {
  qualifying_words: number;
  below_threshold: boolean;
  low_score_masked: boolean;
  detected_pct: number | null;
  ai_only_pct: number;
  ai_revised_pct: number;
  raw_score: number;
  flagged_spans: number;
}

export interface AnnotatedTextSegment {
  text: string;
  highlight: "none" | "ai_only" | "ai_revised" | "similarity" | "both";
  sourceIdx?: number;
}

export interface RawMicroserviceCheckResponse {
  submission_id: string;
  submission_date: string;
  download_date: string;
  overall_similarity_pct: number;
  matched_words?: number;
  qualifying_words?: number;
  queried_providers?: string[];
  candidate_sources_evaluated?: number;
  top_sources: MicroserviceTopSource[];
  categories: MicroserviceCategory[];
  match_groups: MicroserviceMatchGroup[];
  integrity_flags: MicroserviceIntegrityFlag[];
  ai_detection: MicroserviceAiDetection;
  body_blocks?: Array<{ block_idx: number; kind: string; words: string[] }>;
  similarity_spans?: Array<{
    block_idx: number;
    word_start: number;
    word_end: number;
    source_idx: number;
    group_key?: string;
  }>;
  ai_spans?: Array<{
    block_idx: number;
    word_start: number;
    word_end: number;
    label: string;
    confidence?: number;
  }>;
  similarity_pdf?: string;
  ai_pdf?: string;
  analysis_json?: string;
}

export interface StoredPlagiarismReportMeta {
  reportId: string;
  userId: string;
  engineMode?: "LOCAL_PYTHON" | "CLOUD_OPEN_SOURCE" | "BROWSER_OPEN_SOURCE";
  originalFilename: string;
  submissionId: string;
  submissionDate: string;
  downloadDate: string;
  overallSimilarityPct: number;
  aiDetectedPct: number | null;
  aiBlockedForVietnameseFile?: boolean;
  totalWords: number;
  similarityPdfBasename: string;
  aiPdfBasename: string;
  serviceBaseUrl: string;
  pdfSnapshot?: CloudReportPdfSnapshot;
  createdAt: string;
}

export interface UserPlagiarismQuotaState {
  usedCount: number;
  lastReportId: string | null;
  updatedAt: string;
}

export interface PlagiarismCheckPublicDto {
  mode: "GUEST_500_PREVIEW" | "QUOTA_EXHAUSTED_500_PREVIEW" | "AUTHENTICATED_FULL_REPORT";
  engineMode: "LOCAL_PYTHON" | "CLOUD_OPEN_SOURCE" | "BROWSER_OPEN_SOURCE";
  queriedProviders: string[];
  candidateSourcesEvaluated: number;
  submissionId: string;
  submissionDate: string;
  downloadDate: string;
  originalFilename: string;
  totalWords: number;
  analyzedWords: number;
  wordLimit: number | null;
  isTruncatedTo500: boolean;
  hiddenWordCount: number;
  visibleTextPreview: string;
  blurredOverflowText: string;
  annotatedSegments: AnnotatedTextSegment[];
  overallSimilarityPct: number;
  matchedWords: number;
  humanPct: number;
  aiBlockedForVietnameseFile: boolean;
  aiBlockedReason: string | null;
  aiDetection: {
    detectedPct: number | null;
    aiOnlyPct: number;
    aiRevisedPct: number;
    flaggedSpans: number;
    belowThreshold: boolean;
    usedNeuralModel?: boolean;
    neuralModelId?: string | null;
  };
  topSources: MicroserviceTopSource[];
  hiddenSourcesCount: number;
  categories: MicroserviceCategory[];
  matchGroups: MicroserviceMatchGroup[];
  integrityFlags: MicroserviceIntegrityFlag[];
  canDownloadPdfs: boolean;
  reportId: string | null;
  similarityPdfViewUrl: string | null;
  similarityPdfDownloadUrl: string | null;
  aiPdfViewUrl: string | null;
  aiPdfDownloadUrl: string | null;
  remainingFreeFullChecks: number;
  /** Structured blocks & spans for faithful turnitin-report-gen PDF rendering */
  fileSizeBytes?: number;
  aiQualifyingWords?: number;
  aiLowScoreMasked?: boolean;
  pdfBlocks?: RichDocBlock[];
  pdfSimSpans?: PdfSimilaritySpan[];
  pdfAiSpans?: PdfAiSpan[];
}

function quotaSettingKey(userId: string): string {
  return `PLAGIARISM_QUOTA:${userId}`;
}

function reportSettingKey(reportId: string): string {
  return `PLAGIARISM_REPORT:${reportId}`;
}

function getCandidateServiceUrls(): string[] {
  const configured = process.env.TURNITIN_SERVICE_URL?.trim();
  if (configured) {
    return [configured.replace(/\/+$/, "")];
  }
  // Never probe localhost loopback ports on Vercel/Render/Netlify cloud runtimes
  if (
    process.env.VERCEL === "1" ||
    process.env.VERCEL === "true" ||
    process.env.RENDER === "true" ||
    process.env.NETLIFY === "true"
  ) {
    return [];
  }
  // Spec primary endpoint is 127.0.0.1:8080; 127.0.0.1:8088 is local fallback when Windows AgentService occupies 8080
  return ["http://127.0.0.1:8080", "http://127.0.0.1:8088"];
}

export async function resolveActiveTurnitinServiceUrl(): Promise<string> {
  const candidates = getCandidateServiceUrls();
  if (candidates.length === 0) {
    return "";
  }
  if (candidates.length === 1) {
    return candidates[0];
  }
  for (const base of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HEALTH_PROBE_TIMEOUT_MS);
    try {
      const res = await fetch(`${base}/api/stats`, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.ok) {
        return base;
      }
    } catch {
      // Try next local port candidate
    } finally {
      clearTimeout(timer);
    }
  }
  return candidates[0];
}

export async function checkTurnitinServiceHealth(): Promise<{
  online: boolean;
  pythonOnline: boolean;
  baseUrl: string;
  openSourceProvidersCount: number;
}> {
  const candidates = getCandidateServiceUrls();
  for (const base of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HEALTH_PROBE_TIMEOUT_MS);
    try {
      const res = await fetch(`${base}/api/stats`, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.ok) {
        return {
          online: true,
          pythonOnline: true,
          baseUrl: base,
          openSourceProvidersCount: OPEN_SOURCE_PROVIDERS_COUNT,
        };
      }
    } catch {
      // Ignore probe error
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    online: true,
    pythonOnline: false,
    baseUrl: candidates[0] || "",
    openSourceProvidersCount: OPEN_SOURCE_PROVIDERS_COUNT,
  };
}

export async function getUserPlagiarismQuota(
  userId: string,
  role?: string
): Promise<{
  freeChecksLimit: number;
  freeChecksUsed: number;
  remainingFreeFullChecks: number;
  paidChecksCount: number;
  fullCheckPriceVnd: number;
  availableBalance: number;
  canAffordFullCheck: boolean;
  isUnlimitedAdmin: boolean;
  lastReport: StoredPlagiarismReportMeta | null;
}> {
  const isUnlimitedAdmin = role === "ADMIN";
  const [row, wallet] = await Promise.all([
    prisma.systemSetting
      .findUnique({ where: { key: quotaSettingKey(userId) } })
      .catch(() => null),
    prisma.wallet
      .findUnique({
        where: { userId },
        select: { availableBalance: true },
      })
      .catch(() => null),
  ]);

  let usedCount = 0;
  let lastReportId: string | null = null;
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value) as Partial<UserPlagiarismQuotaState>;
      usedCount =
        typeof parsed.usedCount === "number" && Number.isFinite(parsed.usedCount)
          ? Math.max(0, Math.trunc(parsed.usedCount))
          : 0;
      lastReportId =
        typeof parsed.lastReportId === "string" && parsed.lastReportId
          ? parsed.lastReportId
          : null;
    } catch {
      usedCount = 0;
    }
  }

  let lastReport: StoredPlagiarismReportMeta | null = null;
  if (lastReportId) {
    lastReport = await getStoredPlagiarismReport(lastReportId).catch(() => null);
    if (lastReport && lastReport.userId !== userId && !isUnlimitedAdmin) {
      lastReport = null;
    }
  }

  const availableBalance = toSafeVndNumber(wallet?.availableBalance ?? 0n);
  const remaining = isUnlimitedAdmin
    ? 999
    : Math.max(0, FREE_FULL_CHECKS_PER_USER - usedCount);
  const canAffordFullCheck =
    isUnlimitedAdmin || availableBalance >= FULL_REPORT_CHECK_PRICE_VND;

  return {
    freeChecksLimit: FREE_FULL_CHECKS_PER_USER,
    freeChecksUsed: usedCount,
    remainingFreeFullChecks: remaining,
    paidChecksCount: usedCount,
    fullCheckPriceVnd: FULL_REPORT_CHECK_PRICE_VND,
    availableBalance,
    canAffordFullCheck,
    isUnlimitedAdmin,
    lastReport,
  };
}

async function chargeFullReportWalletFee(params: {
  userId: string;
  role?: string;
  submissionId: string;
  originalFilename: string;
  idempotencyKey?: string;
}): Promise<{
  chargedVnd: number;
  availableBalanceAfter: number;
  wasAlreadyCharged: boolean;
}> {
  if (params.role === "ADMIN") {
    const wallet = await prisma.wallet
      .findUnique({
        where: { userId: params.userId },
        select: { availableBalance: true },
      })
      .catch(() => null);
    return {
      chargedVnd: 0,
      availableBalanceAfter: toSafeVndNumber(wallet?.availableBalance ?? 0n),
      wasAlreadyCharged: false,
    };
  }

  const cleanFilename = path.basename(params.originalFilename || "Tai_Lieu.docx").slice(0, 80);
  const rawIdem = (params.idempotencyKey || "").trim();
  const cleanIdemKey =
    rawIdem && /^[a-zA-Z0-9:_-]{8,96}$/.test(rawIdem)
      ? `plag_${params.userId}_${rawIdem}`
      : null;

  const feeBig = BigInt(FULL_REPORT_CHECK_PRICE_VND);

  const txResult = await prisma.$transaction(async (db) => {
    const wallet = await db.wallet.findUnique({
      where: { userId: params.userId },
      select: { id: true, availableBalance: true },
    });

    if (cleanIdemKey) {
      const existing = await db.ledgerEntry.findUnique({
        where: { idempotencyKey: cleanIdemKey },
        select: { id: true, walletId: true },
      });
      if (existing && wallet && existing.walletId === wallet.id) {
        return {
          chargedVnd: 0,
          availableBalanceAfter: toSafeVndNumber(wallet.availableBalance),
          wasAlreadyCharged: true,
        };
      }
    }

    if (!wallet || wallet.availableBalance < feeBig) {
      throw new PlagiarismServiceError(
        `Số dư ví không đủ ${FULL_REPORT_CHECK_PRICE_VND.toLocaleString("vi-VN")}đ để quét toàn bài và xuất báo cáo PDF. Vui lòng nạp thêm vào ví.`,
        402,
        "INSUFFICIENT_BALANCE"
      );
    }

    const debited = await db.wallet.updateMany({
      where: {
        id: wallet.id,
        availableBalance: { gte: feeBig },
      },
      data: {
        availableBalance: { decrement: feeBig },
      },
    });

    if (debited.count === 0) {
      throw new PlagiarismServiceError(
        `Số dư ví không đủ ${FULL_REPORT_CHECK_PRICE_VND.toLocaleString("vi-VN")}đ để quét toàn bài và xuất báo cáo PDF. Vui lòng nạp thêm vào ví.`,
        402,
        "INSUFFICIENT_BALANCE"
      );
    }

    const updatedWallet = await db.wallet.findUniqueOrThrow({
      where: { id: wallet.id },
      select: { id: true, availableBalance: true },
    });

    await db.ledgerEntry.create({
      data: {
        walletId: updatedWallet.id,
        entryType: "PLAGIARISM_CHECK_FEE",
        bucket: "AVAILABLE",
        direction: "DEBIT",
        amount: feeBig,
        balanceAfter: updatedWallet.availableBalance,
        referenceCode: params.submissionId,
        idempotencyKey: cleanIdemKey,
        note: `Thanh toán ${FULL_REPORT_CHECK_PRICE_VND.toLocaleString("vi-VN")}đ kiểm tra Turnitin & xuất báo cáo PDF (${cleanFilename})`,
      },
    });

    await db.ledgerEntry.create({
      data: {
        walletId: null,
        entryType: "PLATFORM_FEE",
        bucket: "PLATFORM_FEE",
        direction: "CREDIT",
        amount: feeBig,
        balanceAfter: 0n,
        referenceCode: params.submissionId,
        idempotencyKey: cleanIdemKey ? `${cleanIdemKey}:fee` : null,
        note: `Doanh thu phí kiểm tra Turnitin & xuất PDF (${cleanFilename})`,
      },
    });

    return {
      chargedVnd: FULL_REPORT_CHECK_PRICE_VND,
      availableBalanceAfter: toSafeVndNumber(updatedWallet.availableBalance),
      wasAlreadyCharged: false,
    };
  }, DB_TX_OPTIONS);

  if (txResult.chargedVnd > 0) {
    await recordUserActivity({
      userId: params.userId,
      actionType: "PLAGIARISM_CHECK_PAID",
      title: `Thanh toán Check Turnitin & xuất PDF -${FULL_REPORT_CHECK_PRICE_VND.toLocaleString("vi-VN")}đ`,
      detail: `Xuất báo cáo PDF cho tệp ${cleanFilename} (Mã bài: ${params.submissionId})`,
      amountVnd: -FULL_REPORT_CHECK_PRICE_VND,
    }).catch(() => undefined);
  }

  return txResult;
}

export async function getStoredPlagiarismReport(
  reportId: string
): Promise<StoredPlagiarismReportMeta | null> {
  const cleanId = reportId.trim();
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(cleanId)) {
    return null;
  }
  const row = await prisma.systemSetting
    .findUnique({ where: { key: reportSettingKey(cleanId) } })
    .catch(() => null);
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value) as StoredPlagiarismReportMeta;
  } catch {
    return null;
  }
}

function hasExecutableMagicBytes(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0x4d && buf[1] === 0x5a) return true; // MZ PE
  if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return true; // ELF
  }
  return false;
}

export function validateUploadExtensionAndMagic(
  filename: string,
  buffer: Buffer
): { ext: ".docx" | ".pdf" | ".txt" | ".md"; safeStem: string } {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new PlagiarismServiceError("Tệp tải lên đang trống.", 400, "EMPTY_FILE");
  }
  if (buffer.length > MAX_PLAGIARISM_FILE_BYTES) {
    throw new PlagiarismServiceError(
      "Tệp vượt quá giới hạn tối đa 15MB.",
      413,
      "FILE_TOO_LARGE"
    );
  }
  if (hasExecutableMagicBytes(buffer)) {
    throw new PlagiarismServiceError(
      "Định dạng tệp thực thi không được phép tải lên.",
      400,
      "INVALID_BINARY"
    );
  }

  const rawExt = path.extname(filename || "").toLowerCase();
  if (!ALLOWED_CHECK_EXTENSIONS.has(rawExt)) {
    throw new PlagiarismServiceError(
      "Chỉ hỗ trợ các định dạng .docx, .pdf, .txt hoặc .md.",
      400,
      "UNSUPPORTED_EXTENSION"
    );
  }

  const ext = rawExt as ".docx" | ".pdf" | ".txt" | ".md";

  if (ext === ".docx") {
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x50 ||
      buffer[1] !== 0x4b ||
      buffer[2] !== 0x03 ||
      buffer[3] !== 0x04
    ) {
      throw new PlagiarismServiceError(
        "Tệp .docx không đúng cấu trúc Word hợp lệ (lưu ý: nếu đang dùng .doc cũ, vui lòng lưu sang .docx hoặc .pdf).",
        400,
        "INVALID_DOCX"
      );
    }
  } else if (ext === ".pdf") {
    const head = buffer.subarray(0, Math.min(1024, buffer.length)).toString("latin1");
    if (!head.includes("%PDF-")) {
      throw new PlagiarismServiceError(
        "Tệp .pdf không đúng định dạng PDF hợp lệ.",
        400,
        "INVALID_PDF"
      );
    }
  } else {
    // .txt or .md — reject binary null-byte files disguised as text
    const probe = buffer.subarray(0, Math.min(4096, buffer.length));
    if (probe.includes(0x00)) {
      throw new PlagiarismServiceError(
        "Tệp văn bản (.txt/.md) chứa dữ liệu nhị phân không hợp lệ.",
        400,
        "INVALID_TEXT"
      );
    }
  }

  const base = path.basename(filename, rawExt);
  const safeStem =
    base
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "Bai_Nop";

  return { ext, safeStem };
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : " ";
    });
}

export async function extractReadableTextForWordGate(
  buffer: Buffer,
  ext: ".docx" | ".pdf" | ".txt" | ".md"
): Promise<string | null> {
  if (ext === ".txt" || ext === ".md") {
    return buffer.toString("utf8").replace(/\u0000/g, "").normalize("NFC").trim();
  }

  if (ext === ".docx") {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new PlagiarismServiceError(
        "Không thể đọc tệp .docx (tệp bị lỗi hoặc đặt mật khẩu).",
        400,
        "CORRUPT_DOCX"
      );
    }
    const entries = Object.keys(zip.files);
    if (entries.length > 600 || !zip.file("word/document.xml")) {
      throw new PlagiarismServiceError(
        "Cấu trúc tệp .docx không hợp lệ.",
        400,
        "INVALID_DOCX_STRUCTURE"
      );
    }
    const docEntry = zip.file("word/document.xml")!;
    const xml = await new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let bytes = 0;
      let done = false;
      const stream = docEntry.nodeStream("nodebuffer");
      stream.on("data", (chunk: Buffer) => {
        if (done) return;
        bytes += chunk.length;
        if (bytes > 10 * 1024 * 1024) {
          done = true;
          stream.pause();
          reject(
            new PlagiarismServiceError(
              "Nội dung giải nén .docx vượt quá giới hạn an toàn.",
              413,
              "DOCX_TOO_LARGE"
            )
          );
          return;
        }
        chunks.push(chunk);
      });
      stream.on("end", () => {
        if (!done) {
          done = true;
          resolve(Buffer.concat(chunks).toString("utf8"));
        }
      });
      stream.on("error", (err) => {
        if (!done) {
          done = true;
          reject(err);
        }
      });
    });

    const withBreaks = xml
      .replace(/<w:tab\b[^>]*\/>/g, " ")
      .replace(/<w:br\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, "");
    return decodeXmlEntities(withBreaks)
      .normalize("NFC")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n\n")
      .trim();
  }

  // For .pdf, let the Python microservice's pdfminer.six extract exact blocks/qualifying_words
  return null;
}

export function splitTextAtWordLimit(
  fullText: string,
  limit: number = GUEST_WORD_LIMIT
): {
  totalWords: number;
  analyzedWords: number;
  hiddenWordCount: number;
  firstLimitText: string;
  blurredPreviewSample: string;
} {
  const normalized = fullText.trim();
  if (!normalized) {
    return {
      totalWords: 0,
      analyzedWords: 0,
      hiddenWordCount: 0,
      firstLimitText: "",
      blurredPreviewSample: "",
    };
  }

  // Tokenize keeping whitespace so paragraph structure stays intact in both 500-word preview & blurred overflow
  const parts = normalized.split(/(\s+)/);
  let wordCount = 0;
  const visibleParts: string[] = [];
  const overflowParts: string[] = [];
  let overflowWordCount = 0;

  for (const token of parts) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      if (wordCount < limit) {
        visibleParts.push(token);
      } else if (overflowWordCount > 0 && overflowWordCount < 240) {
        overflowParts.push(token.includes("\n") ? "\n\n" : " ");
      }
      continue;
    }
    wordCount += 1;
    if (wordCount <= limit) {
      visibleParts.push(token);
    } else if (overflowWordCount < 240) {
      overflowWordCount += 1;
      overflowParts.push(token);
    }
  }

  return {
    totalWords: wordCount,
    analyzedWords: Math.min(wordCount, limit),
    hiddenWordCount: Math.max(0, wordCount - limit),
    firstLimitText: visibleParts.join("").trim(),
    blurredPreviewSample: overflowParts.join("").trim(),
  };
}

function buildAnnotatedSegmentsFromResponse(
  rawData: RawMicroserviceCheckResponse,
  fallbackPlainText: string
): AnnotatedTextSegment[] {
  const blocks = rawData.body_blocks;
  if (!blocks || blocks.length === 0) {
    const cleaned = fallbackPlainText.trim();
    return cleaned ? [{ text: cleaned, highlight: "none" }] : [];
  }

  const simByBlock = new Map<number, Map<number, number>>();
  for (const sp of rawData.similarity_spans ?? []) {
    let m = simByBlock.get(sp.block_idx);
    if (!m) {
      m = new Map<number, number>();
      simByBlock.set(sp.block_idx, m);
    }
    for (let w = sp.word_start; w < sp.word_end; w += 1) {
      if (!m.has(w)) m.set(w, sp.source_idx);
    }
  }

  const aiByBlock = new Map<number, Map<number, "ai_only" | "ai_revised">>();
  for (const sp of rawData.ai_spans ?? []) {
    let m = aiByBlock.get(sp.block_idx);
    if (!m) {
      m = new Map<number, "ai_only" | "ai_revised">();
      aiByBlock.set(sp.block_idx, m);
    }
    const label: "ai_only" | "ai_revised" =
      sp.label === "ai_only" ? "ai_only" : "ai_revised";
    for (let w = sp.word_start; w < sp.word_end; w += 1) {
      const prev = m.get(w);
      if (!prev || label === "ai_only") m.set(w, label);
    }
  }

  const segments: AnnotatedTextSegment[] = [];
  blocks.forEach((blk, bIdx) => {
    if (!blk.words || blk.words.length === 0) return;
    const simMap = simByBlock.get(blk.block_idx);
    const aiMap = aiByBlock.get(blk.block_idx);

    let curHighlight: AnnotatedTextSegment["highlight"] | null = null;
    let curSourceIdx: number | undefined;
    let curWords: string[] = [];

    const flush = () => {
      if (curWords.length === 0 || curHighlight === null) return;
      const prefix =
        segments.length > 0 && !segments[segments.length - 1].text.endsWith("\n")
          ? " "
          : "";
      segments.push({
        text: `${prefix}${curWords.join(" ")}`,
        highlight: curHighlight,
        ...(curSourceIdx !== undefined ? { sourceIdx: curSourceIdx } : {}),
      });
      curWords = [];
    };

    for (let wi = 0; wi < blk.words.length; wi += 1) {
      const srcIdx = simMap?.get(wi);
      const aiLbl = aiMap?.get(wi);
      let hl: AnnotatedTextSegment["highlight"] = "none";
      if (srcIdx !== undefined && aiLbl) hl = "both";
      else if (srcIdx !== undefined) hl = "similarity";
      else if (aiLbl) hl = aiLbl;

      if (curHighlight !== null && (hl !== curHighlight || srcIdx !== curSourceIdx)) {
        flush();
      }
      curHighlight = hl;
      curSourceIdx = srcIdx;
      curWords.push(blk.words[wi]);
    }
    flush();

    if (bIdx < blocks.length - 1) {
      segments.push({ text: "\n\n", highlight: "none" });
    }
  });

  if (segments.length === 0 && fallbackPlainText.trim()) {
    return [{ text: fallbackPlainText.trim(), highlight: "none" }];
  }
  return segments;
}

function trimSegmentsForStorage(
  segments: AnnotatedTextSegment[],
  maxChars = 32_000
): AnnotatedTextSegment[] {
  const out: AnnotatedTextSegment[] = [];
  let total = 0;
  for (const seg of segments) {
    if (total >= maxChars) break;
    const remain = maxChars - total;
    if (seg.text.length <= remain) {
      out.push(seg);
      total += seg.text.length;
    } else {
      out.push({ ...seg, text: `${seg.text.slice(0, remain)}...` });
      total = maxChars;
    }
  }
  return out;
}

function buildSyntheticPdfBlurSample(hiddenWords: number): string {
  if (hiddenWords <= 0) return "";
  const filler =
    "Phần nội dung tiếp theo trong tài liệu PDF của bạn vượt quá ngưỡng 250 từ xem trước miễn phí ngoài trang chủ. Đăng nhập bằng tài khoản Google để hệ thống đối chiếu toàn bộ các trang còn lại, kiểm tra chi tiết từng đoạn trùng lặp nguồn học thuật, đánh giá văn phong AI và tải trọn bộ 2 báo cáo PDF.";
  return `${filler} ${filler}`.slice(0, 520);
}

export async function runPlagiarismAndAiCheck(params: {
  buffer: Buffer;
  originalFilename: string;
  author?: string;
  tags?: string;
  inputSource?: "paste" | "file";
  user: { id: string; role: string; username?: string | null; publicCode: string } | null;
}): Promise<PlagiarismCheckPublicDto> {
  const { ext, safeStem } = validateUploadExtensionAndMagic(
    params.originalFilename,
    params.buffer
  );
  const resolvedInputSource: "paste" | "file" =
    params.inputSource ??
    (ext === ".docx" || ext === ".pdf" ? "file" : "paste");

  // Determine whether this call executes as FULL report (consumes 1 free credit for logged-in user)
  // or 500-word preview (guest OR logged-in user who already used their 1 free check).
  let quotaInfo: Awaited<ReturnType<typeof getUserPlagiarismQuota>> | null = null;
  let useFullMode = false;

  if (params.user && resolvedInputSource === "file") {
    quotaInfo = await getUserPlagiarismQuota(params.user.id, params.user.role);
    if (!quotaInfo.canAffordFullCheck) {
      throw new PlagiarismServiceError(
        `Số dư ví không đủ ${FULL_REPORT_CHECK_PRICE_VND.toLocaleString("vi-VN")}đ để quét toàn bài và xuất báo cáo PDF. Vui lòng nạp thêm vào ví.`,
        402,
        "INSUFFICIENT_BALANCE"
      );
    }
    useFullMode = true;
  } else if (params.user) {
    quotaInfo = await getUserPlagiarismQuota(params.user.id, params.user.role);
    useFullMode = false;
  }

  const extractedText = await extractReadableTextForWordGate(params.buffer, ext);
  const splitInfo =
    extractedText !== null ? splitTextAtWordLimit(extractedText, GUEST_WORD_LIMIT) : null;

  if (splitInfo && splitInfo.totalWords < 15) {
    throw new PlagiarismServiceError(
      "Nội dung văn bản quá ngắn (cần tối thiểu 15 từ để phân tích trùng lặp & văn phong AI).",
      400,
      "TEXT_TOO_SHORT"
    );
  }

  const runToken = crypto.randomBytes(4).toString("hex").toUpperCase();
  let forwardBuffer = params.buffer;
  let forwardFilename = `AM_${runToken}_${safeStem}${ext}`;

  // Enforce the 500-word analysis ceiling when running in preview mode on >500-word extracted docs
  if (!useFullMode && splitInfo && splitInfo.totalWords > GUEST_WORD_LIMIT) {
    forwardBuffer = Buffer.from(splitInfo.firstLimitText, "utf8");
    forwardFilename = `AM_${runToken}_${safeStem}_500w.txt`;
  }

  const textForCloudFallback =
    !useFullMode && splitInfo && splitInfo.totalWords > GUEST_WORD_LIMIT
      ? splitInfo.firstLimitText
      : extractedText;

  const health = await checkTurnitinServiceHealth();
  const baseUrl = health.baseUrl;
  const cleanAuthor = (params.author || "AssignMart Academic Check")
    .trim()
    .slice(0, 80);
  const cleanTags = (params.tags || "AssignMart,Academic Check")
    .trim()
    .slice(0, 120);

  let rawData: RawMicroserviceCheckResponse | null = null;
  let engineMode: "LOCAL_PYTHON" | "CLOUD_OPEN_SOURCE" = "LOCAL_PYTHON";

  if (health.pythonOnline) {
    const query = new URLSearchParams({
      filename: forwardFilename,
      author: cleanAuthor,
      tags: cleanTags,
      online: "1",
      excl_bib: "1",
      excl_quotes: "0",
      force_ai: "1", // Ensures numeric AI evaluation even on <=500-word previews
      min_words: "7",
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    try {
      const res = await fetch(`${baseUrl}/api/check?${query.toString()}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(forwardBuffer.length),
        },
        body: new Uint8Array(forwardBuffer),
        signal: controller.signal,
        cache: "no-store",
      });

      if (res.ok) {
        rawData = (await res.json()) as RawMicroserviceCheckResponse;
        engineMode = "LOCAL_PYTHON";
      } else if (!textForCloudFallback) {
        throw new PlagiarismServiceError(
          `Máy chủ phân tích cục bộ trả về mã lỗi HTTP ${res.status}.`,
          502,
          "UPSTREAM_HTTP_ERROR"
        );
      }
    } catch (err) {
      if (err instanceof PlagiarismServiceError) {
        throw err;
      }
      if (!textForCloudFallback) {
        if (err instanceof Error && err.name === "AbortError") {
          throw new PlagiarismServiceError(
            "Quá thời gian chờ phân tích (45 giây). Vui lòng thử lại với nội dung gọn hơn.",
            504,
            "UPSTREAM_TIMEOUT"
          );
        }
        throw new PlagiarismServiceError(
          "Máy chủ phân tích trùng lặp & văn phong AI cục bộ hiện chưa bật hoặc đang bảo trì. Vui lòng thử lại sau ít phút.",
          503,
          "SERVICE_UNAVAILABLE"
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (!rawData) {
    if (!textForCloudFallback) {
      throw new PlagiarismServiceError(
        "Máy chủ phân tích cục bộ hiện không phản hồi để đọc tệp PDF này. Vui lòng dán trực tiếp văn bản để quét qua hệ thống nguồn mở.",
        503,
        "SERVICE_UNAVAILABLE"
      );
    }
    rawData = await runCloudOpenSourceAndAiAnalysis(textForCloudFallback, {
      minMatchWords: 7,
    });
    engineMode = "CLOUD_OPEN_SOURCE";
  }

  const reportedWords = Math.max(
    0,
    Math.trunc(rawData.qualifying_words ?? rawData.ai_detection?.qualifying_words ?? 0)
  );
  const totalWords = splitInfo ? splitInfo.totalWords : reportedWords;

  if (totalWords < 10) {
    throw new PlagiarismServiceError(
      "Không trích xuất được đủ văn bản từ tệp tải lên (có thể là file PDF scan ảnh không có lớp chữ).",
      400,
      "NO_EXTRACTABLE_TEXT"
    );
  }

  const textForLangCheck =
    extractedText ||
    (rawData.body_blocks ?? []).map((b) => b.words.join(" ")).join(" ");
  const aiBlockedForVietnameseFile = Boolean(
    params.user &&
      resolvedInputSource === "file" &&
      isVietnameseDocumentText(textForLangCheck)
  );
  const aiBlockedReason = aiBlockedForVietnameseFile
    ? VIETNAMESE_FILE_AI_BLOCKED_MESSAGE
    : null;

  const aiPctRaw =
    rawData.ai_detection?.detected_pct !== null &&
    rawData.ai_detection?.detected_pct !== undefined
      ? Number(rawData.ai_detection.detected_pct)
      : Math.round((rawData.ai_detection?.raw_score ?? 0) * 100);
  const aiDetectedPct: number | null = aiBlockedForVietnameseFile
    ? null
    : Math.max(0, Math.min(100, Math.round(aiPctRaw)));

  const similarityPct = Math.max(
    0,
    Math.min(100, Math.round(Number(rawData.overall_similarity_pct ?? 0)))
  );
  const humanPct = aiDetectedPct === null ? 0 : Math.max(0, 100 - aiDetectedPct);
  const queriedProviders =
    Array.isArray(rawData.queried_providers) && rawData.queried_providers.length > 0
      ? rawData.queried_providers
      : [
          "crossref",
          "openalex",
          "semanticscholar",
          "arxiv",
          "europepmc",
          "doaj",
          "zenodo",
          "hal",
          "wikipedia-en",
        ];
  const candidateSourcesEvaluated = Math.max(
    0,
    Math.trunc(rawData.candidate_sources_evaluated ?? (rawData.top_sources?.length ?? 0))
  );
  const aiOnlyPct = aiBlockedForVietnameseFile
    ? 0
    : Math.max(0, Math.round(rawData.ai_detection?.ai_only_pct ?? 0));
  const aiRevisedPct = aiBlockedForVietnameseFile
    ? 0
    : Math.max(0, Math.round(rawData.ai_detection?.ai_revised_pct ?? 0));
  const flaggedSpans = aiBlockedForVietnameseFile
    ? 0
    : Math.max(0, Math.trunc(rawData.ai_detection?.flagged_spans ?? 0));
  const matchedWords = Math.max(0, Math.trunc(rawData.matched_words ?? 0));

  const fallbackVisibleForHighlight = useFullMode
    ? extractedText || ""
    : splitInfo?.firstLimitText || "";
  const sanitizedRawForHighlight: RawMicroserviceCheckResponse =
    aiBlockedForVietnameseFile ? { ...rawData, ai_spans: [] } : rawData;
  const annotatedSegments = buildAnnotatedSegmentsFromResponse(
    sanitizedRawForHighlight,
    fallbackVisibleForHighlight
  );

  // Authenticated Full Report Mode: persist report metadata & consume 1 free credit (unless ADMIN)
  if (useFullMode && params.user) {
    const simBase = rawData.similarity_pdf
      ? path.basename(rawData.similarity_pdf.replace(/\\/g, "/"))
      : "";
    const aiBase =
      !aiBlockedForVietnameseFile && rawData.ai_pdf
        ? path.basename(rawData.ai_pdf.replace(/\\/g, "/"))
        : "";

    if (
      engineMode === "LOCAL_PYTHON" &&
      (!simBase || (!aiBlockedForVietnameseFile && !aiBase))
    ) {
      throw new PlagiarismServiceError(
        "Dịch vụ phân tích chưa xuất đủ tệp báo cáo PDF.",
        502,
        "MISSING_PDF_OUTPUT"
      );
    }

    const reportId = `rep_${Date.now().toString(36)}_${crypto.randomBytes(6).toString("hex")}`;
    const pdfSnapshot: CloudReportPdfSnapshot = {
      submissionId: rawData.submission_id,
      submissionDate: rawData.submission_date,
      downloadDate: rawData.download_date,
      originalFilename: path.basename(params.originalFilename).slice(0, 120),
      author: cleanAuthor,
      totalWords,
      overallSimilarityPct: similarityPct,
      matchedWords,
      aiDetectedPct,
      aiOnlyPct,
      aiRevisedPct,
      flaggedSpans,
      queriedProviders,
      topSources: (rawData.top_sources ?? []).slice(0, 12),
      categories: rawData.categories ?? [],
      annotatedSegments: trimSegmentsForStorage(annotatedSegments, 32_000),
    };

    const reportMeta: StoredPlagiarismReportMeta = {
      reportId,
      userId: params.user.id,
      engineMode,
      originalFilename: path.basename(params.originalFilename).slice(0, 120),
      submissionId: rawData.submission_id,
      submissionDate: rawData.submission_date,
      downloadDate: rawData.download_date,
      overallSimilarityPct: similarityPct,
      aiDetectedPct,
      aiBlockedForVietnameseFile,
      totalWords,
      similarityPdfBasename: simBase,
      aiPdfBasename: aiBase,
      serviceBaseUrl: baseUrl,
      pdfSnapshot,
      createdAt: new Date().toISOString(),
    };

    await chargeFullReportWalletFee({
      userId: params.user.id,
      role: params.user.role,
      submissionId: rawData.submission_id,
      originalFilename: params.originalFilename,
    });

    const nextUsedCount = (quotaInfo?.freeChecksUsed ?? 0) + (quotaInfo?.isUnlimitedAdmin ? 0 : 1);
    const nextQuotaState: UserPlagiarismQuotaState = {
      usedCount: nextUsedCount,
      lastReportId: reportId,
      updatedAt: new Date().toISOString(),
    };

    await prisma.$transaction([
      prisma.systemSetting.create({
        data: {
          key: reportSettingKey(reportId),
          value: JSON.stringify(reportMeta),
          description: `Turnitin-sim report for user ${params.user.id}`,
        },
      }),
      prisma.systemSetting.upsert({
        where: { key: quotaSettingKey(params.user.id) },
        update: { value: JSON.stringify(nextQuotaState) },
        create: {
          key: quotaSettingKey(params.user.id),
          value: JSON.stringify(nextQuotaState),
          description: `Paid plagiarism check history for user ${params.user.id}`,
        },
      }),
    ]);

    const remainingAfter = quotaInfo?.isUnlimitedAdmin
      ? 999
      : Math.max(0, FREE_FULL_CHECKS_PER_USER - nextUsedCount);

    return {
      mode: "AUTHENTICATED_FULL_REPORT",
      engineMode,
      queriedProviders,
      candidateSourcesEvaluated,
      submissionId: rawData.submission_id,
      submissionDate: rawData.submission_date,
      downloadDate: rawData.download_date,
      originalFilename: path.basename(params.originalFilename),
      totalWords,
      analyzedWords: totalWords,
      wordLimit: null,
      isTruncatedTo500: false,
      hiddenWordCount: 0,
      visibleTextPreview: splitInfo
        ? splitInfo.firstLimitText.slice(0, 2400)
        : "",
      blurredOverflowText: "",
      annotatedSegments,
      overallSimilarityPct: similarityPct,
      matchedWords,
      humanPct,
      aiBlockedForVietnameseFile,
      aiBlockedReason,
      aiDetection: {
        detectedPct: aiDetectedPct,
        aiOnlyPct,
        aiRevisedPct,
        flaggedSpans,
        belowThreshold: Boolean(rawData.ai_detection?.below_threshold),
      },
      topSources: (rawData.top_sources ?? []).slice(0, 12),
      hiddenSourcesCount: Math.max(0, (rawData.top_sources ?? []).length - 12),
      categories: rawData.categories ?? [],
      matchGroups: rawData.match_groups ?? [],
      integrityFlags: rawData.integrity_flags ?? [],
      canDownloadPdfs: true,
      reportId,
      similarityPdfViewUrl: `/api/plagiarism/reports/${reportId}?type=similarity`,
      similarityPdfDownloadUrl: `/api/plagiarism/reports/${reportId}?type=similarity&download=1`,
      aiPdfViewUrl: aiBlockedForVietnameseFile
        ? null
        : `/api/plagiarism/reports/${reportId}?type=ai`,
      aiPdfDownloadUrl: aiBlockedForVietnameseFile
        ? null
        : `/api/plagiarism/reports/${reportId}?type=ai&download=1`,
      remainingFreeFullChecks: remainingAfter,
    };
  }

  // Guest 500-word preview OR logged-in user whose 1 free full check was already used
  const analyzedWords = Math.min(totalWords, GUEST_WORD_LIMIT);
  const hiddenWordCount = Math.max(0, totalWords - GUEST_WORD_LIMIT);
  const visibleTextPreview = splitInfo ? splitInfo.firstLimitText : "";
  const blurredOverflowText = splitInfo
    ? splitInfo.blurredPreviewSample
    : buildSyntheticPdfBlurSample(hiddenWordCount);

  const allSources = rawData.top_sources ?? [];

  return {
    mode: params.user ? "QUOTA_EXHAUSTED_500_PREVIEW" : "GUEST_500_PREVIEW",
    engineMode,
    queriedProviders,
    candidateSourcesEvaluated,
    submissionId: rawData.submission_id,
    submissionDate: rawData.submission_date,
    downloadDate: rawData.download_date,
    originalFilename: path.basename(params.originalFilename),
    totalWords,
    analyzedWords,
    wordLimit: GUEST_WORD_LIMIT,
    isTruncatedTo500: hiddenWordCount > 0,
    hiddenWordCount,
    visibleTextPreview,
    blurredOverflowText,
    annotatedSegments,
    overallSimilarityPct: similarityPct,
    matchedWords,
    humanPct,
    aiBlockedForVietnameseFile,
    aiBlockedReason,
    aiDetection: {
      detectedPct: aiDetectedPct,
      aiOnlyPct,
      aiRevisedPct,
      flaggedSpans,
      belowThreshold: Boolean(rawData.ai_detection?.below_threshold),
    },
    topSources: allSources.slice(0, 3),
    hiddenSourcesCount: Math.max(0, allSources.length - 3),
    categories: rawData.categories ?? [],
    matchGroups: rawData.match_groups ?? [],
    integrityFlags: rawData.integrity_flags ?? [],
    canDownloadPdfs: false,
    reportId: null,
    similarityPdfViewUrl: null,
    similarityPdfDownloadUrl: null,
    aiPdfViewUrl: null,
    aiPdfDownloadUrl: null,
    remainingFreeFullChecks: 0,
  };
}

/**
 * Lightweight (<5ms CPU) atomic 25,000đ wallet billing for 100%-browser-executed
 * full Turnitin-sim scans & PDF exports (ADMIN runs free for internal testing).
 */
export async function consumePlagiarismQuotaForBrowserScan(params: {
  user: { id: string; role: string };
  originalFilename: string;
  totalWords: number;
  overallSimilarityPct?: number;
  aiDetectedPct?: number | null;
  isVietnameseFile: boolean;
  idempotencyKey?: string;
}): Promise<{
  submissionId: string;
  submissionDate: string;
  chargedVnd: number;
  availableBalanceAfter: number;
  fullCheckPriceVnd: number;
  remainingFreeFullChecks: number;
  aiBlockedForVietnameseFile: boolean;
  aiBlockedReason: string | null;
}> {
  const quota = await getUserPlagiarismQuota(params.user.id, params.user.role);

  const subDigits = Array.from(crypto.randomBytes(5))
    .map((b) => String(b % 10))
    .join("")
    .padEnd(10, "0")
    .slice(0, 10);
  const submissionId = `trn:oid:::1:${subDigits}`;
  const submissionDate = `${new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date())} GMT+7`;

  const charge = await chargeFullReportWalletFee({
    userId: params.user.id,
    role: params.user.role,
    submissionId,
    originalFilename: params.originalFilename,
    idempotencyKey: params.idempotencyKey,
  });

  const nextUsedCount =
    quota.freeChecksUsed + (quota.isUnlimitedAdmin || charge.wasAlreadyCharged ? 0 : 1);
  const nextQuotaState: UserPlagiarismQuotaState = {
    usedCount: nextUsedCount,
    lastReportId: quota.lastReport?.reportId ?? null,
    updatedAt: new Date().toISOString(),
  };

  await prisma.systemSetting.upsert({
    where: { key: quotaSettingKey(params.user.id) },
    update: { value: JSON.stringify(nextQuotaState) },
    create: {
      key: quotaSettingKey(params.user.id),
      value: JSON.stringify(nextQuotaState),
      description: `Paid plagiarism check history for user ${params.user.id}`,
    },
  });

  const remainingAfter = quota.isUnlimitedAdmin ? 999 : 0;

  return {
    submissionId,
    submissionDate,
    chargedVnd: charge.chargedVnd,
    availableBalanceAfter: charge.availableBalanceAfter,
    fullCheckPriceVnd: FULL_REPORT_CHECK_PRICE_VND,
    remainingFreeFullChecks: remainingAfter,
    aiBlockedForVietnameseFile: Boolean(params.isVietnameseFile),
    aiBlockedReason: params.isVietnameseFile
      ? VIETNAMESE_FILE_AI_BLOCKED_MESSAGE
      : null,
  };
}

export async function fetchProxiedPlagiarismPdf(params: {
  reportId: string;
  type: "similarity" | "ai";
  requester: { id: string; role: string };
}): Promise<{ buffer: Buffer; downloadFilename: string }> {
  const meta = await getStoredPlagiarismReport(params.reportId);
  if (!meta) {
    throw new PlagiarismServiceError(
      "Không tìm thấy báo cáo PDF hoặc báo cáo đã hết hạn.",
      404,
      "REPORT_NOT_FOUND"
    );
  }

  if (meta.userId !== params.requester.id && params.requester.role !== "ADMIN") {
    throw new PlagiarismServiceError(
      "Bạn không có quyền truy cập báo cáo PDF của tài khoản khác.",
      403,
      "REPORT_FORBIDDEN"
    );
  }

  if (params.type === "ai" && meta.aiBlockedForVietnameseFile) {
    throw new PlagiarismServiceError(
      VIETNAMESE_FILE_AI_BLOCKED_MESSAGE,
      403,
      "VIETNAMESE_FILE_AI_DISABLED"
    );
  }

  const cleanOrigStem =
    path
      .basename(meta.originalFilename, path.extname(meta.originalFilename))
      .replace(/["\r\n\\]/g, "_")
      .replace(/[^A-Za-z0-9._-]+/g, "_")
      .slice(0, 48) || "AssignMart";
  const suffix =
    params.type === "similarity"
      ? "Bao_Cao_Trung_Lap_Sim.pdf"
      : "Bao_Cao_Van_Phong_AI_Sim.pdf";
  const downloadFilename = `${cleanOrigStem}_${suffix}`;

  const rawBasename =
    params.type === "similarity"
      ? meta.similarityPdfBasename
      : meta.aiPdfBasename;
  const cleanBasename = rawBasename
    ? path.basename(rawBasename.replace(/\\/g, "/"))
    : "";

  // If report was produced by Cloud Open-Source Engine, render Unicode PDF dynamically
  if (meta.engineMode === "CLOUD_OPEN_SOURCE" && meta.pdfSnapshot) {
    const buffer = await renderFallbackTurnitinSimPdf({
      type: params.type,
      snapshot: meta.pdfSnapshot,
    });
    return { buffer, downloadFilename };
  }

  if (cleanBasename) {
    if (!/^[A-Za-z0-9._-]+_Report\.pdf$/.test(cleanBasename)) {
      throw new PlagiarismServiceError(
        "Tên tệp báo cáo không hợp lệ.",
        400,
        "INVALID_REPORT_BASENAME"
      );
    }

    const baseUrl = meta.serviceBaseUrl || (await resolveActiveTurnitinServiceUrl());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PDF_PROXY_TIMEOUT_MS);

    try {
      const res = await fetch(
        `${baseUrl}/reports/${encodeURIComponent(cleanBasename)}`,
        {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
        }
      );

      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        return { buffer: buf, downloadFilename };
      }

      if (!meta.pdfSnapshot) {
        if (res.status === 404) {
          throw new PlagiarismServiceError(
            "Tệp PDF báo cáo không còn lưu trên máy chủ phân tích cục bộ.",
            404,
            "UPSTREAM_PDF_NOT_FOUND"
          );
        }
        throw new PlagiarismServiceError(
          `Không thể tải báo cáo PDF (HTTP ${res.status}).`,
          502,
          "UPSTREAM_PDF_ERROR"
        );
      }
    } catch (err) {
      if (err instanceof PlagiarismServiceError) throw err;
      if (!meta.pdfSnapshot) {
        throw new PlagiarismServiceError(
          "Máy chủ báo cáo cục bộ hiện không phản hồi khi tải PDF.",
          503,
          "PDF_SERVICE_UNAVAILABLE"
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (meta.pdfSnapshot) {
    const buffer = await renderFallbackTurnitinSimPdf({
      type: params.type,
      snapshot: meta.pdfSnapshot,
    });
    return { buffer, downloadFilename };
  }

  throw new PlagiarismServiceError(
    "Không tìm thấy dữ liệu tệp PDF báo cáo.",
    404,
    "REPORT_NOT_FOUND"
  );
}
