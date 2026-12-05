import zlib from "node:zlib";
import JSZip from "jszip";
import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from "pdf-lib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  DocumentSanitizationError,
  generateWatermarkedPdfPreview,
  normalizeObfuscatedText,
  sanitizeDocumentBuffer,
  scanChatMessageForLeaks,
  scanImageForQrCode,
} from "../../../src/modules/dlp";

/**
 * Minimal ISO/IEC 18004 QR Code Version 1-L (21x21, byte mode, up to 17 ASCII bytes)
 * generator for deterministic QR scanner testing without external dependencies.
 */
async function createSyntheticQrPng(payload: string): Promise<Buffer> {
  const bytes = Buffer.from(payload, "ascii");
  if (bytes.length > 17) {
    throw new Error("Version 1-L synthetic QR helper supports up to 17 ASCII bytes");
  }

  // Build GF(256) log/exp tables with primitive poly 0x11d
  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    exp[i] = exp[i - 255];
  }

  const gfMul = (a: number, b: number): number => {
    if (a === 0 || b === 0) return 0;
    return exp[log[a] + log[b]];
  };

  // Encode byte-mode bitstream into 19 data codewords
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }
  // Terminator (up to 4 zero bits)
  for (let i = 0; i < 4 && bits.length < 19 * 8; i += 1) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }
  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) {
      val = (val << 1) | bits[i + j];
    }
    dataCodewords.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < 19) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  // Reed-Solomon generator polynomial of degree 7
  let gen = [1];
  for (let i = 0; i < 7; i += 1) {
    const next = new Array<number>(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j += 1) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], exp[i]);
    }
    gen = next;
  }

  const ec = new Array<number>(7).fill(0);
  for (const cw of dataCodewords) {
    const factor = cw ^ ec[0];
    ec.shift();
    ec.push(0);
    for (let j = 0; j < 7; j += 1) {
      ec[j] ^= gfMul(gen[j + 1], factor);
    }
  }

  const allCodewords = [...dataCodewords, ...ec];
  const bitStream: number[] = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i -= 1) {
      bitStream.push((cw >> i) & 1);
    }
  }

  const size = 21;
  const matrix: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const reserved: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r, c, isDark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Dark module
  setFixed(13, 8, true);

  // Reserve format info areas
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    reserved[8][i] = true;
  }
  for (let i = size - 7; i < size; i += 1) {
    reserved[i][8] = true;
  }

  // Place data + EC bits in zig-zag columns with Mask 0: (r + c) % 2 === 0
  let bitIdx = 0;
  let goingUp = true;
  for (let rightCol = size - 1; rightCol > 0; rightCol -= 2) {
    if (rightCol === 6) {
      rightCol -= 1;
    }
    for (let step = 0; step < size; step += 1) {
      const r = goingUp ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = rightCol - dx;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          bitIdx += 1;
          const maskedBit = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
          matrix[r][c] = maskedBit;
        }
      }
    }
    goingUp = !goingUp;
  }

  // Format bits for EC level L (01) + mask 0 (000)
  const data5 = 0b01000;
  let rem = data5 << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  const fmt = ((data5 << 10) | rem) ^ 0x5412;
  const fmtBit = (i: number) => ((fmt >> i) & 1) === 1;

  const copy1Coords: Array<[number, number]> = [
    [0, 8],
    [1, 8],
    [2, 8],
    [3, 8],
    [4, 8],
    [5, 8],
    [7, 8],
    [8, 8],
    [8, 7],
    [8, 5],
    [8, 4],
    [8, 3],
    [8, 2],
    [8, 1],
    [8, 0],
  ];
  const copy2Coords: Array<[number, number]> = [
    [8, 20],
    [8, 19],
    [8, 18],
    [8, 17],
    [8, 16],
    [8, 15],
    [8, 14],
    [8, 13],
    [14, 8],
    [15, 8],
    [16, 8],
    [17, 8],
    [18, 8],
    [19, 8],
    [20, 8],
  ];

  for (let i = 0; i < 15; i += 1) {
    const bit = fmtBit(i);
    const [r1, c1] = copy1Coords[i];
    const [r2, c2] = copy2Coords[i];
    matrix[r1][c1] = bit ? 1 : 0;
    matrix[r2][c2] = bit ? 1 : 0;
  }

  // Render to PNG with 4-module white quiet zone, 10px per module (290x290)
  const quiet = 4;
  const scale = 10;
  const totalModules = size + quiet * 2;
  const imgDim = totalModules * scale;
  const rawRgba = Buffer.alloc(imgDim * imgDim * 4, 255);

  for (let mr = 0; mr < size; mr += 1) {
    for (let mc = 0; mc < size; mc += 1) {
      if (matrix[mr][mc] === 1) {
        const startY = (mr + quiet) * scale;
        const startX = (mc + quiet) * scale;
        for (let py = startY; py < startY + scale; py += 1) {
          for (let px = startX; px < startX + scale; px += 1) {
            const offset = (py * imgDim + px) * 4;
            rawRgba[offset] = 0;
            rawRgba[offset + 1] = 0;
            rawRgba[offset + 2] = 0;
            rawRgba[offset + 3] = 255;
          }
        }
      }
    }
  }

  return await sharp(rawRgba, {
    raw: { width: imgDim, height: imgDim, channels: 4 },
  })
    .png()
    .toBuffer();
}

async function createSyntheticDocxWithMetadata(author: string, company: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
  );
  zip.file(
    "docProps/core.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>Luan Van Bi Mat</dc:title>
  <dc:creator>${author}</dc:creator>
  <cp:lastModifiedBy>${author}</cp:lastModifiedBy>
  <dc:subject>Tai lieu goc</dc:subject>
  <dc:description>Soan boi ${author}</dc:description>
</cp:coreProperties>`
  );
  zip.file(
    "docProps/app.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Microsoft Office Word</Application>
  <Company>${company}</Company>
  <Manager>${author}</Manager>
  <Pages>5</Pages>
</Properties>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>Phan tich hoi quy OLS du lieu tai chinh 2025-2026.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Ket qua R-squared dat 0.87 voi muc y nghia 1%.</w:t></w:r></w:p>
  </w:body>
</w:document>`
  );
  return await zip.generateAsync({ type: "nodebuffer" });
}

async function createSyntheticPdfWithMetadata(author: string): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  pdf.setAuthor(author);
  pdf.setCreator(`Microsoft Word - ${author}`);
  pdf.setProducer("Acrobat Distiller Personal");
  pdf.setTitle(`Bai nop cua ${author}`);
  pdf.setSubject("Secret Personal Metadata");
  pdf.setKeywords(["private", author]);

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]);
  page.drawText("Academic econometrics deliverable page 1", {
    x: 50,
    y: 760,
    size: 14,
    font,
  });

  const page2 = pdf.addPage([595, 842]);
  page2.drawText("Academic econometrics deliverable page 2", {
    x: 50,
    y: 760,
    size: 14,
    font,
  });

  return Buffer.from(await pdf.save());
}

async function extractPdfRenderedStreamsText(pdfBuffer: Buffer): Promise<string> {
  const doc = await PDFDocument.load(pdfBuffer, { updateMetadata: false });
  const chunks: string[] = [];

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const filter = obj.dict.get(PDFName.of("Filter"));
      const rawBytes = Buffer.from(obj.contents);
      let decoded: string;
      if (filter && filter.toString().includes("FlateDecode")) {
        try {
          decoded = zlib.inflateSync(rawBytes).toString("latin1");
        } catch {
          decoded = rawBytes.toString("latin1");
        }
      } else {
        decoded = rawBytes.toString("latin1");
      }

      // Decode pdf-lib hex-encoded Tj text strings (<554E49...> Tj -> ASCII)
      const withDecodedHex = decoded.replace(/<([0-9A-Fa-f]+)>\s*Tj/g, (_m, hex: string) =>
        Buffer.from(hex, "hex").toString("latin1")
      );
      chunks.push(withDecodedHex);
    }
  }
  return chunks.join("\n");
}

describe("Layer 1 & 2: Text DLP Normalization & Leak Blocking", () => {
  it("normalizes zero-width characters, punctuation separators, and Vietnamese digit words", () => {
    expect(normalizeObfuscatedText("0\u200B9\u200C8\u200D7\uFEFF.654-321")).toBe("0987654321");
    expect(normalizeObfuscatedText("liên hệ không chín tám bảy 654 ba hai một")).toBe(
      "lien he 0987654321"
    );
    expect(normalizeObfuscatedText("không.chín.8.bảy_654_321")).toBe("0987654321");
    expect(normalizeObfuscatedText("o987 654 321")).toBe("0987654321");
    expect(normalizeObfuscatedText("Em không làm bài này được")).toBe("em khong lam bai nay duoc");
  });

  it("blocks standard, punctuated, zero-width, and Vietnamese-word obfuscated phone numbers", () => {
    const cases = [
      "Gọi mình qua số 0987654321 nhé",
      "Số của anh là 098.765.4321",
      "Liên hệ +84 912-345-678 gấp",
      "0\u200B9\u200C8\u200D7654321",
      "liên hệ không chín tám bảy 654 ba hai một",
      "không.chín.8.bảy_654_321",
      "nhắn o chín tám bảy 654 321",
      "sdt ko 3 8 9 1 2 3 4 5 6",
    ];

    for (const msg of cases) {
      const result = scanChatMessageForLeaks(msg);
      expect(result.allowed, `Expected BLOCK for: ${msg}`).toBe(false);
      expect(result.violations, `Expected PHONE violation for: ${msg}`).toContain("PHONE");
      expect(result.matchedSnippets.length).toBeGreaterThan(0);
    }
  });

  it("blocks email addresses, email providers, social handles, off-platform bank transfers, and external links", () => {
    const emailRes = scanChatMessageForLeaks("Gửi bài qua minh.nguyen@gmail.com nhé");
    expect(emailRes.allowed).toBe(false);
    expect(emailRes.violations).toContain("EMAIL");

    const providerRes = scanChatMessageForLeaks("Cho mình xin địa chỉ outlook hoặc icloud của bạn");
    expect(providerRes.allowed).toBe(false);
    expect(providerRes.violations).toContain("EMAIL");

    const socialCases = [
      "Add zalo mình trao đổi cho tiện",
      "Nhắn qua tele hoặc discord nhé",
      "Ra fb messenger nói chuyện đi",
      "Mình ib ngoài giảm giá cho",
      "Kết bạn nhắn riêng với mình nhé",
      "Liên hệ @minh_mentor nha",
    ];
    for (const msg of socialCases) {
      const res = scanChatMessageForLeaks(msg);
      expect(res.allowed, `Expected BLOCK for: ${msg}`).toBe(false);
      expect(res.violations, `Expected SOCIAL_HANDLE for: ${msg}`).toContain("SOCIAL_HANDLE");
    }

    const bankCases = [
      "Nhắn stk để mình ck ngoài đỡ mất phí sàn",
      "Chuyển khoản riêng qua momo cho nhanh",
      "Cho mình số tài khoản cá nhân nhé",
    ];
    for (const msg of bankCases) {
      const res = scanChatMessageForLeaks(msg);
      expect(res.allowed, `Expected BLOCK for: ${msg}`).toBe(false);
      expect(res.violations, `Expected BANK_OFFPLATFORM for: ${msg}`).toContain("BANK_OFFPLATFORM");
    }

    const linkCases = [
      "Xem tài liệu tại https://example.com/file",
      "Vào nhóm t.me/nhomhoc123 nha",
      "Bấm zalo.me/abc hoặc bit.ly/xyz123",
      "Link fb.com/profile123",
    ];
    for (const msg of linkCases) {
      const res = scanChatMessageForLeaks(msg);
      expect(res.allowed, `Expected BLOCK for: ${msg}`).toBe(false);
      expect(res.violations, `Expected EXTERNAL_LINK for: ${msg}`).toContain("EXTERNAL_LINK");
    }
  });

  it("whitelists valid VND amounts, academic years, GPA/scores, and UniEscrow platform codes with zero false positives", () => {
    const allowedMessages = [
      "Ngân sách của em là 850.000đ, anh kiểm tra giúp em nhé.",
      "Tổng chi phí 1.200.000 vnđ hoặc 500k cho phần chạy mô hình.",
      "Quy mô doanh thu mẫu nghiên cứu là 100.000.000đ.",
      "Dữ liệu báo cáo tài chính giai đoạn 2024 và năm học 2025-2026.",
      "Báo cáo kỳ 1 năm 2025-2026 của các doanh nghiệp niêm yết.",
      "Mục tiêu GPA 3.85/4.0 và điểm môn Kinh tế lượng 9.0/10.",
      "Mã đơn AM-261204-8392, mã cọc AMORD839201, ví AMWAL551029.",
      "Chào Chuyên gia #M-018, em là Khách hàng #K-1024. Em đã gửi file data.csv và script.do rồi ạ.",
      "Em làm bài từ năm 2024 đến 2025, không cần làm phần phụ lục, chỉ chạy OLS trong Stata.",
    ];

    for (const msg of allowedMessages) {
      const result = scanChatMessageForLeaks(msg);
      expect(result.allowed, `Unexpected BLOCK for safe message: ${msg} -> ${JSON.stringify(result)}`).toBe(
        true
      );
      expect(result.violations).toEqual([]);
    }
  });

  it("still blocks phone numbers disguised with trailing currency symbol", () => {
    const res = scanChatMessageForLeaks("Liên hệ 098.765.4321đ nhé");
    expect(res.allowed).toBe(false);
    expect(res.violations).toContain("PHONE");
  });
});

describe("Layer 3: QR Code Image Scanner", () => {
  it("detects a programmatically generated QR code PNG image", async () => {
    const qrPng = await createSyntheticQrPng("zalo.me/09876543");
    const result = await scanImageForQrCode(qrPng);
    expect(result.hasQr).toBe(true);
    expect(result.decodedPreview).toBe("zalo.me/09876543");
  });

  it("allows clean non-QR PNG images", async () => {
    const cleanPng = await sharp({
      create: {
        width: 240,
        height: 160,
        channels: 4,
        background: { r: 240, g: 245, b: 252, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const result = await scanImageForQrCode(cleanPng);
    expect(result.hasQr).toBe(false);
    expect(result.decodedPreview).toBeUndefined();
  });

  it("handles corrupt or non-image buffers safely without throwing", async () => {
    const corrupt = Buffer.from("not-a-valid-image-payload-12345");
    const result = await scanImageForQrCode(corrupt);
    expect(result).toEqual({ hasQr: false });
  });
});

describe("Layer 4: Document Metadata Sanitizer & Watermarked PDF Preview", () => {
  it("strips author and company metadata from synthetic .docx while preserving document body", async () => {
    const rawDocx = await createSyntheticDocxWithMetadata("Nguyen Van That", "Secret University Corp");
    const result = await sanitizeDocumentBuffer(
      rawDocx,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "AM-261204-8392_File_01"
    );

    expect(result.metadataStripped).toBe(true);
    expect(result.sanitizedFilename).toBe("AM-261204-8392_File_01.docx");

    const cleanZip = await JSZip.loadAsync(result.cleanBuffer);
    const coreXml = await cleanZip.file("docProps/core.xml")!.async("string");
    const appXml = await cleanZip.file("docProps/app.xml")!.async("string");
    const bodyXml = await cleanZip.file("word/document.xml")!.async("string");

    expect(coreXml).not.toContain("Nguyen Van That");
    expect(coreXml).not.toContain("Luan Van Bi Mat");
    expect(appXml).not.toContain("Secret University Corp");
    expect(appXml).not.toContain("Nguyen Van That");
    expect(appXml).toContain("AssignMart Sanitized");
    expect(bodyXml).toContain("Phan tich hoi quy OLS du lieu tai chinh 2025-2026.");
  });

  it("strips Author, Creator, Subject, and Keywords from synthetic .pdf", async () => {
    const rawPdf = await createSyntheticPdfWithMetadata("Nguyen Van That");
    const result = await sanitizeDocumentBuffer(rawPdf, "application/pdf", "AM-261204-8392_Report");

    expect(result.metadataStripped).toBe(true);
    expect(result.sanitizedFilename).toBe("AM-261204-8392_Report.pdf");

    const cleanPdf = await PDFDocument.load(result.cleanBuffer, { updateMetadata: false });
    expect(cleanPdf.getAuthor() ?? "").toBe("");
    expect(cleanPdf.getCreator() ?? "").toBe("");
    expect(cleanPdf.getSubject() ?? "").toBe("");
    expect(cleanPdf.getProducer()).toBe("AssignMart Sanitized");
    expect(cleanPdf.getTitle()).toBe("AM-261204-8392_Report");
    expect(result.cleanBuffer.toString("latin1")).not.toContain("Nguyen Van That");
  });

  it("sanitizes filenames cleanly for safe plain formats (.txt, .csv, .do, .py)", async () => {
    const csvBuf = Buffer.from("year,gdp,inflation\n2024,6.5,3.2\n2025,7.0,3.1\n", "utf8");
    const result = await sanitizeDocumentBuffer(csvBuf, ".csv", "../../Nguyen Van That Dataset");
    expect(result.sanitizedFilename).toBe("Nguyen_Van_That_Dataset.csv");
    expect(result.metadataStripped).toBe(false);
    expect(result.cleanBuffer.equals(csvBuf)).toBe(true);
  });

  it("fails closed with DocumentSanitizationError on corrupt .docx and corrupt .pdf", async () => {
    const garbage = Buffer.from("corrupt-binary-file-contents");

    await expect(
      sanitizeDocumentBuffer(garbage, ".docx", "AM-BAD-DOCX")
    ).rejects.toThrow(DocumentSanitizationError);

    await expect(
      sanitizeDocumentBuffer(garbage, ".pdf", "AM-BAD-PDF")
    ).rejects.toThrow(DocumentSanitizationError);
  });

  it("generates watermarked PDF preview for PDF deliverables across all pages", async () => {
    const rawPdf = await createSyntheticPdfWithMetadata("Nguyen Van That");
    const orderCode = "AM-261204-8392";
    const previewBuf = await generateWatermarkedPdfPreview(rawPdf, "application/pdf", orderCode);

    const previewDoc = await PDFDocument.load(previewBuf, { updateMetadata: false });
    expect(previewDoc.getPageCount()).toBe(2);
    expect(previewDoc.getAuthor() ?? "").toBe("");

    const streamText = await extractPdfRenderedStreamsText(previewBuf);
    expect(streamText).toContain(`ASSIGNMART PREVIEW - CHUA NGHIEM THU - ${orderCode}`);
  });

  it("generates a real watermarked PDF preview for non-PDF deliverables (.docx and .txt)", async () => {
    const rawDocx = await createSyntheticDocxWithMetadata("Nguyen Van That", "Secret Corp");
    const orderCode = "AM-261204-9901";

    const docxPreview = await generateWatermarkedPdfPreview(rawDocx, ".docx", orderCode);
    const docxPreviewDoc = await PDFDocument.load(docxPreview);
    expect(docxPreviewDoc.getPageCount()).toBe(1);

    const docxStreamText = await extractPdfRenderedStreamsText(docxPreview);
    expect(docxStreamText).toContain(`ASSIGNMART PREVIEW - CHUA NGHIEM THU - ${orderCode}`);
    expect(docxStreamText).toContain("Phan tich hoi quy OLS");

    const txtPreview = await generateWatermarkedPdfPreview(
      Buffer.from("Stata script ket qua hoi quy tuyen tinh 2025-2026", "utf8"),
      ".txt",
      orderCode
    );
    const txtPreviewDoc = await PDFDocument.load(txtPreview);
    expect(txtPreviewDoc.getPageCount()).toBe(1);
    const txtStreamText = await extractPdfRenderedStreamsText(txtPreview);
    expect(txtStreamText).toContain(`ASSIGNMART PREVIEW - CHUA NGHIEM THU - ${orderCode}`);
  });
});
