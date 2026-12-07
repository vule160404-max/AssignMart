import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const EMPTY_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export class StorageKeyError extends Error {
  public readonly statusCode = 400;

  constructor(message = "Đường dẫn tệp lưu trữ không hợp lệ.") {
    super(message);
    this.name = "StorageKeyError";
  }
}

export class StorageObjectNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "Tệp tài liệu không tồn tại trên hệ thống lưu trữ.") {
    super(message);
    this.name = "StorageObjectNotFoundError";
  }
}

export interface R2ResolvedConfig {
  accountId: string;
  bucket: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function getLocalStorageRoot(): string {
  return process.env.VERCEL === "1" ||
    process.env.VERCEL === "true" ||
    process.env.RENDER === "true" ||
    process.env.NETLIFY === "true"
    ? path.join(os.tmpdir(), "assignmart-storage")
    : path.resolve(process.cwd(), "storage");
}

/**
 * Resolves Cloudflare R2 credentials from environment variables.
 * Automatically bypassed during `NODE_ENV === "test"` unless `R2_FORCE_ENABLE_IN_TEST === "true"`,
 * so automated unit/E2E tests never mutate the live production R2 bucket.
 */
export function resolveR2Config(): R2ResolvedConfig | null {
  if (
    process.env.NODE_ENV === "test" &&
    process.env.R2_FORCE_ENABLE_IN_TEST !== "true"
  ) {
    return null;
  }

  const bucket = (process.env.R2_BUCKET_NAME || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const rawEndpoint = (process.env.R2_ENDPOINT || "").trim();

  const endpoint = rawEndpoint
    ? rawEndpoint.replace(/\/+$/, "")
    : accountId
      ? `https://${accountId}.r2.cloudflarestorage.com`
      : "";

  if (!bucket || !accessKeyId || !secretAccessKey || !endpoint) {
    return null;
  }

  return {
    accountId,
    bucket,
    endpoint,
    accessKeyId,
    secretAccessKey,
  };
}

export function isR2Configured(): boolean {
  return resolveR2Config() !== null;
}

export function normalizeStorageKey(rawKey: string): string {
  const cleaned = (rawKey || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();

  if (
    !cleaned ||
    cleaned.includes("\0") ||
    cleaned.split("/").some((seg) => seg === "" || seg === "." || seg === "..")
  ) {
    throw new StorageKeyError("Đường dẫn tệp lưu trữ không hợp lệ.");
  }

  return cleaned;
}

function resolveLocalFilePath(normalizedKey: string): string {
  const root = path.resolve(getLocalStorageRoot());
  const abs = path.resolve(root, normalizedKey);
  if (abs !== root && !abs.startsWith(`${root}${path.sep}`)) {
    throw new StorageKeyError("Đường dẫn tệp lưu trữ vượt ngoài phạm vi cho phép.");
  }
  return abs;
}

function encodeRfc3986Segment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function formatAmzDates(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  const dateStamp = iso.slice(0, 10).replace(/-/g, "");
  const amzDate = `${dateStamp}T${iso.slice(11, 19).replace(/:/g, "")}Z`;
  return { amzDate, dateStamp };
}

export interface SignedR2Request {
  url: string;
  headers: Record<string, string>;
}

/**
 * Signs an S3-compatible Cloudflare R2 request using AWS Signature Version 4
 * (`AWS4-HMAC-SHA256`, region `auto`, service `s3`, path-style bucket addressing).
 */
export function buildSignedR2Request(params: {
  config: R2ResolvedConfig;
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  key: string;
  body?: Buffer;
  contentType?: string;
  now?: Date;
}): SignedR2Request {
  const normalizedKey = normalizeStorageKey(params.key);
  const endpointUrl = new URL(params.config.endpoint);
  const host = endpointUrl.host;
  const encodedBucket = encodeRfc3986Segment(params.config.bucket);
  const encodedKey = normalizedKey
    .split("/")
    .map(encodeRfc3986Segment)
    .join("/");

  const basePath = endpointUrl.pathname.replace(/\/+$/, "");
  const canonicalUri = `${basePath}/${encodedBucket}/${encodedKey}`;
  const fullUrl = `${endpointUrl.origin}${canonicalUri}`;

  const payloadHash =
    params.body && params.body.length > 0
      ? sha256Hex(params.body)
      : EMPTY_SHA256;

  const { amzDate, dateStamp } = formatAmzDates(params.now ?? new Date());
  const region = "auto";
  const service = "s3";

  const canonicalHeadersMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.contentType && params.method === "PUT") {
    canonicalHeadersMap["content-type"] = params.contentType.trim();
  }

  const sortedHeaderKeys = Object.keys(canonicalHeadersMap).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${canonicalHeadersMap[k]}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    "", // canonicalQueryString
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${params.config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${params.config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
  if (params.contentType && params.method === "PUT") {
    headers["Content-Type"] = params.contentType.trim();
  }

  return { url: fullUrl, headers };
}

/**
 * Stores a binary file permanently in Cloudflare R2 (when configured) or local disk fallback.
 * Returns the canonical forward-slash storage key.
 */
export async function putStorageObject(
  rawKey: string,
  buffer: Buffer,
  contentType = "application/octet-stream"
): Promise<string> {
  const key = normalizeStorageKey(rawKey);
  const r2 = resolveR2Config();

  if (r2) {
    const signed = buildSignedR2Request({
      config: r2,
      method: "PUT",
      key,
      body: buffer,
      contentType,
    });
    const res = await fetch(signed.url, {
      method: "PUT",
      headers: signed.headers,
      body: new Uint8Array(buffer),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Không thể lưu tệp lên Cloudflare R2 (HTTP ${res.status}): ${errBody.slice(0, 240)}`
      );
    }
    return key;
  }

  const abs = resolveLocalFilePath(key);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, buffer);
  return key;
}

/**
 * Reads a binary file from Cloudflare R2 (when configured) with graceful local fallback for
 * legacy local files, throwing `StorageObjectNotFoundError` when absent everywhere.
 */
export async function getStorageObject(rawKey: string): Promise<Buffer> {
  const key = normalizeStorageKey(rawKey);
  const r2 = resolveR2Config();

  if (r2) {
    const signed = buildSignedR2Request({
      config: r2,
      method: "GET",
      key,
    });
    const res = await fetch(signed.url, {
      method: "GET",
      headers: signed.headers,
      cache: "no-store",
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (res.status !== 404) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Không thể đọc tệp từ Cloudflare R2 (HTTP ${res.status}): ${errBody.slice(0, 240)}`
      );
    }
    // Fall through to local disk check in case a pre-R2 local file exists
  }

  const abs = resolveLocalFilePath(key);
  try {
    return await fs.readFile(abs);
  } catch {
    throw new StorageObjectNotFoundError(
      "Tệp tài liệu không tồn tại trên hệ thống lưu trữ."
    );
  }
}

/**
 * Deletes a binary object from Cloudflare R2 (or local disk). Missing objects are ignored.
 */
export async function deleteStorageObject(rawKey: string): Promise<void> {
  const key = normalizeStorageKey(rawKey);
  const r2 = resolveR2Config();

  if (r2) {
    const signed = buildSignedR2Request({
      config: r2,
      method: "DELETE",
      key,
    });
    const res = await fetch(signed.url, {
      method: "DELETE",
      headers: signed.headers,
    });
    if (!res.ok && res.status !== 404) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Không thể xóa tệp trên Cloudflare R2 (HTTP ${res.status}): ${errBody.slice(0, 240)}`
      );
    }
    return;
  }

  const abs = resolveLocalFilePath(key);
  await fs.unlink(abs).catch(() => undefined);
}

/**
 * Live round-trip probe verifying PUT -> GET -> DELETE against the configured R2 bucket.
 */
export async function verifyR2Connectivity(): Promise<{
  ok: boolean;
  bucket: string;
  endpoint: string;
  error?: string;
}> {
  const r2 = resolveR2Config();
  if (!r2) {
    return {
      ok: false,
      bucket: "",
      endpoint: "",
      error: "Chưa cấu hình biến môi trường R2_BUCKET_NAME / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY.",
    };
  }
  const probeKey = `_health/probe-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.txt`;
  const expected = `assignmart-r2-ok-${Date.now()}`;
  try {
    await putStorageObject(probeKey, Buffer.from(expected, "utf8"), "text/plain");
    const roundTrip = (await getStorageObject(probeKey)).toString("utf8");
    await deleteStorageObject(probeKey);
    if (roundTrip !== expected) {
      return {
        ok: false,
        bucket: r2.bucket,
        endpoint: r2.endpoint,
        error: "Dữ liệu đọc lại từ R2 không khớp.",
      };
    }
    return { ok: true, bucket: r2.bucket, endpoint: r2.endpoint };
  } catch (err) {
    return {
      ok: false,
      bucket: r2.bucket,
      endpoint: r2.endpoint,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
