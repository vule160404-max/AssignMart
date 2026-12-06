import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getUserLedgerEntries,
  getUserWalletSummary,
} from "@/modules/ledger/wallet.service";
import { recordUserActivity } from "@/modules/activity/activity.service";
import { apiErrorResponse } from "@/components/portal/api-error";

const MAX_KYC_FILE_BYTES = 10 * 1024 * 1024; // 10MB per file

function getKycStorageBase(): string {
  return process.env.VERCEL === "1" || process.env.VERCEL === "true"
    ? path.join(os.tmpdir(), "assignmart-storage")
    : path.resolve(process.cwd(), "storage");
}

async function savePrivateKycFile(
  publicCode: string,
  slotPrefix: string,
  file: File
): Promise<string> {
  if (file.size <= 0) {
    throw new Error("Tệp tải lên không được để trống.");
  }
  if (file.size > MAX_KYC_FILE_BYTES) {
    throw new Error(`Tệp "${file.name}" vượt quá giới hạn tối đa 10MB.`);
  }
  const safeBase = path
    .basename(file.name)
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .slice(0, 80);
  const safeName = `${Date.now()}_${slotPrefix}_${safeBase || "evidence.bin"}`;
  const cleanCode = publicCode.replace(/[^A-Za-z0-9_-]/g, "");
  const rel = path.join("kyc", cleanCode, safeName);
  const abs = path.resolve(getKycStorageBase(), rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, Buffer.from(await file.arrayBuffer()));
  return rel.replace(/\\/g, "/");
}

function maskIdNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `${"*".repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export async function GET() {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const [profile, docs, wallet, ledger] = await Promise.all([
      prisma.mentorProfile.findUnique({ where: { userId: user.id } }),
      prisma.mentorKycDocument.findMany({
        where: { mentorId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      getUserWalletSummary(user.id),
      getUserLedgerEntries(user.id, 30),
    ]);

    return NextResponse.json({
      ok: true,
      profile: profile
        ? {
            verificationStatus: profile.verificationStatus,
            tier: profile.tier,
            degreeLevel: profile.degreeLevel,
            verifiedBadgeLabel: profile.verifiedBadgeLabel,
            bio: profile.bio,
            specialties: (() => {
              try {
                return JSON.parse(profile.specialties);
              } catch {
                return [];
              }
            })(),
            completedOrdersCount: profile.completedOrdersCount,
            onTimeRate: profile.onTimeRate,
            avgRating: profile.avgRating,
            reputationScore: profile.reputationScore,
          }
        : null,
      documents: docs.map((d) => ({
        id: d.id,
        docType: d.docType,
        note: d.note,
        status: d.status,
        reviewNote: d.reviewNote,
        reviewedAt: d.reviewedAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
      })),
      wallet,
      ledger,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["CLIENT", "MENTOR", "ADMIN"]);
    const contentType = request.headers.get("content-type") || "";

    let degreeLevel = "Thạc sĩ";
    let specialties: string[] = [];
    let bio = "";
    let docType = "DEGREE";
    let note = "";
    let idNumber = "";

    // Enhanced anti-forgery KYC dossier fields
    let fullName = "";
    let university = "";
    let degreeSerialNo = "";
    let credentialLookupUrl = "";
    let eduEmail = "";
    let verificationVideoUrl = "";
    let livenessCode = "";
    let consentDecree13 = true;

    const uploadedDocs: Array<{
      docType: string;
      storageKey: string;
      note: string;
    }> = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      degreeLevel = String(formData.get("degreeLevel") || "Thạc sĩ").trim();
      const rawSpec = String(formData.get("specialties") || "");
      specialties = rawSpec
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      bio = String(formData.get("bio") || "").trim();
      docType = String(formData.get("docType") || "DEGREE").trim();
      note = String(formData.get("note") || "").trim();
      idNumber = String(formData.get("idNumber") || "")
        .replace(/\s+/g, "")
        .trim();

      fullName = String(formData.get("fullName") || "").trim();
      university = String(formData.get("university") || "").trim();
      degreeSerialNo = String(formData.get("degreeSerialNo") || "").trim();
      credentialLookupUrl = String(
        formData.get("credentialLookupUrl") || ""
      ).trim();
      eduEmail = String(formData.get("eduEmail") || "").trim();
      verificationVideoUrl = String(
        formData.get("verificationVideoUrl") || ""
      ).trim();
      livenessCode = String(formData.get("livenessCode") || "").trim();
      const rawConsent = formData.get("consentDecree13");
      if (rawConsent !== null) {
        consentDecree13 =
          String(rawConsent) === "true" || String(rawConsent) === "1";
      }

      const fileSlots: Array<{
        field: string;
        docType: string;
        label: string;
      }> = [
        {
          field: "idCardFront",
          docType: "ID_CARD_FRONT",
          label: "CCCD gắn chip — Mặt trước",
        },
        {
          field: "idCardBack",
          docType: "ID_CARD_BACK",
          label: "CCCD gắn chip — Mặt sau",
        },
        {
          field: "selfieWithId",
          docType: "SELFIE_HOLDING_ID",
          label: livenessCode
            ? `Ảnh chân dung cầm CCCD + giấy viết tay (${livenessCode})`
            : "Ảnh chân dung cầm CCCD + giấy viết tay",
        },
        {
          field: "degreeFile",
          docType: "DEGREE",
          label: degreeSerialNo
            ? `Bằng cấp / Thẻ SV (Số hiệu: ${degreeSerialNo})`
            : `Bằng cấp / Thẻ SV (${degreeLevel})`,
        },
        {
          field: "transcriptFile",
          docType: "TRANSCRIPT",
          label: "Bảng điểm / Chứng chỉ chuyên môn",
        },
        {
          field: "sampleWorkFile",
          docType: "SAMPLE_WORK",
          label: "Bài mẫu phân tích / Mã nguồn thực chiến",
        },
      ];

      for (const slot of fileSlots) {
        const candidate = formData.get(slot.field);
        if (candidate instanceof File && candidate.size > 0) {
          const storageKey = await savePrivateKycFile(
            user.publicCode,
            slot.docType.toLowerCase(),
            candidate
          );
          uploadedDocs.push({
            docType: slot.docType,
            storageKey,
            note: `${slot.label} (${candidate.name})`,
          });
        }
      }

      // Legacy single-file fallback (`file`)
      const legacyFile = formData.get("file");
      if (legacyFile instanceof File && legacyFile.size > 0) {
        const storageKey = await savePrivateKycFile(
          user.publicCode,
          docType.toLowerCase(),
          legacyFile
        );
        uploadedDocs.push({
          docType,
          storageKey,
          note:
            note ||
            `Hồ sơ ${degreeLevel} (${specialties.join(", ")}) — ${legacyFile.name}`,
        });
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body) {
        return NextResponse.json(
          { ok: false, error: "Dữ liệu hồ sơ đăng ký Cộng tác viên không hợp lệ." },
          { status: 400 }
        );
      }
      degreeLevel = String(body.degreeLevel || "Thạc sĩ").trim();
      specialties = Array.isArray(body.specialties)
        ? body.specialties.filter(
            (s: unknown): s is string => typeof s === "string"
          )
        : String(body.specialties || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      bio = String(body.bio || "").trim();
      docType = String(body.docType || "DEGREE").trim();
      note = String(body.note || "").trim();
      idNumber = String(body.idNumber || "")
        .replace(/\s+/g, "")
        .trim();
      fullName = String(body.fullName || "").trim();
      university = String(body.university || "").trim();
      degreeSerialNo = String(body.degreeSerialNo || "").trim();
      credentialLookupUrl = String(body.credentialLookupUrl || "").trim();
      eduEmail = String(body.eduEmail || "").trim();
      verificationVideoUrl = String(body.verificationVideoUrl || "").trim();
      livenessCode = String(body.livenessCode || "").trim();
      if (body.consentDecree13 !== undefined) {
        consentDecree13 = Boolean(body.consentDecree13);
      }
    }

    if (!consentDecree13) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Vui lòng xác nhận đồng ý xử lý dữ liệu xác minh danh tính theo Nghị định 13/2023/NĐ-CP.",
        },
        { status: 400 }
      );
    }

    if (specialties.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập ít nhất 1 chuyên ngành học thuật." },
        { status: 400 }
      );
    }

    if (idNumber && !/^\d{9,12}$/.test(idNumber)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Số CCCD gắn chip phải gồm đúng 12 chữ số (hoặc 9 số CMND cũ).",
        },
        { status: 400 }
      );
    }

    const idNumberHash = idNumber
      ? crypto.createHash("sha256").update(idNumber).digest("hex")
      : null;

    // Anti-forgery duplicate CCCD check across different accounts (prevents banned-user re-entry)
    if (idNumberHash) {
      const dup = await prisma.mentorKycDocument.findFirst({
        where: {
          idNumberHash,
          NOT: { mentorId: user.id },
        },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Số CCCD này đã được sử dụng để xác minh cho một tài khoản khác trên hệ thống.",
          },
          { status: 409 }
        );
      }
    }

    const hasRichDossier = Boolean(
      fullName ||
        university ||
        degreeSerialNo ||
        credentialLookupUrl ||
        eduEmail ||
        verificationVideoUrl ||
        livenessCode ||
        idNumber
    );

    const dossierPayload = hasRichDossier
      ? JSON.stringify({
          fullName: fullName || undefined,
          maskedIdNumber: idNumber ? maskIdNumber(idNumber) : undefined,
          university: university || undefined,
          degreeSerialNo: degreeSerialNo || undefined,
          credentialLookupUrl: credentialLookupUrl || undefined,
          eduEmail: eduEmail || undefined,
          verificationVideoUrl: verificationVideoUrl || undefined,
          livenessCode: livenessCode || undefined,
          note: note || undefined,
          consentedDecree13At: new Date().toISOString(),
        })
      : null;

    const resolvedUsername =
      user.username ?? user.mentorUsername ?? user.mentorProfile?.username ?? null;

    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.mentorProfile.upsert({
        where: { userId: user.id },
        update: {
          degreeLevel,
          specialties: JSON.stringify(specialties),
          bio,
          ...(resolvedUsername ? { username: resolvedUsername } : {}),
          verificationStatus:
            user.mentorProfile?.verificationStatus === "VERIFIED"
              ? "VERIFIED"
              : "PENDING",
        },
        create: {
          userId: user.id,
          ...(resolvedUsername ? { username: resolvedUsername } : {}),
          degreeLevel,
          specialties: JSON.stringify(specialties),
          bio,
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
          verifiedBadgeLabel: "Chờ xét duyệt Cộng tác viên",
        },
      });

      let primaryDocId = "";

      if (dossierPayload) {
        const dossierDoc = await tx.mentorKycDocument.create({
          data: {
            mentorId: user.id,
            docType: "KYC_DOSSIER",
            privateStorageKey: `kyc/${user.publicCode}/dossier-${Date.now()}.json`,
            note: dossierPayload,
            idNumberHash,
            status: "PENDING",
          },
        });
        primaryDocId = dossierDoc.id;
      }

      if (uploadedDocs.length > 0) {
        for (const item of uploadedDocs) {
          const created = await tx.mentorKycDocument.create({
            data: {
              mentorId: user.id,
              docType: item.docType,
              privateStorageKey: item.storageKey,
              note: item.note,
              idNumberHash:
                !dossierPayload && item.docType.startsWith("ID_CARD")
                  ? idNumberHash
                  : null,
              status: "PENDING",
            },
          });
          if (!primaryDocId) primaryDocId = created.id;
        }
      } else if (!dossierPayload) {
        const fallbackDoc = await tx.mentorKycDocument.create({
          data: {
            mentorId: user.id,
            docType,
            privateStorageKey: `kyc/${user.publicCode}/submitted-${Date.now()}.txt`,
            note: note || `Hồ sơ ${degreeLevel} (${specialties.join(", ")})`,
            idNumberHash,
            status: "PENDING",
          },
        });
        primaryDocId = fallbackDoc.id;
      }

      return { profile, primaryDocId };
    });

    await recordUserActivity({
      userId: user.id,
      actorRole: user.role,
      actionType: "KYC_SUBMITTED",
      title: "Gửi hồ sơ đăng ký Cộng tác viên",
      detail: `${degreeLevel} · ${specialties.join(", ")}${uploadedDocs.length > 0 ? ` (${uploadedDocs.length} tệp minh chứng)` : ""}`,
    });

    return NextResponse.json(
      {
        ok: true,
        verificationStatus: result.profile.verificationStatus,
        documentId: result.primaryDocId,
        uploadedCount: uploadedDocs.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
