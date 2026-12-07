import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type {
  AnnotatedTextSegment,
  MicroserviceCategory,
  MicroserviceIntegrityFlag,
  MicroserviceMatchGroup,
  MicroserviceTopSource,
  RawMicroserviceCheckResponse,
} from "./turnitin-sim.service";

const OPEN_SOURCE_UA =
  "AssignMartAcademicIntegrity/2.0 (https://assignmart.forum; mailto:support@assignmart.forum)";
const PROVIDER_TIMEOUT_MS = 4000;

export interface CloudReportPdfSnapshot {
  submissionId: string;
  submissionDate: string;
  downloadDate: string;
  originalFilename: string;
  author: string;
  totalWords: number;
  overallSimilarityPct: number;
  matchedWords: number;
  aiDetectedPct: number | null;
  aiOnlyPct: number;
  aiRevisedPct: number;
  flaggedSpans: number;
  queriedProviders: string[];
  topSources: MicroserviceTopSource[];
  categories: MicroserviceCategory[];
  annotatedSegments: AnnotatedTextSegment[];
}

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
  {
    key: "not_cited_or_quoted",
    title: "Not Cited or Quoted",
    description: "Matches with neither in-text citation nor quotation marks",
    color: "#F86371",
  },
  {
    key: "missing_quotations",
    title: "Missing Quotations",
    description: "Matches that are still very similar to source material",
    color: "#F68E4A",
  },
  {
    key: "missing_citation",
    title: "Missing Citation",
    description: "Matches that have quotation marks, but no in-text citation",
    color: "#F4E4AA",
  },
  {
    key: "cited_and_quoted",
    title: "Cited and Quoted",
    description: "Matches with in-text citation present and quotation marks",
    color: "#C1ECDF",
  },
] as const;

function stripHtmlTags(raw: string): string {
  return String(raw || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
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

function detectVietnamese(text: string): boolean {
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
    text
  );
}

function formatGmt7Now(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${fmt.format(now)} GMT+7`;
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
  const parts = [t ? `"${t}"` : "", v, y].filter(Boolean);
  const body = parts.join(", ");
  if (a && body) return `${a}. ${body}`;
  return body || (a ? `${a}.` : "Academic Publication");
}

function formatAuthors(names: string[], totalCount?: number): string {
  const clean = names.map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (clean.length === 0) return "";
  const tot = totalCount ?? clean.length;
  if (tot > 4 || clean.length > 4) {
    return `${clean.slice(0, 3).join(", ")}, et al.`;
  }
  return clean.join(", ");
}

async function fetchTextSafe(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": OPEN_SOURCE_UA,
        Accept: "application/json,application/xml,text/xml,*/*",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function reconstructOpenAlexAbstract(
  invIdx: Record<string, number[]> | null | undefined
): string {
  if (!invIdx || typeof invIdx !== "object") return "";
  let maxPos = 0;
  for (const positions of Object.values(invIdx)) {
    if (Array.isArray(positions)) {
      for (const p of positions) {
        if (p > maxPos) maxPos = p;
      }
    }
  }
  const words = new Array<string>(Math.min(maxPos + 1, 1500)).fill("");
  for (const [word, positions] of Object.entries(invIdx)) {
    if (!Array.isArray(positions)) continue;
    for (const p of positions) {
      if (p >= 0 && p < words.length) words[p] = word;
    }
  }
  return words.filter(Boolean).join(" ").trim();
}

async function fetchCrossref(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 150));
  const raw = await fetchTextSafe(
    `https://api.crossref.org/works?query.bibliographic=${encoded}&rows=3&mailto=support@assignmart.forum&select=DOI,title,abstract,container-title,URL,author,published,issued`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { message?: { items?: Array<Record<string, unknown>> } };
    const items = data.message?.items ?? [];
    const out: CandidateDoc[] = [];
    for (const it of items) {
      const title = Array.isArray(it.title) ? String(it.title.join(" ")).trim() : "";
      const abstract = stripHtmlTags(String(it.abstract ?? ""));
      const container = Array.isArray(it["container-title"])
        ? String((it["container-title"] as string[]).join(" ")).trim()
        : "";
      const doi = String(it.DOI ?? "").trim();
      const link = String(it.URL ?? "") || (doi ? `https://doi.org/${doi}` : "");
      const authors = Array.isArray(it.author)
        ? (it.author as Array<Record<string, string>>).slice(0, 4).map((a) =>
            [a.given, a.family].filter(Boolean).join(" ") || a.name || ""
          )
        : [];
      const authorStr = formatAuthors(authors, Array.isArray(it.author) ? it.author.length : 0);
      const issued = (it.published || it.issued) as { "date-parts"?: number[][] } | undefined;
      const yearStr = issued?.["date-parts"]?.[0]?.[0] ? String(issued["date-parts"][0][0]) : "";
      const venue = container || "Crossref Publications";
      const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `crossref:${doi || title.slice(0, 32)}`,
          category: "Publication",
          name: formatCitation(authorStr, title || venue, venue, yearStr),
          title: title || venue,
          url: link,
          text,
          provider: "crossref",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOpenAlex(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 150));
  const raw = await fetchTextSafe(
    `https://api.openalex.org/works?search=${encoded}&per-page=3&mailto=support@assignmart.forum`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { results?: Array<Record<string, unknown>> };
    const out: CandidateDoc[] = [];
    for (const w of data.results ?? []) {
      const title = String(w.title ?? "").trim();
      const abstract = reconstructOpenAlexAbstract(
        w.abstract_inverted_index as Record<string, number[]> | undefined
      );
      const loc = (w.primary_location as Record<string, unknown> | undefined) ?? {};
      const src = (loc.source as Record<string, unknown> | undefined) ?? {};
      const venue = String(src.display_name ?? "").trim() || "OpenAlex Academic Index";
      const authorships = Array.isArray(w.authorships)
        ? (w.authorships as Array<{ author?: { display_name?: string } }>)
        : [];
      const authorStr = formatAuthors(
        authorships.slice(0, 4).map((a) => a.author?.display_name ?? ""),
        authorships.length
      );
      const yearStr = w.publication_year ? String(w.publication_year) : "";
      const link = String(loc.landing_page_url ?? w.doi ?? w.id ?? "");
      const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `openalex:${String(w.id ?? title.slice(0, 32))}`,
          category: "Publication",
          name: formatCitation(authorStr, title || "OpenAlex Paper", venue, yearStr),
          title: title || "OpenAlex Paper",
          url: link,
          text,
          provider: "openalex",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchSemanticScholar(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const raw = await fetchTextSafe(
    `https://api.semanticscholar.org/graph/v1/paper/search?query=${encoded}&limit=3&fields=title,abstract,venue,url,authors,year`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { data?: Array<Record<string, unknown>> };
    const out: CandidateDoc[] = [];
    for (const item of data.data ?? []) {
      const title = String(item.title ?? "").trim();
      const abstract = String(item.abstract ?? "").trim();
      const venue = String(item.venue ?? "").trim() || "Semantic Scholar";
      const link = String(item.url ?? "").trim();
      const authors = Array.isArray(item.authors)
        ? (item.authors as Array<{ name?: string }>).slice(0, 4).map((a) => a.name ?? "")
        : [];
      const authorStr = formatAuthors(authors, Array.isArray(item.authors) ? item.authors.length : 0);
      const yearStr = item.year ? String(item.year) : "";
      const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `s2:${String(item.paperId ?? title.slice(0, 32))}`,
          category: "Publication",
          name: formatCitation(authorStr, title || "Semantic Scholar Paper", venue, yearStr),
          title: title || "Semantic Scholar Paper",
          url: link,
          text,
          provider: "semanticscholar",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchArxiv(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const raw = await fetchTextSafe(
    `https://export.arxiv.org/api/query?search_query=all:${encoded}&start=0&max_results=3`
  );
  if (!raw) return [];
  const entries = raw.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const out: CandidateDoc[] = [];
  for (const entry of entries) {
    const title = stripHtmlTags(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
    const summary = stripHtmlTags(entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] ?? "");
    const link = (entry.match(/<id>([\s\S]*?)<\/id>/)?.[1] ?? "").trim();
    const pub = (entry.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? "").trim();
    const yearStr = /^\d{4}/.test(pub) ? pub.slice(0, 4) : "";
    const authorMatches = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) =>
      stripHtmlTags(m[1] ?? "")
    );
    const authorStr = formatAuthors(authorMatches);
    const text = `${title}. ${summary}`.replace(/^\.\s*|\s*\.$/g, "").trim();
    if (text.split(/\s+/).length >= 8) {
      out.push({
        sourceId: `arxiv:${link || title.slice(0, 32)}`,
        category: "Publication",
        name: formatCitation(authorStr, title || "arXiv Preprint", "arXiv", yearStr),
        title: title || "arXiv Preprint",
        url: link,
        text,
        provider: "arxiv",
      });
    }
  }
  return out;
}

async function fetchEuropePmc(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const raw = await fetchTextSafe(
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encoded}&format=json&pageSize=2&resultType=core`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as {
      resultList?: { result?: Array<Record<string, unknown>> };
    };
    const out: CandidateDoc[] = [];
    for (const it of data.resultList?.result ?? []) {
      const title = stripHtmlTags(String(it.title ?? ""));
      const abstract = stripHtmlTags(String(it.abstractText ?? ""));
      const authorStr = String(it.authorString ?? "").trim().replace(/\.$/, "");
      const jInfo = it.journalInfo as { journal?: { title?: string } } | undefined;
      const venue = jInfo?.journal?.title || String(it.journalTitle ?? "") || "Europe PMC";
      const yearStr = String(it.pubYear ?? "").trim();
      const doi = String(it.doi ?? "").trim();
      const link = doi
        ? `https://doi.org/${doi}`
        : it.id
          ? `https://europepmc.org/article/${String(it.source ?? "MED")}/${String(it.id)}`
          : "";
      const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `europepmc:${doi || String(it.id ?? title.slice(0, 32))}`,
          category: "Publication",
          name: formatCitation(authorStr, title || "Europe PMC", venue, yearStr),
          title: title || "Europe PMC",
          url: link,
          text,
          provider: "europepmc",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchDoaj(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 110));
  const raw = await fetchTextSafe(
    `https://doaj.org/api/search/articles/${encoded}?pageSize=3`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as {
      results?: Array<{ id?: string; bibjson?: Record<string, unknown> }>;
    };
    const out: CandidateDoc[] = [];
    for (const rec of data.results ?? []) {
      const bj = rec.bibjson ?? {};
      const title = stripHtmlTags(String(bj.title ?? ""));
      const abstract = stripHtmlTags(String(bj.abstract ?? ""));
      const authors = Array.isArray(bj.author)
        ? (bj.author as Array<{ name?: string }>).slice(0, 4).map((a) => a.name ?? "")
        : [];
      const authorStr = formatAuthors(authors, Array.isArray(bj.author) ? bj.author.length : 0);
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
          name: formatCitation(authorStr, title || "DOAJ Article", venue, yearStr),
          title: title || "DOAJ Article",
          url: link,
          text,
          provider: "doaj",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchZenodo(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const raw = await fetchTextSafe(
    `https://zenodo.org/api/records?q=${encoded}&size=2`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as {
      hits?: { hits?: Array<Record<string, unknown>> };
    };
    const out: CandidateDoc[] = [];
    for (const h of data.hits?.hits ?? []) {
      const meta = (h.metadata as Record<string, unknown> | undefined) ?? {};
      const title = stripHtmlTags(String(meta.title ?? ""));
      const desc = stripHtmlTags(String(meta.description ?? "")).slice(0, 2200);
      const creators = Array.isArray(meta.creators)
        ? (meta.creators as Array<{ name?: string }>).slice(0, 4).map((c) => c.name ?? "")
        : [];
      const authorStr = formatAuthors(
        creators,
        Array.isArray(meta.creators) ? meta.creators.length : 0
      );
      const pubDate = String(meta.publication_date ?? "");
      const yearStr = /^\d{4}/.test(pubDate) ? pubDate.slice(0, 4) : "";
      const links = (h.links as Record<string, string> | undefined) ?? {};
      const link = links.self_html || links.html || String(h.doi_url ?? "");
      const text = `${title}. ${desc}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `zenodo:${String(h.id ?? title.slice(0, 32))}`,
          category: "Publication",
          name: formatCitation(authorStr, title || "Zenodo Open Record", "Zenodo", yearStr),
          title: title || "Zenodo Open Record",
          url: link,
          text,
          provider: "zenodo",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchHal(query: string): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 130));
  const raw = await fetchTextSafe(
    `https://api.archives-ouvertes.fr/search/?q=${encoded}&wt=json&rows=2&fl=docid,title_s,abstract_s,authFullName_s,uri_s,producedDateY_i,journalTitle_s`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as {
      response?: { docs?: Array<Record<string, unknown>> };
    };
    const out: CandidateDoc[] = [];
    for (const d of data.response?.docs ?? []) {
      const rawT = d.title_s;
      const title = stripHtmlTags(Array.isArray(rawT) ? String(rawT[0] ?? "") : String(rawT ?? ""));
      const rawA = d.abstract_s;
      const abstract = stripHtmlTags(
        Array.isArray(rawA) ? String(rawA[0] ?? "") : String(rawA ?? "")
      );
      const rawAuth = d.authFullName_s;
      const authorStr = Array.isArray(rawAuth)
        ? formatAuthors(rawAuth.slice(0, 4).map(String), rawAuth.length)
        : String(rawAuth ?? "").trim();
      const venue = String(d.journalTitle_s ?? "").trim() || "HAL Open Science";
      const yearStr = d.producedDateY_i ? String(d.producedDateY_i) : "";
      const rawUri = d.uri_s;
      const link = Array.isArray(rawUri) ? String(rawUri[0] ?? "") : String(rawUri ?? "");
      const text = `${title}. ${abstract}`.replace(/^\.\s*|\s*\.$/g, "").trim();
      if (text.split(/\s+/).length >= 8) {
        out.push({
          sourceId: `hal:${String(d.docid ?? title.slice(0, 32))}`,
          category: "Publication",
          name: formatCitation(authorStr, title || "HAL Manuscript", venue, yearStr),
          title: title || "HAL Manuscript",
          url: link,
          text,
          provider: "hal",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchWikimedia(
  query: string,
  domain: string,
  providerKey: string,
  rows = 2
): Promise<CandidateDoc[]> {
  const encoded = encodeURIComponent(query.slice(0, 110));
  const raw = await fetchTextSafe(
    `https://${domain}/w/api.php?action=query&generator=search&gsrsearch=${encoded}&gsrlimit=${rows}&prop=extracts|info&inprop=url&explaintext=1&exchars=3000&format=json`
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as {
      query?: { pages?: Record<string, { pageid?: number; title?: string; extract?: string; fullurl?: string }> };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const out: CandidateDoc[] = [];
    for (const pg of pages) {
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
  } catch {
    return [];
  }
}

function buildQuotedMask(words: string[]): boolean[] {
  const mask = new Array<boolean>(words.length).fill(false);
  let inQuote = false;
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (!inQuote) {
      if (w.includes('"') || w.includes("“") || w.includes("«")) {
        mask[i] = true;
        const quoteCount = (w.match(/"/g) ?? []).length;
        const hasClose =
          w.includes("”") || w.includes("»") || (quoteCount >= 2 && quoteCount % 2 === 0);
        if (!hasClose) inQuote = true;
      } else if (w.includes("”") || w.includes("»")) {
        mask[i] = true;
      }
    } else {
      mask[i] = true;
      if (w.includes('"') || w.includes("”") || w.includes("»")) {
        inQuote = false;
      }
    }
  }
  return mask;
}

function classifyMatchGroup(words: string[], w0: number, w1: number): string {
  const lo = Math.max(0, w0 - 10);
  const hi = Math.min(words.length, w1 + 14);
  const spanStr = words.slice(Math.max(0, w0 - 2), Math.min(words.length, w1 + 2)).join(" ");
  const ctxStr = words.slice(lo, hi).join(" ");
  const qmask = buildQuotedMask(words);
  let qCount = 0;
  for (let k = w0; k < Math.min(w1, qmask.length); k += 1) {
    if (qmask[k]) qCount += 1;
  }
  const hasQuote =
    qCount / Math.max(1, w1 - w0) >= 0.4 || /["“”«»]/.test(spanStr);
  const hasCite = CITATION_RE.test(ctxStr);
  if (hasQuote && hasCite) return "cited_and_quoted";
  if (hasQuote && !hasCite) return "missing_citation";
  if (!hasQuote && hasCite) return "missing_quotations";
  return "not_cited_or_quoted";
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

function scoreParagraphAi(rawText: string): { prob: number; signals: string[] } {
  const text = cleanForAiScoring(rawText);
  const words = normalizeTokens(text);
  if (words.length < 15) return { prob: 0, signals: [] };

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

  const hasHumanVoice = HUMAN_VOICE_RE.test(lower);
  const hasExpressivePunct = /[!?]/.test(text);
  if (hasHumanVoice) prob -= 0.18;
  if (cv >= 0.52) prob -= 0.14;
  if (hasExpressivePunct && (hasHumanVoice || cv >= 0.36)) prob -= 0.08;
  prob = Math.max(0, Math.min(1, prob));

  const signals: string[] = [];
  if (burstinessScore >= 0.55) signals.push("uniform_sentence_cadence");
  if (markerHits >= 1) signals.push(`llm_discourse_markers(${markerHits})`);
  if (starterRep >= 0.34) signals.push("symmetric_openers");
  if (entScore >= 0.6) signals.push("smooth_lexical_entropy");

  return { prob: Math.round(prob * 10000) / 10000, signals };
}

function splitSentenceWordRanges(words: string[]): Array<{ ws: number; we: number; text: string }> {
  const ranges: Array<{ ws: number; we: number; text: string }> = [];
  let start = 0;
  for (let i = 0; i < words.length; i += 1) {
    if (/[.!?]["”')\]]?$/.test(words[i])) {
      if (i - start + 1 >= 3) {
        ranges.push({ ws: start, we: i + 1, text: words.slice(start, i + 1).join(" ") });
        start = i + 1;
      }
    }
  }
  if (start < words.length) {
    if (ranges.length > 0 && words.length - start < 3) {
      const last = ranges[ranges.length - 1];
      last.we = words.length;
      last.text = words.slice(last.ws).join(" ");
    } else {
      ranges.push({ ws: start, we: words.length, text: words.slice(start).join(" ") });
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
    const hasLatin = /[A-Za-zÀ-ỹ]/.test(token);
    const hasCyrillicOrGreek = /[\u0400-\u04FF\u0370-\u03FF]/.test(token);
    if (hasLatin && hasCyrillicOrGreek) {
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

export async function runCloudOpenSourceAndAiAnalysis(
  plainText: string,
  opts?: { minMatchWords?: number }
): Promise<RawMicroserviceCheckResponse> {
  const minMatchWords = Math.max(5, opts?.minMatchWords ?? 7);
  const rawParagraphs = plainText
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
  const totalWords =
    bodyBlocks.reduce((acc, b) => acc + b.words.length, 0) ||
    blocks.reduce((acc, b) => acc + b.words.length, 0);

  const fullBodyText = bodyBlocks.map((b) => b.text).join(" ");
  const isVn = detectVietnamese(fullBodyText);

  // Extract up to 3 balanced search queries (keeps serverless total latency under ~4.5s)
  const longParas = bodyBlocks.filter((b) => b.words.length >= 10);
  const sourceParas = longParas.length > 0 ? longParas : bodyBlocks;
  const maxQueries = Math.min(3, sourceParas.length);
  const queries: string[] = [];
  if (maxQueries > 0) {
    const step = Math.max(1, Math.floor(sourceParas.length / maxQueries));
    for (let i = 0; i < sourceParas.length && queries.length < maxQueries; i += step) {
      const q = sourceParas[i].words
        .slice(0, 13)
        .map((w) => w.replace(/[^\p{L}\p{N}\-]+/gu, ""))
        .filter((w) => w.length > 1)
        .join(" ")
        .trim();
      if (q.split(/\s+/).length >= 4) queries.push(q);
    }
  }

  const providers: Array<{ key: string; fn: (q: string) => Promise<CandidateDoc[]> }> = [
    { key: "crossref", fn: fetchCrossref },
    { key: "openalex", fn: fetchOpenAlex },
    { key: "semanticscholar", fn: fetchSemanticScholar },
    { key: "arxiv", fn: fetchArxiv },
    { key: "europepmc", fn: fetchEuropePmc },
    { key: "doaj", fn: fetchDoaj },
    { key: "zenodo", fn: fetchZenodo },
    { key: "hal", fn: fetchHal },
    { key: "wikipedia-en", fn: (q) => fetchWikimedia(q, "en.wikipedia.org", "wikipedia-en", 2) },
    { key: "wikibooks-en", fn: (q) => fetchWikimedia(q, "en.wikibooks.org", "wikibooks-en", 2) },
    {
      key: "wikiversity-en",
      fn: (q) => fetchWikimedia(q, "en.wikiversity.org", "wikiversity-en", 1),
    },
  ];
  if (isVn) {
    providers.push({
      key: "wikipedia-vi",
      fn: (q) => fetchWikimedia(q, "vi.wikipedia.org", "wikipedia-vi", 3),
    });
    providers.push({
      key: "wikibooks-vi",
      fn: (q) => fetchWikimedia(q, "vi.wikibooks.org", "wikibooks-vi", 2),
    });
  }

  const queriedProviders = providers.map((p) => p.key);
  const candidateMap = new Map<string, CandidateDoc>();

  if (queries.length > 0) {
    // Query primary sentence across all 11+ providers, and remaining queries on core fast indexes
    const tasks: Array<Promise<CandidateDoc[]>> = [];
    for (const p of providers) {
      tasks.push(p.fn(queries[0]));
    }
    for (let qi = 1; qi < queries.length; qi += 1) {
      tasks.push(fetchCrossref(queries[qi]));
      tasks.push(fetchOpenAlex(queries[qi]));
      tasks.push(fetchDoaj(queries[qi]));
      tasks.push(fetchWikimedia(queries[qi], isVn ? "vi.wikipedia.org" : "en.wikipedia.org", isVn ? "wikipedia-vi" : "wikipedia-en", 2));
    }

    const settled = await Promise.allSettled(tasks);
    for (const item of settled) {
      if (item.status !== "fulfilled") continue;
      for (const doc of item.value) {
        if (!candidateMap.has(doc.sourceId)) {
          candidateMap.set(doc.sourceId, doc);
        }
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
    const spans = findCandidateSpans(blocks, refSet, cand, minMatchWords);
    for (const sp of spans) {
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
    for (let k = hit.w0; k < hit.w1; k += 1) {
      if (occ.has(k)) overlap += 1;
    }
    if (overlap > (hit.w1 - hit.w0) * 0.3) continue;
    for (let k = hit.w0; k < hit.w1; k += 1) occ.add(k);
    accepted.push(hit);
  }

  const sourceWordCounts = new Map<string, number>();
  const groupBestCand = new Map<string, CandidateDoc>();
  const sourceGroupKey = (c: CandidateDoc) =>
    c.category === "Internet" ? `net:${c.name.toLowerCase()}` : `pub:${c.sourceId}`;

  for (const hit of accepted) {
    const gk = sourceGroupKey(hit.cand);
    sourceWordCounts.set(gk, (sourceWordCounts.get(gk) ?? 0) + (hit.w1 - hit.w0));
    if (!groupBestCand.has(gk)) groupBestCand.set(gk, hit.cand);
  }

  const rankedKeys = [...sourceWordCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([k]) => k);
  const srcIndexMap = new Map(rankedKeys.map((k, idx) => [k, idx + 1]));

  const similaritySpans: NonNullable<RawMicroserviceCheckResponse["similarity_spans"]> = [];
  let totalMatchedWords = 0;
  const countedWords = new Set<string>();
  const groupWordCounts = new Map<string, number>();
  const groupSpanCounts = new Map<string, number>();

  for (const hit of accepted) {
    const sIdx = srcIndexMap.get(sourceGroupKey(hit.cand));
    if (!sIdx) continue;
    const blk = blocks[hit.blockIdx];
    const gKey = classifyMatchGroup(blk.words, hit.w0, hit.w1);
    const spanWords = hit.w1 - hit.w0;
    groupWordCounts.set(gKey, (groupWordCounts.get(gKey) ?? 0) + spanWords);
    groupSpanCounts.set(gKey, (groupSpanCounts.get(gKey) ?? 0) + 1);
    for (let w = hit.w0; w < hit.w1; w += 1) {
      const wk = `${hit.blockIdx}:${w}`;
      if (!countedWords.has(wk)) {
        countedWords.add(wk);
        totalMatchedWords += 1;
      }
    }
    similaritySpans.push({
      block_idx: hit.blockIdx,
      word_start: hit.w0,
      word_end: hit.w1,
      source_idx: sIdx,
      group_key: gKey,
    });
  }

  const overallSimPct =
    totalWords > 0 && totalMatchedWords > 0
      ? Math.min(99, Math.max(1, Math.round((totalMatchedWords / totalWords) * 100)))
      : 0;

  const topSources: MicroserviceTopSource[] = rankedKeys.map((gk, idx) => {
    const c = groupBestCand.get(gk)!;
    const mw = sourceWordCounts.get(gk) ?? 0;
    const pct = totalWords > 0 ? Math.max(1, Math.round((mw / totalWords) * 100)) : 0;
    return {
      id: idx + 1,
      name: c.name,
      category: c.category === "Internet" ? "Internet" : "Publication",
      pct: Math.min(overallSimPct || 100, pct),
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
        internetWords > 0 && totalWords > 0
          ? Math.min(overallSimPct, Math.max(1, Math.round((internetWords / totalWords) * 100)))
          : 0,
    },
    {
      label: "Publications",
      pct:
        pubWords > 0 && totalWords > 0
          ? Math.min(overallSimPct, Math.max(1, Math.round((pubWords / totalWords) * 100)))
          : 0,
    },
    {
      label: "Submitted works",
      pct: 0,
    },
  ];

  const matchGroups: MicroserviceMatchGroup[] = GROUP_META.map((gm) => {
    const gw = groupWordCounts.get(gm.key) ?? 0;
    return {
      code: gm.key,
      label: gm.title,
      count: groupSpanCounts.get(gm.key) ?? 0,
      matched_words: gw,
      pct:
        gw > 0 && totalWords > 0
          ? Math.min(overallSimPct, Math.max(1, Math.round((gw / totalWords) * 100)))
          : 0,
    };
  });

  // Stylometric AI detection across blocks
  const aiSpans: NonNullable<RawMicroserviceCheckResponse["ai_spans"]> = [];
  let aiQualifyingWords = 0;
  let aiOnlyWords = 0;
  let aiRevWords = 0;
  let weightedSum = 0;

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
      if (pendingWords >= 28) flushPending();
    }
  }
  flushPending();

  for (const grp of evalGroups) {
    const grpWordCount = grp.reduce((acc, b) => acc + b.words.length, 0);
    if (grpWordCount < 15) continue;
    aiQualifyingWords += grpWordCount;

    if (grp.length === 1) {
      const blk = grp[0];
      const { prob: paraProb } = scoreParagraphAi(blk.text);
      weightedSum += blk.words.length * paraProb;

      const sentRanges = splitSentenceWordRanges(blk.words);
      if (sentRanges.length >= 4) {
        const winSize = 2;
        const covered = new Set<number>();
        for (let si = 0; si <= sentRanges.length - winSize; si += 1) {
          const ws = sentRanges[si].ws;
          const we = sentRanges[si + winSize - 1].we;
          const { prob: wProb } = scoreParagraphAi(blk.words.slice(ws, we).join(" "));
          const eff = 0.7 * wProb + 0.3 * paraProb;
          if (eff >= 0.45) {
            const label = eff >= 0.6 ? "ai_only" : "ai_revised";
            const uncovered: number[] = [];
            for (let k = ws; k < we; k += 1) {
              if (!covered.has(k)) {
                covered.add(k);
                uncovered.push(k);
              }
            }
            if (uncovered.length > 0) {
              if (label === "ai_only") aiOnlyWords += uncovered.length;
              else aiRevWords += uncovered.length;
              aiSpans.push({
                block_idx: blk.block_idx,
                word_start: uncovered[0],
                word_end: uncovered[uncovered.length - 1] + 1,
                label,
                confidence: Math.round(eff * 10000) / 10000,
              });
            }
          }
        }
      } else if (paraProb >= 0.45) {
        const label = paraProb >= 0.6 ? "ai_only" : "ai_revised";
        if (label === "ai_only") aiOnlyWords += blk.words.length;
        else aiRevWords += blk.words.length;
        aiSpans.push({
          block_idx: blk.block_idx,
          word_start: 0,
          word_end: blk.words.length,
          label,
          confidence: paraProb,
        });
      }
    } else {
      const combined = grp.map((b) => b.text).join("\n");
      const { prob: grpProb } = scoreParagraphAi(combined);
      weightedSum += grpWordCount * grpProb;
      if (grpProb >= 0.45) {
        const label = grpProb >= 0.6 ? "ai_only" : "ai_revised";
        for (const blk of grp) {
          if (label === "ai_only") aiOnlyWords += blk.words.length;
          else aiRevWords += blk.words.length;
          aiSpans.push({
            block_idx: blk.block_idx,
            word_start: 0,
            word_end: blk.words.length,
            label,
            confidence: grpProb,
          });
        }
      }
    }
  }

  const aiOnlyPct =
    aiQualifyingWords > 0 ? Math.round((aiOnlyWords / aiQualifyingWords) * 100) : 0;
  const aiRevisedPct =
    aiQualifyingWords > 0 ? Math.round((aiRevWords / aiQualifyingWords) * 100) : 0;
  const detectedPct = Math.min(100, aiOnlyPct + aiRevisedPct);
  const rawScore = aiQualifyingWords > 0 ? weightedSum / aiQualifyingWords : 0;
  const nowStr = formatGmt7Now();
  const subDigits = Array.from(crypto.randomBytes(5))
    .map((b) => String(b % 10))
    .join("")
    .padEnd(10, "0")
    .slice(0, 10);

  return {
    submission_id: `trn:oid:::1:${subDigits}`,
    submission_date: nowStr,
    download_date: nowStr,
    overall_similarity_pct: overallSimPct,
    matched_words: totalMatchedWords,
    qualifying_words: totalWords,
    queried_providers: queriedProviders,
    candidate_sources_evaluated: candidates.length,
    top_sources: topSources,
    categories,
    match_groups: matchGroups,
    integrity_flags: detectHomoglyphFlags(plainText),
    ai_detection: {
      qualifying_words: aiQualifyingWords,
      below_threshold: false,
      low_score_masked: false,
      detected_pct: detectedPct,
      ai_only_pct: aiOnlyPct,
      ai_revised_pct: aiRevisedPct,
      raw_score: Math.round(rawScore * 10000) / 10000,
      flagged_spans: aiSpans.length,
    },
    body_blocks: blocks.slice(0, 120).map((b) => ({
      block_idx: b.block_idx,
      kind: b.kind,
      words: b.words,
    })),
    similarity_spans: similaritySpans,
    ai_spans: aiSpans,
  };
}

let cachedFontRegular: Uint8Array | null = null;
let cachedFontBold: Uint8Array | null = null;

function loadUnicodeReportFonts(): { regular: Uint8Array; bold: Uint8Array } {
  if (!cachedFontRegular || !cachedFontBold) {
    const dir = path.join(process.cwd(), "src", "modules", "plagiarism", "fonts");
    cachedFontRegular = fs.readFileSync(path.join(dir, "LexendDeca-Regular.ttf"));
    cachedFontBold = fs.readFileSync(path.join(dir, "LexendDeca-Bold.ttf"));
  }
  return { regular: cachedFontRegular, bold: cachedFontBold };
}

function sanitizePdfText(raw: string): string {
  // Replace control chars & unsupported symbols with spaces while preserving full Vietnamese Unicode
  return raw.replace(/[\r\t\u0000-\u0008\u000B-\u001F\u007F]/g, " ");
}

function wrapTextToWidth(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  fontSize: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = sanitizePdfText(text).split("\n");
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function renderFallbackTurnitinSimPdf(params: {
  type: "similarity" | "ai";
  snapshot: CloudReportPdfSnapshot;
}): Promise<Buffer> {
  const { type, snapshot } = params;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const { regular: regBytes, bold: boldBytes } = loadUnicodeReportFonts();
  const fontReg = await pdfDoc.embedFont(regBytes, { subset: true });
  const fontBold = await pdfDoc.embedFont(boldBytes, { subset: true });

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

  // Top Sapphire Brand Header Band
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

  // Transparent Disclaimer Banner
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
    "LƯU Ý MINH BẠCH: Đây là công cụ giả lập Turnitin & phân tích xác suất AI phục vụ tự rà soát học thuật,",
    { x: margin + 10, y: y - 14, size: 8.5, font: fontBold, color: rgb(0.55, 0.32, 0.02) }
  );
  page.drawText(
    "không phải kết quả chính thức của Turnitin hay bất kỳ đơn vị khảo thí bên thứ ba nào.",
    { x: margin + 10, y: y - 27, size: 8.5, font: fontReg, color: rgb(0.55, 0.32, 0.02) }
  );
  y -= 50;

  // Primary Metric & Metadata Card
  page.drawRectangle({
    x: margin,
    y: y - 106,
    width: contentW,
    height: 106,
    color: softBg,
    borderColor,
    borderWidth: 1,
  });

  const safeAiPct = snapshot.aiDetectedPct ?? 0;
  const primaryScore = isSim ? snapshot.overallSimilarityPct : safeAiPct;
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
      ? `${snapshot.matchedWords} / ${snapshot.totalWords} từ khớp nguồn mở`
      : `Thuần AI: ${snapshot.aiOnlyPct}% · AI biên tập: ${snapshot.aiRevisedPct}% · Người viết: ${Math.max(0, 100 - safeAiPct)}%`,
    { x: margin + 18, y: y - 89, size: 8.2, font: fontReg, color: slateColor }
  );

  const metaX = margin + 235;
  const metaRows = [
    `Mã bản quét: ${snapshot.submissionId}`,
    `Tác giả: ${sanitizePdfText(snapshot.author).slice(0, 44)}`,
    `Thời gian: ${snapshot.submissionDate}`,
    `Tổng số từ: ${snapshot.totalWords.toLocaleString("vi-VN")} từ`,
    `Cổng nguồn mở: ${snapshot.queriedProviders.length} hệ thống trực tuyến`,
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

  // Section 2: Top Open Sources OR AI Classification Breakdown
  if (isSim) {
    page.drawText("NGUỒN MỞ ĐỐI CHIẾU TRÙNG KHỚP HÀNG ĐẦU", {
      x: margin,
      y,
      size: 10.5,
      font: fontBold,
      color: inkColor,
    });
    y -= 16;

    if (snapshot.topSources.length === 0) {
      page.drawText("Không phát hiện nguồn mở trùng lặp đáng kể trong phạm vi đối chiếu.", {
        x: margin,
        y,
        size: 9,
        font: fontReg,
        color: rgb(0.02, 0.55, 0.38),
      });
      y -= 20;
    } else {
      for (const [idx, src] of snapshot.topSources.slice(0, 12).entries()) {
        ensureSpace(28);
        const label = sanitizePdfText(`#${idx + 1}. ${src.name} (${src.category})`).slice(0, 82);
        page.drawText(label, { x: margin, y, size: 8.8, font: fontBold, color: inkColor });
        page.drawText(`${Math.round(src.pct)}%`, {
          x: pageW - margin - 28,
          y,
          size: 9,
          font: fontBold,
          color: accentColor,
        });
        y -= 12;
        if (src.url) {
          page.drawText(sanitizePdfText(src.url).slice(0, 92), {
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
    const humanPct = Math.max(0, 100 - safeAiPct);
    const aiRows = [
      `• Văn phong thuần AI tạo sinh (AI-only): ${snapshot.aiOnlyPct}%`,
      `• Văn phong AI biên tập / viết lại (AI-revised): ${snapshot.aiRevisedPct}%`,
      `• Văn phong tự nhiên của người viết (Human): ${humanPct}%`,
      `• Tổng số cụm câu bị gắn cờ nghi vấn AI: ${snapshot.flaggedSpans} đoạn`,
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

  // Render annotated body text with highlight ribbons for flagged spans
  for (const seg of snapshot.annotatedSegments) {
    const trimmed = sanitizePdfText(seg.text);
    if (!trimmed) continue;
    const isHighlighted = isSim
      ? seg.highlight === "similarity" || seg.highlight === "both"
      : seg.highlight === "ai_only" || seg.highlight === "ai_revised" || seg.highlight === "both";
    const bgFill = isSim
      ? rgb(0.996, 0.88, 0.91)
      : seg.highlight === "ai_revised"
        ? rgb(0.996, 0.95, 0.8)
        : rgb(0.93, 0.91, 0.996);

    const wrapped = wrapTextToWidth(trimmed, fontReg, 9.2, contentW - 8);
    for (const line of wrapped) {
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
      page.drawText(line, {
        x: margin,
        y,
        size: 9.2,
        font: fontReg,
        color: inkColor,
      });
      y -= 14;
    }
  }

  // Page numbers footer
  const pages = pdfDoc.getPages();
  pages.forEach((p, i) => {
    p.drawText(
      `AssignMart Simulated Academic Report (${snapshot.submissionId}) · Trang ${i + 1}/${pages.length}`,
      {
        x: margin,
        y: 22,
        size: 7.5,
        font: fontReg,
        color: slateColor,
      }
    );
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
