import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUserLedgerEntries, getUserWalletSummary } from "@/modules/ledger/wallet.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const user = await requireRole(["MENTOR"]);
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
    const user = await requireRole(["MENTOR"]);
    const contentType = request.headers.get("content-type") || "";

    let degreeLevel = "Thạc sĩ";
    let specialties: string[] = [];
    let bio = "";
    let docType = "DEGREE";
    let note = "";
    let idNumber = "";
    let privateStorageKey = `kyc/${user.publicCode}/submitted-${Date.now()}.txt`;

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
      idNumber = String(formData.get("idNumber") || "").trim();

      const file = formData.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > 4 * 1024 * 1024) {
          return NextResponse.json(
            { ok: false, error: "Tệp xác minh hồ sơ không được vượt quá 4 MB." },
            { status: 400 }
          );
        }
        const ext = path.extname(file.name || "").toLowerCase();
        const allowedExts = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);
        if (!allowedExts.has(ext)) {
          return NextResponse.json(
            {
              ok: false,
              error: "Chỉ chấp nhận tệp ảnh (.jpg, .png, .webp) hoặc tài liệu .pdf.",
            },
            { status: 400 }
          );
        }
        const safeName = `${Date.now()}_${path.basename(file.name).replace(/[^A-Za-z0-9._-]/g, "_")}`;
        const rel = path.join("kyc", user.publicCode, safeName);
        const storageBase =
          process.env.VERCEL === "1" || process.env.VERCEL === "true"
            ? path.join(os.tmpdir(), "assignmart-storage")
            : path.resolve(process.cwd(), "storage");
        const abs = path.resolve(storageBase, rel);
        await fs.mkdir(path.dirname(abs), { recursive: true });
        await fs.writeFile(abs, Buffer.from(await file.arrayBuffer()));
        privateStorageKey = rel.replace(/\\/g, "/");
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body) {
        return NextResponse.json(
          { ok: false, error: "Dữ liệu hồ sơ KYC không hợp lệ." },
          { status: 400 }
        );
      }
      degreeLevel = String(body.degreeLevel || "Thạc sĩ").trim();
      specialties = Array.isArray(body.specialties)
        ? body.specialties.filter((s: unknown): s is string => typeof s === "string")
        : String(body.specialties || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      bio = String(body.bio || "").trim();
      docType = String(body.docType || "DEGREE").trim();
      note = String(body.note || "").trim();
      idNumber = String(body.idNumber || "").trim();
    }

    if (specialties.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập ít nhất 1 chuyên ngành học thuật." },
        { status: 400 }
      );
    }

    const idNumberHash = idNumber
      ? crypto.createHash("sha256").update(idNumber).digest("hex")
      : null;

    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.mentorProfile.upsert({
        where: { userId: user.id },
        update: {
          degreeLevel,
          specialties: JSON.stringify(specialties),
          bio,
          verificationStatus:
            user.mentorProfile?.verificationStatus === "VERIFIED"
              ? "VERIFIED"
              : "PENDING",
        },
        create: {
          userId: user.id,
          degreeLevel,
          specialties: JSON.stringify(specialties),
          bio,
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
          verifiedBadgeLabel: "Chờ xác thực học lực",
        },
      });

      const doc = await tx.mentorKycDocument.create({
        data: {
          mentorId: user.id,
          docType,
          privateStorageKey,
          note: note || `Hồ sơ ${degreeLevel} (${specialties.join(", ")})`,
          idNumberHash,
          status: "PENDING",
        },
      });

      return { profile, doc };
    });

    return NextResponse.json(
      {
        ok: true,
        verificationStatus: result.profile.verificationStatus,
        documentId: result.doc.id,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
