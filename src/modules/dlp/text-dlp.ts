import type { DlpRuleType, DlpScanResult } from "./types";

const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;

const HOMOGLYPH_MAP: Record<string, string> = {
  // Cyrillic lookalikes
  "а": "a", "А": "A",
  "в": "b", "В": "B",
  "е": "e", "Е": "E",
  "і": "i", "І": "I",
  "к": "k", "К": "K",
  "м": "m", "М": "M",
  "н": "h", "Н": "H",
  "о": "o", "О": "O",
  "р": "p", "Р": "P",
  "с": "c", "С": "C",
  "т": "t", "Т": "T",
  "у": "y", "У": "Y",
  "х": "x", "Х": "X",
  "з": "3", "З": "3",
  // Greek lookalikes
  "α": "a", "Α": "A",
  "ε": "e", "Ε": "E",
  "ι": "i", "Ι": "I",
  "κ": "k", "Κ": "K",
  "ν": "v", "Ν": "N",
  "ο": "o", "Ο": "O",
  "ρ": "p", "Ρ": "P",
  "τ": "t", "Τ": "T",
  "υ": "y", "Υ": "Y",
  "χ": "x", "Χ": "X",
};

function normalizeHomoglyphs(input: string): string {
  let out = "";
  for (const ch of input) {
    out += HOMOGLYPH_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * Exact lowercased Vietnamese (accented or plain ASCII) and English digit words.
 * Intentionally excludes accented non-digit Vietnamese homographs such as
 * "làm" (do), "từ" (from), "bà" (Mrs), "bày" (display), "tắm" (bath).
 */
const EXACT_DIGIT_WORDS: Record<string, string> = {
  // 0
  "không": "0",
  khong: "0",
  ko: "0",
  zero: "0",
  oh: "0",
  // 1
  "một": "1",
  mot: "1",
  "mốt": "1",
  one: "1",
  // 2
  hai: "2",
  two: "2",
  // 3
  ba: "3",
  three: "3",
  // 4
  "bốn": "4",
  bon: "4",
  "tư": "4",
  tu: "4",
  four: "4",
  // 5
  "năm": "5",
  nam: "5",
  "lăm": "5",
  lam: "5",
  five: "5",
  // 6
  "sáu": "6",
  sau: "6",
  six: "6",
  // 7
  "bảy": "7",
  bay: "7",
  "bẩy": "7",
  seven: "7",
  // 8
  "tám": "8",
  tam: "8",
  eight: "8",
  // 9
  "chín": "9",
  chin: "9",
  nine: "9",
};

const CONCAT_DIGIT_WORDS = Object.keys(EXACT_DIGIT_WORDS)
  .filter((word) => word.length >= 2)
  .sort((a, b) => b.length - a.length);

const YEAR_TOKEN_REGEX = /^(?:19|20)\d{2}$/;
const JOINABLE_SEPARATOR_REGEX = /^[\s.,\-_/|+()•·:*]+$/;

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function trySegmentConcatenatedDigits(token: string): { digits: string; parts: number; hasNumeric: boolean } | null {
  const lower = token.toLowerCase();
  let i = 0;
  let digits = "";
  let parts = 0;
  let hasNumeric = false;

  while (i < lower.length) {
    const ch = lower[i];
    if (ch >= "0" && ch <= "9") {
      digits += ch;
      parts += 1;
      hasNumeric = true;
      i += 1;
      continue;
    }

    if (ch === "o") {
      // Allow 'o' as 0 inside a mixed digit token if adjacent to a digit or digit-word
      digits += "0";
      parts += 1;
      i += 1;
      continue;
    }

    let matchedWord: string | null = null;
    for (const word of CONCAT_DIGIT_WORDS) {
      if (lower.startsWith(word, i)) {
        matchedWord = word;
        break;
      }
    }

    if (!matchedWord) {
      return null;
    }

    digits += EXACT_DIGIT_WORDS[matchedWord];
    parts += 1;
    i += matchedWord.length;
  }

  if (parts < 2) {
    return null;
  }

  // Avoid accidentally splitting short 2-word non-numeric tokens unless >= 3 parts or contains an actual digit
  if (!hasNumeric && parts < 3) {
    return null;
  }

  return { digits, parts, hasNumeric };
}

interface ParsedToken {
  raw: string;
  isSeparator: boolean;
  isJoinableSep: boolean;
  kind: "PURE_DIGIT" | "DIGIT_WORD" | "AMBIGUOUS_ZERO" | "OTHER";
  digitValue?: string;
  plusPrefix?: boolean;
  isYearWord?: boolean;
  isFourDigitYear?: boolean;
}

function classifyWordToken(raw: string): ParsedToken {
  const lower = raw.toLowerCase();

  // Pure digits (optionally with leading + for country code like +84)
  if (/^\+?\d+$/.test(lower)) {
    const plusPrefix = lower.startsWith("+");
    const digitValue = plusPrefix ? lower.slice(1) : lower;
    return {
      raw,
      isSeparator: false,
      isJoinableSep: false,
      kind: "PURE_DIGIT",
      digitValue,
      plusPrefix,
      isFourDigitYear: !plusPrefix && YEAR_TOKEN_REGEX.test(digitValue),
    };
  }

  // Mixed digits + 'o' (e.g., "o987", "09o1", "98o")
  if (/^\+?[0-9o]+$/.test(lower) && /\d/.test(lower)) {
    const plusPrefix = lower.startsWith("+");
    const digitValue = (plusPrefix ? lower.slice(1) : lower).replace(/o/g, "0");
    return {
      raw,
      isSeparator: false,
      isJoinableSep: false,
      kind: "PURE_DIGIT",
      digitValue,
      plusPrefix,
    };
  }

  // Standalone 'o' acting as 0 when placed in a digit sequence
  if (lower === "o") {
    return {
      raw,
      isSeparator: false,
      isJoinableSep: false,
      kind: "AMBIGUOUS_ZERO",
      digitValue: "0",
    };
  }

  // Exact digit word (Vietnamese accented/unaccented or English)
  if (Object.prototype.hasOwnProperty.call(EXACT_DIGIT_WORDS, lower)) {
    return {
      raw,
      isSeparator: false,
      isJoinableSep: false,
      kind: "DIGIT_WORD",
      digitValue: EXACT_DIGIT_WORDS[lower],
      isYearWord: lower === "năm" || lower === "nam",
    };
  }

  // Concatenated obfuscation (e.g., "09tambay", "khongchintam", "khong98")
  const segmented = trySegmentConcatenatedDigits(lower);
  if (segmented) {
    return {
      raw,
      isSeparator: false,
      isJoinableSep: false,
      kind: segmented.hasNumeric ? "PURE_DIGIT" : "DIGIT_WORD",
      digitValue: segmented.digits,
    };
  }

  return {
    raw,
    isSeparator: false,
    isJoinableSep: false,
    kind: "OTHER",
  };
}

/**
 * Layer 1 DLP: Normalize obfuscated text before pattern scanning.
 * - Strips zero-width and invisible formatting characters
 * - Applies NFKC normalization (converts fullwidth digits/symbols to ASCII)
 * - Converts Vietnamese/English digit words & 'o' into digits when appearing in digit sequences
 * - Collapses punctuation/space separators between digits in a sequence
 * - Returns diacritic-stripped lowercase text suitable for reliable pattern matching
 */
export function normalizeObfuscatedText(input: string): string {
  if (!input) {
    return "";
  }

  // Strip zero-width chars, normalize fullwidth/compatibility forms, and fold homoglyphs
  const cleaned = normalizeHomoglyphs(
    input.replace(ZERO_WIDTH_REGEX, "").normalize("NFKC")
  );

  // Tokenize into word/number chunks (including optional leading + before digits) and separator chunks
  const rawTokens = cleaned.match(/\+?[0-9a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+|[^0-9a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/g);
  if (!rawTokens) {
    return stripVietnameseDiacritics(cleaned).toLowerCase();
  }

  const tokens: ParsedToken[] = [];
  for (const chunk of rawTokens) {
    if (/^\+?[0-9a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+$/.test(chunk)) {
      const classified = classifyWordToken(chunk);
      if (classified.kind === "OTHER" && /\d/.test(chunk) && /[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/.test(chunk)) {
        // Split mixed alphanumeric tokens like "sdt0987654321" or "4321đ" so attached letters cannot hide digits
        const subChunks = chunk.match(/\+?\d+|[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/g) ?? [chunk];
        for (const sub of subChunks) {
          tokens.push(classifyWordToken(sub));
        }
      } else {
        tokens.push(classified);
      }
    } else {
      tokens.push({
        raw: chunk,
        isSeparator: true,
        isJoinableSep: JOINABLE_SEPARATOR_REGEX.test(chunk),
        kind: "OTHER",
      });
    }
  }

  // Identify maximal runs of digit-capable tokens separated by joinable separators
  const output: string[] = [];
  let idx = 0;

  while (idx < tokens.length) {
    const current = tokens[idx];
    if (current.isSeparator || current.kind === "OTHER") {
      output.push(current.raw);
      idx += 1;
      continue;
    }

    // Collect candidate run starting at idx
    const runIndices: number[] = [idx];
    let cursor = idx + 1;
    while (cursor + 1 < tokens.length) {
      const sep = tokens[cursor];
      const next = tokens[cursor + 1];
      if (sep.isSeparator && sep.isJoinableSep && !next.isSeparator && next.kind !== "OTHER") {
        runIndices.push(cursor + 1);
        cursor += 2;
      } else {
        break;
      }
    }

    const endTokenIdx = runIndices[runIndices.length - 1];

    // Special guard: "năm 2025" (exactly ["năm"|"nam", 4-digit year]) is a Vietnamese year phrase, not "52025"
    if (
      runIndices.length === 2 &&
      tokens[runIndices[0]].isYearWord &&
      tokens[runIndices[1]].isFourDigitYear
    ) {
      for (let k = idx; k <= endTokenIdx; k += 1) {
        output.push(tokens[k].raw);
      }
      idx = endTokenIdx + 1;
      continue;
    }

    // Decide whether this run qualifies as a digit sequence
    let pureDigitCount = 0;
    let digitWordCount = 0;
    let totalDigitChars = 0;

    for (const rIdx of runIndices) {
      const t = tokens[rIdx];
      if (t.kind === "PURE_DIGIT") {
        pureDigitCount += 1;
      } else if (t.kind === "DIGIT_WORD") {
        digitWordCount += 1;
      }
      totalDigitChars += (t.digitValue ?? "").length;
    }

    const isDigitSequence =
      (pureDigitCount >= 1 && runIndices.length >= 2) ||
      (pureDigitCount === 1 && (tokens[runIndices[0]].digitValue?.length ?? 0) >= 2 && runIndices.length === 1) ||
      (digitWordCount >= 2 && totalDigitChars >= 2);

    if (isDigitSequence) {
      // Check if an isolated leading "+" precedes the first token (e.g., "+ 84 98...")
      let prefix = tokens[runIndices[0]].plusPrefix ? "+" : "";
      if (!prefix && idx > 0 && tokens[idx - 1].raw.trimEnd().endsWith("+")) {
        // '+' is already in output right before this token
        prefix = "";
      }

      const collapsed = runIndices.map((rIdx) => tokens[rIdx].digitValue ?? "").join("");
      output.push(`${prefix}${collapsed}`);
    } else {
      // Leave single non-sequence words (like "không", "một", "o") intact
      for (let k = idx; k <= endTokenIdx; k += 1) {
        output.push(tokens[k].raw);
      }
    }

    idx = endTokenIdx + 1;
  }

  return stripVietnameseDiacritics(output.join("")).toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Mask legitimate academic & platform tokens before scanning for contact leaks
 * so valid strings produce zero false positives.
 */
function maskWhitelistedAcademicTokens(input: string): string {
  const cleaned = input.replace(ZERO_WIDTH_REGEX, "").normalize("NFKC");

  return (
    cleaned
      // Platform order codes: AM-261204-XXXX, AM-2612-084
      .replace(/\b[A-Z]{2,4}-\d{4,6}-[A-Z0-9]{2,8}\b/gi, " [SAFE_CODE] ")
      // Platform payment reference codes: AMORD839201, AMWAL551029
      .replace(/\b[A-Z]{2,4}(?:ORD|WAL)[A-Z0-9]{4,12}\b/gi, " [SAFE_PAY] ")
      // Platform user aliases: K-1024, M-018, #M-0042, #K-7391
      .replace(/(?:#|\b)[KM]-\d{2,6}\b/gi, " [SAFE_ALIAS] ")
      // VND amounts with thousands separators (must NOT start with 0 or follow digits/dots to prevent "098.765.4321đ" bypass)
      .replace(
        /(?<![\d.,-])[1-9]\d{0,2}(?:[.,]\d{3})+\s*(?:vnđ|vnd|đồng|dong|đ|d)(?=$|[\s,.;:!?()[\]{}"'/-])/gi,
        " [SAFE_VND] "
      )
      // Plain VND amounts without separators (must NOT start with 0 or follow digits/dots, max 9 digits)
      .replace(
        /(?<![\d.,-])[1-9]\d{2,8}\s*(?:vnđ|vnd|đồng|dong|đ)(?=$|[\s,.;:!?()[\]{}"'/-])/gi,
        " [SAFE_VND] "
      )
      // Shortened VND amounts: 500k, 1.5tr, 2 triệu, 850 nghìn
      .replace(
        /(?<![\d.,-])[1-9]\d*(?:[.,]\d{1,3})?\s*(?:k|tr|triệu|trieu|nghìn|nghin|ngàn|ngan)(?=$|[\s,.;:!?()[\]{}"'/-])/gi,
        " [SAFE_VND] "
      )
      // Academic GPA / score ratios: 3.85/4.0, 8.5/10, 95/100
      .replace(/\b\d{1,2}(?:[.,]\d{1,2})?\s*\/\s*(?:4(?:[.,]0)?|10(?:[.,]0)?|100)\b/gi, " [SAFE_GPA] ")
      // Academic years & ranges: 2024, 2025-2026, năm 2025-2026, năm học 2024-2025
      .replace(
        /\b(?:năm(?:\s+học)?\s+|nam(?:\s+hoc)?\s+)?(?:19|20)\d{2}(?:\s*[-–—/]\s*(?:19|20)\d{2})?\b/gi,
        " [SAFE_YEAR] "
      )
  );
}

const PHONE_PATTERNS: RegExp[] = [
  // Vietnamese mobile/landline with +84 or 84 prefix
  /(?<!\d)\+?84(?:3|5|7|8|9)\d{8}(?!\d)/g,
  /(?<!\d)\+?842\d{8,9}(?!\d)/g,
  // Vietnamese mobile 03x / 05x / 07x / 08x / 09x
  /(?<!\d)0(?:3|5|7|8|9)\d{8}(?!\d)/g,
  // Any 9-12 contiguous normalized digits (international / domestic phones)
  /(?<!\d)\d{9,12}(?!\d)/g,
];

const EMAIL_PATTERNS: RegExp[] = [
  // Standard or spaced/obfuscated email addresses (foo@bar.com, foo [at] bar [dot] com)
  /[a-z0-9._%+-]+\s*(?:@|\[at\]|\(at\)|a\s*cong)\s*[a-z0-9.-]+\s*(?:\.|\[dot\]|\(dot\)|cham)\s*[a-z]{2,}/gi,
  // Direct @email-provider or @domain pattern
  /(?:[a-z0-9._%+-]+\s*)?@\s*[a-z0-9-]+\.[a-z]{2,}/gi,
  // Major email providers even when mentioned without @ (e.g. "gui qua gmail", "minh outlook")
  /\b(?:gmail|outlook|yahoo|icloud|hotmail|protonmail|yandex)\b(?:\s*\.\s*(?:com|vn|net))?/gi,
];

const SOCIAL_HANDLE_PATTERNS: RegExp[] = [
  // Direct social platform keywords
  /\b(?:zalo|zl|tele|telegram|fb|facebook|messenger|viber|whatsapp|skype|discord)\b/gi,
  // Obfuscated spaced/punctuated brand names: z.a.l.o, t e l e, f.a.c.e.b.o.o.k
  /\bz[\s._-]+a[\s._-]+l[\s._-]+o\b/gi,
  /\bt[\s._-]+e[\s._-]+l[\s._-]+e(?:[\s._-]+g[\s._-]+r[\s._-]+a[\s._-]+m)?\b/gi,
  /\bf[\s._-]+a[\s._-]+c[\s._-]+e[\s._-]+b[\s._-]+o[\s._-]+o[\s._-]+k\b/gi,
  // Off-platform Vietnamese social intent phrases
  /\b(?:ib|inbox)\s+(?:ngoai|rieng)\b/gi,
  /\b(?:nhan|chat|trao\s+doi|lien\s+he|giao\s+dich)\s+(?:rieng|ngoai)\b/gi,
  /\b(?:ket\s+ban|kb\s+(?:zalo|zl|fb)|add\s+(?:ban|friend|zalo|fb|tele))\b/gi,
  // Standalone @handle (e.g., "@minh_tele", excluding emails which have a dot or preceding word char)
  /(?:^|\s)@[a-z][a-z0-9_]{2,31}\b(?!\.)/gi,
];

const BANK_OFFPLATFORM_PATTERNS: RegExp[] = [
  /\bstk\b/gi,
  /\bso\s+tai\s+khoan\b/gi,
  /\bchuyen\s+khoan\s+(?:rieng|ngoai|truc\s+tiep)\b/gi,
  /\bck\s+(?:rieng|ngoai|truc\s+tiep)\b/gi,
  /\bthanh\s+toan\s+(?:rieng|ngoai|truc\s+tiep)\b/gi,
  /\b(?:momo|zalopay|vietqr)\b/gi,
  /\bqr\s+(?:ca\s+nhan|ngan\s+hang|rieng|chuyen\s+khoan)\b/gi,
];

const EXTERNAL_LINK_PATTERNS: RegExp[] = [
  /\bhttps?:\/\/[^\s]+/gi,
  /\bwww\.[a-z0-9-]+(?:\.[a-z]{2,})+(?:\/[^\s]*)?/gi,
  /\b(?:t\.me|zalo\.me|fb\.com|fb\.me|m\.me|bit\.ly|tinyurl\.com|goo\.gl|wa\.me|discord\.gg|linktr\.ee|forms\.gle|drive\.google\.com|docs\.google\.com)(?:\/[^\s]*)?/gi,
  // General domains (not preceded by @ to avoid duplicating email domains)
  /(?<![@\w])[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|vn|net|org|io|me|info|xyz|app|dev|edu\.vn|com\.vn)(?:\/[^\s]*)?\b/gi,
];

function collectMatches(text: string, patterns: RegExp[]): string[] {
  const matches: string[] = [];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text)) !== null) {
      const snippet = m[0].trim();
      if (snippet && !matches.includes(snippet)) {
        matches.push(snippet);
      }
      if (m.index === pattern.lastIndex) {
        pattern.lastIndex += 1;
      }
    }
  }
  return matches;
}

/**
 * Layer 2 DLP: Scan chat message text for off-platform contact leaks & bypass attempts.
 */
export function scanChatMessageForLeaks(text: string): DlpScanResult {
  if (!text || !text.trim()) {
    return {
      allowed: true,
      violations: [],
      normalizedSample: "",
      matchedSnippets: [],
    };
  }

  // Mask legitimate academic/platform patterns before scanning
  const masked = maskWhitelistedAcademicTokens(text);

  // Full Layer-1 normalization (zero-width stripping, digit word conversion, digit collapsing)
  const normalizedForPhone = normalizeObfuscatedText(masked);

  // Diacritic-stripped, zero-width-stripped, homoglyph-folded lowercase (preserving punctuation for URLs/emails/handles)
  const normalizedForText = stripVietnameseDiacritics(
    normalizeHomoglyphs(masked.replace(ZERO_WIDTH_REGEX, "").normalize("NFKC"))
  )
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  const violations: DlpRuleType[] = [];
  const matchedSnippets: string[] = [];

  const addMatches = (rule: DlpRuleType, found: string[]) => {
    if (found.length > 0) {
      if (!violations.includes(rule)) {
        violations.push(rule);
      }
      for (const snippet of found) {
        if (!matchedSnippets.includes(snippet)) {
          matchedSnippets.push(snippet);
        }
      }
    }
  };

  addMatches("PHONE", collectMatches(normalizedForPhone, PHONE_PATTERNS));
  addMatches("EMAIL", collectMatches(normalizedForText, EMAIL_PATTERNS));
  addMatches("SOCIAL_HANDLE", collectMatches(normalizedForText, SOCIAL_HANDLE_PATTERNS));
  addMatches("BANK_OFFPLATFORM", collectMatches(normalizedForText, BANK_OFFPLATFORM_PATTERNS));
  addMatches("EXTERNAL_LINK", collectMatches(normalizedForText, EXTERNAL_LINK_PATTERNS));

  return {
    allowed: violations.length === 0,
    violations,
    normalizedSample: normalizedForPhone.slice(0, 240),
    matchedSnippets,
  };
}
