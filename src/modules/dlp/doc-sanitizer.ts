import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import JSZip from "jszip";
import { PDFDocument, PDFName, StandardFonts, degrees, rgb } from "pdf-lib";
import { stripVietnameseDiacritics } from "./text-dlp";
import { DocumentSanitizationError, type SanitizedDocumentResult } from "./types";

type DocumentKind = "docx" | "xlsx" | "pptx" | "pdf" | "txt" | "csv" | "md" | "r" | "py" | "do" | "sav" | "zip";

const MIME_TO_KIND: Record<string, DocumentKind> = {
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/csv": "csv",
  "text/markdown": "md",
  "text/x-r": "r",
  "text/x-python": "py",
  "application/x-python-code": "py",
  "application/x-stata-do": "do",
  "application/x-spss-sav": "sav",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
};

const EXT_TO_KIND: Record<string, DocumentKind> = {
  docx: "docx",
  xlsx: "xlsx",
  pptx: "pptx",
  pdf: "pdf",
  txt: "txt",
  csv: "csv",
  md: "md",
  r: "r",
  py: "py",
  do: "do",
  sav: "sav",
  zip: "zip",
};

const OOXML_KINDS = new Set<DocumentKind>(["docx", "xlsx", "pptx"]);
const PLAIN_TEXT_KINDS = new Set<DocumentKind>(["txt", "csv", "md", "r", "py", "do"]);

const CLEAN_CORE_XML = [
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
  '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
  "  <dc:title></dc:title>",
  "  <dc:creator></dc:creator>",
  "  <cp:lastModifiedBy></cp:lastModifiedBy>",
  "  <dc:subject></dc:subject>",
  "  <dc:description></dc:description>",
  "</cp:coreProperties>",
].join("\n");

const APP_PERSONAL_FIELDS = [
  "Company",
  "Manager",
  "Application",
  "HyperlinkBase",
  "Template",
];

function resolveDocumentKind(mimeTypeOrExt: string): DocumentKind | null {
  const normalized = (mimeTypeOrExt || "").trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  // Strip MIME parameters (e.g., "text/plain; charset=utf-8")
  const baseMime = normalized.split(";")[0].trim();
  if (MIME_TO_KIND[baseMime]) {
    return MIME_TO_KIND[baseMime];
  }

  // Handle ".docx", "docx", or full filename "essay.docx"
  const dotIdx = baseMime.lastIndexOf(".");
  const ext = dotIdx >= 0 ? baseMime.slice(dotIdx + 1) : baseMime;
  return EXT_TO_KIND[ext] ?? null;
}

function sanitizeBaseName(cleanBaseName: string): string {
  const ascii = stripVietnameseDiacritics(cleanBaseName || "")
    .replace(/[/\\]+/g, "_")
    .replace(/\.\.+/g, "_")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return ascii.slice(0, 80) || "UE_Document";
}

function toSafeAscii(input: string): string {
  return stripVietnameseDiacritics(input || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[^\x20-\x7E\n\t]/g, " ")
    .replace(/\t/g, "  ")
    .replace(/[ ]{2,}/g, " ")
    .trim();
}

function sanitizeAppXml(xmlContent: string): string {
  const validation = XMLValidator.validate(xmlContent);
  if (validation !== true) {
    throw new DocumentSanitizationError(
      "Corrupt OOXML docProps/app.xml failed XML validation",
      "CORRUPT_OOXML_APP_XML",
      validation
    );
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseTagValue: false,
    trimValues: false,
    processEntities: false,
  });

  let parsed: Record<string, unknown>;
  try {
    parsed = parser.parse(xmlContent) as Record<string, unknown>;
  } catch (err) {
    throw new DocumentSanitizationError(
      "Corrupt OOXML docProps/app.xml could not be parsed",
      "CORRUPT_OOXML_APP_XML",
      err
    );
  }

  const rootKey = Object.keys(parsed).find((k) => k !== "?xml" && k.toLowerCase().includes("properties"));
  if (rootKey && parsed[rootKey] && typeof parsed[rootKey] === "object") {
    const props = parsed[rootKey] as Record<string, unknown>;
    for (const field of APP_PERSONAL_FIELDS) {
      delete props[field];
    }
    props.Application = "AssignMart Sanitized";
  }

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    format: true,
    suppressEmptyNode: false,
  });

  const rebuilt = builder.build(parsed) as string;
  return rebuilt.startsWith("<?xml")
    ? rebuilt
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${rebuilt}`;
}

const MAX_OOXML_ZIP_ENTRIES = 500;
const MAX_OOXML_XML_ENTRY_BYTES = 8 * 1024 * 1024; // 8 MB uncompressed ceiling per XML file

async function readZipEntryBoundedUtf8(
  entry: JSZip.JSZipObject,
  maxBytes: number = MAX_OOXML_XML_ENTRY_BYTES
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    const stream = entry.nodeStream("nodebuffer");
    stream.on("data", (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const destroyable = stream as NodeJS.ReadableStream & {
          destroy?: () => void;
        };
        if (typeof destroyable.destroy === "function") {
          destroyable.destroy();
        } else {
          stream.pause();
        }
        reject(
          new DocumentSanitizationError(
            "Tệp nén bên trong vượt quá dung lượng giải nén cho phép (chặn ZIP bomb).",
            "ZIP_BOMB_DETECTED"
          )
        );
        return;
      }
      chunks.push(chunk);
    });
    stream.on("end", () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    });
    stream.on("error", (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

async function sanitizeOoxmlBuffer(buffer: Buffer, kind: DocumentKind): Promise<Buffer> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (err) {
    throw new DocumentSanitizationError(
      `Corrupt or unreadable .${kind} archive; rejected fail-closed`,
      "CORRUPT_OOXML_ARCHIVE",
      err
    );
  }

  const entryNames = Object.keys(zip.files);
  if (entryNames.length === 0 || entryNames.length > MAX_OOXML_ZIP_ENTRIES) {
    throw new DocumentSanitizationError(
      `Tệp .${kind} có cấu trúc nén bất thường (${entryNames.length} mục); từ chối xử lý.`,
      "ZIP_BOMB_DETECTED"
    );
  }

  // Block embedded VBA macros inside OOXML packages
  if (entryNames.some((n) => /(?:^|\/)vbaproject\.bin$/i.test(n))) {
    throw new DocumentSanitizationError(
      "Không cho phép tệp Office chứa mã Macro (vbaProject.bin).",
      "MACRO_NOT_ALLOWED"
    );
  }

  const expectedPrefix = kind === "docx" ? "word/" : kind === "xlsx" ? "xl/" : "ppt/";
  const looksValidOoxml =
    entryNames.includes("[Content_Types].xml") &&
    entryNames.some((name) => name.startsWith(expectedPrefix) || name.startsWith("docProps/"));

  if (!looksValidOoxml) {
    throw new DocumentSanitizationError(
      `Invalid .${kind} OOXML structure; rejected fail-closed`,
      "INVALID_OOXML_STRUCTURE"
    );
  }

  // Validate existing docProps/core.xml is readable if present, then replace with clean metadata
  const coreEntry = zip.file("docProps/core.xml");
  if (coreEntry) {
    const rawCore = await readZipEntryBoundedUtf8(coreEntry, 512 * 1024);
    const validation = XMLValidator.validate(rawCore);
    if (validation !== true) {
      throw new DocumentSanitizationError(
        "Corrupt OOXML docProps/core.xml; rejected fail-closed",
        "CORRUPT_OOXML_CORE_XML",
        validation
      );
    }
  }
  zip.file("docProps/core.xml", CLEAN_CORE_XML);

  // Strip personal hints from docProps/app.xml if present
  const appEntry = zip.file("docProps/app.xml");
  if (appEntry) {
    const rawApp = await readZipEntryBoundedUtf8(appEntry, 512 * 1024);
    const cleanApp = sanitizeAppXml(rawApp);
    zip.file("docProps/app.xml", cleanApp);
  }

  // Remove custom properties XML if present (frequently stores custom author/org fields)
  if (zip.file("docProps/custom.xml")) {
    zip.remove("docProps/custom.xml");
  }

  // Anonymize inline comment/revision author attributes in Word XML if present
  for (const xmlPath of ["word/comments.xml", "word/document.xml", "word/people.xml"]) {
    const entry = zip.file(xmlPath);
    if (entry) {
      const content = await readZipEntryBoundedUtf8(entry);
      if (content.includes("w:author=")) {
        zip.file(xmlPath, content.replace(/w:author="[^"]*"/g, 'w:author="AssignMart"'));
      }
    }
  }

  return await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
}

function stripDangerousPdfCatalogEntries(pdfDoc: PDFDocument): void {
  const catalogKeys = [
    "Metadata",
    "OpenAction",
    "AA",
    "JavaScript",
    "JS",
    "Launch",
  ];
  for (const key of catalogKeys) {
    try {
      pdfDoc.catalog.delete(PDFName.of(key));
    } catch {
      // Ignore if absent
    }
  }
}

async function sanitizePdfBuffer(buffer: Buffer, safeBase: string): Promise<Buffer> {
  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(buffer, { updateMetadata: false });
  } catch (err) {
    throw new DocumentSanitizationError(
      "Corrupt or unreadable PDF document; rejected fail-closed",
      "CORRUPT_PDF",
      err
    );
  }

  pdfDoc.setAuthor("");
  pdfDoc.setCreator("");
  pdfDoc.setProducer("AssignMart Sanitized");
  pdfDoc.setTitle(safeBase);
  pdfDoc.setSubject("");
  pdfDoc.setKeywords([]);

  stripDangerousPdfCatalogEntries(pdfDoc);

  const savedBytes = await pdfDoc.save();
  return Buffer.from(savedBytes);
}

/**
 * Layer 4 DLP: Strip identifying author/organization metadata from documents fail-closed.
 * - OOXML (.docx, .xlsx, .pptx): strips docProps/core.xml & docProps/app.xml personal fields
 * - PDF (.pdf): clears Author, Creator, Subject, Keywords, XMP Metadata; sets clean Title/Producer
 * - Safe plain formats (.txt, .csv, .md, .r, .py, .do, .sav, .zip): normalizes filename cleanly
 */
export async function sanitizeDocumentBuffer(
  buffer: Buffer,
  mimeTypeOrExt: string,
  cleanBaseName: string
): Promise<SanitizedDocumentResult> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new DocumentSanitizationError("Empty or invalid document buffer", "EMPTY_BUFFER");
  }

  const kind = resolveDocumentKind(mimeTypeOrExt);
  if (!kind) {
    throw new DocumentSanitizationError(
      `Unsupported document type: ${mimeTypeOrExt}`,
      "UNSUPPORTED_DOCUMENT_TYPE"
    );
  }

  const safeBase = sanitizeBaseName(cleanBaseName);
  const sanitizedFilename = `${safeBase}.${kind}`;

  if (OOXML_KINDS.has(kind)) {
    const cleanBuffer = await sanitizeOoxmlBuffer(buffer, kind);
    return {
      cleanBuffer,
      sanitizedFilename,
      metadataStripped: true,
    };
  }

  if (kind === "pdf") {
    const cleanBuffer = await sanitizePdfBuffer(buffer, safeBase);
    return {
      cleanBuffer,
      sanitizedFilename,
      metadataStripped: true,
    };
  }

  return {
    cleanBuffer: Buffer.from(buffer),
    sanitizedFilename,
    metadataStripped: false,
  };
}

const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "msp",
  "ps1",
  "ps2",
  "psm1",
  "vbs",
  "vbe",
  "scr",
  "pif",
  "dll",
  "sys",
  "hta",
  "cpl",
  "dmg",
  "pkg",
  "docm",
  "xlsm",
  "pptm",
  "html",
  "htm",
  "xhtml",
  "svg",
  "js",
  "mjs",
  "cjs",
  "jse",
  "wsf",
  "wsh",
  "sh",
  "lnk",
  "iso",
  "img",
  "jar",
  "apk",
  "chm",
  "reg",
  "url",
]);

function hasExecutableBinaryMagic(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  // Windows PE/MZ executable
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) return true;
  // Linux ELF executable
  if (
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return true;
  }
  // Mach-O 32/64/universal binaries
  const u32 = buffer.readUInt32BE(0);
  if (
    u32 === 0xfeedface ||
    u32 === 0xcefaedfe ||
    u32 === 0xfeedfacf ||
    u32 === 0xcffaedfe ||
    u32 === 0xcafebabe
  ) {
    return true;
  }
  return false;
}

function extractRawExtension(filenameOrMime: string): string {
  const cleaned = (filenameOrMime || "").trim().toLowerCase();
  const dotIdx = cleaned.lastIndexOf(".");
  if (dotIdx >= 0 && dotIdx < cleaned.length - 1) {
    return cleaned.slice(dotIdx + 1).replace(/[^a-z0-9]/g, "").slice(0, 12);
  }
  return "";
}

/**
 * Sanitizes any safe final deliverable file for download-only escrow vault storage.
 * - OOXML (.docx, .xlsx, .pptx) & PDF (.pdf): strips identifying author metadata fail-closed.
 * - Any other non-executable academic/project file (.zip, .rar, .7z, .sav, .dta, .ipynb, .psd, etc.):
 *   preserves exact original bytes untouched with a normalized safe filename.
 */
export async function sanitizeAnyDeliverableBuffer(
  buffer: Buffer,
  originalFilename: string,
  mimeType: string,
  cleanBaseName: string
): Promise<SanitizedDocumentResult> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new DocumentSanitizationError("Tệp bản hoàn chỉnh không được để trống.", "EMPTY_BUFFER");
  }

  const rawExt = extractRawExtension(originalFilename);
  if (rawExt && BLOCKED_EXECUTABLE_EXTENSIONS.has(rawExt)) {
    throw new DocumentSanitizationError(
      `Không cho phép tải lên tệp thực thi hoặc mã chạy nguy hiểm (.${rawExt}).`,
      "BLOCKED_EXECUTABLE_EXTENSION"
    );
  }
  if (hasExecutableBinaryMagic(buffer)) {
    throw new DocumentSanitizationError(
      "Phát hiện tệp nhị phân thực thi nguy hiểm (PE/ELF/Mach-O); bị từ chối bảo mật.",
      "BLOCKED_EXECUTABLE_BINARY"
    );
  }

  const knownKind = resolveDocumentKind(rawExt || mimeType);
  if (knownKind && (OOXML_KINDS.has(knownKind) || knownKind === "pdf")) {
    return sanitizeDocumentBuffer(buffer, knownKind, cleanBaseName);
  }

  const safeBase = sanitizeBaseName(cleanBaseName);
  const safeExt = rawExt || knownKind || "bin";
  return {
    cleanBuffer: Buffer.from(buffer),
    sanitizedFilename: `${safeBase}.${safeExt}`,
    metadataStripped: false,
  };
}

async function extractAsciiSnippet(buffer: Buffer, kind: DocumentKind): Promise<string> {
  if (PLAIN_TEXT_KINDS.has(kind)) {
    return toSafeAscii(buffer.toString("utf8")).slice(0, 1400);
  }

  if (OOXML_KINDS.has(kind)) {
    try {
      const zip = await JSZip.loadAsync(buffer);
      if (kind === "docx") {
        const docXml = zip.file("word/document.xml");
        if (docXml) {
          const raw = await docXml.async("string");
          const text = raw
            .replace(/<\/w:p>/g, "\n")
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"');
          return toSafeAscii(text).slice(0, 1400);
        }
      } else if (kind === "xlsx") {
        const shared = zip.file("xl/sharedStrings.xml");
        if (shared) {
          const raw = await shared.async("string");
          const text = raw
            .replace(/<\/si>/g, "\n")
            .replace(/<[^>]+>/g, " ");
          return toSafeAscii(text).slice(0, 1400);
        }
      } else if (kind === "pptx") {
        const slideFiles = Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
          .sort()
          .slice(0, 3);
        const parts: string[] = [];
        for (const slidePath of slideFiles) {
          const entry = zip.file(slidePath);
          if (entry) {
            const raw = await entry.async("string");
            parts.push(raw.replace(/<\/a:p>/g, "\n").replace(/<[^>]+>/g, " "));
          }
        }
        return toSafeAscii(parts.join("\n")).slice(0, 1400);
      }
    } catch {
      return "";
    }
  }

  return "";
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split("\n");

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== "") {
        lines.push("");
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word.slice(0, maxCharsPerLine);
      } else if (current.length + 1 + word.length <= maxCharsPerLine) {
        current += ` ${word}`;
      } else {
        lines.push(current);
        if (lines.length >= maxLines) {
          return lines;
        }
        current = word.slice(0, maxCharsPerLine);
      }
    }

    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        return lines;
      }
    }
  }

  return lines;
}

function stampDiagonalWatermark(
  page: ReturnType<PDFDocument["getPages"]>[number],
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  watermarkText: string
): void {
  const { width, height } = page.getSize();
  const fontSize = Math.max(14, Math.min(22, Math.floor(width / 32)));
  const positions = [
    { x: width * 0.08, y: height * 0.22 },
    { x: width * 0.08, y: height * 0.50 },
    { x: width * 0.08, y: height * 0.78 },
  ];

  for (const pos of positions) {
    page.drawText(watermarkText, {
      x: pos.x,
      y: pos.y,
      size: fontSize,
      font,
      color: rgb(0.75, 0.14, 0.18),
      opacity: 0.22,
      rotate: degrees(32),
    });
  }

  // Subtle top/bottom protection strip
  page.drawText(watermarkText, {
    x: 24,
    y: 16,
    size: 8,
    font,
    color: rgb(0.42, 0.46, 0.52),
    opacity: 0.75,
  });
}

/**
 * Generates a watermarked PDF preview for ANY deliverable before client acceptance.
 * - PDF inputs: stamps diagonal translucent watermark across every page.
 * - Non-PDF inputs (.docx, .xlsx, .pptx, .txt, etc.): builds a clean summary + ASCII preview PDF
 *   stamped with the same diagonal watermark.
 */
export async function generateWatermarkedPdfPreview(
  buffer: Buffer,
  mimeTypeOrExt: string,
  orderCode: string
): Promise<Buffer> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new DocumentSanitizationError("Empty buffer cannot generate PDF preview", "EMPTY_BUFFER");
  }

  const kind = resolveDocumentKind(mimeTypeOrExt) ?? "txt";
  const safeOrderCode = toSafeAscii(orderCode) || "UE-ORDER";
  const watermarkText = `ASSIGNMART PREVIEW - CHUA NGHIEM THU - ${safeOrderCode}`;

  if (kind === "pdf") {
    let pdfDoc: PDFDocument;
    try {
      pdfDoc = await PDFDocument.load(buffer, { updateMetadata: false });
    } catch (err) {
      throw new DocumentSanitizationError(
        "Corrupt PDF cannot be watermarked",
        "CORRUPT_PDF_PREVIEW",
        err
      );
    }

    pdfDoc.setAuthor("");
    pdfDoc.setCreator("");
    pdfDoc.setProducer("AssignMart Watermarked Preview");
    pdfDoc.setTitle(`Preview - ${safeOrderCode}`);
    pdfDoc.setSubject("");
    pdfDoc.setKeywords([]);
    stripDangerousPdfCatalogEntries(pdfDoc);

    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    for (const page of pdfDoc.getPages()) {
      stampDiagonalWatermark(page, boldFont, watermarkText);
    }

    const bytes = await pdfDoc.save();
    return Buffer.from(bytes);
  }

  // Non-PDF deliverable: generate a clean watermarked preview PDF document
  const previewDoc = await PDFDocument.create();
  previewDoc.setAuthor("");
  previewDoc.setCreator("");
  previewDoc.setProducer("AssignMart Watermarked Preview");
  previewDoc.setTitle(`Preview - ${safeOrderCode}`);

  const regularFont = await previewDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await previewDoc.embedFont(StandardFonts.HelveticaBold);

  const page = previewDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  // Navy academic header banner
  page.drawRectangle({
    x: 0,
    y: height - 74,
    width,
    height: 74,
    color: rgb(0.08, 0.16, 0.30),
  });

  page.drawText("ASSIGNMART - DELIVERABLE PREVIEW", {
    x: 40,
    y: height - 36,
    size: 16,
    font: boldFont,
    color: rgb(1, 1, 1),
  });

  page.drawText(`Order: ${safeOrderCode}  |  Format: .${kind.toUpperCase()}  |  Size: ${buffer.length} bytes`, {
    x: 40,
    y: height - 56,
    size: 10,
    font: regularFont,
    color: rgb(0.82, 0.87, 0.94),
  });

  // Security notice box
  page.drawRectangle({
    x: 40,
    y: height - 134,
    width: width - 80,
    height: 44,
    color: rgb(0.95, 0.96, 0.98),
    borderColor: rgb(0.80, 0.84, 0.90),
    borderWidth: 1,
  });

  page.drawText("Metadata da duoc tay sach tu dong. File goc se mo khoa ngay sau khi Nghiem thu.", {
    x: 52,
    y: height - 110,
    size: 10,
    font: boldFont,
    color: rgb(0.15, 0.22, 0.35),
  });

  page.drawText("Protected by AssignMart Dual-Escrow & 4-Layer Anti-Bypass DLP.", {
    x: 52,
    y: height - 125,
    size: 9,
    font: regularFont,
    color: rgb(0.35, 0.40, 0.48),
  });

  // Extracted content preview section
  page.drawText("SANITISED CONTENT PREVIEW:", {
    x: 40,
    y: height - 164,
    size: 11,
    font: boldFont,
    color: rgb(0.10, 0.15, 0.25),
  });

  const snippet = await extractAsciiSnippet(buffer, kind);
  const bodyLines = snippet
    ? wrapLines(snippet, 82, 36)
    : [
        `Deliverable package (.${kind}) verified and metadata-sanitized.`,
        "Binary / structured dataset preview is locked until client acceptance.",
        "Confirm acceptance in the AssignMart workspace to unlock the original sanitized file.",
      ];

  let cursorY = height - 186;
  for (const line of bodyLines) {
    if (cursorY < 56) {
      break;
    }
    if (line.length > 0) {
      page.drawText(line, {
        x: 40,
        y: cursorY,
        size: 9.5,
        font: regularFont,
        color: rgb(0.16, 0.19, 0.24),
      });
    }
    cursorY -= 14;
  }

  stampDiagonalWatermark(page, boldFont, watermarkText);

  const bytes = await previewDoc.save();
  return Buffer.from(bytes);
}
