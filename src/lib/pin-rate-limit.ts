import { prisma } from "@/lib/db";

const PIN_MAX_FAILED_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

interface PinGuardState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

function pinGuardKey(userId: string): string {
  return `PIN_GUARD:${userId}`;
}

async function readPinGuardState(userId: string): Promise<PinGuardState> {
  const row = await prisma.systemSetting
    .findUnique({ where: { key: pinGuardKey(userId) } })
    .catch(() => null);
  if (!row?.value) {
    return { failedAttempts: 0, lockedUntilMs: null };
  }
  try {
    const parsed = JSON.parse(row.value) as Partial<PinGuardState>;
    return {
      failedAttempts:
        typeof parsed.failedAttempts === "number" &&
        Number.isFinite(parsed.failedAttempts)
          ? Math.max(0, Math.trunc(parsed.failedAttempts))
          : 0,
      lockedUntilMs:
        typeof parsed.lockedUntilMs === "number" &&
        Number.isFinite(parsed.lockedUntilMs)
          ? parsed.lockedUntilMs
          : null,
    };
  } catch {
    return { failedAttempts: 0, lockedUntilMs: null };
  }
}

export async function assertPinNotLocked(userId: string): Promise<void> {
  const state = await readPinGuardState(userId);
  const now = Date.now();
  if (state.lockedUntilMs && state.lockedUntilMs > now) {
    const waitMinutes = Math.max(
      1,
      Math.ceil((state.lockedUntilMs - now) / 60_000)
    );
    const err = new Error(
      `Bạn đã nhập sai mã PIN quá nhiều lần. Vui lòng thử lại sau ${waitMinutes} phút.`
    ) as Error & { statusCode?: number; name: string };
    err.name = "PinRateLimitError";
    err.statusCode = 429;
    throw err;
  }
}

export async function recordPinFailure(userId: string): Promise<{
  remainingAttempts: number;
  locked: boolean;
}> {
  const now = Date.now();
  const prev = await readPinGuardState(userId);
  const baseCount =
    prev.lockedUntilMs && prev.lockedUntilMs <= now ? 0 : prev.failedAttempts;
  const nextCount = baseCount + 1;
  const locked = nextCount >= PIN_MAX_FAILED_ATTEMPTS;
  const nextState: PinGuardState = {
    failedAttempts: nextCount,
    lockedUntilMs: locked ? now + PIN_LOCKOUT_MS : null,
  };

  await prisma.systemSetting
    .upsert({
      where: { key: pinGuardKey(userId) },
      update: { value: JSON.stringify(nextState) },
      create: {
        key: pinGuardKey(userId),
        value: JSON.stringify(nextState),
      },
    })
    .catch(() => undefined);

  return {
    remainingAttempts: Math.max(0, PIN_MAX_FAILED_ATTEMPTS - nextCount),
    locked,
  };
}

export async function clearPinFailures(userId: string): Promise<void> {
  await prisma.systemSetting
    .deleteMany({ where: { key: pinGuardKey(userId) } })
    .catch(() => undefined);
}
