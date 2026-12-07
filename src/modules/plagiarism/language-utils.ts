const VN_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export const VIETNAMESE_FILE_AI_BLOCKED_MESSAGE =
  "Hệ thống không hỗ trợ kiểm tra AI đối với tệp nội dung tiếng Việt sau khi đăng nhập (chỉ kiểm tra AI cho tệp tiếng Anh; tệp tiếng Việt vẫn hỗ trợ quét Trùng lặp đạo văn, hoặc bạn có thể dùng ô Copy-Paste bên ngoài để kiểm tra nhanh AI tiếng Việt miễn phí).";

/**
 * Deterministically detects whether a document's prose is Vietnamese.
 * Returns true when at least 6 words (>=4% of words) or >=18 words carry Vietnamese diacritics.
 */
export function isVietnameseDocumentText(text: string): boolean {
  const cleaned = text.normalize("NFC").trim();
  if (!cleaned) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;

  let vnWordCount = 0;
  for (const w of words) {
    if (VN_DIACRITIC_RE.test(w)) {
      vnWordCount += 1;
    }
  }

  return (
    vnWordCount >= 18 ||
    (vnWordCount >= 6 && vnWordCount / words.length >= 0.04)
  );
}
