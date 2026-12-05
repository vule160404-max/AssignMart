import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function run(cmd, extraEnv = {}) {
  console.log(`\n[assignmart-build] > ${cmd}`);
  execSync(cmd, {
    stdio: "inherit",
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}

const rawDbUrl = (process.env.DATABASE_URL || "").trim();
const isPostgres =
  rawDbUrl.startsWith("postgres://") || rawDbUrl.startsWith("postgresql://");
const isVercel =
  process.env.VERCEL === "1" || process.env.VERCEL === "true";

if (isPostgres) {
  console.log("[assignmart-build] Detected PostgreSQL DATABASE_URL — generating & syncing schema.postgresql.prisma...");
  run("npx prisma generate --schema=prisma/schema.postgresql.prisma");
  run("npx prisma db push --schema=prisma/schema.postgresql.prisma --accept-data-loss");
  try {
    run("npx tsx prisma/seed.ts");
  } catch (err) {
    console.warn("[assignmart-build] Seed skipped or already populated:", err?.message || err);
  }
  run("npx next build");
} else if (isVercel) {
  console.log("[assignmart-build] Vercel zero-config mode — building bundled SQLite seed database (prisma/vercel-seed.db)...");
  const seedDbRel = "file:./vercel-seed.db";
  const seedDbFile = path.resolve(process.cwd(), "prisma", "vercel-seed.db");
  if (fs.existsSync(seedDbFile)) {
    fs.unlinkSync(seedDbFile);
  }
  run("npx prisma generate", { DATABASE_URL: seedDbRel });
  run("npx prisma db push --skip-generate", { DATABASE_URL: seedDbRel });
  run("npx tsx prisma/seed.ts", { DATABASE_URL: seedDbRel });
  run("npx next build", { DATABASE_URL: seedDbRel });
} else {
  const localDbUrl = rawDbUrl || "file:./uniescrow.db";
  console.log(`[assignmart-build] Local SQLite build (${localDbUrl})...`);
  // Create empty placeholder SQLite file only if completely absent so build-time Prisma queries succeed
  run("npx prisma generate", { DATABASE_URL: localDbUrl });
  run("npx prisma db push --skip-generate", { DATABASE_URL: localDbUrl });
  run("npx next build", { DATABASE_URL: localDbUrl });
}
