import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  authenticateOrCreateGoogleUser,
  isUserOnboardingComplete,
  setSessionCookie,
} from "@/lib/auth";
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
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim();
  const state = searchParams.get("state")?.trim();
  const oauthErr = searchParams.get("error")?.trim();

  if (oauthErr) {
    return NextResponse.redirect(
      new URL(`/login?google_error=${encodeURIComponent(oauthErr)}`, origin),
      { status: 302 }
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const rawNextRedirect = cookieStore.get(GOOGLE_OAUTH_NEXT_COOKIE)?.value;
  cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE);
  cookieStore.delete(GOOGLE_OAUTH_NEXT_COOKIE);
  const safeNextRedirect =
    rawNextRedirect &&
    rawNextRedirect.length <= 240 &&
    /^\/(?!\/|\\)/.test(rawNextRedirect)
      ? rawNextRedirect
      : null;

  const stateValid = (() => {
    if (!state || !expectedState) return false;
    const a = Buffer.from(state, "utf8");
    const b = Buffer.from(expectedState, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  })();

  if (!code || !stateValid) {
    return NextResponse.redirect(
      new URL("/login?google_error=invalid_state", origin),
      { status: 302 }
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?google_setup=1", origin), {
      status: 302,
    });
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL("/login?google_error=token_exchange_failed", origin),
        { status: 302 }
      );
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(
        new URL("/login?google_error=missing_access_token", origin),
        { status: 302 }
      );
    }

    const userInfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
        },
      }
    );

    if (!userInfoRes.ok) {
      return NextResponse.redirect(
        new URL("/login?google_error=userinfo_failed", origin),
        { status: 302 }
      );
    }

    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
      email_verified?: boolean;
    };

    if (!profile.sub || !profile.email) {
      return NextResponse.redirect(
        new URL("/login?google_error=incomplete_profile", origin),
        { status: 302 }
      );
    }
    if (profile.email_verified !== true) {
      return NextResponse.redirect(
        new URL("/login?google_error=email_not_verified", origin),
        { status: 302 }
      );
    }

    const user = await authenticateOrCreateGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name,
      avatarUrl: profile.picture ?? null,
      emailVerified: true,
    });

    await setSessionCookie(user.id);

    const dest = !isUserOnboardingComplete(user)
      ? "/onboarding"
      : safeNextRedirect
        ? safeNextRedirect
        : user.role === "ADMIN"
          ? "/admin"
          : user.mentorProfile?.verificationStatus === "VERIFIED"
            ? "/mentor"
            : "/client";

    return NextResponse.redirect(new URL(dest, origin), { status: 302 });
  } catch {
    return NextResponse.redirect(
      new URL("/login?google_error=oauth_exception", origin),
      { status: 302 }
    );
  }
}
