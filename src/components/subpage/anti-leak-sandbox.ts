export const MAX_INSPECT_CHARS = 600;
export const MAX_SANDBOX_STRIKES = 3;
export const AUTO_MUTE_MINUTES = 15;
export const MASKED_CONTACT_TOKEN = "[Đã ẩn thông tin liên hệ riêng]";

export type ShieldLayer = 1 | 2 | 3 | 4;

export type ShieldBlockCategory =
  | "empty_or_invalid"
  | "too_long"
  | "phone_digits"
  | "phone_words"
  | "external_contact"
  | "qr_image";

export interface MessageShieldResult {
  allowed: boolean;
  layer?: ShieldLayer;
  category?: ShieldBlockCategory;
  reason?: string;
  maskedPreview: string;
}

export type SimulatedAttachmentKind =
  | "qr_image"
  | "clean_docx"
  | "clean_pdf"
  | "clean_xlsx";

export interface AttachmentInspectInput {
  kind: SimulatedAttachmentKind;
  fileName: string;
}

export interface AttachmentShieldResult {
  allowed: boolean;
  layer: 4;
  fileName: string;
  statusLabel: string;
  message: string;
  cleanedHiddenAuthor: boolean;
}

export interface SandboxStrikeState {
  strikes: number;
  maxStrikes: number;
  isMuted: boolean;
  muteMinutes: number;
}

const INVISIBLE_CHARS_RE =
  /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;

const UNICODE_LETTER_RE = /\p{L}/u;
const UNICODE_WORD_CHAR_RE = /[\p{L}\p{N}]/u;
const UNICODE_WHITESPACE_RE = /\s/u;
const VIET_DIACRITIC_CHAR_RE =
  /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

/**
 * Từ số tiếng Việt chuẩn NFC có dấu thanh/mũ rõ nghĩa (tránh bắt nhầm "từ", "tự", "tầm", "tạm", "làm").
 */
const NFC_ACCENTED_WORD_TO_DIGIT: Readonly<Record<string, string>> = {
  không: "0",
  một: "1",
  mốt: "1",
  bốn: "4",
  tư: "4",
  năm: "5",
  lăm: "5",
  sáu: "6",
  bảy: "7",
  bẩy: "7",
  tám: "8",
  chín: "9",
};

/**
 * Từ số không dấu không trùng từ học thuật phổ biến (dùng kể cả khi câu có dấu).
 */
const UNAMBIGUOUS_PLAIN_WORD_TO_DIGIT: Readonly<Record<string, string>> = {
  khong: "0",
  ko: "0",
  k0: "0",
  mot: "1",
  moot: "1",
  hai: "2",
  ba: "3",
  bon: "4",
  nam: "5",
  bay: "7",
  chin: "9",
};

/**
 * Từ không dấu dễ trùng nghĩa tiếng Việt ("sau", "tu", "lam", "tam"):
 * chỉ nhận khi cả câu gõ không dấu và đứng sát chuỗi chữ số đơn.
 */
const AMBIGUOUS_PLAIN_WORD_TO_DIGIT: Readonly<Record<string, string>> = {
  tu: "4",
  lam: "5",
  sau: "6",
  tam: "8",
};

const ACADEMIC_UNIT_FOLLOWERS = new Set([
  "tu",
  "chu",
  "trang",
  "mau",
  "quan",
  "phut",
  "gio",
  "ngay",
  "thang",
  "quy",
  "d",
  "vnd",
  "nghin",
  "trieu",
]);

const HOMOGLYPH_CODEPOINT_MAP: Readonly<Record<number, string>> = {
  // Kirin thuong & hoa pho bien
  0x0430: "a",
  0x0410: "a",
  0x0432: "b",
  0x0412: "b",
  0x0435: "e",
  0x0415: "e",
  0x0451: "e",
  0x0401: "e",
  0x0456: "i",
  0x0406: "i",
  0x0457: "i",
  0x0407: "i",
  0x0458: "j",
  0x0408: "j",
  0x043a: "k",
  0x041a: "k",
  0x04cf: "l",
  0x04c0: "l",
  0x043c: "m",
  0x041c: "m",
  0x043d: "h",
  0x041d: "h",
  0x043e: "o",
  0x041e: "o",
  0x0440: "p",
  0x0420: "p",
  0x0441: "c",
  0x0421: "c",
  0x0442: "t",
  0x0422: "t",
  0x0443: "y",
  0x0423: "y",
  0x0445: "x",
  0x0425: "x",
  0x0455: "s",
  0x0405: "s",
  0x0501: "d",
  0x0500: "d",
  0x051b: "q",
  0x051a: "q",
  0x0475: "v",
  0x0474: "v",
  0x0461: "w",
  0x0460: "w",
  0x051d: "w",
  0x051c: "w",
  // IPA / Armenian dong hinh
  0x0261: "g",
  0xa7ac: "g",
  0x0566: "q",
  0x0536: "q",
  // Hy Lap thuong & hoa pho bien
  0x03b1: "a",
  0x0391: "a",
  0x03b2: "b",
  0x0392: "b",
  0x03b5: "e",
  0x0395: "e",
  0x03b6: "z",
  0x0396: "z",
  0x03b7: "h",
  0x0397: "h",
  0x03b9: "i",
  0x0399: "i",
  0x03ba: "k",
  0x039a: "k",
  0x03bc: "m",
  0x039c: "m",
  0x03bd: "v",
  0x039d: "n",
  0x03bf: "o",
  0x039f: "o",
  0x03c1: "p",
  0x03a1: "p",
  0x03c4: "t",
  0x03a4: "t",
  0x03c5: "u",
  0x03a5: "u",
  0x03c7: "x",
  0x03a7: "x",
};

function isCombiningMarkCodePoint(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f)
  );
}

function isUnicodeHorizontalSpace(cp: number): boolean {
  return (
    cp === 0x00a0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

/**
 * Ánh xạ code point ngụy trang (Fullwidth, chữ số mũ/chỉ số dưới/khoanh tròn/Toán học,
 * chữ đồng hình Kirin & Hy Lạp, khoảng trắng Unicode) về ký tự chuẩn cho luồng phân tích.
 */
function normalizeConfusableCodePoint(cp: number): string | null {
  if (cp >= 0xff01 && cp <= 0xff5e) {
    return String.fromCharCode(cp - 0xfee0);
  }
  if (isUnicodeHorizontalSpace(cp)) {
    return " ";
  }

  // Chữ số mũ (⁰¹²³⁴⁵⁶⁷⁸⁹)
  if (cp === 0x2070) return "0";
  if (cp === 0x00b9) return "1";
  if (cp === 0x00b2) return "2";
  if (cp === 0x00b3) return "3";
  if (cp >= 0x2074 && cp <= 0x2079) {
    return String.fromCharCode(48 + (cp - 0x2070));
  }

  // Chữ số chỉ số dưới (₀₁₂₃₄₅₆₇₈₉)
  if (cp >= 0x2080 && cp <= 0x2089) {
    return String.fromCharCode(48 + (cp - 0x2080));
  }

  // Chữ số khoanh tròn & đóng khung (U+24EA, U+2460..U+2468, U+24F5..U+24FF, U+2776..U+2793)
  if (
    cp === 0x24ea ||
    cp === 0x24ff ||
    cp === 0x1f100 ||
    cp === 0x1f10b ||
    cp === 0x1f10c
  ) {
    return "0";
  }
  if (cp >= 0x2460 && cp <= 0x2468) {
    return String.fromCharCode(49 + (cp - 0x2460));
  }
  if (cp >= 0x24f5 && cp <= 0x24fd) {
    return String.fromCharCode(49 + (cp - 0x24f5));
  }
  if (cp >= 0x2776 && cp <= 0x277e) {
    return String.fromCharCode(49 + (cp - 0x2776));
  }
  if (cp >= 0x2780 && cp <= 0x2788) {
    return String.fromCharCode(49 + (cp - 0x2780));
  }
  if (cp >= 0x278a && cp <= 0x2792) {
    return String.fromCharCode(49 + (cp - 0x278a));
  }
  if (cp >= 0x2474 && cp <= 0x247c) {
    return String.fromCharCode(49 + (cp - 0x2474));
  }
  if (cp >= 0x2488 && cp <= 0x2490) {
    return String.fromCharCode(49 + (cp - 0x2488));
  }
  if (
    cp === 0x2469 ||
    cp === 0x24fe ||
    cp === 0x277f ||
    cp === 0x2789 ||
    cp === 0x2793
  ) {
    return "10";
  }

  // Chữ số Toán học U+1D7CE..U+1D7FF
  if (cp >= 0x1d7ce && cp <= 0x1d7ff) {
    return String.fromCharCode(48 + ((cp - 0x1d7ce) % 10));
  }

  // Chữ cái Toán học U+1D400..U+1D7CB
  if (cp >= 0x1d400 && cp <= 0x1d7cb) {
    const nfkd = String.fromCodePoint(cp).normalize("NFKD");
    if (nfkd.length === 1) {
      const innerCp = nfkd.codePointAt(0)!;
      if (
        (innerCp >= 65 && innerCp <= 90) ||
        (innerCp >= 97 && innerCp <= 122)
      ) {
        return nfkd;
      }
      const greekMapped = HOMOGLYPH_CODEPOINT_MAP[innerCp];
      if (greekMapped !== undefined) {
        return greekMapped;
      }
    }
  }

  const directHomoglyph = HOMOGLYPH_CODEPOINT_MAP[cp];
  if (directHomoglyph !== undefined) {
    return directHomoglyph;
  }

  return null;
}

/**
 * Xóa các ký tự zero-width / variation selector / filler / Unicode Tags tàng hình dùng để lách bộ lọc.
 */
export function stripInvisibleChars(input: string): string {
  return input.replace(INVISIBLE_CHARS_RE, "");
}

/**
 * Đưa chữ số ngụy trang, ký tự fullwidth và chữ cái đồng hình về ASCII chuẩn theo từng code point
 * (xử lý chính xác surrogate pair 4-byte).
 */
export function normalizeFullwidthAscii(input: string): string {
  let out = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0)!;
    const mapped = normalizeConfusableCodePoint(cp);
    out += mapped !== null ? mapped : ch;
  }
  return out;
}

/**
 * Bỏ dấu tiếng Việt sau khi chuẩn hóa NFC để giữ nguyên ánh xạ độ dài 1-1 trên mọi nguyên âm và đ/Đ.
 */
export function stripVietnameseDiacritics(input: string): string {
  const nfc = input.normalize("NFC");
  return nfc
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

interface TextSpan {
  start: number;
  end: number;
}

interface NormalizedMapping {
  normLower: string;
  origStart: number[];
  origEnd: number[];
}

interface FoldedMapping {
  foldedLower: string;
  origStart: number[];
  origEnd: number[];
  normStart: number[];
  normEnd: number[];
}

function buildNormalizedMapping(cleanVisible: string): NormalizedMapping {
  let normLower = "";
  const origStart: number[] = [];
  const origEnd: number[] = [];

  for (let u16 = 0; u16 < cleanVisible.length; ) {
    const cp = cleanVisible.codePointAt(u16)!;
    const charLen = cp > 0xffff ? 2 : 1;
    const cStart = u16;
    const cEnd = u16 + charLen;

    if (isCombiningMarkCodePoint(cp)) {
      if (origEnd.length > 0) {
        origEnd[origEnd.length - 1] = cEnd;
      }
      u16 = cEnd;
      continue;
    }

    const confusable = normalizeConfusableCodePoint(cp);
    const rawSlice =
      confusable !== null ? confusable : cleanVisible.slice(cStart, cEnd);
    const lowered = rawSlice.toLowerCase();

    for (let k = 0; k < lowered.length; k++) {
      normLower += lowered[k];
      origStart.push(cStart);
      origEnd.push(cEnd);
    }

    u16 = cEnd;
  }

  return { normLower, origStart, origEnd };
}

function mapNormSpanToOrig(
  normMapping: NormalizedMapping,
  span: TextSpan
): TextSpan {
  if (normMapping.normLower.length === 0 || span.end <= span.start) {
    return span;
  }
  const s = Math.max(0, Math.min(normMapping.origStart.length - 1, span.start));
  const e = Math.max(s, Math.min(normMapping.origEnd.length - 1, span.end - 1));
  return {
    start: normMapping.origStart[s],
    end: normMapping.origEnd[e],
  };
}

function buildFoldedMapping(normMapping: NormalizedMapping): FoldedMapping {
  const { normLower } = normMapping;
  let foldedLower = "";
  const origStart: number[] = [];
  const origEnd: number[] = [];
  const normStart: number[] = [];
  const normEnd: number[] = [];

  for (let u16 = 0; u16 < normLower.length; ) {
    const cp = normLower.codePointAt(u16)!;
    const charLen = cp > 0xffff ? 2 : 1;
    const nStart = u16;
    const nEnd = u16 + charLen;
    const cStart = normMapping.origStart[nStart];
    const cEnd = normMapping.origEnd[nEnd - 1];

    if (isCombiningMarkCodePoint(cp)) {
      if (origEnd.length > 0) {
        origEnd[origEnd.length - 1] = cEnd;
        normEnd[normEnd.length - 1] = nEnd;
      }
      u16 = nEnd;
      continue;
    }

    const ch = normLower.slice(nStart, nEnd);
    let base: string;
    if (ch === "đ") {
      base = "d";
    } else if (cp < 128) {
      base = ch;
    } else {
      base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    if (base.length === 0) {
      if (origEnd.length > 0) {
        origEnd[origEnd.length - 1] = cEnd;
        normEnd[normEnd.length - 1] = nEnd;
      }
      u16 = nEnd;
      continue;
    }

    for (let k = 0; k < base.length; k++) {
      foldedLower += base[k];
      origStart.push(cStart);
      origEnd.push(cEnd);
      normStart.push(nStart);
      normEnd.push(nEnd);
    }

    u16 = nEnd;
  }

  return { foldedLower, origStart, origEnd, normStart, normEnd };
}

function mapFoldedSpanToOrig(mapping: FoldedMapping, span: TextSpan): TextSpan {
  if (mapping.foldedLower.length === 0 || span.end <= span.start) {
    return span;
  }
  const s = Math.max(0, Math.min(mapping.origStart.length - 1, span.start));
  const e = Math.max(s, Math.min(mapping.origEnd.length - 1, span.end - 1));
  return {
    start: mapping.origStart[s],
    end: mapping.origEnd[e],
  };
}

function mapFoldedSpanToNorm(mapping: FoldedMapping, span: TextSpan): TextSpan {
  if (mapping.foldedLower.length === 0 || span.end <= span.start) {
    return span;
  }
  const s = Math.max(0, Math.min(mapping.normStart.length - 1, span.start));
  const e = Math.max(s, Math.min(mapping.normEnd.length - 1, span.end - 1));
  return {
    start: mapping.normStart[s],
    end: mapping.normEnd[e],
  };
}

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if (c < 128) {
    return (
      (c >= 48 && c <= 57) ||
      (c >= 65 && c <= 90) ||
      (c >= 97 && c <= 122)
    );
  }
  return UNICODE_WORD_CHAR_RE.test(ch);
}

function isUnicodeLetter(ch: string | undefined): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if (c < 128) {
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  }
  return UNICODE_LETTER_RE.test(ch);
}

function isAsciiDigit(ch: string | undefined): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return c >= 48 && c <= 57;
}

function isPhoneSep(ch: string | undefined): boolean {
  if (!ch) return false;
  return (
    ch === " " ||
    ch === "\n" ||
    ch === "\r" ||
    ch === "\t" ||
    ch === "." ||
    ch === "-" ||
    ch === "_" ||
    ch === "/" ||
    ch === "(" ||
    ch === ")" ||
    UNICODE_WHITESPACE_RE.test(ch)
  );
}

/**
 * Nhận diện chữ số điện thoại tại vị trí pos, hỗ trợ thay chữ 'o'/'O' cho số '0'
 * khi đứng sát chữ số SĐT (ví dụ "o912.345.678", "09o2.345.678") mà không bắt nhầm từ tiếng Việt.
 */
function readPhoneDigitAt(text: string, pos: number): string | null {
  const ch = text[pos];
  if (!ch) return null;
  if (isAsciiDigit(ch)) return ch;
  if (ch === "o" || ch === "O") {
    const prev = pos > 0 ? text[pos - 1] : undefined;
    const next = text[pos + 1];
    if (isUnicodeLetter(prev) || isUnicodeLetter(next)) {
      return null;
    }
    if (isAsciiDigit(prev) || isAsciiDigit(next)) {
      return "0";
    }
  }
  return null;
}

function isMonthYearPrefix(text: string, pos: number): boolean {
  // Tránh bắt nhầm mốc tháng/năm học thuật kiểu "03/2020" hoặc "08/2025"
  return /^0[1-9]\/(?:19|20)\d{2}(?!\d)/.test(text.slice(pos, pos + 8));
}

/**
 * Lớp 1 (O(N) tuyến tính, không regex lồng nhau):
 * Quét toàn bộ số điện thoại Việt Nam (03, 05, 07, 08, 09, o9..., 09o...) và quốc tế (+84 / 84 / 0084)
 * kể cả khi chèn dấu chấm, gạch ngang, gạch chéo '/', khoảng trắng, ngoặc đơn.
 */
function findLayer1PhoneSpans(normMapping: NormalizedMapping): TextSpan[] {
  const text = normMapping.normLower;
  const n = text.length;
  const spans: TextSpan[] = [];

  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? text[i - 1] : undefined;
    if (isWordChar(prev)) {
      continue;
    }

    // Trường hợp A: +84, 0084 hoặc 84 mở đầu
    let intlCursor = -1;
    if (text[i] === "+" && text[i + 1] === "8" && text[i + 2] === "4") {
      intlCursor = i + 3;
    } else if (
      readPhoneDigitAt(text, i) === "0" &&
      readPhoneDigitAt(text, i + 1) === "0" &&
      text[i + 2] === "8" &&
      text[i + 3] === "4"
    ) {
      intlCursor = i + 4;
    } else if (text[i] === "8" && text[i + 1] === "4") {
      intlCursor = i + 2;
    }

    if (intlCursor !== -1) {
      let cursor = intlCursor;
      let sepCount = 0;
      while (cursor < n && isPhoneSep(text[cursor]) && sepCount < 4) {
        cursor++;
        sepCount++;
      }
      // Cho phép +84 (0)9... hoặc 0084 09...
      if (readPhoneDigitAt(text, cursor) === "0") {
        cursor++;
        sepCount = 0;
        while (cursor < n && isPhoneSep(text[cursor]) && sepCount < 4) {
          cursor++;
          sepCount++;
        }
      }
      const mobileHead = text[cursor];
      if (
        mobileHead === "3" ||
        mobileHead === "5" ||
        mobileHead === "7" ||
        mobileHead === "8" ||
        mobileHead === "9"
      ) {
        let digitsCollected = 1;
        let lastDigitEnd = cursor + 1;
        let p = cursor + 1;
        while (p < n && digitsCollected < 9) {
          let seps = 0;
          while (p < n && isPhoneSep(text[p]) && seps < 4) {
            p++;
            seps++;
          }
          const d = readPhoneDigitAt(text, p);
          if (d !== null) {
            digitsCollected++;
            lastDigitEnd = p + 1;
            p++;
          } else {
            break;
          }
        }
        if (
          digitsCollected === 9 &&
          readPhoneDigitAt(text, lastDigitEnd) === null
        ) {
          spans.push(
            mapNormSpanToOrig(normMapping, { start: i, end: lastDigitEnd })
          );
          i = lastDigitEnd - 1;
          continue;
        }
      }
    }

    // Trường hợp B: 03, 05, 07, 08, 09 hoặc o3..o9 / O3..O9 / 09o...
    if (readPhoneDigitAt(text, i) === "0" && !isMonthYearPrefix(text, i)) {
      let cursor = i + 1;
      let sepCount = 0;
      while (cursor < n && isPhoneSep(text[cursor]) && sepCount < 4) {
        cursor++;
        sepCount++;
      }
      const second = text[cursor];
      if (
        second === "3" ||
        second === "5" ||
        second === "7" ||
        second === "8" ||
        second === "9"
      ) {
        let digitsCollected = 2;
        let lastDigitEnd = cursor + 1;
        let p = cursor + 1;
        while (p < n && digitsCollected < 10) {
          let seps = 0;
          while (p < n && isPhoneSep(text[p]) && seps < 4) {
            p++;
            seps++;
          }
          const d = readPhoneDigitAt(text, p);
          if (d !== null) {
            digitsCollected++;
            lastDigitEnd = p + 1;
            p++;
          } else {
            break;
          }
        }
        if (
          digitsCollected === 10 &&
          readPhoneDigitAt(text, lastDigitEnd) === null
        ) {
          spans.push(
            mapNormSpanToOrig(normMapping, { start: i, end: lastDigitEnd })
          );
          i = lastDigitEnd - 1;
        }
      }
    }
  }

  return spans;
}

interface WordToken {
  folded: string;
  origLower: string;
  start: number;
  end: number;
}

/**
 * Tách riêng ranh giới chữ cái và chữ số (ví dụ "ko912345678" -> "ko" + "912345678",
 * đồng thời giữ nguyên "k0" khi không dính chuỗi số).
 */
function tokenizeWords(
  normLower: string,
  mapping: FoldedMapping
): WordToken[] {
  const tokens: WordToken[] = [];
  const re = /k0(?![0-9])|[a-z]+|\d+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(mapping.foldedLower)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const normSpan = mapFoldedSpanToNorm(mapping, { start, end });
    tokens.push({
      folded: match[0],
      origLower: normLower.slice(normSpan.start, normSpan.end),
      start,
      end,
    });
  }
  return tokens;
}

interface StreakItem {
  digits: string;
  isWord: boolean;
  start: number;
  end: number;
}

function isSpelledPhoneDigitSequence(
  digits: string,
  wordDigitCount: number
): boolean {
  if (wordDigitCount >= 1) {
    if (/^0[35789]\d{8}$/.test(digits)) return true;
    if (/^840?[35789]\d{8}$/.test(digits)) return true;
    if (/^00840?[35789]\d{8}$/.test(digits)) return true;
  }
  if (wordDigitCount >= 2 && /^02\d{8,9}$/.test(digits)) {
    return true;
  }
  if (wordDigitCount >= 7 && /^[35789]\d{8}$/.test(digits)) {
    return true;
  }
  return false;
}

function extractSpansFromStreak(items: readonly StreakItem[]): TextSpan[] {
  const found: TextSpan[] = [];
  let i = 0;
  while (i < items.length) {
    const firstChar = items[i].digits[0];
    if (
      firstChar !== "0" &&
      firstChar !== "8" &&
      firstChar !== "3" &&
      firstChar !== "5" &&
      firstChar !== "7" &&
      firstChar !== "9"
    ) {
      i++;
      continue;
    }

    let accDigits = "";
    let accWords = 0;
    let bestMatch: { endIdx: number; span: TextSpan } | null = null;
    const maxWindow = Math.min(items.length, i + 13);

    for (let j = i; j < maxWindow; j++) {
      accDigits += items[j].digits;
      if (items[j].isWord) accWords += 1;
      if (accDigits.length > 13) break;

      if (isSpelledPhoneDigitSequence(accDigits, accWords)) {
        bestMatch = {
          endIdx: j,
          span: { start: items[i].start, end: items[j].end },
        };
      }
    }

    if (bestMatch !== null) {
      found.push(bestMatch.span);
      i = bestMatch.endIdx + 1;
    } else {
      i++;
    }
  }
  return found;
}

function isSingleDigitLikeToken(tk: WordToken | undefined): boolean {
  if (!tk) return false;
  if (/^\d{1,3}$/.test(tk.folded)) return true;
  if (tk.origLower !== tk.folded) {
    return NFC_ACCENTED_WORD_TO_DIGIT[tk.origLower] !== undefined;
  }
  return (
    UNAMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded] !== undefined ||
    AMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded] !== undefined
  );
}

function isUnaccentedSpellNeighbor(tk: WordToken | undefined): boolean {
  if (!tk || tk.origLower !== tk.folded) return false;
  return (
    UNAMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded] !== undefined ||
    AMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded] !== undefined
  );
}

function resolveVietnameseNumberWord(
  tk: WordToken,
  prevTk: WordToken | undefined,
  nextTk: WordToken | undefined,
  hasMsgDiacritics: boolean
): string | undefined {
  // Nếu bản thân từ có dấu thanh/mũ tiếng Việt trên chuỗi NFC -> phải khớp chính xác từ số tiếng Việt
  // ("từ", "tự", "tầm", "tạm", "làm" bị loại ngay tại đây)
  if (tk.origLower !== tk.folded) {
    return NFC_ACCENTED_WORD_TO_DIGIT[tk.origLower];
  }

  const unambiguous = UNAMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded];
  if (unambiguous !== undefined) {
    return unambiguous;
  }

  // Từ "sau" không dấu trùng giới từ tiếng Việt "sau":
  // nếu câu có dấu thì chỉ nhận khi đứng cạnh từ đánh vần không dấu khác (ví dụ "nhắn ko chin tam bay sau...")
  if (tk.folded === "sau") {
    if (hasMsgDiacritics) {
      return isUnaccentedSpellNeighbor(prevTk) || isUnaccentedSpellNeighbor(nextTk)
        ? "6"
        : undefined;
    }
    return isSingleDigitLikeToken(prevTk) || isSingleDigitLikeToken(nextTk)
      ? "6"
      : undefined;
  }

  const ambiguous = AMBIGUOUS_PLAIN_WORD_TO_DIGIT[tk.folded];
  if (ambiguous !== undefined) {
    if (isSingleDigitLikeToken(prevTk) || isSingleDigitLikeToken(nextTk)) {
      return ambiguous;
    }
  }

  // Chữ 'o' đơn lẻ không dấu đứng ngay trước từ số ("o chín tám bảy...")
  if (tk.origLower === "o" && isSingleDigitLikeToken(nextTk)) {
    return "0";
  }

  return undefined;
}

/**
 * Lớp 2 (O(N)): Phát hiện số điện thoại đánh vần bằng chữ tiếng Việt hoặc trộn chữ & số
 * ("không 912 345 678", "không chín 12345678", "ko912345678"), gom trọn chuỗi 10-12 số để che sạch 100%,
 * đồng thời loại trừ triệt để câu học thuật ("tự làm tầm 1500 - 2000 từ", "Không làm năm 2015 - 2024").
 */
function findLayer2SpelledPhoneSpans(
  nfcLower: string,
  mapping: FoldedMapping
): TextSpan[] {
  const hasMsgDiacritics = VIET_DIACRITIC_CHAR_RE.test(nfcLower);
  const tokens = tokenizeWords(nfcLower, mapping);
  const allSpans: TextSpan[] = [];
  let streak: StreakItem[] = [];

  const flushStreak = () => {
    if (streak.length > 0) {
      const hits = extractSpansFromStreak(streak);
      for (const h of hits) {
        allSpans.push(mapFoldedSpanToOrig(mapping, h));
      }
      streak = [];
    }
  };

  for (let idx = 0; idx < tokens.length; idx++) {
    const tk = tokens[idx];
    const prevTk = idx > 0 ? tokens[idx - 1] : undefined;
    const nextTk = tokens[idx + 1];

    // Loại trừ cụm thời gian "năm 2015 - 2024", "năm 2020" bất kể phía trước có chữ "không" hay "năm"
    if (
      (tk.origLower === "năm" || (!hasMsgDiacritics && tk.folded === "nam")) &&
      nextTk !== undefined &&
      /^(?:19|20)\d{2}$/.test(nextTk.folded)
    ) {
      flushStreak();
      idx += 1;
      const afterYear = tokens[idx + 1];
      if (
        afterYear !== undefined &&
        /^(?:19|20)\d{2}$/.test(afterYear.folded) &&
        mapping.foldedLower.slice(nextTk.end, afterYear.start).includes("-")
      ) {
        idx += 1;
      }
      continue;
    }

    // Loại trừ khoảng số lượng / mốc năm học thuật kiểu "1500 - 2000 từ", "1990 - 2024"
    if (
      /^\d{4}$/.test(tk.folded) &&
      nextTk !== undefined &&
      /^\d{4}$/.test(nextTk.folded) &&
      mapping.foldedLower.slice(tk.end, nextTk.start).includes("-")
    ) {
      flushStreak();
      idx += 1;
      continue;
    }

    // Loại trừ số lượng đi liền đơn vị học thuật ("3500 từ", "240 mẫu", "15 phút")
    if (
      /^\d{1,6}$/.test(tk.folded) &&
      nextTk !== undefined &&
      ACADEMIC_UNIT_FOLLOWERS.has(nextTk.folded) &&
      mapping.foldedLower.slice(tk.end, nextTk.start).trim() === ""
    ) {
      flushStreak();
      continue;
    }

    const mappedWordDigit = resolveVietnameseNumberWord(
      tk,
      prevTk,
      nextTk,
      hasMsgDiacritics
    );
    if (mappedWordDigit !== undefined) {
      streak.push({
        digits: mappedWordDigit,
        isWord: true,
        start: tk.start,
        end: tk.end,
      });
    } else if (/^\d{1,9}$/.test(tk.folded)) {
      streak.push({
        digits: tk.folded,
        isWord: false,
        start: tk.start,
        end: tk.end,
      });
    } else {
      flushStreak();
    }
  }

  flushStreak();
  return allSpans;
}

const LAYER3_FOLDED_PATTERNS: readonly RegExp[] = [
  // Zalo, z.a.l.o, z a l o, zl, zalo.me/...
  /\bzalo\.me(?:\/[a-z0-9._-]*[a-z0-9_-])?\b/i,
  /\bz[\s._-]{0,3}a[\s._-]{0,3}l[\s._-]{0,3}o\b/i,
  /\bz[\s._-]{0,2}l\b/i,
  // Telegram viết đầy đủ hoặc viết rời đủ 8 chữ t-e-l-e-g-r-a-m, t.me/username
  /\btelegram\b/i,
  /\bt[\s._-]{1,3}e[\s._-]{1,3}l[\s._-]{1,3}e[\s._-]{1,3}g[\s._-]{1,3}r[\s._-]{1,3}a[\s._-]{1,3}m\b/i,
  /\bt\.me(?:\/[a-z0-9._-]*[a-z0-9_-])?\b/i,
  // Facebook, facebook.com/username, fb.com/username, messenger, m.me/username
  /\bfacebook(?:\.com)?(?:\/[a-z0-9._-]*[a-z0-9_-])?\b/i,
  /\bf[\s._-]{0,2}a[\s._-]{0,2}c[\s._-]{0,2}e[\s._-]{0,2}b[\s._-]{0,2}o[\s._-]{0,2}o[\s._-]{0,2}k\b/i,
  /\bfb(?:\.com)?(?:\/[a-z0-9._-]*[a-z0-9_-])?\b/i,
  /\bmessenger\b/i,
  /\bm\.me(?:\/[a-z0-9._-]*[a-z0-9_-])?\b/i,
  // WhatsApp, Viber, Instagram / ig, TikTok
  /\bwhatsapp\b/i,
  /\bviber\b/i,
  /\binstagram\b/i,
  /\big\b/i,
  /\btik\s{0,2}tok\b/i,
  // Tiếng lóng mạng xã hội Việt Nam: zép lào, da lô, phở bò, tóp tóp
  /\bzep\s{0,3}lao\b/i,
  /\bdalo\b/i,
  /\b(?:lien\s{1,2}he|lh|nhan(?:\s{1,2}tin)?|ib|inbox|ket\s{1,2}ban|kb|add|qua|vao|ben|nick|trang|kenh|acc|tim|goi|chuyen\s{1,2}qua|gui\s{1,2}qua)\s{1,2}(?:qua\s{1,2}|ben\s{1,2}|tren\s{1,2}|cho\s{1,2}|nick\s{1,2})?pho\s{1,2}bo(?:\s{1,2}cua\s{1,2}(?:minh|em|toi|anh|chi|to))?\b/i,
  /\bpho\s{1,2}bo\s{1,2}(?:cua\s{1,2}(?:minh|em|toi|anh|chi|to)|rieng|ca\s{1,2}nhan)\b/i,
  /\b(?:lien\s{1,2}he|lh|nhan(?:\s{1,2}tin)?|ib|inbox|ket\s{1,2}ban|kb|add|qua|vao|ben|nick|kenh|acc|tim|follow|fl)\s{1,2}(?:qua\s{1,2}|ben\s{1,2}|tren\s{1,2}|kenh\s{1,2})?top\s{1,2}top\b/i,
  /\btop\s{1,2}top\s{1,2}(?:cua\s{1,2}(?:minh|em|toi|anh|chi|to)|rieng|ca\s{1,2}nhan)\b/i,
  /\b(?:lien\s{1,2}he|lh|nhan(?:\s{1,2}tin)?|ib|inbox|ket\s{1,2}ban|kb|add|qua|vao|ben|nick|so|kenh|acc|hoac|hay)\s{1,2}(?:qua\s{1,2}|ben\s{1,2}|so\s{1,2}|nick\s{1,2})?(?:da\s{1,2}lo|dep\s{1,2}lao)\b/i,
  /\b(?:da\s{1,2}lo|dep\s{1,2}lao)\s{1,2}(?:cua\s{1,2}(?:minh|em|toi|anh|chi|to)|rieng|ca\s{1,2}nhan)\b/i,
  // Email chuẩn, email ngụy trang @ / (at) / [at] / {at} kết hợp . / [dot] / (dot) / {dot} / [cham]
  /(?<![a-z0-9._%+-])[a-z0-9._%+-]{1,64}\s{0,4}(?:@|(?:\(\s{0,2}|\[\s{0,2}|\{\s{0,2})at(?:\s{0,2}\)|\s{0,2}\]|\s{0,2}\}))\s{0,4}[a-z0-9-]{1,63}(?:\s{0,4}(?:\.|(?:\(\s{0,2}|\[\s{0,2}|\{\s{0,2})(?:dot|cham)(?:\s{0,2}\)|\s{0,2}\]|\s{0,2}\}))\s{0,4}[a-z0-9-]{1,63}){0,4}\s{0,4}(?:\.|(?:\(\s{0,2}|\[\s{0,2}|\{\s{0,2})(?:dot|cham)(?:\s{0,2}\)|\s{0,2}\]|\s{0,2}\}))\s{0,4}[a-z]{2,18}\b/i,
  // Email đọc bằng lời ("gửi qua meo sinhvien a còng gờ meo chấm com", "sinhvien [at] gmail dot com")
  /\b(?:(?:gui\s{1,3})?(?:qua\s{1,3})?(?:meo|mail|email)\s{1,3})?[a-z0-9._-]{1,48}\s{1,3}(?:a\s{0,2}cong|acong|@|\[\s{0,2}at\s{0,2}\]|\(\s{0,2}at\s{0,2}\))\s{1,3}(?:go\s{1,2}meo|g\s{1,2}meo|g\s{1,2}mail|gmail|yahoo|hotmail|outlook|icloud|[a-z0-9-]{2,32})(?:\s{1,3}(?:cham|dot)\s{1,3}(?:com|vn|net|org|edu)){1,3}\b/i,
  /\b(?:(?:gui\s{1,3})?(?:qua\s{1,3})?(?:meo|mail|email)\s{1,3})?[a-z0-9._-]{1,48}\s{1,3}(?:a\s{0,2}cong|acong)\s{1,3}(?:go\s{1,2}meo|g\s{1,2}meo|g\s{1,2}mail|gmail|yahoo|hotmail|outlook|icloud)\b/i,
  /(?<![a-z0-9])@[a-z0-9_]{3,32}\b/i,
  // Đường dẫn web ngoài sàn (nuốt trọn cả đường dẫn con đi kèm)
  /\bhttps?:\/\/[^\s]{3,160}/i,
  /\bwww\.[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,4}\.[a-z]{2,18}(?:\/[^\s]*)?/i,
  /\b(?:linktr\.ee|bit\.ly|docs\.google\.com|drive\.google\.com)(?:\/[a-z0-9._/?=&%-]*[a-z0-9_/-])?\b/i,
];

/**
 * Mẫu kiểm tra trực tiếp trên chuỗi có dấu NFC (tránh biến "Thực tế lẽ ra" thành "te le", "đã lo" thành "da lo").
 */
const LAYER3_NFC_PATTERNS: readonly RegExp[] = [
  /\btele(?:gram)?\b/i,
  /\bt[\s._-]{1,3}e[\s._-]{1,3}l[\s._-]{1,3}e\b/i,
  /\b(?:da|dạ|gia|zép|dép)\s{0,2}(?:lô|lào)\b/i,
  /\btóp\s{0,2}tóp\b/i,
];

function collectRegexSpans(text: string, pattern: RegExp): TextSpan[] {
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : `${pattern.flags}g`;
  const globalRe = new RegExp(pattern.source, flags);
  const out: TextSpan[] = [];
  let match: RegExpExecArray | null;
  while ((match = globalRe.exec(text)) !== null) {
    if (match[0].length === 0) {
      globalRe.lastIndex += 1;
      continue;
    }
    out.push({
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return out;
}

function findLayer3ExternalSpans(
  normMapping: NormalizedMapping,
  mapping: FoldedMapping
): TextSpan[] {
  const spans: TextSpan[] = [];

  for (const pattern of LAYER3_FOLDED_PATTERNS) {
    const foldedHits = collectRegexSpans(mapping.foldedLower, pattern);
    for (const hit of foldedHits) {
      spans.push(mapFoldedSpanToOrig(mapping, hit));
    }
  }

  for (const pattern of LAYER3_NFC_PATTERNS) {
    const nfcHits = collectRegexSpans(normMapping.normLower, pattern);
    for (const hit of nfcHits) {
      spans.push(mapNormSpanToOrig(normMapping, hit));
    }
  }

  return spans;
}

function mergeSpans(spans: readonly TextSpan[]): TextSpan[] {
  if (spans.length <= 1) return [...spans];
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: TextSpan[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const last = merged[merged.length - 1];
    if (cur.start <= last.end) {
      last.end = Math.max(last.end, cur.end);
    } else {
      merged.push({ start: cur.start, end: cur.end });
    }
  }
  return merged;
}

function buildMaskedPreview(
  cleanVisible: string,
  spans: readonly TextSpan[]
): string {
  const merged = mergeSpans(spans);
  if (merged.length === 0) return cleanVisible;

  let out = "";
  let cursor = 0;
  for (const span of merged) {
    const safeStart = Math.max(cursor, Math.min(cleanVisible.length, span.start));
    const safeEnd = Math.max(safeStart, Math.min(cleanVisible.length, span.end));
    out += cleanVisible.slice(cursor, safeStart) + MASKED_CONTACT_TOKEN;
    cursor = safeEnd;
  }
  out += cleanVisible.slice(cursor);
  return out;
}

/**
 * Kiểm tra tin nhắn trao đổi trực tiếp qua 3 lớp lọc văn bản tuyến tính O(N).
 * Đảm bảo 0 bắt nhầm các câu trao đổi bài tập, số mẫu thống kê, hệ số p, ngày giờ, chương mục.
 */
export function inspectMessageShield(rawText: string): MessageShieldResult {
  if (typeof rawText !== "string") {
    return {
      allowed: false,
      layer: 1,
      category: "empty_or_invalid",
      reason: "Nội dung tin nhắn không hợp lệ.",
      maskedPreview: "",
    };
  }

  const strippedRaw = stripInvisibleChars(rawText).trim();
  if (strippedRaw.length === 0) {
    return {
      allowed: false,
      layer: 1,
      category: "empty_or_invalid",
      reason: "Vui lòng nhập nội dung trao đổi trước khi bấm gửi.",
      maskedPreview: "",
    };
  }

  // Chốt chặn O(1) cho chuỗi quá lớn (ví dụ 50.000 ký tự) trước khi chuẩn hóa NFC
  if (strippedRaw.length > MAX_INSPECT_CHARS * 2) {
    const previewHead = strippedRaw.slice(0, 240).normalize("NFC").slice(0, 120);
    return {
      allowed: false,
      layer: 1,
      category: "too_long",
      reason: `Mỗi tin nhắn thử nghiệm tối đa ${MAX_INSPECT_CHARS} ký tự để đảm bảo tốc độ xử lý tức thì.`,
      maskedPreview: `${previewHead}...`,
    };
  }

  const nfcText = strippedRaw.normalize("NFC");
  if (nfcText.length > MAX_INSPECT_CHARS) {
    const safeHead = Array.from(nfcText).slice(0, 120).join("");
    return {
      allowed: false,
      layer: 1,
      category: "too_long",
      reason: `Mỗi tin nhắn thử nghiệm tối đa ${MAX_INSPECT_CHARS} ký tự để đảm bảo tốc độ xử lý tức thì.`,
      maskedPreview: `${safeHead}...`,
    };
  }

  const cleanVisible = nfcText;
  const normMapping = buildNormalizedMapping(cleanVisible);
  const mapping = buildFoldedMapping(normMapping);

  const layer1Spans = findLayer1PhoneSpans(normMapping);
  const layer2Spans = findLayer2SpelledPhoneSpans(
    normMapping.normLower,
    mapping
  );
  const layer3Spans = findLayer3ExternalSpans(normMapping, mapping);

  const allBlockedSpans = [...layer1Spans, ...layer2Spans, ...layer3Spans];

  // Lớp 1: Số điện thoại chữ số
  if (layer1Spans.length > 0) {
    return {
      allowed: false,
      layer: 1,
      category: "phone_digits",
      reason:
        "Đã chặn số điện thoại cá nhân. Giao dịch ngoài sàn không được bảo vệ tiền cọc hai đầu.",
      maskedPreview: buildMaskedPreview(cleanVisible, allBlockedSpans),
    };
  }

  // Lớp 2: Số điện thoại đánh vần bằng chữ tiếng Việt
  if (layer2Spans.length > 0) {
    return {
      allowed: false,
      layer: 2,
      category: "phone_words",
      reason:
        "Đã phát hiện số điện thoại viết bằng chữ. Vui lòng trao đổi trực tiếp ngay tại phòng làm việc ẩn danh của sàn.",
      maskedPreview: buildMaskedPreview(cleanVisible, allBlockedSpans),
    };
  }

  // Lớp 3: Nền tảng ngoài sàn, email, liên kết ngoài
  if (layer3Spans.length > 0) {
    return {
      allowed: false,
      layer: 3,
      category: "external_contact",
      reason:
        "Đã chặn tên ứng dụng nhắn tin, email hoặc đường dẫn riêng. Mọi trao đổi và gửi bài đều thực hiện an toàn ngay trên sàn.",
      maskedPreview: buildMaskedPreview(cleanVisible, allBlockedSpans),
    };
  }

  return {
    allowed: true,
    maskedPreview: cleanVisible,
  };
}

/**
 * Lớp 4: Mô phỏng kiểm tra tệp đính kèm & quét ảnh chứa mã QR liên hệ.
 */
export function inspectAttachmentShield(
  input: AttachmentInspectInput
): AttachmentShieldResult {
  const safeName = stripInvisibleChars(input.fileName || "tep_dinh_kem").slice(
    0,
    120
  );

  if (input.kind === "qr_image") {
    return {
      allowed: false,
      layer: 4,
      fileName: safeName,
      statusLabel: "Đã chặn ảnh chứa mã QR riêng",
      message:
        "Phát hiện mã QR dẫn sang kênh liên hệ cá nhân trong ảnh. Vui lòng gửi ảnh chụp đề bài hoặc bảng số liệu không kèm mã liên hệ riêng.",
      cleanedHiddenAuthor: false,
    };
  }

  return {
    allowed: true,
    layer: 4,
    fileName: safeName,
    statusLabel: "Đã xóa sạch tên người soạn ẩn",
    message:
      "Hệ thống đã tự động xóa trắng tên tác giả, tên máy tính và tên trường học lưu ẩn trong thuộc tính tệp trước khi chuyển vào khung xem trước.",
    cleanedHiddenAuthor: true,
  };
}

export function computeNextStrikeState(
  currentStrikes: number,
  wasBlocked: boolean
): SandboxStrikeState {
  const base = Math.max(0, Math.min(MAX_SANDBOX_STRIKES, Math.floor(currentStrikes)));
  const next = wasBlocked ? Math.min(MAX_SANDBOX_STRIKES, base + 1) : base;
  return {
    strikes: next,
    maxStrikes: MAX_SANDBOX_STRIKES,
    isMuted: next >= MAX_SANDBOX_STRIKES,
    muteMinutes: AUTO_MUTE_MINUTES,
  };
}
