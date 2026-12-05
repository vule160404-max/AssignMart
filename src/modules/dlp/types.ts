export type DlpRuleType =
  | "PHONE"
  | "EMAIL"
  | "SOCIAL_HANDLE"
  | "EXTERNAL_LINK"
  | "BANK_OFFPLATFORM"
  | "QR_IMAGE";

export interface DlpScanResult {
  allowed: boolean;
  violations: DlpRuleType[];
  normalizedSample: string;
  matchedSnippets: string[];
}

export interface QrScanResult {
  hasQr: boolean;
  decodedPreview?: string;
}

export interface SanitizedDocumentResult {
  cleanBuffer: Buffer;
  sanitizedFilename: string;
  metadataStripped: boolean;
}

export class DocumentSanitizationError extends Error {
  public readonly code: string;

  constructor(message: string, code = "DOCUMENT_SANITIZATION_FAILED", cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "DocumentSanitizationError";
    this.code = code;
  }
}
