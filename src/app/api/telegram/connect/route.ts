import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  createOrderChannelInviteLinkForUser,
  ensureUserTelegramLinkToken,
  getTelegramNotificationConfig,
  pollTelegramUpdatesForUserLink,
  resolveTelegramBotUsername,
  sendUserOrderTelegramAlert,
} from "@/modules/notifications/telegram.service";
import { apiErrorResponse } from "@/components/portal/api-error";

export async function GET() {
  try {
    const session = await requireRole();
    const [linkToken, botUsername, cfg, dbUser] = await Promise.all([
      ensureUserTelegramLinkToken(session.id),
      resolveTelegramBotUsername(),
      getTelegramNotificationConfig(),
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          role: true,
          username: true,
          telegramChatId: true,
          telegramUsername: true,
          notifyTelegram: true,
          mentorProfile: { select: { username: true } },
        },
      }),
    ]);

    const webUsername =
      dbUser?.username || dbUser?.mentorProfile?.username || null;
    const requiresUsername =
      dbUser?.role !== "ADMIN" && !webUsername;

    const deepLinkUrl =
      !requiresUsername && botUsername
        ? `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(linkToken)}`
        : null;

    return NextResponse.json({
      ok: true,
      requiresUsername,
      webUsername,
      connected: !requiresUsername && Boolean(dbUser?.telegramChatId),
      telegramUsername: dbUser?.telegramUsername ?? null,
      notifyTelegram: dbUser?.notifyTelegram ?? true,
      botConfigured: Boolean(botUsername),
      botUsername: botUsername ?? null,
      deepLinkUrl,
      orderChannelConfigured: Boolean(cfg.publicChannelId),
      orderChannelName: "AssignMart_Nhận Đơn",
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRole();
    const body = await request.json().catch(() => ({}));
    const action = typeof body?.action === "string" ? body.action : "verify";

    const dbUserCheck = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        role: true,
        username: true,
        telegramChatId: true,
        telegramUsername: true,
        notifyTelegram: true,
        mentorProfile: { select: { username: true } },
      },
    });
    const webUsername =
      dbUserCheck?.username || dbUserCheck?.mentorProfile?.username || null;

    if (action === "disconnect") {
      await prisma.user.update({
        where: { id: session.id },
        data: {
          telegramChatId: null,
          telegramUsername: null,
        },
      });
      return NextResponse.json({
        ok: true,
        connected: false,
        telegramUsername: null,
      });
    }

    if (dbUserCheck?.role !== "ADMIN" && !webUsername) {
      return NextResponse.json(
        {
          ok: false,
          requiresUsername: true,
          error:
            "Chỉ tài khoản đã đặt Username trên web mới được kích hoạt Telegram thông báo cá nhân và vào kênh AssignMart_Nhận Đơn.",
        },
        { status: 403 }
      );
    }

    if (action === "get_order_channel_invite") {
      const invite = await createOrderChannelInviteLinkForUser(session.id);
      if (!invite.ok || !invite.inviteLink) {
        return NextResponse.json(
          {
            ok: false,
            error:
              invite.error ||
              "Chưa thể tạo link vào kênh AssignMart_Nhận Đơn lúc này.",
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        inviteLink: invite.inviteLink,
        channelName: "AssignMart_Nhận Đơn",
      });
    }

    if (action === "test_me") {
      const res = await sendUserOrderTelegramAlert({
        userId: session.id,
        eventType: "TELEGRAM_USER_SELF_TEST",
        badge: "KIỂM TRA THÔNG BÁO",
        heading: `Tài khoản @${webUsername || session.publicCode} đã kết nối thành công!`,
        lines: [
          `• Đây là tin nhắn kiểm tra trực tiếp từ hệ thống AssignMart.`,
          `• Mọi diễn biến mới của đơn hàng và ví sẽ được gửi tức thì về Telegram này.`,
        ],
        ctaLabel: "Quay lại bảng điều khiển →",
        ctaPath: session.role === "MENTOR" ? "/mentor" : "/client",
      });

      if (res.skipped) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Bạn chưa kết nối Telegram, chưa đặt Username trên web hoặc đang tắt nhận thông báo Telegram.",
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        sent: res.sent,
        status: res.status,
      });
    }

    // Default: action === "verify"
    await pollTelegramUpdatesForUserLink(session.id);

    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        telegramChatId: true,
        telegramUsername: true,
        notifyTelegram: true,
      },
    });

    return NextResponse.json({
      ok: true,
      connected: Boolean(dbUser?.telegramChatId),
      telegramUsername: dbUser?.telegramUsername ?? null,
      notifyTelegram: dbUser?.notifyTelegram ?? true,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
