import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildSignedR2Request,
  deleteStorageObject,
  getStorageObject,
  normalizeStorageKey,
  putStorageObject,
  StorageKeyError,
  StorageObjectNotFoundError,
} from "@/modules/storage/r2-storage.service";

describe("Cloudflare R2 Storage Service (SigV4 + Local Fallback)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    vi.restoreAllMocks();
    for (const key of [
      "R2_ACCOUNT_ID",
      "R2_BUCKET_NAME",
      "R2_ENDPOINT",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_FORCE_ENABLE_IN_TEST",
    ]) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  it("normalizes valid forward-slash keys and blocks path traversal", () => {
    expect(normalizeStorageKey("/orders\\UE-001\\file.pdf")).toBe(
      "orders/UE-001/file.pdf"
    );
    expect(() => normalizeStorageKey("../etc/passwd")).toThrow(StorageKeyError);
    expect(() => normalizeStorageKey("orders/../secret.txt")).toThrow(
      StorageKeyError
    );
    expect(() => normalizeStorageKey("")).toThrow(StorageKeyError);
  });

  it("produces deterministic AWS SigV4 headers for Cloudflare R2 path-style endpoints", () => {
    const signed = buildSignedR2Request({
      config: {
        accountId: "acc123",
        bucket: "assignmart-files",
        endpoint: "https://acc123.r2.cloudflarestorage.com",
        accessKeyId: "AKIA_TEST_KEY",
        secretAccessKey: "SECRET_TEST_VALUE",
      },
      method: "PUT",
      key: "orders/UE-2026/bai lam (1).pdf",
      body: Buffer.from("hello-r2", "utf8"),
      contentType: "application/pdf",
      now: new Date("2026-12-06T09:00:00.000Z"),
    });

    expect(signed.url).toBe(
      "https://acc123.r2.cloudflarestorage.com/assignmart-files/orders/UE-2026/bai%20lam%20%281%29.pdf"
    );
    expect(signed.headers["x-amz-date"]).toBe("20261206T090000Z");
    expect(signed.headers["Content-Type"]).toBe("application/pdf");
    expect(signed.headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIA_TEST_KEY\/20261206\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/
    );
  });

  it("executes PUT, GET, DELETE against R2 via fetch when R2 env vars are enabled", async () => {
    process.env.R2_FORCE_ENABLE_IN_TEST = "true";
    process.env.R2_ACCOUNT_ID = "acc123";
    process.env.R2_BUCKET_NAME = "assignmart-files";
    process.env.R2_ENDPOINT = "https://acc123.r2.cloudflarestorage.com";
    process.env.R2_ACCESS_KEY_ID = "AKIA_TEST_KEY";
    process.env.R2_SECRET_ACCESS_KEY = "SECRET_TEST_VALUE";

    const store = new Map<string, Uint8Array>();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = (init?.method || "GET").toUpperCase();
        if (method === "PUT") {
          store.set(url, init?.body as Uint8Array);
          return new Response(null, { status: 200 });
        }
        if (method === "GET") {
          const hit = store.get(url);
          if (!hit) return new Response("Not Found", { status: 404 });
          return new Response(new Uint8Array(hit), { status: 200 });
        }
        if (method === "DELETE") {
          store.delete(url);
          return new Response(null, { status: 204 });
        }
        return new Response("Method Not Allowed", { status: 405 });
      });

    const key = await putStorageObject(
      "kyc/M-101/front.png",
      Buffer.from("png-bytes", "utf8"),
      "image/png"
    );
    expect(key).toBe("kyc/M-101/front.png");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const readBack = await getStorageObject(key);
    expect(readBack.toString("utf8")).toBe("png-bytes");

    await deleteStorageObject(key);
    await expect(getStorageObject(key)).rejects.toThrow(
      StorageObjectNotFoundError
    );
  });

  it("falls back transparently to local filesystem during test runs", async () => {
    const key = `orders/TEST-LOCAL/r2-fallback-${Date.now()}.txt`;
    const payload = Buffer.from("local-fallback-payload", "utf8");
    await putStorageObject(key, payload, "text/plain");
    const out = await getStorageObject(key);
    expect(out.toString("utf8")).toBe("local-fallback-payload");
    await deleteStorageObject(key);
  });
});
