import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// External machine-to-machine routes authenticated via HMAC/Bearer rather than browser cookies
const CSRF_EXEMPT_PREFIXES = ["/api/webhooks/", "/api/cron/"];

function isSameOriginUrl(candidate: string, allowedHosts: Set<string>): boolean {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    return allowedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/") &&
    MUTATING_METHODS.has(request.method.toUpperCase()) &&
    !CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const secFetchSite = request.headers.get("sec-fetch-site");

    // Allow non-browser / same-origin requests; block cross-site browser requests
    if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
      return NextResponse.json(
        { ok: false, error: "Yêu cầu không hợp lệ (Cross-Site Request Blocked)." },
        { status: 403 }
      );
    }

    const allowedHosts = new Set<string>();
    const reqHost = request.headers.get("host")?.trim().toLowerCase();
    if (reqHost) allowedHosts.add(reqHost);
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedHost) allowedHosts.add(forwardedHost);
    if (process.env.APP_BASE_URL) {
      try {
        allowedHosts.add(new URL(process.env.APP_BASE_URL).host.toLowerCase());
      } catch {
        // Ignore malformed env
      }
    }

    if (origin && !isSameOriginUrl(origin, allowedHosts)) {
      return NextResponse.json(
        { ok: false, error: "Origin không khớp tên miền hệ thống." },
        { status: 403 }
      );
    }

    if (!origin && referer && !isSameOriginUrl(referer, allowedHosts)) {
      return NextResponse.json(
        { ok: false, error: "Referer không khớp tên miền hệ thống." },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
