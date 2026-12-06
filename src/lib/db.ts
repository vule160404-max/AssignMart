import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function resolveRuntimeDatabaseUrl(): string {
  const configured = (process.env.DATABASE_URL || "").trim();

  if (
    configured.startsWith("postgres://") ||
    configured.startsWith("postgresql://")
  ) {
    return configured;
  }

  const isVercelRuntime =
    process.env.VERCEL === "1" || process.env.VERCEL === "true";

  // During `next build` on Vercel, NEXT_PHASE is set — read directly from the generated seed DB
  const isNextBuildPhase =
    process.env.NEXT_PHASE === "phase-production-build";

  if (isVercelRuntime && !isNextBuildPhase) {
    const tmpDbPath = path.join(os.tmpdir(), "assignmart-uniescrow.db");
    if (!fs.existsSync(tmpDbPath)) {
      const candidates = [
        path.join(process.cwd(), "prisma", "vercel-seed.db"),
        path.resolve("./prisma/vercel-seed.db"),
      ];
      for (const srcPath of candidates) {
        if (fs.existsSync(srcPath)) {
          try {
            fs.copyFileSync(srcPath, tmpDbPath);
            break;
          } catch {
            // Ignore copy race across concurrent cold-start invocations
          }
        }
      }
    }
    return `file:${tmpDbPath.replace(/\\/g, "/")}`;
  }

  return configured || "file:./uniescrow.db";
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const DB_TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 25_000,
} as const;

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: resolveRuntimeDatabaseUrl(),
      },
    },
    transactionOptions: {
      maxWait: 10_000,
      timeout: 30_000,
    },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prisma = prisma;
