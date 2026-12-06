import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { toSafeVndNumber } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { getShopPaymentConfig } from "@/modules/payments/pay-personal-client";
import { apiErrorResponse } from "@/components/portal/api-error";

const GAS_SCAN_THROTTLE_MS = 6_000;
let lastGasScanTriggeredAt = 0;

async function resolveGasWebAppUrl(
  shopBaseUrl: string
): Promise<string | null> {
  const candidates: string[] = [];
  if (shopBaseUrl) candidates.push(shopBaseUrl.trim());

  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: "NOTIFICATION_CONFIG" },
    });
    if (row?.value) {
      const parsed = JSON.parse(row.value) as { emailWebhookUrl?: string };
      if (parsed.emailWebhookUrl?.trim()) {
        candidates.push(parsed.emailWebhookUrl.trim());
      }
    }
  } catch {
    // Ignore malformed setting
  }

  if (process.env.EMAIL_WEBHOOK_URL?.trim()) {
    candidates.push(process.env.EMAIL_WEBHOOK_URL.trim());
  }

  for (const url of candidates) {
    if (
      url.startsWith("https://script.google.com/macros/s/") &&
      url.includes("/exec")
    ) {
      return url;
    }
  }
  return null;
}

async function triggerImmediateGasScan(): Promise<{
  triggered: boolean;
  throttled?: boolean;
}> {
  const now = Date.now();
  if (now - lastGasScanTriggeredAt < GAS_SCAN_THROTTLE_MS) {
    return { triggered: false, throttled: true };
  }

  const shopCfg = await getShopPaymentConfig();
  const gasUrl = await resolveGasWebAppUrl(shopCfg.baseUrl);
  if (!gasUrl || !shopCfg.webhookSecret) {
    return { triggered: false };
  }

  lastGasScanTriggeredAt = now;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(gasUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "follow",
        signal: controller.signal,
        body: JSON.stringify({
          action: "scan_now",
          secret: shopCfg.webhookSecret,
        }),
      });
      return { triggered: res.ok };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { triggered: false };
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole();
    const body = (await request.json().catch(() => ({}))) as {
      triggerScan?: boolean;
      baselineBalance?: number;
      orderCode?: string;
    };

    let gasScanResult: { triggered: boolean; throttled?: boolean } = {
      triggered: false,
    };
    if (body.triggerScan) {
      gasScanResult = await triggerImmediateGasScan();
    }

    const [wallet, recentDepositEntry, orderRow] = await Promise.all([
      prisma.wallet.findUnique({
        where: { userId: user.id },
        select: {
          id: true,
          availableBalance: true,
          lockedClientEscrow: true,
          lockedMentorBond: true,
        },
      }),
      prisma.ledgerEntry.findFirst({
        where: {
          wallet: { userId: user.id },
          entryType: "DEPOSIT_WEBHOOK",
          direction: "CREDIT",
          createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          amount: true,
          referenceCode: true,
          note: true,
          createdAt: true,
        },
      }),
      body.orderCode?.trim()
        ? prisma.order.findUnique({
            where: { orderCode: body.orderCode.trim().toUpperCase() },
            select: {
              orderCode: true,
              status: true,
              clientId: true,
              orderAmount: true,
              escrowLockedAmount: true,
            },
          })
        : Promise.resolve(null),
    ]);

    const availableBalance = toSafeVndNumber(wallet?.availableBalance ?? 0n);
    const baseline =
      typeof body.baselineBalance === "number" &&
      Number.isFinite(body.baselineBalance)
        ? body.baselineBalance
        : null;
    const deltaVnd =
      baseline !== null ? Math.max(0, availableBalance - baseline) : 0;

    const canViewOrder = Boolean(
      orderRow && (orderRow.clientId === user.id || user.role === "ADMIN")
    );
    const orderFunded = Boolean(
      canViewOrder && orderRow && orderRow.status !== "DRAFT_UNPAID"
    );

    return NextResponse.json({
      ok: true,
      availableBalance,
      lockedClientEscrow: toSafeVndNumber(wallet?.lockedClientEscrow ?? 0n),
      lockedMentorBond: toSafeVndNumber(wallet?.lockedMentorBond ?? 0n),
      deltaVnd,
      credited: deltaVnd > 0 || orderFunded,
      orderFunded,
      orderStatus: canViewOrder ? (orderRow?.status ?? null) : null,
      gasTriggered: gasScanResult.triggered,
      gasThrottled: Boolean(gasScanResult.throttled),
      latestDeposit: recentDepositEntry
        ? {
            id: recentDepositEntry.id,
            amount: toSafeVndNumber(recentDepositEntry.amount),
            referenceCode: recentDepositEntry.referenceCode,
            note: recentDepositEntry.note,
            createdAt: recentDepositEntry.createdAt.toISOString(),
          }
        : null,
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
