import { NextResponse } from "next/server";
import { runDeepSourcesSearch } from "@/modules/plagiarism/deep-sources.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_IP = 40;
const ipBuckets = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipBuckets.size > 2000) {
    for (const [k, stamps] of ipBuckets) {
      const fresh = stamps.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) ipBuckets.delete(k);
      else ipBuckets.set(k, fresh);
    }
  }
  const history = (ipBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (history.length >= MAX_REQUESTS_PER_IP) return false;
  history.push(now);
  ipBuckets.set(ip, history);
  return true;
}

export async function POST(request: Request) {
  try {
    if (!checkRateLimit(getClientIp(request))) {
      return NextResponse.json(
        { error: "Quá nhiều yêu cầu tra cứu nguồn học thuật. Vui lòng thử lại sau ít phút." },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
    }

    const rawQueries = Array.isArray(body.queries) ? body.queries : [];
    const queries = rawQueries
      .filter((q): q is string => typeof q === "string")
      .map((q) => q.trim())
      .filter((q) => q.length >= 8)
      .slice(0, 8);

    const rawCited = Array.isArray(body.citedUrls) ? body.citedUrls : [];
    const citedUrls = rawCited
      .filter((u): u is string => typeof u === "string")
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u))
      .slice(0, 3);

    const isVietnamese = Boolean(body.isVietnamese);

    if (queries.length === 0 && citedUrls.length === 0) {
      return NextResponse.json({
        candidates: [],
        queriedProviders: [],
        durationMs: 0,
        optionalWebSearchEnabled: false,
      });
    }

    const result = await runDeepSourcesSearch({
      queries,
      citedUrls,
      isVietnamese,
      maxQueries: 6,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        candidates: [],
        queriedProviders: [],
        durationMs: 0,
        optionalWebSearchEnabled: false,
      },
      { status: 200 }
    );
  }
}
