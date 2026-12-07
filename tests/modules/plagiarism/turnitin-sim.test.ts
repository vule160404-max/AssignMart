import crypto from "node:crypto";
import JSZip from "jszip";
import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  checkTurnitinServiceHealth,
  extractReadableTextForWordGate,
  fetchProxiedPlagiarismPdf,
  getUserPlagiarismQuota,
  GUEST_WORD_LIMIT,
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
    "Financial capital allocation and discounted cash flow evaluation strengthen corporate governance and long-term stakeholder resilience.",
    "Digital transformation initiatives succeed when transformational leadership fosters psychological safety and cross-functional collaboration.",
    "Supply chain diversification mitigates geopolitical disruptions while maintaining working capital efficiency across regional networks.",
    "Ethical brand equity and transparent sustainability practices build enduring customer lifetime value in competitive markets.",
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

describe("Turnitin-Simulator Local Microservice Integration & Freemium Quota", () => {
  const createdSettingKeys: string[] = [];

  afterAll(async () => {
    if (createdSettingKeys.length > 0) {
      await prisma.systemSetting.deleteMany({
        where: { key: { in: createdSettingKeys } },
      });
    }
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

    // Reject unsupported extension
    expect(() =>
      validateUploadExtensionAndMagic("archive.zip", validDocx)
    ).toThrowError(PlagiarismServiceError);

    // Reject Windows PE executable disguised as .docx or .txt
    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    expect(() =>
      validateUploadExtensionAndMagic("malware.docx", fakeExe)
    ).toThrowError(/thực thi/);

    // Reject non-ZIP disguised as .docx
    expect(() =>
      validateUploadExtensionAndMagic("old_word.docx", Buffer.from("not a zip archive"))
    ).toThrowError(/\.docx/);

    // Reject binary null bytes disguised as .txt
    expect(() =>
      validateUploadExtensionAndMagic("binary.txt", Buffer.from([0x41, 0x42, 0x00, 0x43]))
    ).toThrowError(/nhị phân/);

    // Reject >15MB payload
    const oversized = Buffer.alloc(MAX_PLAGIARISM_FILE_BYTES + 1024, 0x41);
    expect(() =>
      validateUploadExtensionAndMagic("huge.txt", oversized)
    ).toThrowError(/15MB/);
  });

  it("extracts .docx text and truncates strictly at 500 words with blurred overflow sample", async () => {
    const paragraphs = generateAcademicEssayWords(740);
    const docxBuf = await buildValidDocxBuffer(paragraphs);
    const extracted = await extractReadableTextForWordGate(docxBuf, ".docx");
    expect(extracted).not.toBeNull();

    const split = splitTextAtWordLimit(extracted!, GUEST_WORD_LIMIT);
    expect(split.totalWords).toBe(740);
    expect(split.analyzedWords).toBe(500);
    expect(split.hiddenWordCount).toBe(240);
    expect(split.firstLimitText.split(/\s+/).filter(Boolean).length).toBe(500);
    expect(split.blurredPreviewSample.split(/\s+/).filter(Boolean).length).toBeGreaterThan(50);
  });

  it("enforces guest 500-word preview, 1 free full logged-in check with 2 PDFs, and IDOR guard (mocked upstream)", async () => {
    const testUserId = `test_plag_user_${crypto.randomBytes(4).toString("hex")}`;
    const outsiderId = `test_plag_outsider_${crypto.randomBytes(4).toString("hex")}`;
    createdSettingKeys.push(`PLAGIARISM_QUOTA:${testUserId}`);

    const longEssayParagraphs = generateAcademicEssayWords(680);
    const docxBuf = await buildValidDocxBuffer(longEssayParagraphs);

    const originalFetch = globalThis.fetch;
    const forwardedBodies: { url: string; bodyByteLength: number }[] = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/stats")) {
        return new Response(JSON.stringify({ documents: 1, shingles: 244 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/check?")) {
        const bodyBytes =
          init?.body instanceof Uint8Array ? init.body.byteLength : 0;
        forwardedBodies.push({ url, bodyByteLength: bodyBytes });
        const parsedUrl = new URL(url);
        const fn = parsedUrl.searchParams.get("filename") || "AM_TEST.docx";
        const stem = fn.replace(/\.[^.]+$/, "");
        return new Response(
          JSON.stringify({
            submission_id: "trn:oid:::1:99887766",
            submission_date: "Dec 7, 2026, 1:25 PM GMT+7",
            download_date: "Dec 7, 2026, 1:25 PM GMT+7",
            overall_similarity_pct: 22,
            matched_words: 110,
            qualifying_words: 680,
            top_sources: [
              { id: 1, name: "Crossref - Porter Strategic Positioning", category: "Publications", pct: 12, matched_words: 60 },
              { id: 2, name: "harvardbusiness.org", category: "Internet", pct: 6, matched_words: 30 },
              { id: 3, name: "openalex.org", category: "Publications", pct: 4, matched_words: 20 },
              { id: 4, name: " emerald.com", category: "Publications", pct: 2, matched_words: 10 },
            ],
            categories: [
              { label: "Internet", pct: 6 },
              { label: "Publications", pct: 16 },
            ],
            match_groups: [
              { code: "NOT_CITED_OR_QUOTED", label: "Not Cited or Quoted", pct: 18 },
            ],
            integrity_flags: [],
            ai_detection: {
              qualifying_words: 680,
              below_threshold: false,
              low_score_masked: false,
              detected_pct: 34,
              ai_only_pct: 24,
              ai_revised_pct: 10,
              raw_score: 0.34,
              flagged_spans: 3,
            },
            similarity_pdf: `reports/${stem}_Similarity_Report.pdf`,
            ai_pdf: `reports/${stem}_AI_Writing_Report.pdf`,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/reports/")) {
        return new Response(Buffer.from("%PDF-1.4\n%Mock Turnitin Sim Report\n%%EOF"), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        });
      }
      return originalFetch(input, init);
    });

    globalThis.fetch = mockFetch as unknown as typeof fetch;
    try {
      // 1. Guest check on 680-word .docx -> truncated to 500w text payload, blurred overflow, no PDF URLs
      const guestRes = await runPlagiarismAndAiCheck({
        buffer: docxBuf,
        originalFilename: "Assignment_QTKD_680w.docx",
        user: null,
      });

      expect(guestRes.mode).toBe("GUEST_500_PREVIEW");
      expect(guestRes.totalWords).toBe(680);
      expect(guestRes.analyzedWords).toBe(500);
      expect(guestRes.isTruncatedTo500).toBe(true);
      expect(guestRes.hiddenWordCount).toBe(180);
      expect(guestRes.blurredOverflowText.length).toBeGreaterThan(50);
      expect(guestRes.canDownloadPdfs).toBe(false);
      expect(guestRes.reportId).toBeNull();
      expect(guestRes.topSources.length).toBe(3);
      expect(guestRes.hiddenSourcesCount).toBe(1);
      // Confirm upstream received the truncated _500w.txt slice rather than full 680w docx
      expect(forwardedBodies[0]?.url).toContain("_500w.txt");

      // 2. Logged-in user 1st check -> consumes 1 free credit, analyzes full 680w .docx, unlocks 2 PDFs
      const fullRes = await runPlagiarismAndAiCheck({
        buffer: docxBuf,
        originalFilename: "Assignment_QTKD_680w.docx",
        user: {
          id: testUserId,
          role: "CLIENT",
          username: "sv_qtkd",
          publicCode: "K-9901",
        },
      });

      expect(fullRes.mode).toBe("AUTHENTICATED_FULL_REPORT");
      expect(fullRes.totalWords).toBe(680);
      expect(fullRes.analyzedWords).toBe(680);
      expect(fullRes.isTruncatedTo500).toBe(false);
      expect(fullRes.canDownloadPdfs).toBe(true);
      expect(fullRes.reportId).toBeTruthy();
      expect(fullRes.remainingFreeFullChecks).toBe(0);
      expect(fullRes.similarityPdfDownloadUrl).toContain(fullRes.reportId!);
      expect(fullRes.aiPdfDownloadUrl).toContain(fullRes.reportId!);

      createdSettingKeys.push(`PLAGIARISM_REPORT:${fullRes.reportId!}`);

      // Verify PDF proxy authorizes owner for both similarity & AI reports
      const simPdf = await fetchProxiedPlagiarismPdf({
        reportId: fullRes.reportId!,
        type: "similarity",
        requester: { id: testUserId, role: "CLIENT" },
      });
      expect(simPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      expect(simPdf.downloadFilename).toContain("Bao_Cao_Trung_Lap_Sim.pdf");

      const aiPdf = await fetchProxiedPlagiarismPdf({
        reportId: fullRes.reportId!,
        type: "ai",
        requester: { id: testUserId, role: "CLIENT" },
      });
      expect(aiPdf.buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
      expect(aiPdf.downloadFilename).toContain("Bao_Cao_Van_Phong_AI_Sim.pdf");

      // Verify IDOR block: outsider gets 403 Forbidden
      await expect(
        fetchProxiedPlagiarismPdf({
          reportId: fullRes.reportId!,
          type: "similarity",
          requester: { id: outsiderId, role: "CLIENT" },
        })
      ).rejects.toMatchObject({
        statusCode: 403,
        code: "REPORT_FORBIDDEN",
      });

      // 3. Same logged-in user 2nd check -> quota exhausted, falls back to 500-word preview
      const secondRes = await runPlagiarismAndAiCheck({
        buffer: docxBuf,
        originalFilename: "Assignment_QTKD_Lan2.docx",
        user: {
          id: testUserId,
          role: "CLIENT",
          username: "sv_qtkd",
          publicCode: "K-9901",
        },
      });
      expect(secondRes.mode).toBe("QUOTA_EXHAUSTED_500_PREVIEW");
      expect(secondRes.analyzedWords).toBe(500);
      expect(secondRes.isTruncatedTo500).toBe(true);
      expect(secondRes.canDownloadPdfs).toBe(false);

      // Yet their saved 1st free report remains accessible in quota summary
      const quotaAfter = await getUserPlagiarismQuota(testUserId, "CLIENT");
      expect(quotaAfter.remainingFreeFullChecks).toBe(0);
      expect(quotaAfter.lastReport?.reportId).toBe(fullRes.reportId);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("executes a real live E2E check & PDF download against the running local Python microservice when online", async () => {
    const health = await checkTurnitinServiceHealth();
    if (!health.online) {
      // Skip gracefully only if running in a cloud CI runner without the local Python daemon
      return;
    }

    const liveUserId = `test_live_py_${crypto.randomBytes(4).toString("hex")}`;
    createdSettingKeys.push(`PLAGIARISM_QUOTA:${liveUserId}`);

    const docxBuf = await buildValidDocxBuffer(generateAcademicEssayWords(560));

    const liveRes = await runPlagiarismAndAiCheck({
      buffer: docxBuf,
      originalFilename: "Live_QTKD_Test.docx",
      author: "AssignMart E2E Verifier",
      tags: "QTKD,AssignMart",
      user: {
        id: liveUserId,
        role: "CLIENT",
        username: "live_tester",
        publicCode: "K-7788",
      },
    });

    expect(liveRes.mode).toBe("AUTHENTICATED_FULL_REPORT");
    expect(liveRes.submissionId).toContain("trn:oid:::");
    expect(typeof liveRes.overallSimilarityPct).toBe("number");
    expect(typeof liveRes.aiDetection.detectedPct).toBe("number");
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
