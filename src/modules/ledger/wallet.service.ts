import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import {
  EscrowInvariantError,
  InsufficientBalanceError,
  ensureWallet,
} from "@/modules/ledger/escrow.service";
import { findBank } from "@/modules/payments/banks";
import { normalizeAccountNumber } from "@/modules/payments/vietqr";
import {
  sendWithdrawalCreatedUserTelegram,
  sendWithdrawalProcessedUserTelegram,
  sendWithdrawalTelegramAlert,
} from "@/modules/notifications/telegram.service";
import { recordUserActivity } from "@/modules/activity/activity.service";
import {
  AuthError,
  validateWithdrawalPinFormat,
  verifyPassword,
} from "@/lib/auth";
import {
  assertPinNotLocked,
  clearPinFailures,
  recordPinFailure,
} from "@/lib/pin-rate-limit";

export class AntiCheatBalanceError extends Error {
  public readonly statusCode: number = 409;

  constructor(
    message = "Phát hiện chênh lệch số dư so với sổ cái kế toán (Anti-Cheat). Lệnh rút bị chặn để Admin kiểm tra."
  ) {
    super(message);
    this.name = "AntiCheatBalanceError";
  }
}

export interface UserWalletSummaryDto {
  userId: string;
  availableBalance: number;
  lockedClientEscrow: number;
  lockedMentorBond: number;
  pendingClearance: number;
  totalBalance: number;
  updatedAt: string;
}

export interface LedgerEntryDto {
  id: string;
  orderId: string | null;
  entryType: string;
  bucket: string;
  direction: string;
  amount: number;
  balanceAfter: number;
  referenceCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface WithdrawalRequestDto {
  id: string;
  withdrawalCode: string | null;
  amount: number;
  bankCode: string | null;
  bankBin: string | null;
  bankName: string;
  bankAccountNo: string;
  bankAccountHolder: string;
  status: string;
  note: string | null;
  telegramSent: boolean;
  integrityVerified: boolean;
  createdAt: string;
  processedAt: string | null;
}

// Per-user in-memory mutex to serialize concurrent withdrawal bursts cleanly on SQLite & Postgres
const userWalletLocks = new Map<string, Promise<unknown>>();

export async function withUserWalletLock<T>(
  userId: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = userWalletLocks.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.catch(() => undefined).then(() => current);
  userWalletLocks.set(userId, chained);
  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (userWalletLocks.get(userId) === chained) {
      userWalletLocks.delete(userId);
    }
  }
}

function getWithdrawalHmacSecret(): string {
  const dedicated = process.env.WITHDRAWAL_HMAC_SECRET?.trim();
  if (dedicated && dedicated !== "assignmart-withdrawal-hmac-secret-2026") {
    return dedicated;
  }
  const oauthSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (oauthSecret) {
    return crypto
      .createHmac("sha256", oauthSecret)
      .update("assignmart:withdrawal-hmac:v2")
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "WITHDRAWAL_HMAC_SECRET (or GOOGLE_CLIENT_SECRET) must be configured in production."
    );
  }
  return (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    "assignmart-withdrawal-hmac-secret-2026"
  );
}

export function computeWithdrawalIntegrityHmac(params: {
  withdrawalCode: string;
  userId: string;
  amount: number | bigint;
  bankCode: string;
  bankBin: string;
  bankAccountNo: string;
  bankAccountHolder: string;
}): string {
  const canonical = [
    params.withdrawalCode.trim(),
    params.userId.trim(),
    String(toSafeVndNumber(params.amount)),
    params.bankCode.trim().toUpperCase(),
    params.bankBin.trim(),
    normalizeAccountNumber(params.bankAccountNo),
    params.bankAccountHolder.trim().toUpperCase(),
  ].join("|");

  return crypto
    .createHmac("sha256", getWithdrawalHmacSecret())
    .update(canonical, "utf8")
    .digest("hex");
}

export function verifyWithdrawalIntegrity(req: {
  id: string;
  withdrawalCode?: string | null;
  userId: string;
  amount: bigint | number;
  bankCode?: string | null;
  bankBin?: string | null;
  bankName: string;
  bankAccountNoEncrypted: string;
  bankAccountHolder: string;
  integrityHmac?: string | null;
}): boolean {
  if (!req.integrityHmac) {
    return false;
  }
  const bank = findBank(req.bankCode || req.bankName);
  const expected = computeWithdrawalIntegrityHmac({
    withdrawalCode: req.withdrawalCode || req.id,
    userId: req.userId,
    amount: req.amount,
    bankCode: req.bankCode || bank?.code || "",
    bankBin: req.bankBin || bank?.bin || "",
    bankAccountNo: req.bankAccountNoEncrypted,
    bankAccountHolder: req.bankAccountHolder,
  });

  const actualBuf = Buffer.from(req.integrityHmac, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Reconciles a wallet's true available balance strictly from immutable LedgerEntry rows:
 * SUM(CREDIT on AVAILABLE) - SUM(DEBIT affecting AVAILABLE, including LOCK_ORDER_ESCROW & LOCK_MENTOR_BOND).
 */
export async function computeReconciledAvailableBalance(
  db: Prisma.TransactionClient | typeof prisma,
  walletId: string
): Promise<number> {
  const [creditsAgg, debitsAgg] = await Promise.all([
    db.ledgerEntry.aggregate({
      where: {
        walletId,
        direction: "CREDIT",
        bucket: "AVAILABLE",
      },
      _sum: { amount: true },
    }),
    db.ledgerEntry.aggregate({
      where: {
        walletId,
        direction: "DEBIT",
        OR: [
          { bucket: "AVAILABLE" },
          { entryType: { in: ["LOCK_ORDER_ESCROW", "LOCK_MENTOR_BOND"] } },
        ],
      },
      _sum: { amount: true },
    }),
  ]);

  const credits = creditsAgg._sum.amount ?? 0n;
  const debits = debitsAgg._sum.amount ?? 0n;
  return toSafeVndNumber(credits - debits);
}

function generateWithdrawalCode(now = new Date()): string {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `WD-${yyyy}${mm}${dd}-${suffix}`;
}

export async function getUserWalletSummary(
  userId: string
): Promise<UserWalletSummaryDto> {
  const wallet = await prisma.wallet.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      availableBalance: 0n,
      lockedClientEscrow: 0n,
      lockedMentorBond: 0n,
      pendingClearance: 0n,
    },
  });

  const availableBalance = toSafeVndNumber(wallet.availableBalance);
  const lockedClientEscrow = toSafeVndNumber(wallet.lockedClientEscrow);
  const lockedMentorBond = toSafeVndNumber(wallet.lockedMentorBond);
  const pendingClearance = toSafeVndNumber(wallet.pendingClearance);

  return {
    userId,
    availableBalance,
    lockedClientEscrow,
    lockedMentorBond,
    pendingClearance,
    totalBalance:
      availableBalance + lockedClientEscrow + lockedMentorBond + pendingClearance,
    updatedAt: wallet.updatedAt.toISOString(),
  };
}

export async function getUserLedgerEntries(
  userId: string,
  limit = 50
): Promise<LedgerEntryDto[]> {
  const wallet = await prisma.wallet.findUnique({
    where: { userId },
  });
  if (!wallet) {
    return [];
  }

  const entries = await prisma.ledgerEntry.findMany({
    where: { walletId: wallet.id },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(1, limit), 200),
  });

  return entries.map((e) => ({
    id: e.id,
    orderId: e.orderId,
    entryType: e.entryType,
    bucket: e.bucket,
    direction: e.direction,
    amount: toSafeVndNumber(e.amount),
    balanceAfter: toSafeVndNumber(e.balanceAfter),
    referenceCode: e.referenceCode,
    note: e.note,
    createdAt: e.createdAt.toISOString(),
  }));
}

export async function listUserWithdrawalRequests(
  userId: string
): Promise<WithdrawalRequestDto[]> {
  const rows = await prisma.withdrawalRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return rows.map((r) => ({
    id: r.id,
    withdrawalCode: r.withdrawalCode ?? null,
    amount: toSafeVndNumber(r.amount),
    bankCode: r.bankCode ?? null,
    bankBin: r.bankBin ?? null,
    bankName: r.bankName,
    bankAccountNo: r.bankAccountNoEncrypted,
    bankAccountHolder: r.bankAccountHolder,
    status: r.status,
    note: r.note ?? null,
    telegramSent: r.telegramSent,
    integrityVerified: verifyWithdrawalIntegrity(r),
    createdAt: r.createdAt.toISOString(),
    processedAt: r.processedAt ? r.processedAt.toISOString() : null,
  }));
}

export async function createWithdrawalRequest(params: {
  userId: string;
  amount: bigint | number;
  bankCode?: string;
  bankName?: string;
  bankAccountNo: string;
  bankAccountHolder: string;
}) {
  let amountNum: number;
  if (typeof params.amount === "bigint") {
    amountNum = toSafeVndNumber(params.amount);
  } else {
    if (
      typeof params.amount !== "number" ||
      !Number.isFinite(params.amount) ||
      !Number.isInteger(params.amount) ||
      !Number.isSafeInteger(params.amount)
    ) {
      throw new EscrowInvariantError(
        "Số tiền rút phải là số nguyên VNĐ hợp lệ (không chấp nhận số thập phân hoặc NaN)."
      );
    }
    amountNum = params.amount;
  }

  if (amountNum <= 0 || amountNum < 50_000) {
    throw new EscrowInvariantError("Số tiền rút tối thiểu là 50.000đ.");
  }
  if (amountNum > 500_000_000) {
    throw new EscrowInvariantError(
      "Hạn mức mỗi lệnh rút tối đa là 500.000.000đ."
    );
  }

  const bankQuery = (params.bankCode || params.bankName || "").trim();
  const resolvedBank = findBank(bankQuery);
  if (!resolvedBank) {
    throw new EscrowInvariantError(
      "Ngân hàng nhận tiền không hợp lệ hoặc không thuộc danh sách 42 ngân hàng NAPAS hỗ trợ."
    );
  }

  const cleanAcc = normalizeAccountNumber(params.bankAccountNo || "");
  if (!/^[A-Za-z0-9]{6,22}$/.test(cleanAcc)) {
    throw new EscrowInvariantError(
      "Số tài khoản ngân hàng không hợp lệ (6–22 ký tự chữ hoặc số)."
    );
  }

  const cleanHolder = (params.bankAccountHolder || "").trim().toUpperCase();
  if (cleanHolder.length < 3 || cleanHolder.length > 80) {
    throw new EscrowInvariantError(
      "Tên chủ tài khoản ngân hàng phải từ 3 đến 80 ký tự."
    );
  }

  const amountBig = BigInt(amountNum);

  return withUserWalletLock(params.userId, async () => {
    let antiCheatDiscrepancyDetected: {
      walletAvailable: number;
      reconciledAvailable: number;
    } | null = null;

    const txResult = await prisma
      .$transaction(async (tx) => {
        const [wallet, user, pendingCount] = await Promise.all([
          ensureWallet(tx, params.userId),
          tx.user.findUnique({
            where: { id: params.userId },
            select: {
              publicCode: true,
              username: true,
              role: true,
              email: true,
              mentorProfile: { select: { username: true } },
            },
          }),
          tx.withdrawalRequest.count({
            where: { userId: params.userId, status: "PENDING" },
          }),
        ]);

        if (pendingCount >= 3) {
          throw new EscrowInvariantError(
            "Bạn đang có tối đa 3 lệnh rút tiền chờ duyệt. Vui lòng đợi Admin xử lý trước khi tạo lệnh mới."
          );
        }

        const reconciledAvailable = await computeReconciledAvailableBalance(
          tx,
          wallet.id
        );
        const walletAvailableNum = toSafeVndNumber(wallet.availableBalance);

        // Strict Anti-Cheat Ledger Invariant: wallet balance must NEVER exceed immutable ledger sum
        if (walletAvailableNum > reconciledAvailable) {
          antiCheatDiscrepancyDetected = {
            walletAvailable: walletAvailableNum,
            reconciledAvailable,
          };
          throw new AntiCheatBalanceError(
            "Phát hiện chênh lệch số dư so với sổ cái kế toán (Anti-Cheat). Lệnh rút bị chặn để Admin kiểm tra."
          );
        }

        if (reconciledAvailable < amountNum || wallet.availableBalance < amountBig) {
          throw new InsufficientBalanceError(
            "Số dư khả dụng thực tế không đủ để tạo lệnh rút tiền."
          );
        }

        const deducted = await tx.wallet.updateMany({
          where: {
            id: wallet.id,
            availableBalance: { gte: amountBig },
          },
          data: {
            availableBalance: { decrement: amountBig },
          },
        });

        if (deducted.count !== 1) {
          throw new InsufficientBalanceError(
            "Số dư khả dụng không đủ để tạo lệnh rút tiền."
          );
        }

        const updatedWallet = await tx.wallet.findUniqueOrThrow({
          where: { id: wallet.id },
        });

        const withdrawalCode = generateWithdrawalCode();
        const integrityHmac = computeWithdrawalIntegrityHmac({
          withdrawalCode,
          userId: params.userId,
          amount: amountBig,
          bankCode: resolvedBank.code,
          bankBin: resolvedBank.bin,
          bankAccountNo: cleanAcc,
          bankAccountHolder: cleanHolder,
        });

        const req = await tx.withdrawalRequest.create({
          data: {
            withdrawalCode,
            userId: params.userId,
            amount: amountBig,
            bankCode: resolvedBank.code,
            bankBin: resolvedBank.bin,
            bankName: resolvedBank.shortName,
            bankAccountNoEncrypted: cleanAcc,
            bankAccountHolder: cleanHolder,
            status: "PENDING",
            integrityHmac,
            reconciledBalanceBefore: Math.min(reconciledAvailable, 2_147_483_647),
          },
        });

        await tx.ledgerEntry.create({
          data: {
            walletId: wallet.id,
            entryType: "WITHDRAWAL_REQUEST",
            bucket: "AVAILABLE",
            direction: "DEBIT",
            amount: amountBig,
            balanceAfter: updatedWallet.availableBalance,
            referenceCode: withdrawalCode,
            idempotencyKey: `wd-req:${withdrawalCode}`,
            note: `Lệnh rút tiền ${withdrawalCode} về ${resolvedBank.shortName} (${cleanHolder})`,
          },
        });

        return {
          req,
          userPublicCode: user?.publicCode ?? null,
          userUsername: user?.username ?? user?.mentorProfile?.username ?? null,
          userRole: user?.role ?? "CLIENT",
          availableBalanceAfter: toSafeVndNumber(updatedWallet.availableBalance),
        };
      }, DB_TX_OPTIONS)
      .catch(async (err) => {
        if (antiCheatDiscrepancyDetected) {
          const snap = antiCheatDiscrepancyDetected as {
            walletAvailable: number;
            reconciledAvailable: number;
          };
          await prisma.notificationLog
            .create({
              data: {
                channel: "SECURITY",
                eventType: "ANTICHEAT_ALERT",
                recipient: params.userId,
                subject: "Chặn lệnh rút tiền do lệch số dư sổ cái",
                bodyPreview: `Wallet=${snap.walletAvailable}đ > Reconciled=${snap.reconciledAvailable}đ (Yêu cầu rút ${amountNum}đ)`,
                status: "LOGGED_DEV",
                provider: "LEDGER_GUARD",
              },
            })
            .catch(() => undefined);
        }
        throw err;
      });

    // Fire Telegram Payout QR notification outside DB transaction so network latency never holds DB locks
    let telegramSent = false;
    let telegramError: string | null = null;
    try {
      const [tg] = await Promise.all([
        sendWithdrawalTelegramAlert({
          id: txResult.req.id,
          withdrawalCode: txResult.req.withdrawalCode,
          userId: txResult.req.userId,
          userPublicCode: txResult.userPublicCode,
          userUsername: txResult.userUsername,
          userRole: txResult.userRole,
          amount: txResult.req.amount,
          bankCode: txResult.req.bankCode,
          bankBin: txResult.req.bankBin,
          bankName: txResult.req.bankName,
          bankAccountNoEncrypted: txResult.req.bankAccountNoEncrypted,
          bankAccountHolder: txResult.req.bankAccountHolder,
          reconciledBalanceBefore: txResult.req.reconciledBalanceBefore,
        }),
        sendWithdrawalCreatedUserTelegram({
          userId: txResult.req.userId,
          withdrawalCode: txResult.req.withdrawalCode || txResult.req.id,
          amount: txResult.req.amount,
          bankName: txResult.req.bankName,
          bankAccountNo: txResult.req.bankAccountNoEncrypted,
        }).catch(() => undefined),
        recordUserActivity({
          userId: txResult.req.userId,
          actorRole: txResult.userRole,
          actionType: "WITHDRAWAL_REQUESTED",
          title: `Tạo lệnh rút tiền ${txResult.req.withdrawalCode || txResult.req.id}`,
          detail: `Rút về ${txResult.req.bankName} — STK ${txResult.req.bankAccountNoEncrypted} (${txResult.req.bankAccountHolder})`,
          amountVnd: txResult.req.amount,
        }),
      ]);
      telegramSent = tg.sent;
      telegramError = tg.error ?? null;
      await prisma.withdrawalRequest.update({
        where: { id: txResult.req.id },
        data: {
          telegramSent,
          telegramError,
        },
      });
    } catch (err) {
      telegramError = err instanceof Error ? err.message.slice(0, 200) : "Telegram error";
      await prisma.withdrawalRequest
        .update({
          where: { id: txResult.req.id },
          data: { telegramSent: false, telegramError },
        })
        .catch(() => undefined);
    }

    return {
      id: txResult.req.id,
      withdrawalCode: txResult.req.withdrawalCode,
      amount: toSafeVndNumber(txResult.req.amount),
      bankCode: txResult.req.bankCode,
      bankBin: txResult.req.bankBin,
      bankName: txResult.req.bankName,
      bankAccountNo: txResult.req.bankAccountNoEncrypted,
      bankAccountHolder: txResult.req.bankAccountHolder,
      status: txResult.req.status,
      telegramSent,
      availableBalanceAfter: txResult.availableBalanceAfter,
      createdAt: txResult.req.createdAt.toISOString(),
    };
  });
}

/**
 * Verifies the user's permanent 6-digit Withdrawal PIN and routes payout strictly
 * to one of the user's locked `UserBankAccount` records (max 2).
 */
export async function createPinnedWithdrawalRequest(params: {
  userId: string;
  amount: bigint | number;
  pin: string;
  bankAccountId?: string;
}) {
  const pinRes = validateWithdrawalPinFormat(params.pin);
  if (!pinRes.valid || !pinRes.normalized) {
    throw new AuthError(
      pinRes.error || "Vui lòng nhập mã PIN rút tiền 6 số hợp lệ.",
      400
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      id: true,
      withdrawalPinHash: true,
      bankAccounts: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!user) {
    throw new AuthError("Không tìm thấy tài khoản người dùng.", 404);
  }

  if (!user.withdrawalPinHash || user.bankAccounts.length === 0) {
    throw new AuthError(
      "Bạn cần thiết lập tài khoản ngân hàng nhận tiền cố định và mã PIN rút tiền 6 số trước khi tạo yêu cầu rút tiền.",
      400
    );
  }

  try {
    await assertPinNotLocked(user.id);
  } catch (pinLockErr) {
    throw new AuthError(
      pinLockErr instanceof Error
        ? pinLockErr.message
        : "Tài khoản đang tạm khóa xác thực PIN.",
      429
    );
  }

  const pinOk = await verifyPassword(pinRes.normalized, user.withdrawalPinHash);
  if (!pinOk) {
    const fail = await recordPinFailure(user.id);
    throw new AuthError(
      fail.locked
        ? "Bạn đã nhập sai mã PIN 5 lần liên tiếp. Rút tiền tạm khóa 15 phút để bảo vệ ví."
        : `Mã PIN rút tiền 6 số không chính xác (còn ${fail.remainingAttempts} lần thử).`,
      fail.locked ? 429 : 403
    );
  }
  await clearPinFailures(user.id);

  const targetAccount = params.bankAccountId?.trim()
    ? user.bankAccounts.find((acc) => acc.id === params.bankAccountId?.trim())
    : user.bankAccounts[0];

  if (!targetAccount) {
    throw new AuthError(
      "Tài khoản ngân hàng nhận tiền được chọn không hợp lệ hoặc không thuộc tài khoản của bạn.",
      403
    );
  }

  return createWithdrawalRequest({
    userId: params.userId,
    amount: params.amount,
    bankCode: targetAccount.bankCode,
    bankName: targetAccount.bankName,
    bankAccountNo: targetAccount.accountNumber,
    bankAccountHolder: targetAccount.accountHolder,
  });
}

export async function processWithdrawalRequest(params: {
  requestId: string;
  adminId: string;
  action: "APPROVE" | "REJECT";
  note?: string;
  adminNote?: string;
}) {
  if (params.action !== "APPROVE" && params.action !== "REJECT") {
    throw new EscrowInvariantError("Hành động xử lý rút tiền không hợp lệ.");
  }

  const existing = await prisma.withdrawalRequest.findUnique({
    where: { id: params.requestId },
  });
  if (!existing) {
    throw new EscrowInvariantError("Không tìm thấy yêu cầu rút tiền.");
  }

  // Anti-Cheat Tamper Check before approving any payout
  if (params.action === "APPROVE" && !verifyWithdrawalIntegrity(existing)) {
    await prisma.notificationLog
      .create({
        data: {
          channel: "SECURITY",
          eventType: "ANTICHEAT_ALERT",
          recipient: existing.userId,
          subject: "Chặn duyệt rút tiền do sai lệch chữ ký toàn vẹn HMAC",
          bodyPreview: `Phát hiện dữ liệu STK/Số tiền của lệnh ${existing.withdrawalCode || existing.id} bị thay đổi trái phép.`,
          status: "LOGGED_DEV",
          provider: "HMAC_GUARD",
          relatedWithdrawalId: existing.id,
        },
      })
      .catch(() => undefined);

    throw new AntiCheatBalanceError(
      "Phát hiện dấu hiệu can thiệp trái phép thông tin tài khoản nhận tiền (Integrity HMAC không khớp). Đã chặn duyệt lệnh rút!"
    );
  }

  const processedResult = await withUserWalletLock(existing.userId, async () => {
    return prisma.$transaction(async (tx) => {
      const req = await tx.withdrawalRequest.findUnique({
        where: { id: params.requestId },
      });
      if (!req) {
        throw new EscrowInvariantError("Không tìm thấy yêu cầu rút tiền.");
      }

      const now = new Date();
      const nextStatus = params.action === "APPROVE" ? "APPROVED_PAID" : "REJECTED";
      const rawNote = (params.adminNote ?? params.note ?? "").trim();
      const resolvedNote =
        rawNote ||
        (params.action === "APPROVE"
          ? "Đã chuyển khoản thanh toán"
          : "Từ chối lệnh rút tiền");

      const claimed = await tx.withdrawalRequest.updateMany({
        where: {
          id: req.id,
          status: "PENDING",
        },
        data: {
          status: nextStatus,
          note: resolvedNote,
          processedBy: params.adminId,
          processedAt: now,
        },
      });

      if (claimed.count === 0) {
        throw new EscrowInvariantError(
          "Yêu cầu rút tiền này đã được xử lý trước đó."
        );
      }

      if (params.action === "APPROVE") {
        return {
          id: req.id,
          userId: req.userId,
          withdrawalCode: req.withdrawalCode,
          bankName: req.bankName,
          note: resolvedNote,
          status: nextStatus,
          amount: toSafeVndNumber(req.amount),
          processedAt: now.toISOString(),
        };
      }

      // REJECT -> Refund amount back to availableBalance + write immutable WITHDRAWAL_REJECT_REFUND
      const wallet = await ensureWallet(tx, req.userId);
      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          availableBalance: { increment: req.amount },
        },
      });

      const refundKey = `wd-rej:${req.withdrawalCode || req.id}`;
      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          entryType: "WITHDRAWAL_REJECT_REFUND",
          bucket: "AVAILABLE",
          direction: "CREDIT",
          amount: req.amount,
          balanceAfter: updatedWallet.availableBalance,
          referenceCode: req.withdrawalCode || req.id,
          idempotencyKey: refundKey,
          note: rawNote || "Hoàn tiền lệnh rút bị từ chối về Ví khả dụng",
        },
      });

      return {
        id: req.id,
        userId: req.userId,
        withdrawalCode: req.withdrawalCode,
        bankName: req.bankName,
        note: resolvedNote,
        status: nextStatus,
        amount: toSafeVndNumber(req.amount),
        processedAt: now.toISOString(),
      };
    }, DB_TX_OPTIONS);
  });

  await Promise.all([
    recordUserActivity({
      userId: processedResult.userId,
      actionType:
        params.action === "APPROVE"
          ? "WITHDRAWAL_APPROVED"
          : "WITHDRAWAL_REJECTED",
      title:
        params.action === "APPROVE"
          ? `Admin đã chi lệnh rút ${processedResult.withdrawalCode || processedResult.id}`
          : `Admin từ chối & hoàn ví lệnh rút ${processedResult.withdrawalCode || processedResult.id}`,
      detail: `${processedResult.bankName} — ${processedResult.note}`,
      amountVnd: processedResult.amount,
    }),
    sendWithdrawalProcessedUserTelegram({
      userId: processedResult.userId,
      withdrawalCode: processedResult.withdrawalCode || processedResult.id,
      action: params.action,
      amount: processedResult.amount,
      bankName: processedResult.bankName,
      note: processedResult.note,
    }).catch(() => undefined),
  ]);

  return {
    id: processedResult.id,
    withdrawalCode: processedResult.withdrawalCode,
    status: processedResult.status,
    amount: processedResult.amount,
    processedAt: processedResult.processedAt,
  };
}
