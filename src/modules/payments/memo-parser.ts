function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Extracts a normalized uppercase payment code (e.g. "AMORD839201" or "AMWAL551029")
 * from messy Vietnamese bank transfer descriptions.
 * Keeps backward compatibility for legacy "UE" prefix when using default prefix.
 */
function matchPrefixPaymentCode(trimmedMemo: string, cleanPrefix: string): string | null {
  const escapedPrefix = escapeRegExp(cleanPrefix);

  // Pass 1: Exact contiguous code bounded by non-alphanumeric chars (e.g. ".amord839201 ")
  const strictPattern = new RegExp(
    `(?<![A-Z0-9])(${escapedPrefix}(?:ORD|WAL)[A-Z0-9]{4,16})(?![A-Z0-9])`,
    "i",
  );
  const strictMatch = trimmedMemo.match(strictPattern);
  if (strictMatch && strictMatch[1]) {
    return strictMatch[1].toUpperCase();
  }

  // Pass 2: Tolerate user-typed separator between prefix/kind/suffix (e.g. "AMORD-839201")
  const relaxedPattern = new RegExp(
    `(?<![A-Z0-9])${escapedPrefix}[-_\\s]?(ORD|WAL)[-_\\s]?([A-Z0-9]{4,16})(?![A-Z0-9])`,
    "i",
  );
  const relaxedMatch = trimmedMemo.match(relaxedPattern);
  if (relaxedMatch && relaxedMatch[1] && relaxedMatch[2]) {
    return `${cleanPrefix}${relaxedMatch[1].toUpperCase()}${relaxedMatch[2].toUpperCase()}`;
  }

  return null;
}

export function extractPaymentCode(
  rawMemo: string,
  prefix = "AM",
): string | null {
  if (typeof rawMemo !== "string") {
    return null;
  }

  const trimmedMemo = rawMemo.trim();
  if (!trimmedMemo) {
    return null;
  }

  const cleanPrefix = (prefix || "AM").trim().toUpperCase();
  if (!cleanPrefix) {
    return null;
  }

  const primary = matchPrefixPaymentCode(trimmedMemo, cleanPrefix);
  if (primary) {
    return primary;
  }

  // Backward compatibility for in-flight legacy UEORD / UEWAL transfers
  if (cleanPrefix === "AM") {
    return matchPrefixPaymentCode(trimmedMemo, "UE");
  }

  return null;
}
