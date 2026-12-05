import { NextResponse } from "next/server";
import {
  getTelegramNotificationConfig,
  handleInboundTelegramUpdate,
  verifyTelegramWebhookSecretHeader,
} from "@/modules/notifications/telegram.service";

export async function POST(request: Request) {
  const cfg = await getTelegramNotificationConfig();
  if (!cfg.botToken) {
    return NextResponse.json(
      { ok: false, error: "Telegram bot is not configured" },
      { status: 503 }
    );
  }

  const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyTelegramWebhookSecretHeader(cfg.botToken, secretHeader)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Telegram webhook secret" },
      { status: 401 }
    );
  }

  const payload = await request.json().catch(() => null);
  const result = await handleInboundTelegramUpdate(payload);

  return NextResponse.json({
    ok: true,
    handled: result.handled,
  });
}
