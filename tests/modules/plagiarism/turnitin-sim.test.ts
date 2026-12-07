import crypto from "node:crypto";
import JSZip from "jszip";
import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { POST as plagiarismCheckPost } from "@/app/api/plagiarism/check/route";
import {
  checkTurnitinServiceHealth,
  consumePlagiarismQuotaForBrowserScan,
  extractReadableTextForWordGate,
  fetchProxiedPlagiarismPdf,
  FULL_REPORT_CHECK_PRICE_VND,
  getUserPlagiarismQuota,
  GUEST_WORD_LIMIT,
  isVietnameseDocumentText,
  MAX_PLAGIARISM_FILE_BYTES,
  PlagiarismServiceError,
  runPlagiarismAndAiCheck,
  splitTextAtWordLimit,
  validateUploadExtensionAndMagic,
} from "@/modules/plagiarism/turnitin-sim.service";

async function buildValidDocxBuffer(paragraphs: string[]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  const bodyXml = paragraphs
    .map(
      (p) =>
        `<w:p><w:r><w:t xml:space="preserve">${p
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")}</w:t></w:r></w:p>`
    )
    .join("");
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

function generateAcademicEssayWords(targetWords: number): string[] {
  const baseSentences = [
    "Strategic management in contemporary business administration requires aligning organizational capabilities with dynamic market environments.",
    "Furthermore, financial capital allocation and discounted cash flow evaluation strengthen corporate governance and long-term stakeholder resilience.",
    "Moreover, digital transformation initiatives succeed when transformational leadership fosters psychological safety and cross-functional collaboration.",
    "Supply chain diversification mitigates geopolitical disruptions while maintaining working capital efficiency across regional networks.",
    "Ultimately, ethical brand equity and transparent sustainability practices build enduring customer lifetime value in competitive markets.",
  ];
  const paragraphs: string[] = [];
  let count = 0;
  let idx = 0;
  while (count < targetWords) {
    const chunk: string[] = [];
    for (let i = 0; i < 4 && count < targetWords; i += 1) {
      const s = baseSentences[idx % baseSentences.length];
      idx += 1;
      const words = s.split(/\s+/);
      const remaining = targetWords - count;
      if (words.length <= remaining) {
        chunk.push(s);
        count += words.length;
      } else {
        chunk.push(words.slice(0, remaining).join(" "));
        count += remaining;
      }
    }
    paragraphs.push(chunk.join(" "));
  }
  return paragraphs;
}

function generateVietnameseEssayWords(targetWords: number): string[] {
  const baseSentences = [
    "Trong bối cảnh quản trị kinh doanh hiện đại, chuyển đổi số đóng vai trò quan trọng giúp doanh nghiệp nâng cao năng lực cạnh tranh bền vững.",
    "Nhìn chung, bên cạnh đó, việc phân bổ vốn đầu tư và tối ưu hóa vận hành chuỗi cung ứng góp phần giảm thiểu rủi ro biến động thị trường.",
    "Ngoài ra, quản trị tài chính minh bạch và kiểm soát nội bộ chặt chẽ giúp cân bằng lợi ích dài hạn giữa cổ đông và ban điều hành doanh nghiệp.",
    "Tuy nhiên, nhiều nghiên cứu thực nghiệm cho thấy các dự án đổi mới sáng tạo thường gặp trở ngại nếu lãnh đạo bỏ qua đào tạo đội ngũ nhân sự.",
  ];
  const paragraphs: string[] = [];
  let count = 0;
  let idx = 0;
  while (count < targetWords) {
    const chunk: string[] = [];
    for (let i = 0; i < 3 && count < targetWords; i += 1) {
      const s = baseSentences[idx % baseSentences.length];
      idx += 1;
      const words = s.split(/\s+/);
      const remaining = targetWords - count;
      if (words.length <= remaining) {
        chunk.push(s);
        count += words.length;
      } else {
        chunk.push(words.slice(0, remaining).join(" "));
        count += remaining;
      }
    }
    paragraphs.push(chunk.join(" "));
  }
  return paragraphs;
}

describe("Turnitin-Simulator Vietnamese File AI Guard, Guest VI Paste & 25,000đ Paid Report Billing", () => {
  const createdSettingKeys: string[] = [];
  const createdUserIds: string[] = [];

  async function createFundedTestUser(balanceVnd: number, role: "CLIENT" | "ADMIN" = "CLIENT") {
    const hex = crypto.randomBytes(4).toString("hex");
    const user = await prisma.user.create({
      data: {
        email: `plag_test_${hex}@assignmart.local`,
        passwordHash: "test_hash",
        role,
        publicCode: `${role === "ADMIN" ? "M" : "K"}-T${hex.slice(0, 5).toUpperCase()}`,
        username: `plag_${hex}`,
        wallet: {
          create: {
            availableBalance: BigInt(balanceVnd),
          },
        },
      },
      include: { wallet: true },
    });
    createdUserIds.push(user.id);
    createdSettingKeys.push(`PLAGIARISM_QUOTA:${user.id}`);
    return user;
  }

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.ledgerEntry.deleteMany({
        where: {
          OR: [
            { wallet: { userId: { in: createdUserIds } } },
            { idempotencyKey: { startsWith: "plag_" } },
          ],
        },
      });
      await prisma.userActivityLog.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    if (createdSettingKeys.length > 0) {
      await prisma.systemSetting.deleteMany({
        where: { key: { in: createdSettingKeys } },
      });
    }
  });

  it("detects Vietnamese vs English documents accurately", () => {
    expect(isVietnameseDocumentText(generateVietnameseEssayWords(60).join(" "))).toBe(true);
    expect(isVietnameseDocumentText(generateAcademicEssayWords(60).join(" "))).toBe(false);
  });

  it("validates extensions, magic bytes, binary disguise, and 15MB ceiling strictly", async () => {
    const validDocx = await buildValidDocxBuffer([
      "Valid academic paragraph for docx magic byte verification.",
    ]);
    expect(validateUploadExtensionAndMagic("Bai_Tieu_Luan.docx", validDocx)).toEqual({
      ext: ".docx",
      safeStem: "Bai_Tieu_Luan",
    });

    const validPdf = Buffer.from("%PDF-1.5\n1 0 obj\n<<>>\nendobj\n", "latin1");
    expect(validateUploadExtensionAndMagic("Bao_Cao.pdf", validPdf).ext).toBe(".pdf");

    expect(
      validateUploadExtensionAndMagic("Ghi_Chu.md", Buffer.from("# Heading\nContent", "utf8")).ext
    ).toBe(".md");

    expect(() =>
      validateUploadExtensionAndMagic("archive.zip", validDocx)
    ).toThrowError(PlagiarismServiceError);

    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    expect(() =>
      validateUploadExtensionAndMagic("malware.docx", fakeExe)
    ).toThrowError(/thực thi/);

    expect(() =>
      validateUploadExtensionAndMagic("old_word.docx", Buffer.from("not a zip archive"))
    ).toThrowError(/\.docx/);

    expect(() =>
      validateUploadExtensionAndMagic("binary.txt", Buffer.from([0x41, 0x42, 0x00, 0x43]))
    ).toThrowError(/nhị phân/);

    const oversized = Buffer.alloc(MAX_PLAGIARISM_FILE_BYTES + 1024, 0x41);
    expect(() =>
      validateUploadExtensionAndMagic("huge.txt", oversized)
    ).toThrowError(/15MB/);
  });

  it("extracts .docx text and truncates strictly at 250 words with blurred overflow sample", async () => {
    const paragraphs = generateAcademicEssayWords(740);
    const docxBuf = await buildValidDocxBuffer(paragraphs);
    const extracted = await extractReadableTextForWordGate(docxBuf, ".docx");
    expect(extracted).not.toBeNull();

    const split = splitTextAtWordLimit(extracted!, GUEST_WORD_LIMIT);
    expect(GUEST_WORD_LIMIT).toBe(250);
    expect(split.totalWords).toBe(740);
    expect(split.analyzedWords).toBe(250);
    expect(split.hiddenWordCount).toBe(490);
    expect(split.firstLimitText.split(/\s+/).filter(Boolean).length).toBe(250);
    expect(split.blurredPreviewSample.split(/\s+/).filter(Boolean).length).toBeGreaterThan(50);
  });

  it("blocks guest file uploads on POST /api/plagiarism/check while allowing Vietnamese copy-paste AI checks freely outside", async () => {
    // 1. Reject guest file upload on Landing Page route
    const fd = new FormData();
    fd.append(
      "file",
      new Blob(["Sample file body content with enough words"], { type: "text/plain" }),
      "essay.txt"
    );
    const fileRes = await plagiarismCheckPost(
      new Request("https://assignmart.forum/api/plagiarism/check", {
        method: "POST",
        body: fd,
      })
    );
    expect(fileRes.status).toBe(400);
    const fileJson = (await fileRes.json()) as { ok: boolean; code?: string };
    expect(fileJson.ok).toBe(false);
    expect(fileJson.code).toBe("FILE_UPLOAD_DISABLED_ON_LANDING");

    // 2. Allow Vietnamese direct copy-paste AI check freely outside (Guest)
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/stats")) {
        return new Response(JSON.stringify({ documents: 1, shingles: 100 }), { status: 200 });
      }
      if (url.includes("/api/check?")) {
        return new Response(
          JSON.stringify({
            submission_id: "trn:oid:::1:1122334455",
            submission_date: "Dec 7, 2026, 2:00 PM GMT+7",
            download_date: "Dec 7, 2026, 2:00 PM GMT+7",
            overall_similarity_pct: 12,
            matched_words: 30,
            qualifying_words: 250,
            queried_providers: ["crossref", "openalex", "doaj", "wikipedia-vi"],
            candidate_sources_evaluated: 14,
            top_sources: [],
            categories: [{ label: "Internet sources", pct: 12 }],
            match_groups: [{ code: "not_cited_or_quoted", label: "Not Cited or Quoted", pct: 12 }],
            integrity_flags: [],
            ai_detection: {
              qualifying_words: 250,
              below_threshold: false,
              low_score_masked: false,
              detected_pct: 48,
              ai_only_pct: 32,
              ai_revised_pct: 16,
              raw_score: 0.48,
              flagged_spans: 3,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input);
    }) as unknown as typeof fetch;

    try {
      const viLongText = generateVietnameseEssayWords(620).join("\n\n");
      const jsonRes = await plagiarismCheckPost(
        new Request("https://assignmart.forum/api/plagiarism/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: viLongText }),
        })
      );
      expect(jsonRes.status).toBe(200);
      const payload = (await jsonRes.json()) as {
        ok: boolean;
        result: {
          mode: string;
          analyzedWords: number;
          totalWords: number;
          isTruncatedTo500: boolean;
          aiBlockedForVietnameseFile: boolean;
          aiDetection: { detectedPct: number | null };
          humanPct: number;
          canDownloadPdfs: boolean;
        };
      };
      expect(payload.ok).toBe(true);
      expect(payload.result.mode).toBe("GUEST_500_PREVIEW");
      expect(payload.result.aiBlockedForVietnameseFile).toBe(false);
      expect(payload.result.aiDetection.detectedPct).toBe(48);
      expect(payload.result.humanPct).toBe(52);
      expect(payload.result.analyzedWords).toBe(250);
      expect(payload.result.isTruncatedTo500).toBe(true);
      expect(payload.result.canDownloadPdfs).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("charges 25,000đ per full file report, blocks AI check & AI PDF for Vietnamese files while allowing Similarity PDF, and unlocks both PDFs for English files", async () => {
    const vnUser = await createFundedTestUser(50_000, "CLIENT");
    const enUser = await createFundedTestUser(25_000, "CLIENT");
    const outsiderId = `test_plag_outsider_${crypto.randomBytes(4).toString("hex")}`;
    const vnUserId = vnUser.id;
    const enUserId = enUser.id;

    const vnDocx = await buildValidDocxBuffer(generateVietnameseEssayWords(560));
    const enDocx = await buildValidDocxBuffer(generateAcademicEssayWords(580));

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/stats")) {
        return new Response(JSON.stringify({ documents: 1, shingles: 244 }), { status: 200 });
      }
      if (url.includes("/api/check?")) {
        const parsedUrl = new URL(url);
        const fn = parsedUrl.searchParams.get("filename") || "AM_TEST.docx";
        const stem = fn.replace(/\.[^.]+$/, "");
        return new Response(
          JSON.stringify({
            submission_id: "trn:oid:::1:99887766",
            submission_date: "Dec 7, 2026, 2:25 PM GMT+7",
            download_date: "Dec 7, 2026, 2:25 PM GMT+7",
            overall_similarity_pct: 19,
            matched_words: 95,
            qualifying_words: 560,
            queried_providers: ["crossref", "openalex", "doaj", "hal", "wikipedia-vi"],
            candidate_sources_evaluated: 20,
            top_sources: [
              { id: 1, name: "vi.wikipedia.org", category: "Internet", pct: 19, matched_words: 95 },
            ],
            categories: [{ label: "Internet sources", pct: 19 }],
            match_groups: [{ code: "not_cited_or_quoted", label: "Not Cited or Quoted", pct: 19 }],
            integrity_flags: [],
            ai_detection: {
              qualifying_words: 560,
              below_threshold: false,
              low_score_masked: false,
              detected_pct: 55,
              ai_only_pct: 40,
              ai_revised_pct: 15,
              raw_score: 0.55,
              flagged_spans: 4,
            },
            similarity_pdf: `reports/${stem}_Similarity_Report.pdf`,
            ai_pdf: `reports/${stem}_AI_Writing_Report.pdf`,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/reports/")) {
        return new Response(Buffer.from("%PDF-1.4\n%Mock Report\n%%EOF"), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        });
      }
      return originalFetch(input);
    }) as unknown as typeof fetch;

    try {
      // 1. Authenticated Vietnamese file upload -> AI strictly blocked, Similarity PDF allowed
      const vnRes = await runPlagiarismAndAiCheck({
        buffer: vnDocx,
        originalFilename: "Tieu_Luan_Tieng_Viet.docx",
        inputSource: "file",
        user: { id: vnUserId, role: "CLIENT", username: "sv_vn", publicCode: "K-9910" },
      });

      expect(vnRes.mode).toBe("AUTHENTICATED_FULL_REPORT");
      expect(vnRes.aiBlockedForVietnameseFile).toBe(true);
      expect(vnRes.aiBlockedReason).toContain("tiếng Việt");
      expect(vnRes.aiDetection.detectedPct).toBeNull();
      expect(vnRes.aiDetection.flaggedSpans).toBe(0);
      expect(vnRes.similarityPdfDownloadUrl).toBeTruthy();
      expect(vnRes.aiPdfDownloadUrl).toBeNull();
      expect(vnRes.aiPdfViewUrl).toBeNull();
      expect(vnRes.reportId).toBeTruthy();

      createdSettingKeys.push(`PLAGIARISM_REPORT:${vnRes.reportId!}`);

      // Downloading Similarity PDF succeeds
      const vnSimPdf = await fetchProxiedPlagiarismPdf({
        reportId: vnRes.reportId!,
        type: "similarity",
        requester: { id: vnUserId, role: "CLIENT" },
      });
      expect(vnSimPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");

      // Requesting AI PDF on Vietnamese file report is blocked with 403 VIETNAMESE_FILE_AI_DISABLED
      await expect(
        fetchProxiedPlagiarismPdf({
          reportId: vnRes.reportId!,
          type: "ai",
          requester: { id: vnUserId, role: "CLIENT" },
        })
      ).rejects.toMatchObject({
        statusCode: 403,
        code: "VIETNAMESE_FILE_AI_DISABLED",
      });

      // Outsider IDOR still gets 403 REPORT_FORBIDDEN
      await expect(
        fetchProxiedPlagiarismPdf({
          reportId: vnRes.reportId!,
          type: "similarity",
          requester: { id: outsiderId, role: "CLIENT" },
        })
      ).rejects.toMatchObject({
        statusCode: 403,
        code: "REPORT_FORBIDDEN",
      });

      // 2. Authenticated English file upload -> BOTH Similarity & AI enabled + BOTH PDFs unlocked
      const enRes = await runPlagiarismAndAiCheck({
        buffer: enDocx,
        originalFilename: "Business_Essay_EN.docx",
        inputSource: "file",
        user: { id: enUserId, role: "CLIENT", username: "sv_en", publicCode: "K-9911" },
      });

      expect(enRes.mode).toBe("AUTHENTICATED_FULL_REPORT");
      expect(enRes.aiBlockedForVietnameseFile).toBe(false);
      expect(enRes.aiDetection.detectedPct).toBe(55);
      expect(enRes.similarityPdfDownloadUrl).toBeTruthy();
      expect(enRes.aiPdfDownloadUrl).toBeTruthy();
      createdSettingKeys.push(`PLAGIARISM_REPORT:${enRes.reportId!}`);

      const enAiPdf = await fetchProxiedPlagiarismPdf({
        reportId: enRes.reportId!,
        type: "ai",
        requester: { id: enUserId, role: "CLIENT" },
      });
      expect(enAiPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");

      // Verify atomic 25,000đ deduction & insufficient balance rejection on 2nd upload
      const vnQuota = await getUserPlagiarismQuota(vnUserId, "CLIENT");
      expect(vnQuota.fullCheckPriceVnd).toBe(25_000);
      expect(vnQuota.availableBalance).toBe(25_000);
      expect(vnQuota.canAffordFullCheck).toBe(true);

      const enQuota = await getUserPlagiarismQuota(enUserId, "CLIENT");
      expect(enQuota.availableBalance).toBe(0);
      expect(enQuota.canAffordFullCheck).toBe(false);

      await expect(
        runPlagiarismAndAiCheck({
          buffer: enDocx,
          originalFilename: "Business_Essay_EN_Second.docx",
          inputSource: "file",
          user: { id: enUserId, role: "CLIENT", username: "sv_en", publicCode: "K-9911" },
        })
      ).rejects.toMatchObject({
        statusCode: 402,
        code: "INSUFFICIENT_BALANCE",
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("skips 127.0.0.1 loopback probes on Vercel and enforces atomic 25,000đ billing + idempotency in consumePlagiarismQuotaForBrowserScan", async () => {
    const prevVercel = process.env.VERCEL;
    const prevUrl = process.env.TURNITIN_SERVICE_URL;
    const originalFetch = globalThis.fetch;
    const fetchSpy = vi.fn();

    process.env.VERCEL = "1";
    delete process.env.TURNITIN_SERVICE_URL;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    try {
      const health = await checkTurnitinServiceHealth();
      expect(health.online).toBe(true);
      expect(health.pythonOnline).toBe(false);
      // Zero network socket probes to 127.0.0.1 on Vercel!
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevUrl === undefined) delete process.env.TURNITIN_SERVICE_URL;
      else process.env.TURNITIN_SERVICE_URL = prevUrl;
    }

    expect(FULL_REPORT_CHECK_PRICE_VND).toBe(25_000);

    const browserUser = await createFundedTestUser(30_000, "CLIENT");
    const adminUser = await createFundedTestUser(0, "ADMIN");
    const idemKey = `chk_test_${crypto.randomBytes(4).toString("hex")}`;

    // 1st browser full scan atomically deducts 25,000đ (30,000 -> 5,000) and flags Vietnamese file AI block
    const firstClaim = await consumePlagiarismQuotaForBrowserScan({
      user: { id: browserUser.id, role: "CLIENT" },
      originalFilename: "Tieu_Luan_VN.docx",
      totalWords: 850,
      isVietnameseFile: true,
      idempotencyKey: idemKey,
    });
    expect(firstClaim.chargedVnd).toBe(25_000);
    expect(firstClaim.availableBalanceAfter).toBe(5_000);
    expect(firstClaim.aiBlockedForVietnameseFile).toBe(true);
    expect(firstClaim.submissionId).toContain("trn:oid:::");

    // Duplicate retry with same idempotencyKey MUST NOT double-charge
    const dupClaim = await consumePlagiarismQuotaForBrowserScan({
      user: { id: browserUser.id, role: "CLIENT" },
      originalFilename: "Tieu_Luan_VN.docx",
      totalWords: 850,
      isVietnameseFile: true,
      idempotencyKey: idemKey,
    });
    expect(dupClaim.chargedVnd).toBe(0);
    expect(dupClaim.availableBalanceAfter).toBe(5_000);

    // 2nd distinct browser full scan with only 5,000đ left is rejected with 402 INSUFFICIENT_BALANCE
    await expect(
      consumePlagiarismQuotaForBrowserScan({
        user: { id: browserUser.id, role: "CLIENT" },
        originalFilename: "Tieu_Luan_Lan2.docx",
        totalWords: 600,
        isVietnameseFile: false,
        idempotencyKey: `chk_second_${crypto.randomBytes(4).toString("hex")}`,
      })
    ).rejects.toMatchObject({
      statusCode: 402,
      code: "INSUFFICIENT_BALANCE",
    });

    // Admin runs free without needing balance
    const adminClaim = await consumePlagiarismQuotaForBrowserScan({
      user: { id: adminUser.id, role: "ADMIN" },
      originalFilename: "Admin_Test.docx",
      totalWords: 500,
      isVietnameseFile: false,
    });
    expect(adminClaim.chargedVnd).toBe(0);
    expect(adminClaim.remainingFreeFullChecks).toBe(999);
  });

  it("executes a real live E2E English check & PDF download against the local Python microservice when online", async () => {
    const health = await checkTurnitinServiceHealth();
    if (!health.pythonOnline) {
      return;
    }

    const liveUser = await createFundedTestUser(25_000, "CLIENT");
    const liveUserId = liveUser.id;

    const textBuf = Buffer.from(generateAcademicEssayWords(560).join("\n\n"), "utf8");

    const liveRes = await runPlagiarismAndAiCheck({
      buffer: textBuf,
      originalFilename: "Live_QTKD_EN_Test.txt",
      author: "AssignMart E2E Verifier",
      tags: "QTKD,AssignMart",
      inputSource: "file",
      user: {
        id: liveUserId,
        role: "CLIENT",
        username: "live_tester",
        publicCode: "K-7788",
      },
    });

    expect(liveRes.engineMode).toBe("LOCAL_PYTHON");
    expect(liveRes.mode).toBe("AUTHENTICATED_FULL_REPORT");
    expect(liveRes.aiBlockedForVietnameseFile).toBe(false);
    expect(liveRes.queriedProviders.length).toBeGreaterThanOrEqual(8);
    expect(liveRes.canDownloadPdfs).toBe(true);
    expect(liveRes.reportId).toBeTruthy();

    createdSettingKeys.push(`PLAGIARISM_REPORT:${liveRes.reportId!}`);

    const [realSimPdf, realAiPdf] = await Promise.all([
      fetchProxiedPlagiarismPdf({
        reportId: liveRes.reportId!,
        type: "similarity",
        requester: { id: liveUserId, role: "CLIENT" },
      }),
      fetchProxiedPlagiarismPdf({
        reportId: liveRes.reportId!,
        type: "ai",
        requester: { id: liveUserId, role: "CLIENT" },
      }),
    ]);

    expect(realSimPdf.buffer.length).toBeGreaterThan(1500);
    expect(realSimPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(realAiPdf.buffer.length).toBeGreaterThan(1500);
    expect(realAiPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  }, 45_000);
});
