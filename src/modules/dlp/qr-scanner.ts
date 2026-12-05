import jsQR from "jsqr";
import sharp from "sharp";
import type { QrScanResult } from "./types";

type JsQrFn = typeof jsQR;

function resolveJsQr(): JsQrFn {
  if (typeof jsQR === "function") {
    return jsQR;
  }
  const maybeDefault = (jsQR as unknown as { default?: JsQrFn }).default;
  if (typeof maybeDefault === "function") {
    return maybeDefault;
  }
  throw new Error("jsqr decoder function could not be resolved");
}

async function decodeBufferAtScale(
  imageBuffer: Buffer,
  maxDimension?: number
): Promise<QrScanResult> {
  const decodeQr = resolveJsQr();

  let pipeline = sharp(imageBuffer, { failOn: "error", limitInputPixels: 25_000_000 });
  if (maxDimension) {
    pipeline = pipeline.resize({
      width: maxDimension,
      height: maxDimension,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  const { data, info } = await pipeline
    .toColorspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (!info.width || !info.height || data.length < info.width * info.height * 4) {
    return { hasQr: false };
  }

  const clamped = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  const code = decodeQr(clamped, info.width, info.height, {
    inversionAttempts: "attemptBoth",
  });

  if (code && typeof code.data === "string" && code.data.length > 0) {
    return {
      hasQr: true,
      decodedPreview: code.data.slice(0, 64),
    };
  }

  return { hasQr: false };
}

/**
 * Layer 3 DLP: Detect embedded QR codes (Zalo QR, personal bank VietQR, external link QR)
 * inside uploaded chat images. Fails safely on corrupt/non-image buffers.
 */
export async function scanImageForQrCode(imageBuffer: Buffer): Promise<QrScanResult> {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    return { hasQr: false };
  }

  try {
    const primary = await decodeBufferAtScale(imageBuffer);
    if (primary.hasQr) {
      return primary;
    }

    // Fallback pass for very large high-resolution screenshots where downscaling improves QR finder detection
    const meta = await sharp(imageBuffer, {
      failOn: "error",
      limitInputPixels: 25_000_000,
    }).metadata();
    if ((meta.width ?? 0) > 1200 || (meta.height ?? 0) > 1200) {
      return await decodeBufferAtScale(imageBuffer, 1000);
    }

    return { hasQr: false };
  } catch {
    // Handle corrupt or unsupported image payloads safely without crashing the request
    return { hasQr: false };
  }
}
