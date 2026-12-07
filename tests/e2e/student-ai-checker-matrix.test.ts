import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  extractFileTextInBrowser,
  runBrowserOpenSourceAndAiScan,
} from "@/modules/plagiarism/browser-plagiarism-engine";
import {
  buildTurnitinExactPdfBytes,
  type PdfAssetLoader,
} from "@/modules/plagiarism/turnitin-pdf-builder";
import { isVietnameseDocumentText } from "@/modules/plagiarism/language-utils";
import {
  ALL_CANONICAL_ROUTES,
  getUnifiedWorkspaceNav,
  LIVE_ROUTES,
} from "@/config/navigation";
import sitemap from "@/app/sitemap";
import { translateViToEn } from "@/lib/i18n/vi-en-dictionary";

async function makeMockDocxFile(filename: string, paragraphs: string[]): Promise<File> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`
  );
  const body = paragraphs
    .map(
      (p) =>
        `<w:p><w:r><w:t>${p
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")}</w:t></w:r></w:p>`
    )
    .join("");
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`
  );
  const buf = await zip.generateAsync({ type: "uint8array" });
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return new File([copy], filename, {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

const CHATGPT_VI_WITH_MARKERS = `Trong bối cảnh hội nhập kinh tế quốc tế sâu rộng hiện nay, chuyển đổi số đóng vai trò quan trọng giúp doanh nghiệp nâng cao hiệu quả vận hành và xây dựng lợi thế cạnh tranh bền vững. Nhìn chung, việc ứng dụng công nghệ hiện đại không chỉ giảm thiểu chi phí giao dịch mà còn góp phần tối ưu hóa trải nghiệm khách hàng một cách toàn diện.

Bên cạnh đó, quản trị nguồn nhân lực số cũng là chìa khóa thúc đẩy sự phát triển ổn định của tổ chức trước những biến động thị trường khó lường. Ngoài ra, không thể phủ nhận rằng sự phối hợp đồng bộ giữa ban lãnh đạo và các phòng ban chuyên môn sẽ mang lại giá trị thiết thực trong dài hạn. Tóm lại, doanh nghiệp cần triển khai các giải pháp đồng bộ nhằm nâng cao chất lượng dịch vụ và phát triển bền vững trong kỷ nguyên số.`;

const CHATGPT_VI_NO_TRANSITIONS = `Chuyển đổi số tạo động lực đổi mới quy trình vận hành cho doanh nghiệp thương mại hiện đại. Hệ thống phân tích dữ liệu lớn hỗ trợ nhà quản trị nhận diện hành vi tiêu dùng chính xác hơn. Doanh nghiệp ứng dụng nền tảng đám mây cải thiện tốc độ phối hợp giữa các bộ phận nội bộ. Chiến lược đào tạo nhân sự định kỳ nâng cao năng lực thích ứng công nghệ mới của tổ chức. Quy trình kiểm soát chất lượng tự động giảm thiểu sai sót thủ công trong khâu sản xuất hàng hóa.

Phát triển bền vững gắn liền trách nhiệm môi trường định hình hình ảnh thương hiệu trước người tiêu dùng trẻ. Doanh nghiệp đầu tư chuỗi cung ứng minh bạch tăng cường niềm tin lâu dài từ các đối tác chiến lược. Hoạt động quản trị rủi ro tài chính đảm bảo khả năng thanh khoản ổn định khi thị trường biến động. Mô hình kinh doanh linh hoạt mở rộng cơ hội tiếp cận khách hàng tiềm năng tại các khu vực mới. Sự kết hợp giữa sáng tạo công nghệ và kỷ luật vận hành củng cố vị thế cạnh tranh lâu dài.`;

const CHATGPT_BULLET_LIST_VI = `Dưới đây là 6 yếu tố cốt lõi giúp doanh nghiệp nâng cao hiệu quả kinh doanh:
- **Tối ưu hóa trải nghiệm:** Cải thiện chất lượng dịch vụ khách hàng toàn diện.
- **Chuyển đổi số đồng bộ:** Ứng dụng công nghệ nâng cao hiệu suất vận hành.
- **Quản trị nhân sự:** Xây dựng văn hóa học tập và phát triển bền vững.
- **Phân tích dữ liệu:** Đưa ra quyết định chiến lược dựa trên số liệu thực tế.
- **Đổi mới sản phẩm:** Liên tục cập nhật xu hướng mới của thị trường mục tiêu.
- **Quản trị rủi ro:** Chủ động ứng phó biến động tài chính và chuỗi cung ứng.`;

const HUMAN_STUDENT_VI = `Hồi kỳ trước lúc tụi em làm bài nhóm môn Quản trị kinh doanh, nói thật là cả team bị rối tung lên luôn! Lúc đầu mình cứ nghĩ chạy khảo sát 150 bạn sinh viên trên Google Form là xong rồi, ai dè tới hôm chốt số liệu thấy hơn 40 phiếu mọi người bấm toàn số 5 cho lẹ. Em với bạn trưởng nhóm phải ngồi lọc tay lại từ 9 giờ tối tới gần 2 giờ sáng ở quán cà phê 24h gần trường.

Thật ra nhờ lần đó tụi em mới rút ra bài học xương máu: bảng hỏi dài quá 25 câu là sinh viên ngán lắm, không ai chịu đọc kỹ đâu? Đợt này làm bài mới, mình cắt gọn còn đúng 16 câu hỏi ngắn, thêm 2 câu bẫy kiểm tra độ tập trung rồi đi phát trực tiếp ở thư viện luôn. Kết quả Cronbach's Alpha nhảy lên 0.84 ngay lần chạy SPSS đầu tiên — mừng muốn xỉu!`;

const CHATGPT_EN_ESSAY = `In today's rapidly evolving global marketplace, strategic management plays a pivotal role in enabling modern organizations to achieve sustainable competitive advantage. Furthermore, classical frameworks underscore that enterprises cannot rely solely on short-term operational efficiency; instead, they must leverage comprehensive internal competencies that foster long-term innovation. Consequently, executive leaders must facilitate seamless cross-functional collaboration across international supply chains.

Moreover, digital transformation serves as a robust catalyst for organizational resilience and data-driven decision-making. Additionally, it is essential to note that not only does predictive analytics optimize resource allocation, but it also strengthens corporate governance mechanisms. Ultimately, in conclusion, adopting a holistic strategic framework plays a crucial role in navigating the multifaceted complexities of twenty-first-century business administration.`;

const HUMAN_STUDENT_EN = `Honestly, when my professor handed out our Supply Chain case study last Tuesday, I had no clue why the factory in Hai Phong kept running out of packaging tape every third week! I spent two hours staring at the raw Excel sheet from 2023. Wait—did nobody notice their supplier takes 11 days off during Tet?

Personally, I think textbooks make inventory buffers sound way too neat. In my class presentation, I showed our real numbers: cutting safety stock by 20% saved only \$4,200 a quarter, yet one delayed shipment cost \$31,500 in penalty fees. Crazy trade-off, right? Once we bumped reorder points up by 6 days, the stockouts disappeared completely.`;

describe("Student Persona Full AI Checker Matrix (14 Realistic & Adversarial Cases)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Isolate AI engine accuracy & rule checks deterministically without flaky external network latency
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })) as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("Case 01: rejects empty or <15-word pasted text with a clear Vietnamese guidance message", async () => {
    await expect(
      runBrowserOpenSourceAndAiScan({
        text: "Đây là đoạn văn quá ngắn chỉ có mười từ.",
        filename: "paste.txt",
        inputSource: "paste",
        isAuthenticated: false,
        fullMode: false,
      })
    ).rejects.toThrow(/tối thiểu 15 từ/);
  });

  it("Case 02: allows pure ChatGPT Vietnamese copy-paste freely outside and detects high AI %", async () => {
    const res = await runBrowserOpenSourceAndAiScan({
      text: CHATGPT_VI_WITH_MARKERS,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct).not.toBeNull();
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(55);
    expect(
      res.annotatedSegments.some(
        (s) => s.highlight === "ai_only" || s.highlight === "ai_revised"
      )
    ).toBe(true);
  });

  it("Case 03: detects ChatGPT Vietnamese prose WITHOUT cliché transition words (no 0% cliff)", async () => {
    const res = await runBrowserOpenSourceAndAiScan({
      text: CHATGPT_VI_NO_TRANSITIONS,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(35);
    expect(res.aiDetection.flaggedSpans).toBeGreaterThan(0);
  });

  it("Case 04: coalesces ChatGPT short bullet-point lists (<12 words/line) and detects AI properly", async () => {
    const res = await runBrowserOpenSourceAndAiScan({
      text: CHATGPT_BULLET_LIST_VI,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(35);
    expect(res.aiDetection.flaggedSpans).toBeGreaterThan(0);
  });

  it("Case 05: scores genuine natural human student Vietnamese writing as Low AI (no false accusation)", async () => {
    const res = await runBrowserOpenSourceAndAiScan({
      text: HUMAN_STUDENT_VI,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct!).toBeLessThanOrEqual(25);
    expect(res.humanPct).toBeGreaterThanOrEqual(75);
  });

  it("Case 06: clearly separates pure ChatGPT English (>=55% AI) from genuine Human English (<=25% AI)", async () => {
    const aiRes = await runBrowserOpenSourceAndAiScan({
      text: CHATGPT_EN_ESSAY,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    const humanRes = await runBrowserOpenSourceAndAiScan({
      text: HUMAN_STUDENT_EN,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });

    expect(aiRes.aiDetection.detectedPct!).toBeGreaterThanOrEqual(55);
    expect(humanRes.aiDetection.detectedPct!).toBeLessThanOrEqual(25);
  });

  it("Case 07: highlights only the AI half in a Mixed Half-Human + Half-ChatGPT student essay", async () => {
    const mixed = `${HUMAN_STUDENT_EN}\n\n${CHATGPT_EN_ESSAY}`;
    const res = await runBrowserOpenSourceAndAiScan({
      text: mixed,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(25);
    expect(res.aiDetection.detectedPct!).toBeLessThanOrEqual(85);
    expect(res.annotatedSegments.some((s) => s.highlight === "none")).toBe(true);
    expect(
      res.annotatedSegments.some(
        (s) => s.highlight === "ai_only" || s.highlight === "ai_revised"
      )
    ).toBe(true);
  });

  it("Case 08: defeats TikTok Zero-Width Space & Cyrillic homoglyph AI-bypass tricks and raises integrity flags", async () => {
    // Inject Zero-Width Spaces inside "Further\u200Bmore" and Cyrillic "а"/"е"/"о" homoglyphs
    const spoofed = CHATGPT_EN_ESSAY
      .replace(/Furthermore/g, "Fur\u200Bther\u200Bmore")
      .replace(/Moreover/g, "M\u043Er\u0435over")
      .replace(/strategic/g, "str\u0430t\u0435gic")
      .replace(/organizational/g, "\u043Erg\u0430niz\u0430tional");

    const res = await runBrowserOpenSourceAndAiScan({
      text: spoofed,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });

    expect(res.integrityFlags.some((f) => f.flag_type === "Hidden Characters")).toBe(true);
    expect(res.integrityFlags.some((f) => f.flag_type === "Replaced Characters")).toBe(true);
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(50);
  });

  it("Case 09: truncates Guest >250-word Vietnamese paste strictly at 250 words with blurred overflow & locked PDFs", async () => {
    const longVi = `${CHATGPT_VI_WITH_MARKERS}\n\n${CHATGPT_VI_NO_TRANSITIONS}\n\n${CHATGPT_VI_WITH_MARKERS}`;
    const totalWords = longVi.trim().split(/\s+/).length;
    expect(totalWords).toBeGreaterThan(300);

    const res = await runBrowserOpenSourceAndAiScan({
      text: longVi,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });

    expect(res.mode).toBe("GUEST_500_PREVIEW");
    expect(res.wordLimit).toBe(250);
    expect(res.analyzedWords).toBe(250);
    expect(res.hiddenWordCount).toBe(totalWords - 250);
    expect(res.isTruncatedTo500).toBe(true);
    expect(res.blurredOverflowText.length).toBeGreaterThan(50);
    expect(res.canDownloadPdfs).toBe(false);
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct).not.toBeNull();
  });

  it("Case 10: blocks AI checking when a logged-in student uploads a Vietnamese .docx file", async () => {
    const vnDocx = await makeMockDocxFile("Tieu_Luan_QTKD.docx", [
      CHATGPT_VI_WITH_MARKERS,
      CHATGPT_VI_NO_TRANSITIONS,
    ]);
    const extracted = await extractFileTextInBrowser(vnDocx);
    expect(extracted.isVietnamese).toBe(true);

    const res = await runBrowserOpenSourceAndAiScan({
      text: extracted.text,
      filename: vnDocx.name,
      inputSource: "file",
      isAuthenticated: true,
      fullMode: true,
    });

    expect(res.aiBlockedForVietnameseFile).toBe(true);
    expect(res.aiDetection.detectedPct).toBeNull();
    expect(res.aiDetection.flaggedSpans).toBe(0);
    expect(
      res.annotatedSegments.every(
        (s) => s.highlight !== "ai_only" && s.highlight !== "ai_revised" && s.highlight !== "both"
      )
    ).toBe(true);
  });

  it("Case 11: blocks AI checking when a logged-in student uploads Vietnamese .txt or .md files", async () => {
    const vnMd = new File([`# Tiểu luận\n\n${CHATGPT_VI_WITH_MARKERS}`], "bai_lam.md", {
      type: "text/markdown",
    });
    const extracted = await extractFileTextInBrowser(vnMd);
    expect(extracted.isVietnamese).toBe(true);

    const res = await runBrowserOpenSourceAndAiScan({
      text: extracted.text,
      filename: vnMd.name,
      inputSource: "file",
      isAuthenticated: true,
      fullMode: true,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(true);
    expect(res.aiDetection.detectedPct).toBeNull();
  });

  it("Case 12: allows AI check on an English .docx assignment that has a Vietnamese university/student cover page", async () => {
    const vnCoverPage =
      "TRƯỜNG ĐẠI HỌC NGOẠI THƯƠNG - KHOA QUẢN TRỊ KINH DOANH QUỐC TẾ. Họ và tên sinh viên: Nguyễn Hoàng Minh Tuấn. Giảng viên hướng dẫn: PGS.TS Trần Thị Thu Hương.";
    const enDocx = await makeMockDocxFile("International_Business_Assignment.docx", [
      vnCoverPage,
      CHATGPT_EN_ESSAY,
      CHATGPT_EN_ESSAY,
      CHATGPT_EN_ESSAY,
    ]);
    const extracted = await extractFileTextInBrowser(enDocx);
    expect(isVietnameseDocumentText(extracted.text)).toBe(false);
    expect(extracted.isVietnamese).toBe(false);

    const res = await runBrowserOpenSourceAndAiScan({
      text: extracted.text,
      filename: enDocx.name,
      inputSource: "file",
      isAuthenticated: true,
      fullMode: true,
    });

    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct).not.toBeNull();
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(55);
  });

  it("Case 13: still allows a logged-in student to check Vietnamese AI freely via Copy-Paste tab", async () => {
    const res = await runBrowserOpenSourceAndAiScan({
      text: CHATGPT_VI_WITH_MARKERS,
      filename: "Van_Ban_Dan_Truc_Tiep.txt",
      inputSource: "paste",
      isAuthenticated: true,
      fullMode: false,
    });
    expect(res.aiBlockedForVietnameseFile).toBe(false);
    expect(res.aiDetection.detectedPct).not.toBeNull();
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(55);
  });

  it("Case 14: handles exact word boundaries (15w, 250w unblurred, 251w blurred with 1 hidden word)", async () => {
    const words15 = Array.from({ length: 15 }, (_, i) => `word${i + 1}`).join(" ") + ".";
    const res15 = await runBrowserOpenSourceAndAiScan({
      text: words15,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res15.totalWords).toBe(15);
    expect(res15.isTruncatedTo500).toBe(false);

    const words250 = Array.from({ length: 250 }, (_, i) => `term${i + 1}`).join(" ") + ".";
    const res250 = await runBrowserOpenSourceAndAiScan({
      text: words250,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res250.totalWords).toBe(250);
    expect(res250.isTruncatedTo500).toBe(false);
    expect(res250.hiddenWordCount).toBe(0);

    const words251 = `${words250} overflowword`;
    const res251 = await runBrowserOpenSourceAndAiScan({
      text: words251,
      filename: "paste.txt",
      inputSource: "paste",
      isAuthenticated: false,
      fullMode: false,
    });
    expect(res251.totalWords).toBe(251);
    expect(res251.analyzedWords).toBe(250);
    expect(res251.isTruncatedTo500).toBe(true);
    expect(res251.hiddenWordCount).toBe(1);
    expect(res251.blurredOverflowText).toBe("overflowword");
  });

  it("Case 15: exposes dual Check Turnitin routes (public /check-turnitin outside + portal /client/check-turnitin inside), sitemap entry, and EN translation", () => {
    expect(LIVE_ROUTES.turnitinPublic).toBe("/check-turnitin");
    expect(LIVE_ROUTES.turnitinPortal).toBe("/client/check-turnitin");
    expect(ALL_CANONICAL_ROUTES).toContain("/check-turnitin");
    expect(ALL_CANONICAL_ROUTES).not.toContain("/client/check-turnitin");

    const sitemapEntries = sitemap();
    expect(
      sitemapEntries.some((entry) => entry.url.endsWith("/check-turnitin"))
    ).toBe(true);
    expect(
      sitemapEntries.some((entry) => entry.url.endsWith("/client/check-turnitin"))
    ).toBe(false);

    const clientNav = getUnifiedWorkspaceNav({ role: "CLIENT", mentorProfile: null });
    const pendingNav = getUnifiedWorkspaceNav({
      role: "CLIENT",
      mentorProfile: { verificationStatus: "PENDING" },
    });
    const mentorNav = getUnifiedWorkspaceNav({
      role: "MENTOR",
      mentorProfile: { verificationStatus: "VERIFIED" },
    });
    const adminNav = getUnifiedWorkspaceNav({ role: "ADMIN", mentorProfile: null });

    for (const nav of [clientNav, pendingNav, mentorNav, adminNav]) {
      expect(nav).toContainEqual({
        href: "/client/check-turnitin",
        label: "Check Turnitin",
        matchExact: true,
      });
    }

    expect(translateViToEn("Check Turnitin")).toBe("Turnitin Check");
  });

  it("Case 16: strips Word TOC field codes, ignores 'References 10' in TOC so full body prose is scored, preserves DOCX tables, and builds faithful multi-page Turnitin Similarity & AI PDFs", async () => {
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`
    );
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="TOCHeading"/></w:pPr><w:r><w:t>TABLE OF CONTENTS</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr><w:r><w:instrText> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:t>1. Introduction</w:t></w:r><w:r><w:tab/><w:t>2</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr><w:r><w:t>2. Strategic Analysis</w:t></w:r><w:r><w:tab/><w:t>3</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr><w:r><w:t>References</w:t></w:r><w:r><w:tab/><w:t>10</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>1. Introduction</w:t></w:r></w:p>
    <w:p><w:r><w:t>${esc(HUMAN_STUDENT_EN.split("\n\n")[0])}</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>2. Strategic Analysis</w:t></w:r></w:p>
    <w:p><w:r><w:t>${esc(CHATGPT_EN_ESSAY.split("\n\n")[0])}</w:t></w:r></w:p>
    <w:p><w:r><w:t>${esc(CHATGPT_EN_ESSAY.split("\n\n")[1])}</w:t></w:r></w:p>
    <w:tbl>
      <w:tr><w:tc><w:p><w:r><w:t>KPI</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Target</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:p><w:r><w:t>Staff turnover</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Reduce from 15% to 8%</w:t></w:r></w:p></w:tc></w:tr>
    </w:tbl>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>References</w:t></w:r></w:p>
    <w:p><w:r><w:t>Kinicki, A., &amp; Soignet, R. (2021). Management: A practical introduction. McGraw-Hill.</w:t></w:r></w:p>
  </w:body>
</w:document>`;
    zip.file("word/document.xml", docXml);
    const buf = await zip.generateAsync({ type: "uint8array" });
    const copy = new Uint8Array(buf.byteLength);
    copy.set(buf);
    const docxFile = new File([copy], "Research_Case_Study_Management_Problems.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    const extracted = await extractFileTextInBrowser(docxFile);
    // Word field code must be completely stripped
    expect(extracted.text).not.toContain("TOC \\o");
    expect(extracted.richBlocks?.some((b) => b.kind === "toc")).toBe(true);
    expect(extracted.richBlocks?.some((b) => b.kind === "tbl")).toBe(true);

    const res = await runBrowserOpenSourceAndAiScan({
      text: extracted.text,
      filename: docxFile.name,
      inputSource: "file",
      isAuthenticated: true,
      fullMode: true,
      richBlocks: extracted.richBlocks,
      fileSizeBytes: docxFile.size,
    });

    // Body prose after "References 10" in TOC MUST be evaluated (never wiped out!)
    expect(res.aiQualifyingWords).toBeGreaterThanOrEqual(150);
    expect(res.aiDetection.detectedPct).not.toBeNull();
    expect(res.aiDetection.detectedPct!).toBeGreaterThanOrEqual(35);
    expect(res.aiDetection.detectedPct!).toBeLessThanOrEqual(90);

    // ZERO TOC or heading blocks may be flagged as AI!
    const tocOrHeadingIndices = new Set(
      (res.pdfBlocks ?? [])
        .filter((b) => b.kind === "toc" || b.kind === "tochead" || b.kind === "h")
        .map((b) => b.block_idx)
    );
    expect((res.pdfAiSpans ?? []).length).toBeGreaterThan(0);
    for (const sp of res.pdfAiSpans ?? []) {
      expect(tocOrHeadingIndices.has(sp.blockIdx)).toBe(false);
    }

    // Build BOTH faithful Similarity & AI PDFs using exact turnitin-report-gen fonts & PNG assets
    const nodeLoader: PdfAssetLoader = {
      async loadFont(fn) {
        return new Uint8Array(
          fs.readFileSync(path.join(process.cwd(), "src", "modules", "plagiarism", "fonts", fn))
        );
      },
      async loadPng(fn) {
        const p = path.join(process.cwd(), "src", "modules", "plagiarism", "assets", fn);
        return fs.existsSync(p) ? new Uint8Array(fs.readFileSync(p)) : null;
      },
    };

    const aiPdfBytes = await buildTurnitinExactPdfBytes({
      type: "ai",
      fileName: docxFile.name,
      fileSizeBytes: docxFile.size,
      authorTitle: "Admin #M-001",
      submissionId: res.submissionId,
      submissionDate: res.submissionDate,
      downloadDate: res.downloadDate,
      blocks: res.pdfBlocks ?? [],
      overallSimilarityPct: res.overallSimilarityPct,
      sources: [],
      categories: res.categories,
      matchGroups: res.matchGroups.map((g) => ({
        code: g.code ?? "not_cited_or_quoted",
        count: g.count ?? 0,
        pct: g.pct,
      })),
      integrityFlags: [],
      similaritySpans: [],
      aiDetectedPct: res.aiDetection.detectedPct,
      aiQualifyingWords: res.aiQualifyingWords ?? res.analyzedWords,
      aiSpans: res.pdfAiSpans ?? [],
      assetLoader: nodeLoader,
    });

    const simPdfBytes = await buildTurnitinExactPdfBytes({
      type: "similarity",
      fileName: docxFile.name,
      fileSizeBytes: docxFile.size,
      authorTitle: "Admin #M-001",
      submissionId: res.submissionId,
      submissionDate: res.submissionDate,
      downloadDate: res.downloadDate,
      blocks: res.pdfBlocks ?? [],
      overallSimilarityPct: res.overallSimilarityPct,
      sources: [],
      categories: res.categories,
      matchGroups: res.matchGroups.map((g) => ({
        code: g.code ?? "not_cited_or_quoted",
        count: g.count ?? 0,
        pct: g.pct,
      })),
      integrityFlags: [],
      similaritySpans: res.pdfSimSpans ?? [],
      aiDetectedPct: res.aiDetection.detectedPct,
      aiQualifyingWords: res.aiQualifyingWords ?? res.analyzedWords,
      aiSpans: [],
      assetLoader: nodeLoader,
    });

    const loadedAi = await PDFDocument.load(aiPdfBytes);
    const loadedSim = await PDFDocument.load(simPdfBytes);
    expect(loadedAi.getPageCount()).toBeGreaterThanOrEqual(3); // Cover + AI Overview + Body
    expect(loadedSim.getPageCount()).toBeGreaterThanOrEqual(3); // Cover + Integrity Overview + Body
    expect(loadedAi.getTitle()).toBe("Microsoft Word - Document1");
    expect(loadedSim.getTitle()).toBe("Microsoft Word - Document1");
    expect(loadedAi.getCreator()).toBe("pdf-lib (https://github.com/Hopding/pdf-lib)");
  });
});
