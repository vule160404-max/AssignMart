import { NextResponse } from "next/server";
import { autoAcceptExpiredDeliverables } from "@/modules/orders/order.service";
import { apiErrorResponse } from "@/components/portal/api-error";

function isCronAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() || "";
  return bearer === expected || headerSecret === expected;
}

async function handleSettleExpired(request: Request) {
  try {
    if (!isCronAuthorized(request)) {
      return NextResponse.json(
        { ok: false, error: "Không có quyền kích hoạt tác vụ tự động." },
        { status: 401 }
      );
    }
    const result = await autoAcceptExpiredDeliverables();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function GET(request: Request) {
  return handleSettleExpired(request);
}

export async function POST(request: Request) {
  return handleSettleExpired(request);
}
