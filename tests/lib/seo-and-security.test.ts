import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Be_Vietnam_Pro: () => ({ variable: "--font-sans" }),
  Newsreader: () => ({ variable: "--font-serif" }),
  JetBrains_Mono: () => ({ variable: "--font-mono" }),
}));

import nextConfig from "../../next.config";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { metadata as rootMetadata } from "@/app/layout";
import { BRAND_CONFIG } from "@/config/brand";

describe("SEO, OpenGraph, Sitemap, Robots & HTTP Security Headers Audit", () => {
  it("exposes official contact phones in BRAND_CONFIG", () => {
    expect(BRAND_CONFIG.contactPhones).toContain("0334438325");
    expect(BRAND_CONFIG.contactPhones).toContain("0916045202");
  });

  it("generates a valid /sitemap.xml and /robots.txt referencing Sitemap:", () => {
    const entries = sitemap();
    expect(entries.length).toBeGreaterThanOrEqual(15);
    expect(entries.some((e) => e.url.endsWith("/policies"))).toBe(true);
    expect(entries.some((e) => e.url.endsWith("/sanh-don"))).toBe(true);

    const robotsObj = robots();
    expect(String(robotsObj.sitemap)).toContain("/sitemap.xml");
  });

  it("defines og:title, og:description, and a real 1200x630 public/og-image.png", async () => {
    const og = rootMetadata.openGraph as {
      title?: string;
      description?: string;
      images?: Array<{ url: string; width?: number; height?: number }>;
    };
    expect(og?.title).toBeTruthy();
    expect(og?.description).toBeTruthy();
    expect(og?.images?.[0]?.url).toBe("/og-image.png");
    expect(og?.images?.[0]?.width).toBe(1200);
    expect(og?.images?.[0]?.height).toBe(630);

    const ogFilePath = path.join(process.cwd(), "public", "og-image.png");
    expect(fs.existsSync(ogFilePath)).toBe(true);
    const meta = await sharp(ogFilePath).metadata();
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it("serves X-Content-Type-Options, X-Frame-Options, CSP, and Referrer-Policy headers", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    const globalRule = rules.find((r) => r.source === "/:path*");
    expect(globalRule).toBeDefined();

    const headerMap = new Map(
      globalRule!.headers.map((h) => [h.key.toLowerCase(), h.value])
    );

    expect(headerMap.get("x-content-type-options")).toBe("nosniff");
    expect(headerMap.get("x-frame-options")).toBe("DENY");
    expect(headerMap.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin"
    );

    const csp = headerMap.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
