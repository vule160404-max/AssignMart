import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const runtimeHost =
    process.env.NETLIFY === "true"
      ? "netlify"
      : process.env.RENDER === "true"
        ? "render"
        : process.env.VERCEL === "1" || process.env.VERCEL === "true"
          ? "vercel"
          : "node";

  return NextResponse.json(
    {
      ok: true,
      service: "assignmart",
      runtime: runtimeHost,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
