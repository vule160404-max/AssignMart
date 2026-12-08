import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { analyzeDocumentAiV3, detectIntegrityFlagsV3 } from "./ai-detector-v3";
import { runDeepSourcesSearch } from "./deep-sources.service";
import { isVietnameseDocumentText } from "./language-utils";
import {
  classifySourceCategoryV3,
  extractDocumentUrlsAndDois,
  extractTurnitinGradeQueries,
  scoreDocumentSimilarityV3,
  type CandidateDocV3,
} from "./similarity-matcher-v3";
import {
  buildTurnitinExactPdfBytes,
  type PdfAiSpan,
  type PdfAssetLoader,
  type PdfSimilaritySpan,
  type RichDocBlock,
} from "./turnitin-pdf-builder";
import type {
  AnnotatedTextSegment,
  MicroserviceCategory,
  MicroserviceTopSource,
  RawMicroserviceCheckResponse,
} from "./turnitin-sim.service";

const OPEN_SOURCE_UA =
  "AssignMartAcademicIntegrity/3.0 (https://assignmart.forum; mailto:support@assignmart.forum)";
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

type CandidateDoc = CandidateDocV3;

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
    `https://${domain}/w/api.php?action=query&generator=search&gsrsearch=${encoded}&gsrlimit=${rows}&prop=extracts|info&inprop=url&explaintext=1&exchars=25000&format=json`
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

const REF_EXACT_HEADING_RE =
  /^(?:\d+(?:\.\d+)*\.?\s+)?(references|bibliography|works cited|tài liệu tham khảo|danh mục tài liệu tham khảo)\s*:?$/i;
const TOC_HEAD_RE = /^(table of contents|contents|mục lục|danh mục nội dung)\s*:?$/i;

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

  const blocks: RichDocBlock[] = [];
  let inToc = false;
  for (const text of rawParagraphs) {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    if (TOC_HEAD_RE.test(text)) {
      inToc = true;
      blocks.push({ block_idx: blocks.length, kind: "tochead", text, words, isBold: true });
    } else if (inToc && words.length <= 18 && /\s\d+$/.test(text)) {
      blocks.push({ block_idx: blocks.length, kind: "toc", text, words });
    } else {
      inToc = false;
      const isBullet = /^[-•*]\s+/.test(text);
      const isHeading =
        !isBullet &&
        words.length <= 12 &&
        !/[.!?]$/.test(text) &&
        (/^#{1,4}\s+/.test(text) ||
          /^(?:\d+(?:\.\d+)*\.?\s+[A-ZÀ-Ỹ]|table\s+\d+\b|figure\s+\d+\b)/i.test(text) ||
          REF_EXACT_HEADING_RE.test(text));
      blocks.push({
        block_idx: blocks.length,
        kind: isHeading ? "h" : "p",
        text,
        words,
        isBold: isHeading,
      });
    }
  }

  const refSet = new Set<number>();
  let inRefs = false;
  for (const blk of blocks) {
    if (blk.kind === "toc" || blk.kind === "tochead") continue;
    const clean = blk.text.trim();
    if (blk.kind === "h") {
      inRefs = REF_EXACT_HEADING_RE.test(clean);
      if (inRefs) refSet.add(blk.block_idx);
    } else if (blk.words.length <= 5 && REF_EXACT_HEADING_RE.test(clean)) {
      inRefs = true;
      refSet.add(blk.block_idx);
    } else if (inRefs) {
      refSet.add(blk.block_idx);
    }
  }

  const isVn = isVietnameseDocumentText(plainText);
  const planned = extractTurnitinGradeQueries({ blocks, refSet, maxTotalQueries: 10 });
  const queries = planned.map((q) => q.text);
  const citedUrls = extractDocumentUrlsAndDois(plainText, 4);

  const providers: Array<{ key: string; fn: (q: string) => Promise<CandidateDoc[]> }> = [
    { key: "crossref", fn: fetchCrossref },
    { key: "openalex", fn: fetchOpenAlex },
    { key: "doaj", fn: fetchDoaj },
    { key: "hal", fn: fetchHal },
    { key: "wikipedia-en", fn: (q) => fetchWikimedia(q, "en.wikipedia.org", "wikipedia-en", 3) },
    { key: "wikibooks-en", fn: (q) => fetchWikimedia(q, "en.wikibooks.org", "wikibooks-en", 2) },
    { key: "wikiversity-en", fn: (q) => fetchWikimedia(q, "en.wikiversity.org", "wikiversity-en", 1) },
    { key: "wikisource-en", fn: (q) => fetchWikimedia(q, "en.wikisource.org", "wikisource-en", 1) },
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
    providers.push({
      key: "wikisource-vi",
      fn: (q) => fetchWikimedia(q, "vi.wikisource.org", "wikisource-vi", 1),
    });
  }

  const queriedProviderSet = new Set<string>(providers.map((p) => p.key));
  const rawCandidates: CandidateDoc[] = [];

  if (queries.length > 0 || citedUrls.length > 0) {
    const tasks: Array<Promise<CandidateDoc[]>> = [];
    if (queries.length > 0) {
      for (const p of providers) tasks.push(p.fn(queries[0]));
      for (let qi = 1; qi < Math.min(queries.length, 6); qi += 1) {
        tasks.push(fetchCrossref(queries[qi]));
        tasks.push(fetchOpenAlex(queries[qi]));
        tasks.push(
          fetchWikimedia(
            queries[qi],
            isVn ? "vi.wikipedia.org" : "en.wikipedia.org",
            isVn ? "wikipedia-vi" : "wikipedia-en",
            2
          )
        );
      }
    }

    const [settled, deepRes] = await Promise.all([
      Promise.allSettled(tasks),
      runDeepSourcesSearch({ queries: queries.slice(0, 6), citedUrls, isVietnamese: isVn, maxQueries: 6 }),
    ]);

    for (const item of settled) {
      if (item.status === "fulfilled") rawCandidates.push(...item.value);
    }
    rawCandidates.push(...deepRes.candidates);
    for (const pk of deepRes.queriedProviders) queriedProviderSet.add(pk);
  }

  // Upgrade HAL / OpenAlex / Crossref categories cleanly via v3 taxonomy
  const normalizedCandidates = rawCandidates.map((c) => ({
    ...c,
    category: classifySourceCategoryV3({
      rawCategory: c.category,
      provider: c.provider,
      title: c.title,
      venue: c.name,
      url: c.url,
    }),
  }));

  const simRes = scoreDocumentSimilarityV3({
    blocks,
    refSet,
    candidates: normalizedCandidates,
    minMatchWords,
  });

  const aiRes = await analyzeDocumentAiV3({
    blocks,
    refSet,
    isVietnameseDoc: isVn,
    fullMode: true,
    neuralScorer: null,
  });

  const similaritySpans: NonNullable<RawMicroserviceCheckResponse["similarity_spans"]> =
    simRes.pdfSimSpans.map((sp) => ({
      block_idx: sp.blockIdx,
      word_start: sp.wordStart,
      word_end: sp.wordEnd,
      source_idx: sp.sourceIdx,
      group_key: sp.groupKey,
    }));

  const aiSpans: NonNullable<RawMicroserviceCheckResponse["ai_spans"]> = aiRes.pdfAiSpans.map(
    (sp) => ({
      block_idx: sp.blockIdx,
      word_start: sp.wordStart,
      word_end: sp.wordEnd,
      label: sp.label,
      confidence: aiRes.rawScore,
    })
  );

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
    overall_similarity_pct: simRes.overallSimilarityPct,
    matched_words: simRes.matchedWords,
    qualifying_words: simRes.analyzedBodyWords,
    queried_providers: [...queriedProviderSet],
    candidate_sources_evaluated: simRes.candidateSourcesEvaluated,
    top_sources: simRes.allSources,
    categories: simRes.categories,
    match_groups: simRes.matchGroups,
    integrity_flags: detectIntegrityFlagsV3(plainText),
    ai_detection: {
      qualifying_words: aiRes.qualifyingWords,
      below_threshold: aiRes.belowThreshold,
      low_score_masked: aiRes.lowScoreMasked,
      detected_pct: aiRes.detectedPct,
      ai_only_pct: aiRes.aiOnlyPct,
      ai_revised_pct: aiRes.aiRevisedPct,
      raw_score: aiRes.rawScore,
      flagged_spans: aiRes.flaggedSpans,
    },
    body_blocks: blocks.slice(0, 160).map((b) => ({
      block_idx: b.block_idx,
      kind: b.kind,
      words: b.words,
    })),
    similarity_spans: similaritySpans,
    ai_spans: aiSpans,
  };
}

const nodeFontCache = new Map<string, Uint8Array>();
const nodePngCache = new Map<string, Uint8Array | null>();

const NODE_PDF_ASSET_LOADER: PdfAssetLoader = {
  async loadFont(fileName: string): Promise<Uint8Array> {
    const cached = nodeFontCache.get(fileName);
    if (cached) return cached;
    const dir = path.join(process.cwd(), "src", "modules", "plagiarism", "fonts");
    const bytes = new Uint8Array(fs.readFileSync(path.join(dir, fileName)));
    nodeFontCache.set(fileName, bytes);
    return bytes;
  },
  async loadPng(fileName: string): Promise<Uint8Array | null> {
    if (nodePngCache.has(fileName)) return nodePngCache.get(fileName) ?? null;
    try {
      const dir = path.join(process.cwd(), "src", "modules", "plagiarism", "assets");
      const full = path.join(dir, fileName);
      if (!fs.existsSync(full)) {
        nodePngCache.set(fileName, null);
        return null;
      }
      const bytes = new Uint8Array(fs.readFileSync(full));
      nodePngCache.set(fileName, bytes);
      return bytes;
    } catch {
      nodePngCache.set(fileName, null);
      return null;
    }
  },
};

function rebuildBlocksAndSpansFromSegments(segments: AnnotatedTextSegment[]): {
  blocks: RichDocBlock[];
  simSpans: PdfSimilaritySpan[];
  aiSpans: PdfAiSpan[];
} {
  const blocks: RichDocBlock[] = [];
  const simSpans: PdfSimilaritySpan[] = [];
  const aiSpans: PdfAiSpan[] = [];

  let curWords: string[] = [];
  let curSim: Array<{ ws: number; we: number; sourceIdx: number }> = [];
  let curAi: Array<{ ws: number; we: number; label: "ai_only" | "ai_revised" }> = [];

  const flushBlock = () => {
    if (curWords.length === 0) return;
    const text = curWords.join(" ");
    const bIdx = blocks.length;
    const isHeading = curWords.length <= 12 && !/[.!?]$/.test(text) && !/^[-•*]\s/.test(text);
    blocks.push({
      block_idx: bIdx,
      kind: isHeading ? "h" : "p",
      text,
      words: [...curWords],
      isBold: isHeading,
    });
    for (const s of curSim) {
      simSpans.push({ blockIdx: bIdx, wordStart: s.ws, wordEnd: s.we, sourceIdx: s.sourceIdx });
    }
    for (const a of curAi) {
      aiSpans.push({ blockIdx: bIdx, wordStart: a.ws, wordEnd: a.we, label: a.label });
    }
    curWords = [];
    curSim = [];
    curAi = [];
  };

  for (const seg of segments) {
    const parts = seg.text.split(/\n+/);
    parts.forEach((part, pIdx) => {
      if (pIdx > 0) flushBlock();
      const ws = curWords.length;
      const words = part.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) return;
      curWords.push(...words);
      const we = curWords.length;
      if (seg.highlight === "similarity" || seg.highlight === "both") {
        curSim.push({ ws, we, sourceIdx: seg.sourceIdx ?? 1 });
      }
      if (
        seg.highlight === "ai_only" ||
        seg.highlight === "ai_revised" ||
        seg.highlight === "both"
      ) {
        curAi.push({
          ws,
          we,
          label: seg.highlight === "ai_revised" ? "ai_revised" : "ai_only",
        });
      }
    });
  }
  flushBlock();
  return { blocks, simSpans, aiSpans };
}

export async function renderFallbackTurnitinSimPdf(params: {
  type: "similarity" | "ai";
  snapshot: CloudReportPdfSnapshot;
}): Promise<Buffer> {
  const { type, snapshot } = params;
  const { blocks, simSpans, aiSpans } = rebuildBlocksAndSpansFromSegments(
    snapshot.annotatedSegments
  );

  const bytes = await buildTurnitinExactPdfBytes({
    type,
    fileName: snapshot.originalFilename,
    fileSizeBytes: Math.max(1024, snapshot.totalWords * 7),
    authorTitle: snapshot.author || "Student Submission",
    submissionId: snapshot.submissionId,
    submissionDate: snapshot.submissionDate,
    downloadDate: snapshot.downloadDate,
    tags: ["Essay", "Academic Writing", "English"],
    blocks,
    overallSimilarityPct: snapshot.overallSimilarityPct,
    sources: snapshot.topSources.map((s, idx) => ({
      index: s.id ?? idx + 1,
      name: s.name,
      category:
        s.category === "Publication"
          ? "Publication"
          : s.category === "Submitted works"
            ? "Submitted works"
            : "Internet",
      pct: s.pct,
      matchedWords: s.matched_words,
      url: s.url,
    })),
    categories: snapshot.categories,
    matchGroups: [],
    integrityFlags: [],
    similaritySpans: simSpans,
    aiDetectedPct: snapshot.aiDetectedPct,
    aiQualifyingWords: snapshot.totalWords,
    aiBelowThreshold: false,
    aiLowScoreMasked: false,
    aiSpans,
    assetLoader: NODE_PDF_ASSET_LOADER,
  });

  return Buffer.from(bytes);
}
