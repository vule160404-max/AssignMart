import { NextResponse } from "next/server";
import { getCurrentUser, SESSION_HINT_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const googleOAuthConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  const res = NextResponse.json(
    {
      ok: true,
      user,
      googleOAuthConfigured,
    },
    { headers: { "Cache-Control": "no-store" } }
  );

  if (user) {
    res.cookies.set(SESSION_HINT_COOKIE_NAME, "1", {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
  } else {
    res.cookies.delete(SESSION_HINT_COOKIE_NAME);
  }

  return res;
}
