import type { NextConfig } from "next";

const IS_PROD = process.env.NODE_ENV === "production";

const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  IS_PROD
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
  "worker-src 'self' blob: https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https: blob: data:",
  "frame-src 'self'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "object-src 'none'",
];

const PAGE_CSP = [...BASE_CSP_DIRECTIVES, "frame-ancestors 'none'"].join("; ");
const PREVIEW_FILE_CSP = [
  "default-src 'none'",
  "img-src 'self' data: blob:",
  "style-src 'unsafe-inline'",
  "object-src 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  serverExternalPackages: ["sharp", "bcryptjs", "@prisma/client"],
  outputFileTracingIncludes: {
    "/**": [
      "./prisma/vercel-seed.db",
      "./src/modules/plagiarism/fonts/LexendDeca-Regular.ttf",
      "./src/modules/plagiarism/fonts/LexendDeca-Bold.ttf",
    ],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...(IS_PROD
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: PAGE_CSP,
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Allow same-origin watermarked preview iframe inside WorkspaceClient with zero script execution
        source: "/api/orders/:orderCode/files/:fileId",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: PREVIEW_FILE_CSP,
          },
        ],
      },
      {
        source: "/api/admin/kyc/files/:docId",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: PREVIEW_FILE_CSP,
          },
        ],
      },
      {
        source: "/api/plagiarism/reports/:reportId",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: PREVIEW_FILE_CSP,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
