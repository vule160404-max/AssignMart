import crypto from "node:crypto";
import { NextResponse } from "next/server";

const GOOGLE_OAUTH_STATE_COOKIE = "am_google_oauth_state";
const GOOGLE_OAUTH_NEXT_COOKIE = "am_google_oauth_next";

function resolveAppOrigin(requestUrl: string): string {
  const configured = process.env.APP_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(requestUrl).origin;
}

export async function GET(request: Request) {
  const origin = resolveAppOrigin(request.url);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?google_setup=1", origin), {
      status: 302,
    });
  }

  const state = crypto.randomBytes(24).toString("hex");
  const redirectUri = `${origin}/api/auth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl.toString(), { status: 302 });
  const isSecureCookie =
    process.env.NODE_ENV === "production" && origin.startsWith("https://");
  res.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie,
    path: "/",
    maxAge: 600,
  });

  const requestedRedirect = new URL(request.url).searchParams.get("redirect")?.trim();
  if (
    requestedRedirect &&
    requestedRedirect.length <= 240 &&
    /^\/(?!\/|\\)/.test(requestedRedirect)
  ) {
    res.cookies.set(GOOGLE_OAUTH_NEXT_COOKIE, requestedRedirect, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie,
      path: "/",
      maxAge: 600,
    });
  } else {
    res.cookies.delete(GOOGLE_OAUTH_NEXT_COOKIE);
  }

  return res;
}
