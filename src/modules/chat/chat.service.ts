import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  DocumentSanitizationError,
  generateWatermarkedPdfPreview,
  sanitizeDocumentBuffer,
  scanChatMessageForLeaks,
  scanImageForQrCode,
  type DlpRuleType,
} from "@/modules/dlp";
import { submitDeliverable } from "@/modules/orders/order.service";

const STORAGE_ROOT =
  process.env.VERCEL === "1" || process.env.VERCEL === "true"
    ? path.join(os.tmpdir(), "assignmart-storage")
    : path.resolve(process.cwd(), "storage");
const MUTE_DURATION_MS = 15 * 60 * 1000;
const STRIKE_WINDOW_MS = 24 * 60 * 60 * 1000;
const STRIKE_THRESHOLD = 3;

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export class ChatAccessError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = "ChatAccessError";
    this.statusCode = statusCode;
  }
}

export class ChatTemporarilyMutedError extends Error {
  public readonly statusCode = 429;
  public readonly mutedUntil: string;

  constructor(mutedUntil: Date) {
    const minutesLeft = Math.max(
      1,
      Math.ceil((mutedUntil.getTime() - Date.now()) / 60000)
    );
    super(
      `Tài khoản tạm khóa gửi tin nhắn trong ${minutesLeft} phút do gửi thông tin liên hệ riêng (SĐT / Zalo / email) 3 lần trong 24 giờ.`
    );
    this.name = "ChatTemporarilyMutedError";
    this.mutedUntil = mutedUntil.toISOString();
  }
}

export class ChatDlpBlockedError extends Error {
  public readonly statusCode = 422;
  public readonly violations: DlpRuleType[];
  public readonly strikeNumber: number;
  public readonly mutedUntil: string | null;
  public readonly matchedSnippets: string[];

  constructor(params: {
    message: string;
    violations: DlpRuleType[];
    strikeNumber: number;
    mutedUntil: Date | null;
    matchedSnippets: string[];
  }) {
    super(params.message);
    this.name = "ChatDlpBlockedError";
    this.violations = params.violations;
    this.strikeNumber = params.strikeNumber;
    this.mutedUntil = params.mutedUntil ? params.mutedUntil.toISOString() : null;
    this.matchedSnippets = params.matchedSnippets;
  }
}

export class ChatValidationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ChatValidationError";
    this.statusCode = statusCode;
  }
}

export interface UploadedFileInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  fileStage?:
    | "CHAT_ATTACHMENT"
    | "PROMPT_ATTACHMENT"
    | "HEARTBEAT_PROOF"
    | "FINAL_DELIVERABLE";
}

export interface MaskedChatAttachmentDto {
  id: string;
  fileStage: string;
  sanitizedFilename: string;
  mimeType: string;
  byteSize: number;
  metadataStripped: boolean;
  isUnlockedForClient: boolean;
  canDownload: boolean;
}

export interface MaskedChatMessageDto {
  id: string;
  senderAlias: string;
  senderRole: "CLIENT" | "MENTOR" | "ADMIN_SYSTEM";
  content: string;
  attachment: MaskedChatAttachmentDto | null;
  isSelf: boolean;
  createdAt: string;
}

export interface OrderChatThreadDto {
  roomId: string;
  orderCode: string;
  clientAlias: string;
  mentorAlias: string;
  isLocked: boolean;
  mutedUntil: string | null;
  messages: MaskedChatMessageDto[];
}

export interface ProtectedFileStreamResult {
  fileId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  buffer: Buffer;
}

function getSafeOrderCode(orderCode: string): string {
  const cleaned = orderCode.trim().replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleaned) {
    throw new ChatValidationError("Mã đơn hàng không hợp lệ.", 400);
  }
  return cleaned;
}

function resolveStorageFilePath(storageKey: string): string {
  const resolved = path.resolve(STORAGE_ROOT, storageKey);
  if (
    resolved !== STORAGE_ROOT &&
    !resolved.startsWith(`${STORAGE_ROOT}${path.sep}`)
  ) {
    throw new ChatAccessError("Đường dẫn tệp lưu trữ không hợp lệ.", 403);
  }
  return resolved;
}

async function writeOrderStorageFile(
  orderCode: string,
  filename: string,
  buffer: Buffer
): Promise<string> {
  const safeOrder = getSafeOrderCode(orderCode);
  const safeName = path.basename(filename).replace(/[^A-Za-z0-9._-]/g, "_");
  const relativeKey = path.join("orders", safeOrder, safeName);
  const absolutePath = resolveStorageFilePath(relativeKey);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, buffer);
  return relativeKey.replace(/\\/g, "/");
}

function getFileExtension(filename: string, mimeType: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot >= 0 && dot < filename.length - 1) {
    return filename.slice(dot + 1).toLowerCase();
  }
  const cleanMime = (mimeType || "").split(";")[0].trim().toLowerCase();
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "docx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      "xlsx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      "pptx",
    "text/plain": "txt",
    "text/csv": "csv",
    "text/markdown": "md",
  };
  return map[cleanMime] ?? "";
}

function isImageAttachment(filename: string, mimeType: string): boolean {
  const cleanMime = (mimeType || "").split(";")[0].trim().toLowerCase();
  if (cleanMime.startsWith("image/")) {
    return true;
  }
  const ext = getFileExtension(filename, mimeType);
  return IMAGE_EXTENSIONS.has(ext);
}

async function resolveParticipantContext(
  ref: { orderId?: string; orderCode?: string },
  requesterId: string
) {
  const order = await prisma.order.findFirst({
    where: ref.orderId
      ? { id: ref.orderId }
      : { orderCode: ref.orderCode?.trim().toUpperCase() },
    include: {
      client: { select: { id: true, publicCode: true } },
      mentor: {
        select: {
          id: true,
          publicCode: true,
          mentorProfile: { select: { verifiedBadgeLabel: true } },
        },
      },
      chatRoom: true,
    },
  });

  if (!order) {
    throw new ChatAccessError("Không tìm thấy đơn hàng.", 404);
  }

  const user = await prisma.user.findUnique({
    where: { id: requesterId },
    select: {
      id: true,
      role: true,
      status: true,
      publicCode: true,
      chatMutedUntil: true,
    },
  });

  if (!user || user.status === "BANNED") {
    throw new ChatAccessError("Tài khoản không hợp lệ.", 401);
  }

  const isClient = order.clientId === user.id;
  const isInHouseMentor = Boolean(
    order.fulfilledInHouse && user.role === "ADMIN" && !isClient
  );
  const isMentor = Boolean(
    (order.mentorId && order.mentorId === user.id) || isInHouseMentor
  );
  const isAdmin = user.role === "ADMIN";

  if (!isClient && !isMentor && !isAdmin) {
    throw new ChatAccessError(
      "Bạn không phải thành viên tham gia phòng làm việc của đơn hàng này.",
      403
    );
  }

  const rawClientCode = order.client.publicCode.replace(/^#+/, "");
  const clientAlias = `Khách #${rawClientCode}`;
  const rawMentorCode = order.mentor?.publicCode?.replace(/^#+/, "") ?? "";
  const inHouseCode = rawMentorCode.startsWith("M-") ? rawMentorCode : "M-001";
  const mentorAlias = order.fulfilledInHouse
    ? `Chuyên gia #${inHouseCode} • Ban Chuyên Môn`
    : order.mentor
      ? order.mentor.mentorProfile?.verifiedBadgeLabel
        ? `Chuyên gia #${rawMentorCode} • ${order.mentor.mentorProfile.verifiedBadgeLabel}`
        : `Chuyên gia #${rawMentorCode}`
      : "Chờ Chuyên gia nhận đơn";

  const room =
    order.chatRoom ??
    (await prisma.chatRoom.upsert({
      where: { orderId: order.id },
      update: {},
      create: {
        orderId: order.id,
        clientAlias,
        mentorAlias,
        isLocked: false,
      },
    }));

  return {
    order,
    user,
    room,
    isClient,
    isMentor,
    isAdmin,
  };
}

function resolveMessageSenderAlias(params: {
  senderRole: string;
  clientAlias: string;
  mentorAlias: string;
}): string {
  if (params.senderRole === "ADMIN_SYSTEM") {
    return "Hệ Thống Trung Gian";
  }
  if (params.senderRole === "CLIENT") {
    return params.clientAlias;
  }
  if (params.senderRole === "MENTOR") {
    return params.mentorAlias;
  }
  return "Hệ Thống Trung Gian";
}

function canViewerDownloadFile(params: {
  file: {
    fileStage: string;
    uploadedByRole: string;
    isUnlockedForClient: boolean;
  };
  orderStatus: string;
  isClient: boolean;
  isMentor: boolean;
  isAdmin: boolean;
}): boolean {
  if (params.isAdmin || params.isMentor) {
    return true;
  }
  if (!params.isClient) {
    return false;
  }
  if (params.file.fileStage !== "FINAL_DELIVERABLE") {
    return true;
  }
  return Boolean(
    params.file.isUnlockedForClient || params.orderStatus === "SETTLED"
  );
}

async function recordDlpViolationAndMaybeMute(params: {
  roomId: string;
  orderId: string;
  offenderUserId: string;
  rawBlockedContent: string;
  normalizedSample: string;
  matchedRule: DlpRuleType;
}): Promise<{ strikeNumber: number; mutedUntil: Date | null }> {
  const windowStart = new Date(Date.now() - STRIKE_WINDOW_MS);

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const priorStrikes = await tx.dlpIncident.count({
      where: {
        offenderUserId: params.offenderUserId,
        createdAt: { gte: windowStart },
      },
    });
    const strikeNumber = priorStrikes + 1;

    await tx.dlpIncident.create({
      data: {
        roomId: params.roomId,
        orderId: params.orderId,
        offenderUserId: params.offenderUserId,
        rawBlockedContent: params.rawBlockedContent.slice(0, 1000),
        normalizedSample: params.normalizedSample.slice(0, 1000),
        matchedRule: params.matchedRule,
        strikeNumber,
        reviewedByAdmin: false,
      },
    });

    let mutedUntil: Date | null = null;
    if (strikeNumber >= STRIKE_THRESHOLD) {
      mutedUntil = new Date(Date.now() + MUTE_DURATION_MS);
      await tx.user.update({
        where: { id: params.offenderUserId },
        data: { chatMutedUntil: mutedUntil },
      });
    }

    return { strikeNumber, mutedUntil };
  });
}

async function persistSanitizedAttachment(params: {
  order: { id: string; orderCode: string };
  uploaderRole: "CLIENT" | "MENTOR" | "ADMIN";
  uploaderId: string;
  roomId: string;
  attachment: UploadedFileInput;
}): Promise<{
  primaryFile: {
    id: string;
    fileStage: string;
    sanitizedFilename: string;
    mimeType: string;
    byteSize: number;
    metadataStripped: boolean;
    isUnlockedForClient: boolean;
  };
  previewFile: {
    id: string;
    sanitizedFilename: string;
    byteSize: number;
  } | null;
}> {
  const stage = params.attachment.fileStage ?? "CHAT_ATTACHMENT";
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  const baseTag =
    stage === "FINAL_DELIVERABLE"
      ? `${params.order.orderCode}_Deliverable_${token}`
      : stage === "HEARTBEAT_PROOF"
        ? `${params.order.orderCode}_Progress_${token}`
        : stage === "PROMPT_ATTACHMENT"
          ? `${params.order.orderCode}_Brief_${token}`
          : `${params.order.orderCode}_File_${token}`;

  if (isImageAttachment(params.attachment.filename, params.attachment.mimeType)) {
    const qrResult = await scanImageForQrCode(params.attachment.buffer);
    if (qrResult.hasQr) {
      const { strikeNumber, mutedUntil } = await recordDlpViolationAndMaybeMute({
        roomId: params.roomId,
        orderId: params.order.id,
        offenderUserId: params.uploaderId,
        rawBlockedContent: `[QR_IMAGE] ${params.attachment.filename} -> ${qrResult.decodedPreview ?? "QR"}`,
        normalizedSample: qrResult.decodedPreview ?? "QR_DETECTED",
        matchedRule: "QR_IMAGE",
      });

      throw new ChatDlpBlockedError({
        message: mutedUntil
          ? `Ảnh vừa gửi bị chặn vì có chứa mã QR (${strikeNumber}/3 lần). Tài khoản tạm khóa nhắn tin 15 phút để bảo vệ giao dịch.`
          : `Ảnh vừa gửi bị chặn vì có chứa mã QR (tránh lộ thông tin liên hệ hoặc chuyển tiền ngoài sàn). Cảnh báo lần ${strikeNumber}/3 trong 24h.`,
        violations: ["QR_IMAGE"],
        strikeNumber,
        mutedUntil,
        matchedSnippets: [qrResult.decodedPreview ?? "QR_IMAGE"],
      });
    }

    // Re-encode via sharp to strip EXIF/GPS metadata safely
    let cleanImageBuffer: Buffer;
    let outExt = getFileExtension(
      params.attachment.filename,
      params.attachment.mimeType
    );
    let outMime = params.attachment.mimeType || "image/png";
    try {
      if (outExt === "jpg" || outExt === "jpeg") {
        cleanImageBuffer = await sharp(params.attachment.buffer, {
          limitInputPixels: 25_000_000,
        })
          .rotate()
          .jpeg({ quality: 90 })
          .toBuffer();
        outExt = "jpg";
        outMime = "image/jpeg";
      } else if (outExt === "webp") {
        cleanImageBuffer = await sharp(params.attachment.buffer, {
          limitInputPixels: 25_000_000,
        })
          .rotate()
          .webp({ quality: 90 })
          .toBuffer();
        outMime = "image/webp";
      } else {
        cleanImageBuffer = await sharp(params.attachment.buffer, {
          limitInputPixels: 25_000_000,
        })
          .rotate()
          .png()
          .toBuffer();
        outExt = "png";
        outMime = "image/png";
      }
    } catch {
      throw new ChatValidationError(
        "Ảnh tải lên không hợp lệ hoặc vượt quá kích thước điểm ảnh cho phép.",
        400
      );
    }

    const sanitizedFilename = `${baseTag}.${outExt}`;
    const storageKey = await writeOrderStorageFile(
      params.order.orderCode,
      sanitizedFilename,
      cleanImageBuffer
    );

    const primaryFile = await prisma.orderFile.create({
      data: {
        orderId: params.order.id,
        uploadedById: params.uploaderId,
        uploadedByRole: params.uploaderRole,
        fileStage: stage,
        sanitizedFilename,
        storageKey,
        mimeType: outMime,
        byteSize: cleanImageBuffer.length,
        metadataStripped: true,
        isUnlockedForClient: stage !== "FINAL_DELIVERABLE",
      },
    });

    let previewFile: {
      id: string;
      sanitizedFilename: string;
      byteSize: number;
    } | null = null;

    if (stage === "FINAL_DELIVERABLE") {
      try {
        const meta = await sharp(cleanImageBuffer, {
          limitInputPixels: 25_000_000,
        }).metadata();
        const w = Math.max(320, meta.width ?? 800);
        const h = Math.max(240, meta.height ?? 600);
        const fontSize = Math.max(18, Math.round(Math.min(w, h) / 18));
        const svgOverlay = Buffer.from(
          `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
            <g transform="rotate(-28 ${Math.round(w / 2)} ${Math.round(h / 2)})" opacity="0.32">
              <text x="10%" y="25%" font-family="sans-serif" font-size="${fontSize}" font-weight="700" fill="#0f2547">AssignMart - Ban xem truoc</text>
              <text x="15%" y="52%" font-family="sans-serif" font-size="${fontSize}" font-weight="700" fill="#0f2547">AssignMart - Ban xem truoc (${params.order.orderCode})</text>
              <text x="10%" y="78%" font-family="sans-serif" font-size="${fontSize}" font-weight="700" fill="#0f2547">AssignMart - Ban xem truoc</text>
            </g>
          </svg>`
        );
        const previewBuf = await sharp(cleanImageBuffer, {
          limitInputPixels: 25_000_000,
        })
          .composite([{ input: svgOverlay, top: 0, left: 0 }])
          .png()
          .toBuffer();

        const previewFilename = `${baseTag}_PREVIEW.png`;
        const previewStorageKey = await writeOrderStorageFile(
          params.order.orderCode,
          previewFilename,
          previewBuf
        );
        const createdPreview = await prisma.orderFile.create({
          data: {
            orderId: params.order.id,
            uploadedById: params.uploaderId,
            uploadedByRole: params.uploaderRole,
            fileStage: "WATERMARKED_PREVIEW",
            sanitizedFilename: previewFilename,
            storageKey: previewStorageKey,
            mimeType: "image/png",
            byteSize: previewBuf.length,
            metadataStripped: true,
            isUnlockedForClient: true,
            sourceDeliverableId: primaryFile.id,
          },
        });
        previewFile = {
          id: createdPreview.id,
          sanitizedFilename: createdPreview.sanitizedFilename,
          byteSize: createdPreview.byteSize,
        };
      } catch {
        // If watermark overlay fails, keep primaryFile locked safely
      }
    }

    return { primaryFile, previewFile };
  }

  // Document sanitization (fail-closed)
  const mimeOrExt =
    getFileExtension(params.attachment.filename, params.attachment.mimeType) ||
    params.attachment.mimeType;

  let sanitized;
  try {
    sanitized = await sanitizeDocumentBuffer(
      params.attachment.buffer,
      mimeOrExt,
      baseTag
    );
  } catch (err) {
    if (err instanceof DocumentSanitizationError) {
      throw new ChatValidationError(
        `Không thể xử lý làm sạch tệp tài liệu (${err.code}): ${err.message}`,
        400
      );
    }
    throw err;
  }

  const storageKey = await writeOrderStorageFile(
    params.order.orderCode,
    sanitized.sanitizedFilename,
    sanitized.cleanBuffer
  );

  const isFinalDeliverable = stage === "FINAL_DELIVERABLE";
  const resolvedMime =
    params.attachment.mimeType ||
    (sanitized.sanitizedFilename.endsWith(".pdf")
      ? "application/pdf"
      : sanitized.sanitizedFilename.endsWith(".docx")
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/octet-stream");

  const primaryFile = await prisma.orderFile.create({
    data: {
      orderId: params.order.id,
      uploadedById: params.uploaderId,
      uploadedByRole: params.uploaderRole,
      fileStage: stage,
      sanitizedFilename: sanitized.sanitizedFilename,
      storageKey,
      mimeType: resolvedMime,
      byteSize: sanitized.cleanBuffer.length,
      metadataStripped: sanitized.metadataStripped,
      isUnlockedForClient: !isFinalDeliverable,
    },
  });

  let previewFile: {
    id: string;
    sanitizedFilename: string;
    byteSize: number;
  } | null = null;

  if (isFinalDeliverable) {
    const previewBuffer = await generateWatermarkedPdfPreview(
      sanitized.cleanBuffer,
      mimeOrExt,
      params.order.orderCode
    );
    const previewFilename = `${baseTag}_PREVIEW.pdf`;
    const previewStorageKey = await writeOrderStorageFile(
      params.order.orderCode,
      previewFilename,
      previewBuffer
    );

    const createdPreview = await prisma.orderFile.create({
      data: {
        orderId: params.order.id,
        uploadedById: params.uploaderId,
        uploadedByRole: params.uploaderRole,
        fileStage: "WATERMARKED_PREVIEW",
        sanitizedFilename: previewFilename,
        storageKey: previewStorageKey,
        mimeType: "application/pdf",
        byteSize: previewBuffer.length,
        metadataStripped: true,
        isUnlockedForClient: true,
        sourceDeliverableId: primaryFile.id,
      },
    });

    previewFile = {
      id: createdPreview.id,
      sanitizedFilename: createdPreview.sanitizedFilename,
      byteSize: createdPreview.byteSize,
    };
  }

  return { primaryFile, previewFile };
}

export async function getOrderChatMessages(params: {
  orderId?: string;
  orderCode?: string;
  requesterId: string;
}): Promise<OrderChatThreadDto> {
  const ctx = await resolveParticipantContext(
    { orderId: params.orderId, orderCode: params.orderCode },
    params.requesterId
  );

  const rawMessages = await prisma.chatMessage.findMany({
    where: { roomId: ctx.room.id },
    include: {
      attachmentFile: {
        select: {
          id: true,
          fileStage: true,
          uploadedByRole: true,
          sanitizedFilename: true,
          mimeType: true,
          byteSize: true,
          metadataStripped: true,
          isUnlockedForClient: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  const messages: MaskedChatMessageDto[] = rawMessages.map((msg) => {
    const attachment = msg.attachmentFile
      ? {
          id: msg.attachmentFile.id,
          fileStage: msg.attachmentFile.fileStage,
          sanitizedFilename: msg.attachmentFile.sanitizedFilename,
          mimeType: msg.attachmentFile.mimeType,
          byteSize: msg.attachmentFile.byteSize,
          metadataStripped: msg.attachmentFile.metadataStripped,
          isUnlockedForClient: msg.attachmentFile.isUnlockedForClient,
          canDownload: canViewerDownloadFile({
            file: msg.attachmentFile,
            orderStatus: ctx.order.status,
            isClient: ctx.isClient,
            isMentor: ctx.isMentor,
            isAdmin: ctx.isAdmin,
          }),
        }
      : null;

    const senderRole = msg.senderRole as "CLIENT" | "MENTOR" | "ADMIN_SYSTEM";

    return {
      id: msg.id,
      senderAlias: resolveMessageSenderAlias({
        senderRole,
        clientAlias: ctx.room.clientAlias,
        mentorAlias: ctx.room.mentorAlias,
      }),
      senderRole,
      content: msg.content,
      attachment,
      isSelf:
        msg.senderRole !== "ADMIN_SYSTEM" && msg.senderId === params.requesterId,
      createdAt: msg.createdAt.toISOString(),
    };
  });

  const activeMute =
    ctx.user.chatMutedUntil && ctx.user.chatMutedUntil > new Date()
      ? ctx.user.chatMutedUntil.toISOString()
      : null;

  return {
    roomId: ctx.room.id,
    orderCode: ctx.order.orderCode,
    clientAlias: ctx.room.clientAlias,
    mentorAlias: ctx.room.mentorAlias,
    isLocked: ctx.room.isLocked,
    mutedUntil: activeMute,
    messages,
  };
}

export async function sendOrderMessage(params: {
  orderId?: string;
  orderCode?: string;
  senderId: string;
  text?: string;
  attachment?: UploadedFileInput;
}): Promise<MaskedChatMessageDto> {
  const cleanText = (params.text ?? "").trim();
  if (!cleanText && !params.attachment) {
    throw new ChatValidationError(
      "Vui lòng nhập nội dung tin nhắn hoặc đính kèm tệp hợp lệ.",
      400
    );
  }
  if (cleanText.length > 2000) {
    throw new ChatValidationError(
      "Tin nhắn không được vượt quá 2.000 ký tự.",
      400
    );
  }

  const ctx = await resolveParticipantContext(
    { orderId: params.orderId, orderCode: params.orderCode },
    params.senderId
  );

  if (ctx.room.isLocked) {
    throw new ChatAccessError("Phòng chat của đơn hàng này đã bị khóa.", 403);
  }

  if (ctx.user.chatMutedUntil && ctx.user.chatMutedUntil > new Date()) {
    throw new ChatTemporarilyMutedError(ctx.user.chatMutedUntil);
  }

  // Layer 1 & 2 Anti-Bypass DLP scan BEFORE saving any message
  if (cleanText) {
    let scan = scanChatMessageForLeaks(cleanText);
    if (scan.allowed) {
      // Check 3-message sliding window from the same sender to block split phone numbers
      const recentMsgs = await prisma.chatMessage.findMany({
        where: {
          roomId: ctx.room.id,
          senderId: params.senderId,
          createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
        },
        orderBy: { createdAt: "desc" },
        take: 2,
        select: { content: true },
      });
      const prevTexts = recentMsgs
        .reverse()
        .map((m) => m.content)
        .filter((c) => !c.startsWith("[Đã gửi tệp đính kèm an toàn:"));
      if (prevTexts.length > 0) {
        const combined = [...prevTexts, cleanText].join(" ");
        const combinedScan = scanChatMessageForLeaks(combined);
        if (!combinedScan.allowed) {
          scan = combinedScan;
        }
      }
    }
    if (!scan.allowed) {
      const primaryRule: DlpRuleType = scan.violations[0] ?? "PHONE";
      const { strikeNumber, mutedUntil } = await recordDlpViolationAndMaybeMute({
        roomId: ctx.room.id,
        orderId: ctx.order.id,
        offenderUserId: params.senderId,
        rawBlockedContent: cleanText,
        normalizedSample: scan.normalizedSample,
        matchedRule: primaryRule,
      });

      throw new ChatDlpBlockedError({
        message: mutedUntil
          ? `Tin nhắn vừa bị chặn vì chứa thông tin liên hệ riêng (${scan.violations.join(", ")}). Bạn đã vi phạm ${strikeNumber}/3 lần trong 24h nên tạm khóa nhắn tin 15 phút.`
          : `Tin nhắn vừa bị chặn vì chứa thông tin liên hệ riêng (${scan.violations.join(", ")}). Để sàn bảo vệ tiền an toàn, vui lòng chỉ trao đổi tại đây. (Cảnh báo ${strikeNumber}/3 trong 24h)`,
        violations: scan.violations,
        strikeNumber,
        mutedUntil,
        matchedSnippets: scan.matchedSnippets,
      });
    }
  }

  const uploaderRole: "CLIENT" | "MENTOR" | "ADMIN" = ctx.isClient
    ? "CLIENT"
    : ctx.isMentor
      ? "MENTOR"
      : "ADMIN";

  let attachmentId: string | null = null;
  let attachmentDto: MaskedChatAttachmentDto | null = null;

  if (params.attachment) {
    const stored = await persistSanitizedAttachment({
      order: { id: ctx.order.id, orderCode: ctx.order.orderCode },
      uploaderRole,
      uploaderId: params.senderId,
      roomId: ctx.room.id,
      attachment: params.attachment,
    });
    attachmentId = stored.primaryFile.id;
    attachmentDto = {
      id: stored.primaryFile.id,
      fileStage: stored.primaryFile.fileStage,
      sanitizedFilename: stored.primaryFile.sanitizedFilename,
      mimeType: stored.primaryFile.mimeType,
      byteSize: stored.primaryFile.byteSize,
      metadataStripped: stored.primaryFile.metadataStripped,
      isUnlockedForClient: stored.primaryFile.isUnlockedForClient,
      canDownload: canViewerDownloadFile({
        file: {
          ...stored.primaryFile,
          uploadedByRole: uploaderRole,
        },
        orderStatus: ctx.order.status,
        isClient: ctx.isClient,
        isMentor: ctx.isMentor,
        isAdmin: ctx.isAdmin,
      }),
    };
  }

  const senderRole: "CLIENT" | "MENTOR" | "ADMIN_SYSTEM" = ctx.isClient
    ? "CLIENT"
    : ctx.isMentor
      ? "MENTOR"
      : "ADMIN_SYSTEM";

  const messageContent =
    cleanText ||
    (attachmentDto
      ? `[Đã gửi tệp đính kèm an toàn: ${attachmentDto.sanitizedFilename}]`
      : "");

  const created = await prisma.chatMessage.create({
    data: {
      roomId: ctx.room.id,
      senderId: params.senderId,
      senderRole,
      content: messageContent,
      attachmentFileId: attachmentId,
    },
  });

  return {
    id: created.id,
    senderAlias: resolveMessageSenderAlias({
      senderRole,
      clientAlias: ctx.room.clientAlias,
      mentorAlias: ctx.room.mentorAlias,
    }),
    senderRole,
    content: created.content,
    attachment: attachmentDto,
    isSelf: senderRole !== "ADMIN_SYSTEM",
    createdAt: created.createdAt.toISOString(),
  };
}

export async function uploadOrderDeliverable(params: {
  orderId?: string;
  orderCode?: string;
  uploaderId: string;
  buffer: Buffer;
  filename: string;
  mimeType: string;
  deliveryNote?: string;
}) {
  const ctx = await resolveParticipantContext(
    { orderId: params.orderId, orderCode: params.orderCode },
    params.uploaderId
  );

  if (!ctx.isMentor && !ctx.isAdmin) {
    throw new ChatAccessError(
      "Chỉ Chuyên gia phụ trách đơn hoặc Ban Chuyên Môn mới có quyền nộp bài bàn giao.",
      403
    );
  }

  if (
    ![
      "IN_PROGRESS",
      "REVISION_REQUESTED",
      "SUBMITTED_QA_PENDING",
      "DELIVERED_AWAITING_CLIENT",
    ].includes(ctx.order.status)
  ) {
    throw new ChatValidationError(
      `Không thể nộp bàn giao khi đơn ở trạng thái ${ctx.order.status}.`,
      400
    );
  }

  const stored = await persistSanitizedAttachment({
    order: { id: ctx.order.id, orderCode: ctx.order.orderCode },
    uploaderRole: ctx.isMentor ? "MENTOR" : "ADMIN",
    uploaderId: params.uploaderId,
    roomId: ctx.room.id,
    attachment: {
      buffer: params.buffer,
      filename: params.filename,
      mimeType: params.mimeType,
      fileStage: "FINAL_DELIVERABLE",
    },
  });

  const delivery = await submitDeliverable({
    orderId: ctx.order.id,
    actorId: params.uploaderId,
    deliveryNote: params.deliveryNote,
  });

  return {
    deliverableFile: stored.primaryFile,
    previewFile: stored.previewFile,
    delivery,
  };
}

export async function streamProtectedOrderFile(params: {
  orderId?: string;
  orderCode?: string;
  fileId: string;
  requesterId: string;
}): Promise<ProtectedFileStreamResult> {
  const ctx = await resolveParticipantContext(
    { orderId: params.orderId, orderCode: params.orderCode },
    params.requesterId
  );

  const file = await prisma.orderFile.findFirst({
    where: {
      id: params.fileId,
      orderId: ctx.order.id,
    },
  });

  if (!file) {
    throw new ChatAccessError("Không tìm thấy tệp tài liệu trong đơn hàng.", 404);
  }

  const allowed = canViewerDownloadFile({
    file,
    orderStatus: ctx.order.status,
    isClient: ctx.isClient,
    isMentor: ctx.isMentor,
    isAdmin: ctx.isAdmin,
  });

  if (!allowed) {
    throw new ChatAccessError(
      "File gốc chỉ được mở khóa tải xuống sau khi bạn bấm Đồng ý nhận bài. Vui lòng xem bản xem trước (có chữ mờ bảo vệ).",
      403
    );
  }

  const absolutePath = resolveStorageFilePath(file.storageKey);
  let buffer: Buffer;
  try {
    buffer = await fs.readFile(absolutePath);
  } catch {
    throw new ChatAccessError(
      "Tệp tài liệu không tồn tại trên hệ thống lưu trữ.",
      404
    );
  }

  return {
    fileId: file.id,
    filename: file.sanitizedFilename,
    mimeType: file.mimeType,
    byteSize: buffer.length,
    buffer,
  };
}
