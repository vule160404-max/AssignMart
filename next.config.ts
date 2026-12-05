import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  serverExternalPackages: ["sharp", "bcryptjs", "@prisma/client"],
  outputFileTracingIncludes: {
    "/**": ["./prisma/vercel-seed.db"],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
