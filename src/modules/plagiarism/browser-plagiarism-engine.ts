import fontkit from "@pdf-lib/fontkit";
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import {
  isVietnameseDocumentText,
  VIETNAMESE_FILE_AI_BLOCKED_MESSAGE,
} from "./language-utils";
import type {
  AnnotatedTextSegment,
  MicroserviceCategory,
  MicroserviceIntegrityFlag,
  MicroserviceMatchGroup,
  MicroserviceTopSource,
  PlagiarismCheckPublicDto,
} from "./turnitin-sim.service";

const BROWSER_GUEST_WORD_LIMIT = 250;
const BROWSER_MAX_FILE_BYTES = 15 * 1024 * 1024;
const CORS_FETCH_TIMEOUT_MS = 3800;

interface CandidateDoc {
  sourceId: string;
  category: "Internet" | "Publication";
  name: string;
  title: string;
  url: string;
  text: string;
  provider: string;
}

interface InternalBlock {
  block_idx: number;
  kind: "p" | "h";
  text: string;
  words: string[];
}

const AI_MARKERS_EN = [
  "furthermore",
  "moreover",
  "additionally",
  "consequently",
  "nevertheless",
  "nonetheless",
  "notably",
  "importantly",
  "crucially",
  "ultimately",
  "comprehensive",
  "multifaceted",
  "paramount",
  "underscore",
  "underscores",
  "delve",
  "delves",
  "tapestry",
  "landscape",
  "leverage",
  "leveraging",
  "foster",
  "fostering",
  "facilitate",
  "facilitating",
  "holistic",
  "pivotal",
  "seamless",
  "seamlessly",
  "robust",
  "synergy",
  "framework",
  "in conclusion",
  "in summary",
  "it is important to note",
  "it is essential",
  "plays a crucial role",
  "plays a pivotal",
  "on the other hand",
  "in today's",
  "rapidly evolving",
  "serves as a",
  "it is worth noting",
  "not only",
  "a wide range of",
  "key takeaway",
  "sustainable competitive advantage",
];

const AI_MARKERS_VI = [
  "nhìn chung",
  "bên cạnh đó",
  "ngoài ra",
  "tóm lại",
  "kết luận lại",
  "đóng vai trò quan trọng",
  "đóng vai trò",
  "không thể phủ nhận",
  "tuy nhiên",
  "do đó",
  "hơn nữa",
  "mặt khác",
  "trong bối cảnh",
  "bối cảnh hiện nay",
  "góp phần",
  "toàn diện",
  "nâng cao hiệu quả",
  "nâng cao chất lượng",
  "nâng cao nhận thức",
  "tối ưu hóa",
  "chìa khóa",
  "thúc đẩy sự phát triển",
  "phát triển bền vững",
  "không chỉ",
  "mà còn",
  "một cách hiệu quả",
  "giải pháp đồng bộ",
  "mang lại giá trị",
  "dưới đây là",
];

const ZERO_WIDTH_GLOBAL_RE = /[\u200B-\u200D\uFEFF\u2060]/g;
const HOMOGLYPH_MAP: Record<string, string> = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  х: "x",
  у: "y",
  і: "i",
  А: "A",
  Е: "E",
  О: "O",
  Р: "P",
  С: "C",
  Х: "X",
  І: "I",
  α: "a",
  ο: "o",
  ε: "e",
};

function cleanForAiScoring(raw: string): string {
  return raw
    .replace(ZERO_WIDTH_GLOBAL_RE, "")
    .replace(/[аеорсхуіАЕОРСХІαοε]/g, (ch) => HOMOGLYPH_MAP[ch] ?? ch)
    .normalize("NFC");
}

const HUMAN_VOICE_RE =
  /(?:^|[\s,.;:!?("'])((?:em|mình|tớ|tụi em|chúng em|thật ra|kiểu như|nói thật|thiệt sự|trời ơi|chắc chắn là|hồi trước|hôm bữa|nhớ lại|i think|honestly|personally|kinda|gonna|imo|tbh|actually i|my professor|in my class))(?=$|[\s,.;:!?)"'])/iu;

const REF_HEADING_RE =
  /^(references|bibliography|works cited|tài liệu tham khảo|danh mục tài liệu tham khảo)\b/i;

const CITATION_RE =
  /(\([A-ZÀ-Ỹ][A-Za-zÀ-ỹ\-\s&]+?,?\s*(?:19|20)\d{2}[a-z]?(?:,\s*p+\.\s*\d+)?\))|(\[\s*\d+(?:\s*[-–,]\s*\d+)*\s*\])|(\bet\s+al\.)/u;

const GROUP_META = [
  { key: "not_cited_or_quoted", label: "Not Cited or Quoted" },
  { key: "missing_quotations", label: "Missing Quotations" },
  { key: "missing_citation", label: "Missing Citation" },
  { key: "cited_and_quoted", label: "Cited and Quoted" },
] as const;

function stripHtmlTags(raw: string): string {
  return String(raw || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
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

function normWord(w: string): string {
  return w
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function normalizeTokens(text: string): string[] {
  return text
    .normalize("NFC")
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]+/gu, ""))
    .filter(Boolean);
}

function formatGmt7Now(): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${fmt.format(new Date())} GMT+7`;
}

function randomSubmissionId(): string {
  const arr = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  }
  const digits = Array.from(arr)
    .map((n) => String(n % 10))
    .join("");
  return `trn:oid:::1:${digits}`;
}

function splitAtWordLimitClient(
  fullText: string,
  limit = BROWSER_GUEST_WORD_LIMIT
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
  const parts = normalized.split(/(\s+)/);
  let wordCount = 0;
  const visibleParts: string[] = [];
  const overflowParts: string[] = [];
  let overflowCount = 0;

  for (const token of parts) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      if (wordCount < limit) {
        visibleParts.push(token);
      } else if (overflowCount > 0 && overflowCount < 240) {
        overflowParts.push(token.includes("\n") ? "\n\n" : " ");
      }
      continue;
    }
    wordCount += 1;
    if (wordCount <= limit) {
      visibleParts.push(token);
    } else if (overflowCount < 240) {
      overflowCount += 1;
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

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    i += 1;
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === "(" || next === ")" || next === "\\") out += next;
    else if (/[0-7]/.test(next)) {
      let oct = next;
      if (/[0-7]/.test(raw[i + 1] ?? "")) {
        oct += raw[i + 1];
        i += 1;
      }
      if (/[0-7]/.test(raw[i + 1] ?? "")) {
        oct += raw[i + 1];
        i += 1;
      }
      const code = Number.parseInt(oct, 8);
      if (Number.isFinite(code)) out += String.fromCharCode(code);
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  if (clean.toUpperCase().startsWith("FEFF")) {
    let out = "";
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = Number.parseInt(clean.slice(i, i + 4), 16);
      if (Number.isFinite(code) && code > 0) out += String.fromCharCode(code);
    }
    return out;
  }
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = Number.parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 255) out += String.fromCharCode(code);
  }
  return out;
}

function extractTextFromPdfContentStream(content: string): string {
  const chunks: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) ?? [content];
  for (const blk of btBlocks) {
    const parts: string[] = [];
    const tokenRe = /\((?:\\.|[^\\)])*\)\s*(?:Tj|'|")|\[(?:[^\]])*\]\s*TJ|<([0-9A-Fa-f\s]+)>\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(blk)) !== null) {
      const full = m[0];
      if (m[1]) {
        parts.push(decodePdfHexString(m[1]));
      } else if (full.startsWith("[")) {
        const innerRe = /\((?:\\.|[^\\)])*\)|<([0-9A-Fa-f\s]+)>/g;
        let im: RegExpExecArray | null;
        while ((im = innerRe.exec(full)) !== null) {
          if (im[1]) parts.push(decodePdfHexString(im[1]));
          else parts.push(decodePdfLiteralString(im[0].slice(1, -1)));
        }
      } else {
        const endIdx = full.lastIndexOf(")");
        if (endIdx > 1) {
          parts.push(decodePdfLiteralString(full.slice(1, endIdx)));
        }
      }
    }
    const line = parts.join(" ").replace(/\s+/g, " ").trim();
    if (line.length > 0) chunks.push(line);
  }
  return chunks.join("\n");
}

async function tryInflateBytes(rawBytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === "undefined") return null;
  for (const algo of ["deflate", "deflate-raw"] as const) {
    try {
      const ds = new DecompressionStream(algo);
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(rawBytes.byteLength);
      copy.set(rawBytes);
      void writer.write(copy);
      void writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      // Try next algorithm
    }
  }
  return null;
}

async function extractPdfTextInBrowser(bytes: Uint8Array): Promise<string> {
  let latin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    latin += String.fromCharCode(bytes[i]);
  }
  const collected: string[] = [];
  const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
  let m: RegExpExecArray | null;
  let processedStreams = 0;

  while ((m = streamRe.exec(latin)) !== null && processedStreams < 80) {
    processedStreams += 1;
    const rawStr = m[1];
    if (!rawStr || rawStr.length < 4) continue;
    const streamBytes = new Uint8Array(rawStr.length);
    for (let i = 0; i < rawStr.length; i += 1) {
      streamBytes[i] = rawStr.charCodeAt(i) & 0xff;
    }

    const inflated = await tryInflateBytes(streamBytes);
    let contentText = "";
    if (inflated) {
      contentText = new TextDecoder("latin1").decode(inflated);
    } else {
      contentText = rawStr;
    }

    if (contentText.includes("Tj") || contentText.includes("TJ")) {
      const extracted = extractTextFromPdfContentStream(contentText);
      if (extracted) collected.push(extracted);
    }
  }

  return collected
    .join("\n\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .normalize("NFC")
    .trim();
}

export async function extractFileTextInBrowser(file: File): Promise<{
  text: string;
  wordCount: number;
  isVietnamese: boolean;
}> {
  if (!file || file.size === 0) {
    throw new Error("Tệp tải lên đang trống.");
  }
  if (file.size > BROWSER_MAX_FILE_BYTES) {
    throw new Error("Tệp vượt quá giới hạn tối đa 15MB.");
  }

  const lowerName = file.name.toLowerCase();
  const ext = lowerName.endsWith(".docx")
    ? ".docx"
    : lowerName.endsWith(".pdf")
      ? ".pdf"
      : lowerName.endsWith(".txt")
        ? ".txt"
        : lowerName.endsWith(".md")
          ? ".md"
          : "";

  if (!ext) {
    throw new Error("Chỉ hỗ trợ các định dạng .docx, .pdf, .txt hoặc .md.");
  }

  const arrayBuf = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);

  // Reject executable binaries (MZ / ELF)
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x4d && bytes[1] === 0x5a) ||
      (bytes[0] === 0x7f &&
        bytes[1] === 0x45 &&
        bytes[2] === 0x4c &&
        bytes[3] === 0x46))
  ) {
    throw new Error("Định dạng tệp thực thi không được phép tải lên.");
  }

  let extracted = "";
  if (ext === ".txt" || ext === ".md") {
    const probeLen = Math.min(4096, bytes.length);
    for (let i = 0; i < probeLen; i += 1) {
      if (bytes[i] === 0x00) {
        throw new Error("Tệp văn bản (.txt/.md) chứa dữ liệu nhị phân không hợp lệ.");
      }
    }
    extracted = new TextDecoder("utf-8").decode(bytes).normalize("NFC").trim();
  } else if (ext === ".docx") {
    if (
      bytes.length < 4 ||
      bytes[0] !== 0x50 ||
      bytes[1] !== 0x4b ||
      bytes[2] !== 0x03 ||
      bytes[3] !== 0x04
    ) {
      throw new Error(
        "Tệp .docx không đúng cấu trúc Word hợp lệ (nếu đang dùng .doc cũ, vui lòng lưu lại sang .docx)."
      );
    }
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(arrayBuf);
    } catch {
      throw new Error("Không thể giải nén tệp .docx (tệp bị lỗi hoặc đặt mật khẩu).");
    }
    const docEntry = zip.file("word/document.xml");
    if (!docEntry || Object.keys(zip.files).length > 600) {
      throw new Error("Cấu trúc tệp .docx không hợp lệ.");
    }
    const xml = await docEntry.async("string");
    if (xml.length > 10 * 1024 * 1024) {
      throw new Error("Nội dung giải nén .docx vượt quá giới hạn an toàn 10MB.");
    }
    const withBreaks = xml
      .replace(/<w:tab\b[^>]*\/>/g, " ")
      .replace(/<w:br\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, "");
    extracted = decodeXmlEntities(withBreaks)
      .normalize("NFC")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n\n")
      .trim();
  } else {
    // .pdf
    const head = new TextDecoder("latin1").decode(
      bytes.subarray(0, Math.min(1024, bytes.length))
    );
    if (!head.includes("%PDF-")) {
      throw new Error("Tệp .pdf không đúng định dạng PDF hợp lệ.");
    }
    extracted = await extractPdfTextInBrowser(bytes);
  }

  const wordCount = extracted ? extracted.split(/\s+/).filter(Boolean).length : 0;
  if (wordCount < 15) {
    throw new Error(
      ext === ".pdf"
        ? "Không trích xuất được đủ chữ từ tệp PDF này (có thể là PDF scan ảnh hoặc mã hóa font đặc biệt). Vui lòng tải tệp .docx hoặc chuyển sang tab Dán văn bản."
        : "Nội dung tệp quá ngắn (cần tối thiểu 15 từ để đối chiếu)."
    );
  }

  return {
    text: extracted,
    wordCount,
    isVietnamese: isVietnameseDocumentText(extracted),
  };
}

// ============================================================================
// BROWSER-DIRECT CORS OPEN-SOURCE CONNECTORS (ZERO VERCEL SERVERLESS CPU)
// ============================================================================

async function fetchJsonSimpleCors(url: string): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CORS_FETCH_TIMEOUT_MS);
  try {
    // Simple GET request with no custom forbidden headers -> avoids CORS preflight
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function formatCitation(
  author: string,
  title: string,
  venue: string,
  year: string
): string {
  const a = author.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const t = title.replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, "");
  const v = venue.replace(/\s+/g, " ").trim();
  const y = year.replace(/\s+/g, " ").trim();
  const body = [t ? `"${t}"` : "", v, y].filter(Boolean).join(", ");
  if (a && body) return `${a}. ${body}`;
  return body || (a ? `${a}.` : "Academic Publication");
}

function reconstructOpenAlexAbstract(
  invIdx: Record<string, number[]> | null | undefined
): string {
  if (!invIdx || typeof invIdx !== "object") return "";
  let maxPos = 0;
  for (const positions of Object.values(invIdx)) {
    if (Array.isArray(positions)) {
      for (const p of positions) if (p > maxPos) maxPos = p;
    }
  }
  const words = new Array<string>(Math.min(maxPos + 1, 1400)).fill("");
  for (const [word, positions] of Object.entries(invIdx)) {
    if (!Array.isArray(positions)) continue;
    for (const p of positions) {
      if (p >= 0 && p < words.length) words[p] = word;
    }
  }
  return words.filter(Boolean).join(" ").trim();
}

async function browserFetchCrossref(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 140));
  const data = (await fetchJsonSimpleCors(
    `https://api.crossref.org/works?query.bibliographic=${encoded}&rows=3&mailto=support@assignmart.forum&select=DOI,title,abstract,container-title,URL,author,published,issued`
  )) as { message?: { items?: Array<Record<string, unknown>> } } | null;
  if (!data?.message?.items) return [];
  const out: CandidateDoc[] = [];
  for (const it of data.message.items) {
    const title = Array.isArray(it.title) ? String(it.title.join(" ")).trim() : "";
    const abstract = stripHtmlTags(String(it.abstract ?? ""));
    const container = Array.isArray(it["container-title"])
      ? String((it["container-title"] as string[]).join(" ")).trim()
      : "";
    const doi = String(it.DOI ?? "").trim();
    const link = String(it.URL ?? "") || (doi ? `https://doi.org/${doi}` : "");
    const authors = Array.isArray(it.author)
      ? (it.author as Array<Record<string, string>>)
          .slice(0, 3)
          .map((a) => [a.given, a.family].filter(Boolean).join(" ") || a.name || "")
          .filter(Boolean)
          .join(", ")
      : "";
    const issued = (it.published || it.issued) as { "date-parts"?: number[][] } | undefined;
    const yearStr = issued?.["date-parts"]?.[0]?.[0] ? String(issued["date-parts"][0][0]) : "";
    const venue = container || "Crossref Publications";
    const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 8) {
      out.push({
        sourceId: `crossref:${doi || title.slice(0, 32)}`,
        category: "Publication",
        name: formatCitation(authors, title || venue, venue, yearStr),
        title: title || venue,
        url: link,
        text,
        provider: "crossref",
      });
    }
  }
  return out;
}

async function browserFetchOpenAlex(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 140));
  const data = (await fetchJsonSimpleCors(
    `https://api.openalex.org/works?search=${encoded}&per-page=3&mailto=support@assignmart.forum`
  )) as { results?: Array<Record<string, unknown>> } | null;
  if (!data?.results) return [];
  const out: CandidateDoc[] = [];
  for (const w of data.results) {
    const title = String(w.title ?? "").trim();
    const abstract = reconstructOpenAlexAbstract(
      w.abstract_inverted_index as Record<string, number[]> | undefined
    );
    const loc = (w.primary_location as Record<string, unknown> | undefined) ?? {};
    const src = (loc.source as Record<string, unknown> | undefined) ?? {};
    const venue = String(src.display_name ?? "").trim() || "OpenAlex";
    const authorships = Array.isArray(w.authorships)
      ? (w.authorships as Array<{ author?: { display_name?: string } }>)
      : [];
    const authors = authorships
      .slice(0, 3)
      .map((a) => a.author?.display_name ?? "")
      .filter(Boolean)
      .join(", ");
    const yearStr = w.publication_year ? String(w.publication_year) : "";
    const link = String(loc.landing_page_url ?? w.doi ?? w.id ?? "");
    const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 8) {
      out.push({
        sourceId: `openalex:${String(w.id ?? title.slice(0, 32))}`,
        category: "Publication",
        name: formatCitation(authors, title || "OpenAlex Paper", venue, yearStr),
        title: title || "OpenAlex Paper",
        url: link,
        text,
        provider: "openalex",
      });
    }
  }
  return out;
}

async function browserFetchDoaj(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 110));
  const data = (await fetchJsonSimpleCors(
    `https://doaj.org/api/search/articles/${encoded}?pageSize=3`
  )) as { results?: Array<{ id?: string; bibjson?: Record<string, unknown> }> } | null;
  if (!data?.results) return [];
  const out: CandidateDoc[] = [];
  for (const rec of data.results) {
    const bj = rec.bibjson ?? {};
    const title = stripHtmlTags(String(bj.title ?? ""));
    const abstract = stripHtmlTags(String(bj.abstract ?? ""));
    const authors = Array.isArray(bj.author)
      ? (bj.author as Array<{ name?: string }>)
          .slice(0, 3)
          .map((a) => a.name ?? "")
          .filter(Boolean)
          .join(", ")
      : "";
    const journal = bj.journal as { title?: string } | undefined;
    const venue = journal?.title || "DOAJ Open Access";
    const yearStr = String(bj.year ?? "").trim();
    const links = Array.isArray(bj.link) ? (bj.link as Array<{ url?: string }>) : [];
    const link = links.find((l) => l.url)?.url ?? "";
    const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 8) {
      out.push({
        sourceId: `doaj:${rec.id || title.slice(0, 32)}`,
        category: "Publication",
        name: formatCitation(authors, title || "DOAJ Article", venue, yearStr),
        title: title || "DOAJ Article",
        url: link,
        text,
        provider: "doaj",
      });
    }
  }
  return out;
}

async function browserFetchHal(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const data = (await fetchJsonSimpleCors(
    `https://api.archives-ouvertes.fr/search/?q=${encoded}&wt=json&rows=2&fl=docid,title_s,abstract_s,authFullName_s,uri_s,producedDateY_i,journalTitle_s`
  )) as { response?: { docs?: Array<Record<string, unknown>> } } | null;
  if (!data?.response?.docs) return [];
  const out: CandidateDoc[] = [];
  for (const d of data.response.docs) {
    const rawT = d.title_s;
    const title = stripHtmlTags(Array.isArray(rawT) ? String(rawT[0] ?? "") : String(rawT ?? ""));
    const rawA = d.abstract_s;
    const abstract = stripHtmlTags(Array.isArray(rawA) ? String(rawA[0] ?? "") : String(rawA ?? ""));
    const rawAuth = d.authFullName_s;
    const authors = Array.isArray(rawAuth)
      ? rawAuth.slice(0, 3).map(String).join(", ")
      : String(rawAuth ?? "");
    const venue = String(d.journalTitle_s ?? "").trim() || "HAL Open Science";
    const yearStr = d.producedDateY_i ? String(d.producedDateY_i) : "";
    const rawUri = d.uri_s;
    const link = Array.isArray(rawUri) ? String(rawUri[0] ?? "") : String(rawUri ?? "");
    const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 8) {
      out.push({
        sourceId: `hal:${String(d.docid ?? title.slice(0, 32))}`,
        category: "Publication",
        name: formatCitation(authors, title || "HAL Manuscript", venue, yearStr),
        title: title || "HAL Manuscript",
        url: link,
        text,
        provider: "hal",
      });
    }
  }
  return out;
}

async function browserFetchWikimedia(
  query: string,
  domain: string,
  providerKey: string,
  rows = 2
): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 110));
  const data = (await fetchJsonSimpleCors(
    `https://${domain}/w/api.php?origin=*&action=query&generator=search&gsrsearch=${encoded}&gsrlimit=${rows}&prop=extracts|info&inprop=url&explaintext=1&exchars=3000&format=json`
  )) as {
    query?: { pages?: Record<string, { pageid?: number; title?: string; extract?: string; fullurl?: string }> };
  } | null;
  if (!data?.query?.pages) return [];
  const out: CandidateDoc[] = [];
  for (const pg of Object.values(data.query.pages)) {
    const title = String(pg.title ?? "").trim();
    const extract = String(pg.extract ?? "").trim();
    const link =
      pg.fullurl ||
      `https://${domain}/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
    const text = `${title}. ${extract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 10) {
      out.push({
        sourceId: `${providerKey}:${pg.pageid ?? title}`,
        category: "Internet",
        name: domain,
        title,
        url: link,
        text,
        provider: providerKey,
      });
    }
  }
  return out;
}

function findCandidateSpans(
  blocks: InternalBlock[],
  refSet: Set<number>,
  cand: CandidateDoc,
  minKgram: number
): Array<{ blockIdx: number; w0: number; w1: number; ratio: number }> {
  const srcTokens = normalizeTokens(cand.text);
  if (srcTokens.length < minKgram) return [];

  const srcKgrams = new Set<string>();
  for (let i = 0; i <= srcTokens.length - minKgram; i += 1) {
    srcKgrams.add(srcTokens.slice(i, i + minKgram).join("\x01"));
  }
  const src3grams = new Set<string>();
  for (let i = 0; i <= srcTokens.length - 3; i += 1) {
    src3grams.add(`${srcTokens[i]}\x01${srcTokens[i + 1]}\x01${srcTokens[i + 2]}`);
  }
  const srcVocab = new Set(srcTokens);

  const hits: Array<{ blockIdx: number; w0: number; w1: number; ratio: number }> = [];
  for (const blk of blocks) {
    if (refSet.has(blk.block_idx) || blk.words.length < minKgram) continue;
    const pNorm = blk.words.map(normWord);
    const matched = new Array<boolean>(pNorm.length).fill(false);

    for (let i = 0; i <= pNorm.length - minKgram; i += 1) {
      const slice = pNorm.slice(i, i + minKgram);
      if (slice.every(Boolean) && srcKgrams.has(slice.join("\x01"))) {
        for (let k = i; k < i + minKgram; k += 1) matched[k] = true;
      }
    }

    if (!matched.some(Boolean) && pNorm.length >= 20) {
      const win = 12;
      for (let i = 0; i <= pNorm.length - win; i += 4) {
        const seg = pNorm.slice(i, i + win).filter((t) => t.length > 2);
        if (seg.length < 6) continue;
        const vocabRatio = seg.filter((t) => srcVocab.has(t)).length / seg.length;
        let disjointTris = 0;
        let lastJ = -3;
        for (let j = i; j <= i + win - 3; j += 1) {
          if (j - lastJ >= 3 && pNorm[j] && pNorm[j + 1] && pNorm[j + 2]) {
            if (src3grams.has(`${pNorm[j]}\x01${pNorm[j + 1]}\x01${pNorm[j + 2]}`)) {
              disjointTris += 1;
              lastJ = j;
            }
          }
        }
        if (vocabRatio >= 0.62 && disjointTris >= 2) {
          for (let k = i; k < i + win; k += 1) matched[k] = true;
        }
      }
    }

    let i = 0;
    while (i < matched.length) {
      if (!matched[i]) {
        i += 1;
        continue;
      }
      let j = i;
      let gap = 0;
      while (j + 1 < matched.length) {
        if (matched[j + 1]) {
          j += 1;
          gap = 0;
        } else if (gap < 2 && j + 2 < matched.length && matched[j + 2]) {
          gap += 1;
          j += 1;
        } else {
          break;
        }
      }
      const len = j - i + 1;
      if (len >= minKgram) {
        let exact = 0;
        for (let k = i; k <= j; k += 1) if (matched[k]) exact += 1;
        hits.push({ blockIdx: blk.block_idx, w0: i, w1: j + 1, ratio: exact / len });
      }
      i = j + 1;
    }
  }
  return hits;
}

function classifyMatchGroup(words: string[], w0: number, w1: number): string {
  const lo = Math.max(0, w0 - 10);
  const hi = Math.min(words.length, w1 + 14);
  const spanStr = words.slice(Math.max(0, w0 - 2), Math.min(words.length, w1 + 2)).join(" ");
  const ctxStr = words.slice(lo, hi).join(" ");
  const hasQuote = /["“”«»]/.test(spanStr);
  const hasCite = CITATION_RE.test(ctxStr);
  if (hasQuote && hasCite) return "cited_and_quoted";
  if (hasQuote && !hasCite) return "missing_citation";
  if (!hasQuote && hasCite) return "missing_quotations";
  return "not_cited_or_quoted";
}

function scoreParagraphAi(rawText: string): number {
  const text = cleanForAiScoring(rawText);
  const words = normalizeTokens(text);
  if (words.length < 15) return 0;

  const sentences = text
    .trim()
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 3);
  const sentLens =
    sentences.length > 0 ? sentences.map((s) => s.split(/\s+/).length) : [words.length];

  const meanLen = sentLens.reduce((a, b) => a + b, 0) / sentLens.length;
  let cv = 0.35;
  let burstinessScore = 0.25;
  if (sentLens.length >= 2) {
    const variance =
      sentLens.reduce((acc, x) => acc + (x - meanLen) ** 2, 0) / sentLens.length;
    cv = Math.sqrt(variance) / Math.max(1, meanLen);
    burstinessScore = Math.max(0, Math.min(1, 1 - cv / 0.58));
  } else if (meanLen >= 13 && meanLen <= 32) {
    burstinessScore = 0.52;
  }

  const lower = text.toLowerCase();
  let markerHits = 0;
  for (const m of AI_MARKERS_EN) if (lower.includes(m)) markerHits += 1;
  for (const m of AI_MARKERS_VI) if (lower.includes(m)) markerHits += 1;
  const markerDensity = markerHits / Math.max(1, words.length / 55);
  const markerScore = Math.min(1, markerDensity / 1.85);

  const uniq = new Set(words);
  const ttr = uniq.size / words.length;
  const expectedTtr = words.length < 60 ? 0.72 : 0.58;
  const ttrScore = Math.max(0, Math.min(1, 1 - Math.abs(ttr - expectedTtr) * 2.3));

  const counts = new Map<string, number>();
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  let entropy = 0;
  for (const c of counts.values()) {
    const p = c / words.length;
    entropy -= p * Math.log2(p);
  }
  const normEnt = Math.min(1, entropy / Math.max(1, Math.log2(words.length)));
  const entScore = Math.max(0, Math.min(1, (normEnt - 0.62) / 0.3));

  // Word-length & clause cadence smoothness (detects LLM prose even without transition words)
  const wordLens = words.map((w) => w.length);
  const meanWLen = wordLens.reduce((a, b) => a + b, 0) / wordLens.length;
  const wVar =
    wordLens.reduce((acc, x) => acc + (x - meanWLen) ** 2, 0) / wordLens.length;
  const wCv = Math.sqrt(wVar) / Math.max(1, meanWLen);
  const cadenceScore = Math.max(0, Math.min(1, 1 - (wCv - 0.25) / 0.55));

  const starters = sentences
    .map((s) => s.split(/\s+/)[0]?.toLowerCase() ?? "")
    .filter(Boolean);
  const starterRep =
    starters.length >= 3 ? 1 - new Set(starters).size / starters.length : 0.22;

  const hasMarkdownAiCue = /\*\*[^*]{2,60}\*\*|^#{1,4}\s/m.test(text) ? 0.09 : 0;
  const hasBulletListAiCue =
    (text.match(/(?:^|\n)\s*(?:[-•*]|\d+[.)])\s+/g) ?? []).length >= 3 ? 0.08 : 0;

  let prob =
    0.29 * burstinessScore +
    0.24 * markerScore +
    0.15 * ttrScore +
    0.14 * entScore +
    0.11 * cadenceScore +
    0.07 * starterRep +
    hasMarkdownAiCue +
    hasBulletListAiCue;

  // Dampen false positives on genuine human voice (personal pronouns, varied ?/! punctuation, high sentence burstiness)
  const hasHumanVoice = HUMAN_VOICE_RE.test(lower);
  const hasExpressivePunct = /[!?]/.test(text);
  if (hasHumanVoice) {
    prob -= 0.18;
  }
  if (cv >= 0.52) {
    prob -= 0.14;
  }
  if (hasExpressivePunct && (hasHumanVoice || cv >= 0.36)) {
    prob -= 0.08;
  }

  return Math.max(0, Math.min(1, prob));
}

function splitSentenceWordRanges(words: string[]): Array<{ ws: number; we: number }> {
  const ranges: Array<{ ws: number; we: number }> = [];
  let start = 0;
  for (let i = 0; i < words.length; i += 1) {
    if (/[.!?]["”')\]]?$/.test(words[i]) && i - start + 1 >= 3) {
      ranges.push({ ws: start, we: i + 1 });
      start = i + 1;
    }
  }
  if (start < words.length) {
    if (ranges.length > 0 && words.length - start < 3) {
      ranges[ranges.length - 1].we = words.length;
    } else {
      ranges.push({ ws: start, we: words.length });
    }
  }
  return ranges;
}

function detectHomoglyphFlags(plainText: string): MicroserviceIntegrityFlag[] {
  const flags: MicroserviceIntegrityFlag[] = [];

  const zwMatches = plainText.match(ZERO_WIDTH_GLOBAL_RE);
  if (zwMatches && zwMatches.length > 0) {
    flags.push({
      flag_type: "Hidden Characters",
      severity: "high",
      count: zwMatches.length,
      description: `Phát hiện ${zwMatches.length} ký tự ẩn Zero-Width chèn giữa văn bản (dấu hiệu né bộ lọc AI).`,
      suspect_chars: zwMatches.length,
    });
  }

  let suspectWords = 0;
  for (const token of plainText.split(/\s+/)) {
    if (/[A-Za-zÀ-ỹ]/.test(token) && /[\u0400-\u04FF\u0370-\u03FF]/.test(token)) {
      suspectWords += 1;
    }
  }
  if (suspectWords > 0) {
    flags.push({
      flag_type: "Replaced Characters",
      severity: "high",
      count: suspectWords,
      description: `Phát hiện ${suspectWords} từ có dấu hiệu trộn ký tự Cyrillic/Hy Lạp thay thế chữ Latin.`,
      suspect_chars: suspectWords,
    });
  }

  return flags;
}

export async function runBrowserOpenSourceAndAiScan(params: {
  text: string;
  filename: string;
  inputSource: "paste" | "file";
  isAuthenticated: boolean;
  fullMode: boolean;
  submissionIdOverride?: string;
  submissionDateOverride?: string;
  remainingFreeFullChecks?: number;
}): Promise<PlagiarismCheckPublicDto> {
  const fullText = params.text.normalize("NFC").trim();
  const split = splitAtWordLimitClient(fullText, BROWSER_GUEST_WORD_LIMIT);
  if (split.totalWords < 15) {
    throw new Error(
      "Nội dung văn bản quá ngắn (cần tối thiểu 15 từ để phân tích)."
    );
  }

  const textToAnalyze = params.fullMode ? fullText : split.firstLimitText;
  const isVnDoc = isVietnameseDocumentText(fullText);

  // Strict Business Rule:
  // - Logged-in FILE upload with Vietnamese content -> AI check is STRICTLY BLOCKED.
  // - Copy-Paste outside (or quick copy-paste tab) -> Vietnamese AI check allowed freely!
  const aiBlockedForVietnameseFile =
    params.isAuthenticated && params.inputSource === "file" && isVnDoc;
  const aiBlockedReason = aiBlockedForVietnameseFile
    ? VIETNAMESE_FILE_AI_BLOCKED_MESSAGE
    : null;

  const rawParagraphs = textToAnalyze
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: InternalBlock[] = rawParagraphs.map((text, idx) => ({
    block_idx: idx,
    kind: text.split(/\s+/).length <= 12 && !/[.!?]$/.test(text) ? "h" : "p",
    text,
    words: text.split(/\s+/).filter(Boolean),
  }));

  const refSet = new Set<number>();
  let inRefs = false;
  for (const blk of blocks) {
    if (REF_HEADING_RE.test(blk.text.replace(/:$/, "").trim()) && blk.words.length <= 6) {
      inRefs = true;
      refSet.add(blk.block_idx);
    } else if (inRefs) {
      refSet.add(blk.block_idx);
    }
  }

  const bodyBlocks = blocks.filter((b) => !refSet.has(b.block_idx) && b.words.length > 0);
  const analyzedBlockWords =
    bodyBlocks.reduce((acc, b) => acc + b.words.length, 0) ||
    blocks.reduce((acc, b) => acc + b.words.length, 0);

  // Extract up to 3 balanced search queries
  const longParas = bodyBlocks.filter((b) => b.words.length >= 10);
  const sourceParas = longParas.length > 0 ? longParas : bodyBlocks;
  const maxQueries = Math.min(3, sourceParas.length);
  const queries: string[] = [];
  if (maxQueries > 0) {
    const step = Math.max(1, Math.floor(sourceParas.length / maxQueries));
    for (let i = 0; i < sourceParas.length && queries.length < maxQueries; i += step) {
      const q = sourceParas[i].words
        .slice(0, 12)
        .map((w) => w.replace(/[^\p{L}\p{N}\-]+/gu, ""))
        .filter((w) => w.length > 1)
        .join(" ")
        .trim();
      if (q.split(/\s+/).length >= 4) queries.push(q);
    }
  }

  const providers: Array<{ key: string; fn: (q: string) => Promise<CandidateDoc[]> }> = [
    { key: "crossref", fn: browserFetchCrossref },
    { key: "openalex", fn: browserFetchOpenAlex },
    { key: "doaj", fn: browserFetchDoaj },
    { key: "hal", fn: browserFetchHal },
    {
      key: "wikipedia-en",
      fn: (q) => browserFetchWikimedia(q, "en.wikipedia.org", "wikipedia-en", 2),
    },
    {
      key: "wikibooks-en",
      fn: (q) => browserFetchWikimedia(q, "en.wikibooks.org", "wikibooks-en", 2),
    },
    {
      key: "wikiversity-en",
      fn: (q) => browserFetchWikimedia(q, "en.wikiversity.org", "wikiversity-en", 1),
    },
  ];
  if (isVnDoc) {
    providers.push({
      key: "wikipedia-vi",
      fn: (q) => browserFetchWikimedia(q, "vi.wikipedia.org", "wikipedia-vi", 3),
    });
    providers.push({
      key: "wikibooks-vi",
      fn: (q) => browserFetchWikimedia(q, "vi.wikibooks.org", "wikibooks-vi", 2),
    });
  }

  const candidateMap = new Map<string, CandidateDoc>();
  if (queries.length > 0) {
    const tasks: Array<Promise<CandidateDoc[]>> = [];
    for (const p of providers) tasks.push(p.fn(queries[0]));
    for (let qi = 1; qi < queries.length; qi += 1) {
      tasks.push(browserFetchCrossref(queries[qi]));
      tasks.push(browserFetchOpenAlex(queries[qi]));
      tasks.push(
        browserFetchWikimedia(
          queries[qi],
          isVnDoc ? "vi.wikipedia.org" : "en.wikipedia.org",
          isVnDoc ? "wikipedia-vi" : "wikipedia-en",
          2
        )
      );
    }
    const settled = await Promise.allSettled(tasks);
    for (const item of settled) {
      if (item.status !== "fulfilled") continue;
      for (const doc of item.value) {
        if (!candidateMap.has(doc.sourceId)) candidateMap.set(doc.sourceId, doc);
      }
    }
  }

  const candidates = [...candidateMap.values()];
  const rawHits: Array<{
    cand: CandidateDoc;
    blockIdx: number;
    w0: number;
    w1: number;
    ratio: number;
  }> = [];

  for (const cand of candidates) {
    for (const sp of findCandidateSpans(blocks, refSet, cand, 7)) {
      rawHits.push({ cand, ...sp });
    }
  }
  rawHits.sort((a, b) => b.w1 - b.w0 - (a.w1 - a.w0) || b.ratio - a.ratio);

  const occupied = new Map<number, Set<number>>();
  const accepted: typeof rawHits = [];
  for (const hit of rawHits) {
    let occ = occupied.get(hit.blockIdx);
    if (!occ) {
      occ = new Set<number>();
      occupied.set(hit.blockIdx, occ);
    }
    let overlap = 0;
    for (let k = hit.w0; k < hit.w1; k += 1) if (occ.has(k)) overlap += 1;
    if (overlap > (hit.w1 - hit.w0) * 0.3) continue;
    for (let k = hit.w0; k < hit.w1; k += 1) occ.add(k);
    accepted.push(hit);
  }

  const sourceWordCounts = new Map<string, number>();
  const groupBestCand = new Map<string, CandidateDoc>();
  const groupKey = (c: CandidateDoc) =>
    c.category === "Internet" ? `net:${c.name.toLowerCase()}` : `pub:${c.sourceId}`;

  for (const hit of accepted) {
    const gk = groupKey(hit.cand);
    sourceWordCounts.set(gk, (sourceWordCounts.get(gk) ?? 0) + (hit.w1 - hit.w0));
    if (!groupBestCand.has(gk)) groupBestCand.set(gk, hit.cand);
  }

  const rankedKeys = [...sourceWordCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([k]) => k);
  const srcIndexMap = new Map(rankedKeys.map((k, idx) => [k, idx + 1]));

  const simByBlock = new Map<number, Map<number, number>>();
  const countedWords = new Set<string>();
  const groupWordCounts = new Map<string, number>();
  const groupSpanCounts = new Map<string, number>();

  for (const hit of accepted) {
    const sIdx = srcIndexMap.get(groupKey(hit.cand));
    if (!sIdx) continue;
    let m = simByBlock.get(hit.blockIdx);
    if (!m) {
      m = new Map<number, number>();
      simByBlock.set(hit.blockIdx, m);
    }
    const gKey = classifyMatchGroup(blocks[hit.blockIdx].words, hit.w0, hit.w1);
    groupWordCounts.set(gKey, (groupWordCounts.get(gKey) ?? 0) + (hit.w1 - hit.w0));
    groupSpanCounts.set(gKey, (groupSpanCounts.get(gKey) ?? 0) + 1);
    for (let w = hit.w0; w < hit.w1; w += 1) {
      if (!m.has(w)) m.set(w, sIdx);
      countedWords.add(`${hit.blockIdx}:${w}`);
    }
  }

  const matchedWords = countedWords.size;
  const overallSimilarityPct =
    analyzedBlockWords > 0 && matchedWords > 0
      ? Math.min(99, Math.max(1, Math.round((matchedWords / analyzedBlockWords) * 100)))
      : 0;

  const allSources: MicroserviceTopSource[] = rankedKeys.map((gk, idx) => {
    const c = groupBestCand.get(gk)!;
    const mw = sourceWordCounts.get(gk) ?? 0;
    const pct =
      analyzedBlockWords > 0 ? Math.max(1, Math.round((mw / analyzedBlockWords) * 100)) : 0;
    return {
      id: idx + 1,
      name: c.name,
      category: c.category === "Internet" ? "Internet" : "Publication",
      pct: Math.min(overallSimilarityPct || 100, pct),
      matched_words: mw,
      url: c.url,
    };
  });

  const internetWords = accepted
    .filter((h) => h.cand.category === "Internet")
    .reduce((acc, h) => acc + (h.w1 - h.w0), 0);
  const pubWords = accepted
    .filter((h) => h.cand.category === "Publication")
    .reduce((acc, h) => acc + (h.w1 - h.w0), 0);

  const categories: MicroserviceCategory[] = [
    {
      label: "Internet sources",
      pct:
        internetWords > 0 && analyzedBlockWords > 0
          ? Math.min(
              overallSimilarityPct,
              Math.max(1, Math.round((internetWords / analyzedBlockWords) * 100))
            )
          : 0,
    },
    {
      label: "Publications",
      pct:
        pubWords > 0 && analyzedBlockWords > 0
          ? Math.min(
              overallSimilarityPct,
              Math.max(1, Math.round((pubWords / analyzedBlockWords) * 100))
            )
          : 0,
    },
    { label: "Submitted works", pct: 0 },
  ];

  const matchGroups: MicroserviceMatchGroup[] = GROUP_META.map((gm) => {
    const gw = groupWordCounts.get(gm.key) ?? 0;
    return {
      code: gm.key,
      label: gm.label,
      count: groupSpanCounts.get(gm.key) ?? 0,
      matched_words: gw,
      pct:
        gw > 0 && analyzedBlockWords > 0
          ? Math.min(
              overallSimilarityPct,
              Math.max(1, Math.round((gw / analyzedBlockWords) * 100))
            )
          : 0,
    };
  });

  // AI stylometric analysis (SKIPPED completely when Vietnamese file after login)
  const aiByBlock = new Map<number, Map<number, "ai_only" | "ai_revised">>();
  let aiQualifyingWords = 0;
  let aiOnlyWords = 0;
  let aiRevWords = 0;
  let flaggedSpans = 0;

  if (!aiBlockedForVietnameseFile) {
    // Coalesce consecutive short blocks (e.g., ChatGPT bullet lists or short paragraphs <18 words)
    // so they are properly evaluated instead of skipped and reporting 0% AI!
    const evalGroups: InternalBlock[][] = [];
    let pendingShort: InternalBlock[] = [];
    let pendingWords = 0;

    const flushPending = () => {
      if (pendingShort.length === 0) return;
      if (pendingWords >= 15 || evalGroups.length === 0) {
        evalGroups.push(pendingShort);
      } else {
        evalGroups[evalGroups.length - 1].push(...pendingShort);
      }
      pendingShort = [];
      pendingWords = 0;
    };

    for (const blk of bodyBlocks) {
      if (blk.words.length >= 18) {
        flushPending();
        evalGroups.push([blk]);
      } else {
        pendingShort.push(blk);
        pendingWords += blk.words.length;
        if (pendingWords >= 28) {
          flushPending();
        }
      }
    }
    flushPending();

    for (const grp of evalGroups) {
      const grpWordCount = grp.reduce((acc, b) => acc + b.words.length, 0);
      if (grpWordCount < 15) continue;
      aiQualifyingWords += grpWordCount;

      if (grp.length === 1) {
        const blk = grp[0];
        const paraProb = scoreParagraphAi(blk.text);
        const sentRanges = splitSentenceWordRanges(blk.words);
        let map = aiByBlock.get(blk.block_idx);
        if (!map) {
          map = new Map<number, "ai_only" | "ai_revised">();
          aiByBlock.set(blk.block_idx, map);
        }

        if (sentRanges.length >= 4) {
          const covered = new Set<number>();
          for (let si = 0; si <= sentRanges.length - 2; si += 1) {
            const ws = sentRanges[si].ws;
            const we = sentRanges[si + 1].we;
            const wProb = scoreParagraphAi(blk.words.slice(ws, we).join(" "));
            const eff = 0.7 * wProb + 0.3 * paraProb;
            if (eff >= 0.45) {
              const lbl: "ai_only" | "ai_revised" = eff >= 0.6 ? "ai_only" : "ai_revised";
              let newlyAdded = 0;
              for (let k = ws; k < we; k += 1) {
                if (!covered.has(k)) {
                  covered.add(k);
                  map.set(k, lbl);
                  newlyAdded += 1;
                }
              }
              if (newlyAdded > 0) {
                flaggedSpans += 1;
                if (lbl === "ai_only") aiOnlyWords += newlyAdded;
                else aiRevWords += newlyAdded;
              }
            }
          }
        } else if (paraProb >= 0.45) {
          const lbl: "ai_only" | "ai_revised" = paraProb >= 0.6 ? "ai_only" : "ai_revised";
          for (let k = 0; k < blk.words.length; k += 1) map.set(k, lbl);
          flaggedSpans += 1;
          if (lbl === "ai_only") aiOnlyWords += blk.words.length;
          else aiRevWords += blk.words.length;
        }
      } else {
        // Multi-block short lines / bullet-list group
        const combinedText = grp.map((b) => b.text).join("\n");
        const grpProb = scoreParagraphAi(combinedText);
        if (grpProb >= 0.45) {
          const lbl: "ai_only" | "ai_revised" = grpProb >= 0.6 ? "ai_only" : "ai_revised";
          flaggedSpans += 1;
          for (const blk of grp) {
            let map = aiByBlock.get(blk.block_idx);
            if (!map) {
              map = new Map<number, "ai_only" | "ai_revised">();
              aiByBlock.set(blk.block_idx, map);
            }
            for (let k = 0; k < blk.words.length; k += 1) map.set(k, lbl);
            if (lbl === "ai_only") aiOnlyWords += blk.words.length;
            else aiRevWords += blk.words.length;
          }
        }
      }
    }
  }

  const aiOnlyPct =
    !aiBlockedForVietnameseFile && aiQualifyingWords > 0
      ? Math.round((aiOnlyWords / aiQualifyingWords) * 100)
      : 0;
  const aiRevisedPct =
    !aiBlockedForVietnameseFile && aiQualifyingWords > 0
      ? Math.round((aiRevWords / aiQualifyingWords) * 100)
      : 0;
  const aiDetectedPct: number | null = aiBlockedForVietnameseFile
    ? null
    : Math.min(100, aiOnlyPct + aiRevisedPct);
  const humanPct = aiDetectedPct === null ? 0 : Math.max(0, 100 - aiDetectedPct);

  // Build annotated segments preserving paragraph breaks
  const annotatedSegments: AnnotatedTextSegment[] = [];
  blocks.forEach((blk, bIdx) => {
    const simMap = simByBlock.get(blk.block_idx);
    const aiMap = aiByBlock.get(blk.block_idx);
    let curHl: AnnotatedTextSegment["highlight"] | null = null;
    let curSrc: number | undefined;
    let curWords: string[] = [];

    const flush = () => {
      if (curWords.length === 0 || curHl === null) return;
      const prefix =
        annotatedSegments.length > 0 &&
        !annotatedSegments[annotatedSegments.length - 1].text.endsWith("\n")
          ? " "
          : "";
      annotatedSegments.push({
        text: `${prefix}${curWords.join(" ")}`,
        highlight: curHl,
        ...(curSrc !== undefined ? { sourceIdx: curSrc } : {}),
      });
      curWords = [];
    };

    for (let wi = 0; wi < blk.words.length; wi += 1) {
      const sIdx = simMap?.get(wi);
      const aLbl = aiMap?.get(wi);
      let hl: AnnotatedTextSegment["highlight"] = "none";
      if (sIdx !== undefined && aLbl) hl = "both";
      else if (sIdx !== undefined) hl = "similarity";
      else if (aLbl) hl = aLbl;

      if (curHl !== null && (hl !== curHl || sIdx !== curSrc)) flush();
      curHl = hl;
      curSrc = sIdx;
      curWords.push(blk.words[wi]);
    }
    flush();
    if (bIdx < blocks.length - 1) {
      annotatedSegments.push({ text: "\n\n", highlight: "none" });
    }
  });

  const subId = params.submissionIdOverride || randomSubmissionId();
  const subDate = params.submissionDateOverride || formatGmt7Now();

  return {
    mode: params.fullMode
      ? "AUTHENTICATED_FULL_REPORT"
      : params.isAuthenticated
        ? "QUOTA_EXHAUSTED_500_PREVIEW"
        : "GUEST_500_PREVIEW",
    engineMode: "BROWSER_OPEN_SOURCE",
    queriedProviders: providers.map((p) => p.key),
    candidateSourcesEvaluated: candidates.length,
    submissionId: subId,
    submissionDate: subDate,
    downloadDate: subDate,
    originalFilename: params.filename,
    totalWords: split.totalWords,
    analyzedWords: params.fullMode ? split.totalWords : split.analyzedWords,
    wordLimit: params.fullMode ? null : BROWSER_GUEST_WORD_LIMIT,
    isTruncatedTo500: !params.fullMode && split.hiddenWordCount > 0,
    hiddenWordCount: params.fullMode ? 0 : split.hiddenWordCount,
    visibleTextPreview: split.firstLimitText,
    blurredOverflowText: params.fullMode ? "" : split.blurredPreviewSample,
    annotatedSegments,
    overallSimilarityPct,
    matchedWords,
    humanPct,
    aiBlockedForVietnameseFile,
    aiBlockedReason,
    aiDetection: {
      detectedPct: aiDetectedPct,
      aiOnlyPct,
      aiRevisedPct,
      flaggedSpans,
      belowThreshold: false,
    },
    topSources: params.fullMode ? allSources.slice(0, 12) : allSources.slice(0, 3),
    hiddenSourcesCount: params.fullMode
      ? Math.max(0, allSources.length - 12)
      : Math.max(0, allSources.length - 3),
    categories,
    matchGroups,
    integrityFlags: detectHomoglyphFlags(textToAnalyze),
    canDownloadPdfs: params.fullMode,
    reportId: null,
    similarityPdfViewUrl: null,
    similarityPdfDownloadUrl: null,
    aiPdfViewUrl: null,
    aiPdfDownloadUrl: null,
    remainingFreeFullChecks: params.remainingFreeFullChecks ?? 0,
  };
}

// ============================================================================
// BROWSER-SIDE UNICODE PDF REPORT GENERATOR (0 MS VERCEL CPU)
// ============================================================================

let browserFontRegularCache: Uint8Array | null = null;
let browserFontBoldCache: Uint8Array | null = null;

async function loadBrowserStaticFonts(): Promise<{
  regular: Uint8Array;
  bold: Uint8Array;
}> {
  if (!browserFontRegularCache || !browserFontBoldCache) {
    const [regRes, boldRes] = await Promise.all([
      fetch("/fonts/report/LexendDeca-Regular.ttf"),
      fetch("/fonts/report/LexendDeca-Bold.ttf"),
    ]);
    if (!regRes.ok || !boldRes.ok) {
      throw new Error("Không thể tải bộ font Unicode xuất báo cáo PDF.");
    }
    browserFontRegularCache = new Uint8Array(await regRes.arrayBuffer());
    browserFontBoldCache = new Uint8Array(await boldRes.arrayBuffer());
  }
  return { regular: browserFontRegularCache, bold: browserFontBoldCache };
}

function sanitizePdfLine(raw: string): string {
  return raw.replace(/[\r\t\u0000-\u0008\u000B-\u001F\u007F]/g, " ");
}

function wrapLines(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  size: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  for (const para of sanitizePdfLine(text).split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let cur = "";
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(cand, size) <= maxWidth) {
        cur = cand;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

export async function generateBrowserTurnitinSimPdfBlob(params: {
  type: "similarity" | "ai";
  result: PlagiarismCheckPublicDto;
  author: string;
}): Promise<Blob> {
  const { type, result, author } = params;
  if (type === "ai" && result.aiBlockedForVietnameseFile) {
    throw new Error(VIETNAMESE_FILE_AI_BLOCKED_MESSAGE);
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const { regular, bold } = await loadBrowserStaticFonts();
  const fontReg = await pdfDoc.embedFont(regular, { subset: true });
  const fontBold = await pdfDoc.embedFont(bold, { subset: true });

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 44;
  const contentW = pageW - margin * 2;

  const isSim = type === "similarity";
  const accentColor = isSim ? rgb(0.141, 0.278, 0.898) : rgb(0.486, 0.227, 0.929);
  const inkColor = rgb(0.024, 0.086, 0.176);
  const slateColor = rgb(0.36, 0.41, 0.52);
  const borderColor = rgb(0.86, 0.9, 0.98);
  const softBg = rgb(0.965, 0.976, 1.0);

  let page = pdfDoc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 28) {
      page = pdfDoc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  page.drawRectangle({
    x: 0,
    y: pageH - 86,
    width: pageW,
    height: 86,
    color: rgb(0.024, 0.086, 0.176),
  });
  page.drawText("ASSIGNMART · BÁO CÁO PHÂN TÍCH GIẢ LẬP TURNITIN", {
    x: margin,
    y: pageH - 36,
    size: 10,
    font: fontBold,
    color: rgb(0.65, 0.78, 1),
  });
  page.drawText(
    isSim
      ? "BÁO CÁO ĐỐI CHIẾU TRÙNG LẶP NGUỒN MỞ (SIMILARITY REPORT)"
      : "BÁO CÁO ĐÁNH GIÁ VĂN PHONG AI (AI WRITING REPORT)",
    {
      x: margin,
      y: pageH - 60,
      size: 14.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    }
  );
  y = pageH - 108;

  page.drawRectangle({
    x: margin,
    y: y - 34,
    width: contentW,
    height: 36,
    color: rgb(1, 0.975, 0.91),
    borderColor: rgb(0.95, 0.78, 0.35),
    borderWidth: 0.8,
  });
  page.drawText(
    "LƯU Ý MINH BẠCH: Đây là công cụ giả lập Turnitin & đánh giá AI phục vụ tự rà soát học thuật,",
    { x: margin + 10, y: y - 14, size: 8.5, font: fontBold, color: rgb(0.55, 0.32, 0.02) }
  );
  page.drawText(
    "không phải kết quả chính thức của Turnitin hay bất kỳ đơn vị khảo thí bên thứ ba nào.",
    { x: margin + 10, y: y - 27, size: 8.5, font: fontReg, color: rgb(0.55, 0.32, 0.02) }
  );
  y -= 50;

  page.drawRectangle({
    x: margin,
    y: y - 106,
    width: contentW,
    height: 106,
    color: softBg,
    borderColor,
    borderWidth: 1,
  });

  const aiPct = result.aiDetection.detectedPct ?? 0;
  const primaryScore = isSim ? result.overallSimilarityPct : aiPct;
  page.drawText(`${primaryScore}%`, {
    x: margin + 18,
    y: y - 52,
    size: 36,
    font: fontBold,
    color: accentColor,
  });
  page.drawText(
    isSim ? "Tỷ lệ trùng lặp tổng thể" : "Xác suất văn phong AI",
    { x: margin + 18, y: y - 72, size: 9.5, font: fontBold, color: inkColor }
  );
  page.drawText(
    isSim
      ? `${result.matchedWords} / ${result.totalWords} từ khớp nguồn mở`
      : `Thuần AI: ${result.aiDetection.aiOnlyPct}% · AI biên tập: ${result.aiDetection.aiRevisedPct}% · Người viết: ${Math.max(0, 100 - aiPct)}%`,
    { x: margin + 18, y: y - 89, size: 8.2, font: fontReg, color: slateColor }
  );

  const metaX = margin + 235;
  const metaRows = [
    `Mã bản quét: ${result.submissionId}`,
    `Tệp: ${sanitizePdfLine(result.originalFilename).slice(0, 42)}`,
    `Tác giả: ${sanitizePdfLine(author).slice(0, 42)}`,
    `Thời gian: ${result.submissionDate}`,
    `Tổng số từ: ${result.totalWords.toLocaleString("vi-VN")} từ`,
  ];
  metaRows.forEach((line, idx) => {
    page.drawText(line, {
      x: metaX,
      y: y - 22 - idx * 17,
      size: 8.5,
      font: idx === 0 ? fontBold : fontReg,
      color: idx === 0 ? inkColor : slateColor,
    });
  });
  y -= 124;

  if (isSim) {
    page.drawText("NGUỒN MỞ ĐỐI CHIẾU TRÙNG KHỚP HÀNG ĐẦU", {
      x: margin,
      y,
      size: 10.5,
      font: fontBold,
      color: inkColor,
    });
    y -= 16;

    if (result.topSources.length === 0) {
      page.drawText("Không phát hiện nguồn mở trùng lặp đáng kể trong phạm vi đối chiếu.", {
        x: margin,
        y,
        size: 9,
        font: fontReg,
        color: rgb(0.02, 0.55, 0.38),
      });
      y -= 20;
    } else {
      for (const [idx, src] of result.topSources.slice(0, 12).entries()) {
        ensureSpace(28);
        page.drawText(
          sanitizePdfLine(`#${idx + 1}. ${src.name} (${src.category})`).slice(0, 82),
          { x: margin, y, size: 8.8, font: fontBold, color: inkColor }
        );
        page.drawText(`${Math.round(src.pct)}%`, {
          x: pageW - margin - 28,
          y,
          size: 9,
          font: fontBold,
          color: accentColor,
        });
        y -= 12;
        if (src.url) {
          page.drawText(sanitizePdfLine(src.url).slice(0, 92), {
            x: margin + 10,
            y,
            size: 7.5,
            font: fontReg,
            color: slateColor,
          });
          y -= 13;
        } else {
          y -= 4;
        }
      }
    }
  } else {
    page.drawText("PHÂN RÃ ĐÁNH GIÁ VĂN PHONG AI THEO PHÂN KHÚC", {
      x: margin,
      y,
      size: 10.5,
      font: fontBold,
      color: inkColor,
    });
    y -= 18;
    const aiRows = [
      `• Văn phong thuần AI tạo sinh (AI-only): ${result.aiDetection.aiOnlyPct}%`,
      `• Văn phong AI biên tập / viết lại (AI-revised): ${result.aiDetection.aiRevisedPct}%`,
      `• Văn phong tự nhiên của người viết (Human): ${Math.max(0, 100 - aiPct)}%`,
      `• Tổng số đoạn câu nghi vấn AI: ${result.aiDetection.flaggedSpans} đoạn`,
    ];
    for (const r of aiRows) {
      page.drawText(r, { x: margin + 6, y, size: 9, font: fontReg, color: inkColor });
      y -= 16;
    }
  }

  y -= 10;
  ensureSpace(40);
  page.drawLine({
    start: { x: margin, y: y + 6 },
    end: { x: pageW - margin, y: y + 6 },
    thickness: 0.8,
    color: borderColor,
  });
  page.drawText("NỘI DUNG VĂN BẢN ĐÃ ĐỐI CHIẾU & ĐÁNH DẤU", {
    x: margin,
    y: y - 10,
    size: 10.5,
    font: fontBold,
    color: inkColor,
  });
  y -= 28;

  for (const seg of result.annotatedSegments) {
    const trimmed = sanitizePdfLine(seg.text);
    if (!trimmed) continue;
    const isHighlighted = isSim
      ? seg.highlight === "similarity" || seg.highlight === "both"
      : seg.highlight === "ai_only" || seg.highlight === "ai_revised" || seg.highlight === "both";
    const bgFill = isSim
      ? rgb(0.996, 0.88, 0.91)
      : seg.highlight === "ai_revised"
        ? rgb(0.996, 0.95, 0.8)
        : rgb(0.93, 0.91, 0.996);

    for (const line of wrapLines(trimmed, fontReg, 9.2, contentW - 8)) {
      if (line === "") {
        y -= 7;
        continue;
      }
      ensureSpace(15);
      if (isHighlighted) {
        page.drawRectangle({
          x: margin - 2,
          y: y - 3,
          width: Math.min(contentW, fontReg.widthOfTextAtSize(line, 9.2) + 6),
          height: 12.5,
          color: bgFill,
        });
      }
      page.drawText(line, { x: margin, y, size: 9.2, font: fontReg, color: inkColor });
      y -= 14;
    }
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, i) => {
    p.drawText(
      `AssignMart Simulated Report (${result.submissionId}) · Trang ${i + 1}/${pages.length}`,
      { x: margin, y: 22, size: 7.5, font: fontReg, color: slateColor }
    );
  });

  const pdfBytes = await pdfDoc.save();
  const safeCopy = new Uint8Array(pdfBytes.byteLength);
  safeCopy.set(pdfBytes);
  return new Blob([safeCopy], { type: "application/pdf" });
}
