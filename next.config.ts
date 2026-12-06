import type { NextConfig } from "next";

const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "frame-src 'self'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "object-src 'none'",
];

const PAGE_CSP = [...BASE_CSP_DIRECTIVES, "frame-ancestors 'none'"].join("; ");
const PREVIEW_FILE_CSP = [
  ...BASE_CSP_DIRECTIVES,
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  serverExternalPackages: ["sharp", "bcryptjs", "@prisma/client"],
  outputFileTracingIncludes: {
    "/**": ["./prisma/vercel-seed.db"],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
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
        // Allow same-origin watermarked preview iframe inside WorkspaceClient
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
    ];
  },
};

export default nextConfig;
