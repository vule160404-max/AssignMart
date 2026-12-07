import crypto from "node:crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  assertPinNotLocked,
  clearPinFailures,
  recordPinFailure,
} from "@/lib/pin-rate-limit";
import { generatePublicAlias, toSafeVndNumber } from "@/lib/codes";
import { findBank } from "@/modules/payments/banks";
import { normalizeAccountNumber } from "@/modules/payments/vietqr";
import { recordUserActivity } from "@/modules/activity/activity.service";
import {
  getMemberPrimaryBadgeVi,
  resolveClientTierBySpend,
  type TierLevelNumber,
} from "@/lib/member-tiers";

export const SESSION_COOKIE_NAME = "uniescrow_session";
export const SESSION_HINT_COOKIE_NAME = "am_has_session";

export type UserRole = "CLIENT" | "MENTOR" | "ADMIN";

export const MAX_LOCKED_BANK_ACCOUNTS = 2;

export interface UserBankAccountDto {
  id: string;
  bankCode: string;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  status: string;
  publicCode: string;
  username?: string | null;
  displayAlias: string;
  phone?: string | null;
  emailVerified?: boolean;
  avatarUrl?: string | null;
  notifyEmail?: boolean;
  notifyTelegram?: boolean;
  telegramConnected?: boolean;
  telegramUsername?: string | null;
  onboardingCompleted?: boolean;
  hasWithdrawalPin?: boolean;
  bankAccounts?: UserBankAccountDto[];
  savedBankCode?: string | null;
  savedBankBin?: string | null;
  savedBankName?: string | null;
  savedBankAccountNo?: string | null;
  savedBankAccountHolder?: string | null;
  mentorUsername?: string | null;
  availableBalance: number;
  lockedClientEscrow: number;
  lockedMentorBond: number;
  pendingClearance: number;
  totalClientSpentVnd?: number;
  clientTierLevel?: TierLevelNumber;
  memberBadgeLabel?: string;
  mentorProfile: {
    username?: string | null;
    verificationStatus: string;
    tier: string;
    degreeLevel: string;
    verifiedBadgeLabel: string;
    specialties: string[];
    completedOrdersCount: number;
    onTimeRate: number;
    avgRating: number;
    reputationScore: number;
    isInHouse: boolean;
  } | null;
}

export class AuthError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

const RESERVED_USERNAMES = new Set([
  "admin",
  "root",
  "support",
  "assignmart",
  "system",
  "official",
  "moderator",
  "mod",
  "uniescrow",
]);

/**
 * Validates a Vietnamese mobile number (`0[35789]xxxxxxxx` or `+84[35789]xxxxxxxx`)
 * and normalizes to 10-digit `0...` format.
 */
export function validateVietnamesePhone(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  if (typeof raw !== "string" || !raw.trim()) {
    return {
      valid: false,
      error: "Vui lòng nhập số điện thoại di động hợp lệ.",
    };
  }
  const compact = raw.trim().replace(/\s+/g, "");
  const match = /^(?:0|\+84)([35789]\d{8})$/.exec(compact);
  if (!match) {
    return {
      valid: false,
      error:
        "Số điện thoại không hợp lệ. Vui lòng nhập số di động Việt Nam 10 số (03x, 05x, 07x, 08x, 09x hoặc +84...).",
    };
  }
  return {
    valid: true,
    normalized: `0${match[1]}`,
  };
}

/**
 * Validates strict English alphanumeric nickname for Mentors (`/^[a-zA-Z0-9]{3,24}$/`):
 * zero Vietnamese accents, zero spaces, zero symbols, and blocks reserved words.
 */
export function validateMentorEnglishUsername(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  if (typeof raw !== "string" || raw.length === 0) {
    return {
      valid: false,
      error: "Vui lòng nhập biệt danh tiếng Anh viết liền (3–24 ký tự).",
    };
  }
  if (/\s/.test(raw)) {
    return {
      valid: false,
      error: "Biệt danh không được chứa khoảng trắng (ví dụ hợp lệ: minhkhoa98).",
    };
  }
  if (/[^\x00-\x7F]/.test(raw)) {
    return {
      valid: false,
      error: "Biệt danh chỉ dùng chữ cái tiếng Anh không dấu và chữ số (a-z, 0-9).",
    };
  }
  if (raw.length < 3 || raw.length > 24) {
    return {
      valid: false,
      error: "Biệt danh phải có độ dài từ 3 đến 24 ký tự.",
    };
  }
  if (!/^[a-zA-Z0-9]{3,24}$/.test(raw)) {
    return {
      valid: false,
      error: "Biệt danh không được chứa dấu gạch dưới, gạch ngang hay ký tự đặc biệt.",
    };
  }
  const lower = raw.toLowerCase();
  if (RESERVED_USERNAMES.has(lower)) {
    return {
      valid: false,
      error: "Biệt danh này thuộc danh sách từ khóa hệ thống không được phép sử dụng.",
    };
  }
  return {
    valid: true,
    normalized: lower,
  };
}

const SESSION_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const KNOWN_INSECURE_DEFAULT_SECRETS = new Set([
  "uniescrow-hmac-secret-2026",
  "assignmart-withdrawal-hmac-secret-2026",
]);

function getSessionSecret(): string {
  const dedicated = process.env.SESSION_SECRET?.trim();
  if (dedicated && !KNOWN_INSECURE_DEFAULT_SECRETS.has(dedicated)) {
    return dedicated;
  }
  // Domain-separated fallback derived from Google OAuth client secret (isolated from GAS payment webhook secret)
  const oauthSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (oauthSecret) {
    return crypto
      .createHmac("sha256", oauthSecret)
      .update("assignmart:session-signing-key:v2")
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET (or GOOGLE_CLIENT_SECRET) must be configured in production."
    );
  }
  return "assignmart-local-dev-session-secret-only";
}

export function createSignedSessionToken(userId: string): string {
  const exp = Date.now() + SESSION_TOKEN_TTL_MS;
  const payload = Buffer.from(`${userId}:${exp}`, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`v2.${payload}`)
    .digest("hex");
  return `v2.${payload}.${sig}`;
}

export function verifySignedSessionToken(token: string | undefined | null): string | null {
  if (!token || !token.includes(".")) {
    return null;
  }

  // Signed v2 token format with explicit expiration: v2.<base64url(userId:exp)>.<hexSig>
  if (token.startsWith("v2.")) {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return null;
    }
    const [, payload, sig] = parts;
    if (!payload || !sig) {
      return null;
    }
    const expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(`v2.${payload}`)
      .digest("hex");
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    const colonIdx = decoded.lastIndexOf(":");
    if (colonIdx <= 0) {
      return null;
    }
    const userId = decoded.slice(0, colonIdx);
    const expMs = Number(decoded.slice(colonIdx + 1));
    if (!userId || !Number.isFinite(expMs) || expMs <= Date.now()) {
      return null;
    }
    return userId;
  }

  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function setSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const signed = createSignedSessionToken(userId);
  const isProd = process.env.NODE_ENV === "production";
  cookieStore.set(SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  // Non-sensitive hint cookie so static public pages avoid calling /api/auth/me for anonymous guests
  cookieStore.set(SESSION_HINT_COOKIE_NAME, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(SESSION_HINT_COOKIE_NAME);
}

function formatDisplayAlias(role: string, publicCode: string): string {
  const cleanCode = publicCode.trim().replace(/^#+/, "");
  const codeWithHash = `#${cleanCode}`;
  if (role === "ADMIN") {
    return `Admin ${codeWithHash}`;
  }
  if (role === "MENTOR") {
    return `Chuyên gia ${codeWithHash}`;
  }
  return `Khách hàng ${codeWithHash}`;
}

function parseSpecialtiesJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function validateWithdrawalPinFormat(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  if (typeof raw !== "string") {
    return { valid: false, error: "Vui lòng nhập mã PIN rút tiền gồm đúng 6 chữ số." };
  }
  const compact = raw.trim();
  if (!/^\d{6}$/.test(compact)) {
    return {
      valid: false,
      error: "Mã PIN rút tiền phải gồm đúng 6 chữ số (0–9), không chứa chữ cái hay khoảng trắng.",
    };
  }
  return { valid: true, normalized: compact };
}

export async function getSessionUserById(userId: string): Promise<SessionUser | null> {
  const [initialUser, clientSettledAgg] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        wallet: true,
        mentorProfile: true,
        bankAccounts: {
          orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        },
      },
    }),
    prisma.order.aggregate({
      where: {
        clientId: userId,
        status: "SETTLED",
      },
      _sum: { orderAmount: true },
    }),
  ]);

  let user = initialUser;

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  // Auto-sync configured Verified Contributor emails (e.g. leevu160404@gmail.com)
  // even on an existing active session cookie without requiring re-login.
  if (
    !isConfiguredAdminEmail(user.email) &&
    isConfiguredVerifiedMentorEmail(user.email) &&
    (user.role !== "MENTOR" || user.mentorProfile?.verificationStatus !== "VERIFIED")
  ) {
    const nextPublicCode = user.publicCode.startsWith("M-")
      ? user.publicCode
      : await generateUniquePublicCode("MENTOR");
    const syncUsername = user.username ?? user.mentorProfile?.username ?? null;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user!.id },
        data: {
          role: "MENTOR",
          publicCode: nextPublicCode,
        },
      });
      await tx.mentorProfile.upsert({
        where: { userId: user!.id },
        update: {
          verificationStatus: "VERIFIED",
          tier:
            user!.mentorProfile?.tier &&
            user!.mentorProfile.tier !== "TIER_1_NOVICE"
              ? user!.mentorProfile.tier
              : "TIER_2_VERIFIED",
          verifiedBadgeLabel:
            user!.mentorProfile?.verifiedBadgeLabel &&
            !user!.mentorProfile.verifiedBadgeLabel.includes("Chờ")
              ? user!.mentorProfile.verifiedBadgeLabel
              : "Cộng tác viên Chính thức",
          ...(syncUsername ? { username: syncUsername } : {}),
        },
        create: {
          userId: user!.id,
          ...(syncUsername ? { username: syncUsername } : {}),
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Cử nhân",
          verifiedBadgeLabel: "Cộng tác viên Chính thức",
          bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
          specialties: JSON.stringify([
            "Kinh tế & Quản trị",
            "Phân tích dữ liệu",
            "Tư vấn học thuật",
          ]),
        },
      });
    });

    const refreshed = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        wallet: true,
        mentorProfile: true,
        bankAccounts: {
          orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        },
      },
    });
    if (refreshed) {
      user = refreshed;
    }
  }

  const totalClientSpentVnd = toSafeVndNumber(
    clientSettledAgg._sum.orderAmount ?? 0n
  );
  const clientTierMeta = resolveClientTierBySpend(totalClientSpentVnd);
  const memberBadgeLabel = getMemberPrimaryBadgeVi({
    role: user.role,
    totalClientSpentVnd,
    mentorProfile: user.mentorProfile,
  });

  const resolvedUsername = user.username ?? user.mentorProfile?.username ?? null;
  const bankAccounts: UserBankAccountDto[] = user.bankAccounts.map((acc) => ({
    id: acc.id,
    bankCode: acc.bankCode,
    bankBin: acc.bankBin,
    bankName: acc.bankName,
    accountNumber: acc.accountNumber,
    accountHolder: acc.accountHolder,
    isPrimary: acc.isPrimary,
    createdAt: acc.createdAt.toISOString(),
  }));

  return {
    id: user.id,
    email: user.email,
    role: user.role as UserRole,
    status: user.status,
    publicCode: user.publicCode,
    username: resolvedUsername,
    displayAlias: formatDisplayAlias(user.role, user.publicCode),
    phone: user.phone ?? null,
    emailVerified: user.emailVerified,
    avatarUrl: user.avatarUrl ?? null,
    notifyEmail: user.notifyEmail,
    notifyTelegram: user.notifyTelegram,
    telegramConnected: Boolean(user.telegramChatId),
    telegramUsername: user.telegramUsername ?? null,
    onboardingCompleted: user.onboardingCompleted,
    hasWithdrawalPin: Boolean(user.withdrawalPinHash),
    bankAccounts,
    savedBankCode: bankAccounts[0]?.bankCode ?? user.savedBankCode ?? null,
    savedBankBin: bankAccounts[0]?.bankBin ?? user.savedBankBin ?? null,
    savedBankName: bankAccounts[0]?.bankName ?? user.savedBankName ?? null,
    savedBankAccountNo: bankAccounts[0]?.accountNumber ?? user.savedBankAccountNo ?? null,
    savedBankAccountHolder:
      bankAccounts[0]?.accountHolder ?? user.savedBankAccountHolder ?? null,
    mentorUsername: resolvedUsername,
    availableBalance: toSafeVndNumber(user.wallet?.availableBalance ?? 0n),
    lockedClientEscrow: toSafeVndNumber(user.wallet?.lockedClientEscrow ?? 0n),
    lockedMentorBond: toSafeVndNumber(user.wallet?.lockedMentorBond ?? 0n),
    pendingClearance: toSafeVndNumber(user.wallet?.pendingClearance ?? 0n),
    totalClientSpentVnd,
    clientTierLevel: clientTierMeta.level,
    memberBadgeLabel,
    mentorProfile: user.mentorProfile
      ? {
          username: user.mentorProfile.username ?? null,
          verificationStatus: user.mentorProfile.verificationStatus,
          tier: user.mentorProfile.tier,
          degreeLevel: user.mentorProfile.degreeLevel,
          verifiedBadgeLabel: user.mentorProfile.verifiedBadgeLabel,
          specialties: parseSpecialtiesJson(user.mentorProfile.specialties),
          completedOrdersCount: user.mentorProfile.completedOrdersCount,
          onTimeRate: user.mentorProfile.onTimeRate,
          avgRating: user.mentorProfile.avgRating,
          reputationScore: user.mentorProfile.reputationScore,
          isInHouse: user.mentorProfile.isInHouse,
        }
      : null,
  };
}

export function isUserOnboardingComplete(
  user: Pick<
    SessionUser,
    "role" | "onboardingCompleted" | "username" | "mentorUsername" | "phone"
  > | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  const uname = user.username ?? user.mentorUsername ?? null;
  return Boolean(user.onboardingCompleted && uname && user.phone);
}

const getRequestScopedCurrentUser = cache(
  async (): Promise<SessionUser | null> => {
    try {
      const cookieStore = await cookies();
      const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      const userId = verifySignedSessionToken(rawToken);
      if (!userId) {
        return null;
      }
      return await getSessionUserById(userId);
    } catch {
      return null;
    }
  }
);

export async function getCurrentUser(): Promise<SessionUser | null> {
  return getRequestScopedCurrentUser();
}

export async function requireSessionUserId(): Promise<string> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySignedSessionToken(rawToken);
  if (!userId) {
    throw new AuthError("Vui lòng đăng nhập để tiếp tục.", 401);
  }
  return userId;
}

export async function requireRole(
  roles?: ReadonlyArray<UserRole | string>
): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Vui lòng đăng nhập để tiếp tục.", 401);
  }
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    throw new AuthError("Bạn không có quyền truy cập khu vực này.", 403);
  }
  return user;
}

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  const rawList = process.env.ADMIN_EMAILS || "vule160404@gmail.com";
  const adminSet = new Set(
    rawList
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
  return adminSet.has(normalized);
}

export function isConfiguredVerifiedMentorEmail(email: string): boolean {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  const rawList =
    process.env.VERIFIED_MENTOR_EMAILS || "leevu160404@gmail.com";
  const mentorSet = new Set(
    rawList
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
  return mentorSet.has(normalized);
}

export async function authenticateWithPassword(
  email: string,
  password: string
): Promise<SessionUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (isConfiguredAdminEmail(normalizedEmail)) {
    throw new AuthError(
      "Tài khoản Quản trị viên chỉ cho phép đăng nhập xác thực qua Google.",
      403
    );
  }
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!user) {
    throw new AuthError("Email hoặc mật khẩu không chính xác.", 401);
  }
  if (user.status === "BANNED") {
    throw new AuthError("Tài khoản đã bị khóa vĩnh viễn do vi phạm quy chế.", 403);
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new AuthError("Email hoặc mật khẩu không chính xác.", 401);
  }
  const sessionUser = await getSessionUserById(user.id);
  if (!sessionUser) {
    throw new AuthError("Không thể khởi tạo phiên đăng nhập.", 401);
  }
  return sessionUser;
}

export async function generateUniquePublicCode(
  role: "CLIENT" | "MENTOR"
): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidateSeq =
      role === "CLIENT"
        ? crypto.randomInt(1050, 9990)
        : crypto.randomInt(105, 999);
    const candidate = generatePublicAlias(role, candidateSeq);
    const exists = await prisma.user.findUnique({
      where: { publicCode: candidate },
      select: { id: true },
    });
    if (!exists) {
      return candidate;
    }
  }
  const fallbackSeq =
    role === "CLIENT"
      ? crypto.randomInt(10000, 99999)
      : crypto.randomInt(1000, 9999);
  return generatePublicAlias(role, fallbackSeq);
}

export async function assertUsernameAvailable(
  normalized: string,
  excludeUserId?: string
): Promise<void> {
  const [userConflict, mentorConflict] = await Promise.all([
    prisma.user.findFirst({
      where: {
        username: normalized,
        ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
      },
      select: { id: true },
    }),
    prisma.mentorProfile.findFirst({
      where: {
        username: normalized,
        ...(excludeUserId ? { NOT: { userId: excludeUserId } } : {}),
      },
      select: { id: true },
    }),
  ]);

  if (userConflict || mentorConflict) {
    throw new AuthError(
      "Username này đã có người sử dụng, vui lòng chọn tên khác.",
      409
    );
  }
}

export async function setUserUsername(params: {
  userId: string;
  username: string;
}): Promise<SessionUser> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: { mentorProfile: true },
  });
  if (!user) {
    throw new AuthError("Không tìm thấy tài khoản người dùng.", 404);
  }

  const existingUsername = user.username ?? user.mentorProfile?.username ?? null;
  if (existingUsername) {
    throw new AuthError(
      "Username đã được thiết lập cố định và không thể thay đổi.",
      403
    );
  }

  const uRes = validateMentorEnglishUsername(params.username ?? "");
  if (!uRes.valid || !uRes.normalized) {
    throw new AuthError(uRes.error || "Username không hợp lệ.", 400);
  }

  await assertUsernameAvailable(uRes.normalized, params.userId);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { username: uRes.normalized },
    });
    if (user.mentorProfile) {
      await tx.mentorProfile.update({
        where: { userId: user.id },
        data: { username: uRes.normalized },
      });
    }
  });

  await recordUserActivity({
    userId: user.id,
    actorRole: user.role,
    actionType: "USERNAME_SET",
    title: `Đã đặt Username @${uRes.normalized}`,
    detail: `Tài khoản #${user.publicCode} thiết lập Username cố định @${uRes.normalized}.`,
  });

  const updated = await getSessionUserById(user.id);
  if (!updated) {
    throw new AuthError("Không thể cập nhật Username.", 500);
  }
  return updated;
}

export async function registerUserAccount(params: {
  email: string;
  password: string;
  role: "CLIENT" | "MENTOR";
  phone?: string;
  username?: string;
  strictOnboarding?: boolean;
  degreeLevel?: string;
  specialties?: string[];
}): Promise<SessionUser> {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new AuthError("Email không hợp lệ.", 400);
  }
  if (isConfiguredAdminEmail(normalizedEmail)) {
    throw new AuthError(
      "Email Quản trị viên đã được bảo vệ, vui lòng bấm Đăng nhập bằng Google.",
      403
    );
  }
  if (!params.password || params.password.length < 6) {
    throw new AuthError("Mật khẩu phải có ít nhất 6 ký tự.", 400);
  }

  let normalizedPhone: string | null = null;
  if (params.strictOnboarding || (params.phone && params.phone.trim())) {
    const phoneCheck = validateVietnamesePhone(params.phone ?? "");
    if (!phoneCheck.valid || !phoneCheck.normalized) {
      throw new AuthError(phoneCheck.error || "Số điện thoại không hợp lệ.", 400);
    }
    normalizedPhone = phoneCheck.normalized;
  }

  let normalizedUsername: string | null = null;
  if (
    (params.role === "MENTOR" && params.strictOnboarding) ||
    (params.username !== undefined && params.username.trim() !== "")
  ) {
    const userCheck = validateMentorEnglishUsername(params.username ?? "");
    if (!userCheck.valid || !userCheck.normalized) {
      throw new AuthError(userCheck.error || "Biệt danh không hợp lệ.", 400);
    }
    await assertUsernameAvailable(userCheck.normalized);
    normalizedUsername = userCheck.normalized;
  }

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existing) {
    throw new AuthError("Email này đã được đăng ký trên hệ thống.", 409);
  }

  const passwordHash = await hashPassword(params.password);
  const publicCode = await generateUniquePublicCode(params.role);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        role: params.role,
        status: "ACTIVE",
        publicCode,
        username: normalizedUsername,
        phone: normalizedPhone,
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
        ...(params.role === "MENTOR"
          ? {
              mentorProfile: {
                create: {
                  username: normalizedUsername,
                  verificationStatus: "PENDING",
                  tier: "TIER_1_NOVICE",
                  degreeLevel: params.degreeLevel || "Cử nhân",
                  verifiedBadgeLabel: "Chờ duyệt bằng cấp",
                  specialties: JSON.stringify(params.specialties ?? []),
                },
              },
            }
          : {}),
      },
    });
    return user;
  });

  await recordUserActivity({
    userId: created.id,
    actorRole: params.role,
    actionType: "ACCOUNT_REGISTERED",
    title: `Đăng ký tài khoản mới (${params.role === "MENTOR" ? "Chuyên gia" : "Khách hàng"})`,
    detail: normalizedUsername
      ? `Mã #${publicCode} — Username @${normalizedUsername}`
      : `Mã #${publicCode} — Chờ thiết lập Username`,
  });

  const sessionUser = await getSessionUserById(created.id);
  if (!sessionUser) {
    throw new AuthError("Lỗi khởi tạo tài khoản.", 500);
  }
  return sessionUser;
}

export async function authenticateOrCreateGoogleUser(params: {
  googleId: string;
  email: string;
  name?: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}): Promise<SessionUser> {
  const cleanGoogleId = params.googleId.trim();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!cleanGoogleId || !normalizedEmail || !normalizedEmail.includes("@")) {
    throw new AuthError("Thông tin tài khoản Google không hợp lệ.", 400);
  }
  if (params.emailVerified !== true) {
    throw new AuthError(
      "Email Google chưa được xác minh nên không thể đăng nhập.",
      403
    );
  }

  const isAdminGoogle = isConfiguredAdminEmail(normalizedEmail);
  const isVerifiedMentorGoogle =
    !isAdminGoogle && isConfiguredVerifiedMentorEmail(normalizedEmail);

  let existing = await prisma.user.findUnique({
    where: { googleId: cleanGoogleId },
    include: { mentorProfile: true },
  });
  if (!existing) {
    existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { mentorProfile: true },
    });
  }

  if (existing) {
    if (existing.status !== "ACTIVE") {
      throw new AuthError(
        existing.status === "SUSPENDED"
          ? "Tài khoản đang bị tạm khóa. Vui lòng liên hệ Quản trị viên."
          : "Tài khoản đã bị khóa do vi phạm quy định.",
        403
      );
    }
    const nextMentorCode =
      isVerifiedMentorGoogle && !existing.publicCode.startsWith("M-")
        ? await generateUniquePublicCode("MENTOR")
        : existing.publicCode;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          googleId: existing.googleId || cleanGoogleId,
          emailVerified: true,
          avatarUrl: params.avatarUrl ?? existing.avatarUrl,
          ...(isAdminGoogle
            ? {
                role: "ADMIN",
                onboardingCompleted: true,
              }
            : isVerifiedMentorGoogle
              ? {
                  role: "MENTOR",
                  publicCode: nextMentorCode,
                }
              : {}),
        },
      });

      if (isAdminGoogle) {
        await tx.wallet.upsert({
          where: { userId: existing.id },
          update: {},
          create: {
            userId: existing.id,
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        });
        await tx.mentorProfile.upsert({
          where: { userId: existing.id },
          update: {
            tier: "IN_HOUSE_ADMIN",
            verificationStatus: "VERIFIED",
            isInHouse: true,
          },
          create: {
            userId: existing.id,
            username: "assignmartadmin",
            verificationStatus: "VERIFIED",
            tier: "IN_HOUSE_ADMIN",
            degreeLevel: "Ban Chuyên Môn",
            verifiedBadgeLabel: "Ban Chuyên Môn Sàn",
            bio: "Đội ngũ chuyên môn trực tiếp kiểm định và thực hiện đơn trên AssignMart.",
            specialties: JSON.stringify(["Kinh tế lượng", "Luận văn", "Khoa học dữ liệu"]),
            isInHouse: true,
          },
        });
      } else if (isVerifiedMentorGoogle) {
        const existingUname =
          existing.username ?? existing.mentorProfile?.username ?? null;
        await tx.wallet.upsert({
          where: { userId: existing.id },
          update: {},
          create: {
            userId: existing.id,
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        });
        await tx.mentorProfile.upsert({
          where: { userId: existing.id },
          update: {
            verificationStatus: "VERIFIED",
            tier:
              existing.mentorProfile?.tier &&
              existing.mentorProfile.tier !== "TIER_1_NOVICE"
                ? existing.mentorProfile.tier
                : "TIER_2_VERIFIED",
            verifiedBadgeLabel:
              existing.mentorProfile?.verifiedBadgeLabel &&
              !existing.mentorProfile.verifiedBadgeLabel.includes("Chờ")
                ? existing.mentorProfile.verifiedBadgeLabel
                : "Cộng tác viên Chính thức",
            ...(existingUname ? { username: existingUname } : {}),
          },
          create: {
            userId: existing.id,
            ...(existingUname ? { username: existingUname } : {}),
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
            degreeLevel: "Cử nhân",
            verifiedBadgeLabel: "Cộng tác viên Chính thức",
            bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
            specialties: JSON.stringify([
              "Kinh tế & Quản trị",
              "Phân tích dữ liệu",
              "Tư vấn học thuật",
            ]),
          },
        });
      }
    });
    const sessionUser = await getSessionUserById(existing.id);
    if (!sessionUser) {
      throw new AuthError("Không thể khởi tạo phiên đăng nhập Google.", 500);
    }
    return sessionUser;
  }

  const randomPasswordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));
  let publicCode: string;
  if (isAdminGoogle) {
    const m001Taken = await prisma.user.findUnique({ where: { publicCode: "M-001" } });
    publicCode = m001Taken ? await generateUniquePublicCode("MENTOR") : "M-001";
  } else if (isVerifiedMentorGoogle) {
    publicCode = await generateUniquePublicCode("MENTOR");
  } else {
    publicCode = await generateUniquePublicCode("CLIENT");
  }

  const created = await prisma.$transaction(async (tx) => {
    return tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash: randomPasswordHash,
        role: isAdminGoogle ? "ADMIN" : isVerifiedMentorGoogle ? "MENTOR" : "CLIENT",
        status: "ACTIVE",
        publicCode,
        googleId: cleanGoogleId,
        emailVerified: Boolean(params.emailVerified ?? true),
        avatarUrl: params.avatarUrl ?? null,
        onboardingCompleted: isAdminGoogle ? true : false,
        wallet: {
          create: {
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
        ...(isAdminGoogle
          ? {
              mentorProfile: {
                create: {
                  username: "assignmartadmin",
                  verificationStatus: "VERIFIED",
                  tier: "IN_HOUSE_ADMIN",
                  degreeLevel: "Ban Chuyên Môn",
                  verifiedBadgeLabel: "Ban Chuyên Môn Sàn",
                  bio: "Đội ngũ chuyên môn trực tiếp kiểm định và thực hiện đơn trên AssignMart.",
                  specialties: JSON.stringify(["Kinh tế lượng", "Luận văn", "Khoa học dữ liệu"]),
                  isInHouse: true,
                },
              },
            }
          : isVerifiedMentorGoogle
            ? {
                mentorProfile: {
                  create: {
                    verificationStatus: "VERIFIED",
                    tier: "TIER_2_VERIFIED",
                    degreeLevel: "Cử nhân",
                    verifiedBadgeLabel: "Cộng tác viên Chính thức",
                    bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
                    specialties: JSON.stringify([
                      "Kinh tế & Quản trị",
                      "Phân tích dữ liệu",
                      "Tư vấn học thuật",
                    ]),
                  },
                },
              }
            : {}),
      },
    });
  });

  await recordUserActivity({
    userId: created.id,
    actorRole: isAdminGoogle ? "ADMIN" : isVerifiedMentorGoogle ? "MENTOR" : "CLIENT",
    actionType: "ACCOUNT_REGISTERED",
    title: `Đăng ký tài khoản mới qua Google (${
      isAdminGoogle ? "Quản trị" : isVerifiedMentorGoogle ? "Cộng tác viên" : "Khách hàng"
    })`,
    detail: `Mã #${publicCode} — Email ${normalizedEmail}`,
  });

  const sessionUser = await getSessionUserById(created.id);
  if (!sessionUser) {
    throw new AuthError("Lỗi khởi tạo tài khoản Google.", 500);
  }
  return sessionUser;
}

function validateOptionalBankFields(params: {
  bankCode?: string;
  bankAccountNo?: string;
  bankAccountHolder?: string;
}) {
  const hasAny = Boolean(
    params.bankCode?.trim() ||
      params.bankAccountNo?.trim() ||
      params.bankAccountHolder?.trim()
  );
  if (!hasAny) {
    return null;
  }
  const bank = findBank(params.bankCode || "");
  if (!bank) {
    throw new AuthError("Ngân hàng không thuộc danh sách 42 ngân hàng NAPAS hỗ trợ.", 400);
  }
  const cleanAcc = normalizeAccountNumber(params.bankAccountNo || "");
  if (!/^[A-Za-z0-9]{6,22}$/.test(cleanAcc)) {
    throw new AuthError("Số tài khoản ngân hàng phải gồm 6–22 ký tự chữ hoặc số.", 400);
  }
  const cleanHolder = (params.bankAccountHolder || "").trim().toUpperCase();
  if (cleanHolder.length < 3 || cleanHolder.length > 80) {
    throw new AuthError("Tên chủ tài khoản ngân hàng phải từ 3 đến 80 ký tự.", 400);
  }
  return {
    savedBankCode: bank.code,
    savedBankBin: bank.bin,
    savedBankName: bank.shortName,
    savedBankAccountNo: cleanAcc,
    savedBankAccountHolder: cleanHolder,
  };
}

export async function completeUserOnboarding(params: {
  userId: string;
  role?: "CLIENT" | "MENTOR";
  phone: string;
  username?: string;
  degreeLevel?: string;
  bio?: string;
  specialties?: string[];
  bankCode?: string;
  bankAccountNo?: string;
  bankAccountHolder?: string;
}): Promise<SessionUser> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: { mentorProfile: true },
  });
  if (!user) {
    throw new AuthError("Không tìm thấy tài khoản người dùng.", 404);
  }

  const phoneRes = validateVietnamesePhone(params.phone);
  if (!phoneRes.valid || !phoneRes.normalized) {
    throw new AuthError(phoneRes.error || "Số điện thoại không hợp lệ.", 400);
  }

  const isPreVerifiedMentor =
    user.mentorProfile?.verificationStatus === "VERIFIED" ||
    isConfiguredVerifiedMentorEmail(user.email);
  const targetRole: "CLIENT" | "MENTOR" = isPreVerifiedMentor
    ? "MENTOR"
    : params.role === "MENTOR"
      ? "MENTOR"
      : params.role === "CLIENT"
        ? "CLIENT"
        : user.role === "MENTOR"
          ? "MENTOR"
          : "CLIENT";
  if (
    params.role &&
    user.role !== "ADMIN" &&
    user.onboardingCompleted &&
    targetRole !== user.role
  ) {
    throw new AuthError(
      "Vai trò tài khoản đã được khóa cố định ngay khi thiết lập ban đầu và không thể thay đổi.",
      403
    );
  }

  const existingUsername = user.username ?? user.mentorProfile?.username ?? null;
  let cleanUsername: string | null = existingUsername;

  if (params.username !== undefined && params.username.trim() !== "") {
    if (existingUsername) {
      if (params.username.trim().toLowerCase() !== existingUsername.toLowerCase()) {
        throw new AuthError(
          "Username đã được thiết lập cố định và không thể thay đổi.",
          403
        );
      }
      cleanUsername = existingUsername;
    } else {
      const uRes = validateMentorEnglishUsername(params.username);
      if (!uRes.valid || !uRes.normalized) {
        throw new AuthError(uRes.error || "Username không hợp lệ.", 400);
      }
      await assertUsernameAvailable(uRes.normalized, user.id);
      cleanUsername = uRes.normalized;
    }
  } else if (!cleanUsername) {
    throw new AuthError(
      "Vui lòng đặt Username tiếng Anh (3–24 ký tự a-z, 0-9) trước khi tiếp tục.",
      400
    );
  }

  let nextPublicCode = user.publicCode;
  if (user.role !== "ADMIN") {
    if (targetRole === "MENTOR" && !user.publicCode.startsWith("M-")) {
      nextPublicCode = await generateUniquePublicCode("MENTOR");
    } else if (targetRole === "CLIENT" && !user.publicCode.startsWith("K-")) {
      nextPublicCode = await generateUniquePublicCode("CLIENT");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        role: user.role === "ADMIN" ? "ADMIN" : targetRole,
        publicCode: nextPublicCode,
        username: cleanUsername,
        phone: phoneRes.normalized,
        onboardingCompleted: true,
      },
    });

    if (targetRole === "MENTOR") {
      await tx.mentorProfile.upsert({
        where: { userId: user.id },
        update: {
          username: cleanUsername,
          ...(params.degreeLevel ? { degreeLevel: params.degreeLevel.trim() } : {}),
          ...(params.bio !== undefined ? { bio: params.bio.trim() } : {}),
          ...(params.specialties
            ? { specialties: JSON.stringify(params.specialties) }
            : {}),
        },
        create: {
          userId: user.id,
          username: cleanUsername,
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
          degreeLevel: params.degreeLevel?.trim() || "Cử nhân",
          verifiedBadgeLabel: "Chờ duyệt bằng cấp",
          bio: params.bio?.trim() || "",
          specialties: JSON.stringify(params.specialties ?? []),
        },
      });
    }
  });

  await recordUserActivity({
    userId: user.id,
    actorRole: user.role === "ADMIN" ? "ADMIN" : targetRole,
    actionType: "USERNAME_SET",
    title: `Hoàn tất hồ sơ & khóa vai trò (${targetRole === "MENTOR" ? "Cộng tác viên" : "Khách đặt bài"})`,
    detail: `Mã #${nextPublicCode} — Username cố định @${cleanUsername}`,
  });

  const updated = await getSessionUserById(user.id);
  if (!updated) {
    throw new AuthError("Không thể cập nhật hồ sơ.", 500);
  }
  return updated;
}

export async function addLockedBankAccount(params: {
  userId: string;
  bankCode: string;
  accountNumber: string;
  accountHolder: string;
  pin: string;
  confirmPin?: string;
}): Promise<{ bankAccount: UserBankAccountDto; user: SessionUser }> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: {
      bankAccounts: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
    },
  });
  if (!user) {
    throw new AuthError("Không tìm thấy tài khoản người dùng.", 404);
  }

  if (user.bankAccounts.length >= MAX_LOCKED_BANK_ACCOUNTS) {
    throw new AuthError(
      `Mỗi tài khoản chỉ được lưu tối đa ${MAX_LOCKED_BANK_ACCOUNTS} tài khoản ngân hàng nhận tiền cố định.`,
      400
    );
  }

  const bankData = validateOptionalBankFields({
    bankCode: params.bankCode,
    bankAccountNo: params.accountNumber,
    bankAccountHolder: params.accountHolder,
  });
  if (!bankData) {
    throw new AuthError("Vui lòng nhập đầy đủ ngân hàng, số tài khoản và tên chủ tài khoản.", 400);
  }

  const duplicate = user.bankAccounts.find(
    (acc) =>
      acc.bankCode.toUpperCase() === bankData.savedBankCode.toUpperCase() &&
      normalizeAccountNumber(acc.accountNumber) === bankData.savedBankAccountNo
  );
  if (duplicate) {
    throw new AuthError("Tài khoản ngân hàng này đã được lưu cố định trước đó.", 409);
  }

  const pinCheck = validateWithdrawalPinFormat(params.pin);
  if (!pinCheck.valid || !pinCheck.normalized) {
    throw new AuthError(pinCheck.error || "Mã PIN rút tiền không hợp lệ.", 400);
  }
  const cleanPin = pinCheck.normalized;

  let nextPinHashToSet: string | null = null;
  const isFirstAccount = user.bankAccounts.length === 0;

  if (isFirstAccount && !user.withdrawalPinHash) {
    if (
      params.confirmPin !== undefined &&
      params.confirmPin.trim() !== cleanPin
    ) {
      throw new AuthError("Mã PIN xác nhận không khớp với mã PIN 6 số bạn vừa nhập.", 400);
    }
    nextPinHashToSet = await hashPassword(cleanPin);
  } else {
    if (!user.withdrawalPinHash) {
      throw new AuthError(
        "Tài khoản chưa có mã PIN rút tiền 6 số. Vui lòng liên hệ quản trị viên.",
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
    const pinMatched = await verifyPassword(cleanPin, user.withdrawalPinHash);
    if (!pinMatched) {
      const fail = await recordPinFailure(user.id);
      throw new AuthError(
        fail.locked
          ? "Bạn đã nhập sai mã PIN 5 lần liên tiếp. Tính năng xác thực PIN tạm khóa 15 phút."
          : `Mã PIN rút tiền 6 số không chính xác (còn ${fail.remainingAttempts} lần thử).`,
        fail.locked ? 429 : 403
      );
    }
    await clearPinFailures(user.id);
  }

  const created = await prisma.$transaction(async (tx) => {
    const existingAccounts = await tx.userBankAccount.findMany({
      where: { userId: user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });
    if (existingAccounts.length >= MAX_LOCKED_BANK_ACCOUNTS) {
      throw new AuthError(
        `Mỗi tài khoản chỉ được lưu tối đa ${MAX_LOCKED_BANK_ACCOUNTS} tài khoản ngân hàng nhận tiền cố định.`,
        400
      );
    }
    const dupInTx = existingAccounts.find(
      (acc) =>
        acc.bankCode.toUpperCase() === bankData.savedBankCode.toUpperCase() &&
        normalizeAccountNumber(acc.accountNumber) === bankData.savedBankAccountNo
    );
    if (dupInTx) {
      throw new AuthError(
        "Tài khoản ngân hàng này đã được lưu cố định trước đó.",
        409
      );
    }
    const isActuallyFirst = existingAccounts.length === 0;

    const account = await tx.userBankAccount.create({
      data: {
        userId: user.id,
        bankCode: bankData.savedBankCode,
        bankBin: bankData.savedBankBin,
        bankName: bankData.savedBankName,
        accountNumber: bankData.savedBankAccountNo,
        accountHolder: bankData.savedBankAccountHolder,
        isPrimary: isActuallyFirst,
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        ...(nextPinHashToSet && isActuallyFirst
          ? { withdrawalPinHash: nextPinHashToSet }
          : {}),
        ...(isActuallyFirst ? bankData : {}),
      },
    });

    return account;
  });

  await recordUserActivity({
    userId: user.id,
    actorRole: user.role,
    actionType: "BANK_ACCOUNT_LOCKED",
    title: isFirstAccount
      ? `Khóa tài khoản nhận tiền #1 (${created.bankName}) & mã PIN vĩnh viễn`
      : `Thêm & khóa tài khoản nhận tiền #2 (${created.bankName})`,
    detail: `STK ${created.accountNumber} — ${created.accountHolder}`,
  });

  const updated = await getSessionUserById(user.id);
  if (!updated) {
    throw new AuthError("Không thể cập nhật thông tin ngân hàng.", 500);
  }

  return {
    bankAccount: {
      id: created.id,
      bankCode: created.bankCode,
      bankBin: created.bankBin,
      bankName: created.bankName,
      accountNumber: created.accountNumber,
      accountHolder: created.accountHolder,
      isPrimary: created.isPrimary,
      createdAt: created.createdAt.toISOString(),
    },
    user: updated,
  };
}

export async function updateUserProfileAndBankSettings(params: {
  userId: string;
  phone?: string;
  notifyEmail?: boolean;
  notifyTelegram?: boolean;
  disconnectTelegram?: boolean;
  username?: string;
  bankCode?: string;
  bankAccountNo?: string;
  bankAccountHolder?: string;
}): Promise<SessionUser> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    include: { mentorProfile: true },
  });
  if (!user) {
    throw new AuthError("Không tìm thấy tài khoản.", 404);
  }

  const hasBankAttempt = Boolean(
    params.bankCode?.trim() ||
      params.bankAccountNo?.trim() ||
      params.bankAccountHolder?.trim()
  );
  if (hasBankAttempt) {
    throw new AuthError(
      "Tài khoản ngân hàng nhận tiền được khóa cố định. Vui lòng thiết lập hoặc thêm tài khoản nhận tiền thứ 2 kèm mã PIN rút tiền 6 số.",
      403
    );
  }

  let normalizedPhone: string | undefined;
  if (params.phone !== undefined && params.phone.trim() !== "") {
    const pRes = validateVietnamesePhone(params.phone);
    if (!pRes.valid || !pRes.normalized) {
      throw new AuthError(pRes.error || "Số điện thoại không hợp lệ.", 400);
    }
    normalizedPhone = pRes.normalized;
  }

  const existingUsername = user.username ?? user.mentorProfile?.username ?? null;
  let normalizedUsername: string | undefined;
  if (params.username !== undefined && params.username.trim() !== "") {
    if (existingUsername) {
      if (params.username.trim().toLowerCase() !== existingUsername.toLowerCase()) {
        throw new AuthError(
          "Username đã được thiết lập cố định và không thể thay đổi.",
          403
        );
      }
    } else {
      const uRes = validateMentorEnglishUsername(params.username);
      if (!uRes.valid || !uRes.normalized) {
        throw new AuthError(uRes.error || "Biệt danh không hợp lệ.", 400);
      }
      await assertUsernameAvailable(uRes.normalized, user.id);
      normalizedUsername = uRes.normalized;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        ...(normalizedUsername !== undefined
          ? { username: normalizedUsername }
          : {}),
        ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
        ...(typeof params.notifyEmail === "boolean"
          ? { notifyEmail: params.notifyEmail }
          : {}),
        ...(typeof params.notifyTelegram === "boolean"
          ? { notifyTelegram: params.notifyTelegram }
          : {}),
        ...(params.disconnectTelegram
          ? { telegramChatId: null, telegramUsername: null }
          : {}),
      },
    });

    if (normalizedUsername !== undefined && user.mentorProfile) {
      await tx.mentorProfile.update({
        where: { userId: user.id },
        data: { username: normalizedUsername },
      });
    }
  });

  if (normalizedUsername !== undefined) {
    await recordUserActivity({
      userId: user.id,
      actorRole: user.role,
      actionType: "USERNAME_SET",
      title: `Đã đặt Username cố định @${normalizedUsername}`,
      detail: `Tài khoản #${user.publicCode} thiết lập Username cố định.`,
    });
  }

  const updated = await getSessionUserById(user.id);
  if (!updated) {
    throw new AuthError("Lỗi cập nhật thông tin tài khoản.", 500);
  }
  return updated;
}

export async function switchUserRole(_params: {
  userId: string;
  role: "CLIENT" | "MENTOR";
}): Promise<SessionUser> {
  throw new AuthError(
    "Mỗi tài khoản chỉ chọn 1 vai trò cố định ngay từ đầu (Khách đặt bài hoặc Cộng tác viên) và không thể chuyển đổi.",
    403
  );
}

export async function switchDemoPersonaByEmail(email: string): Promise<SessionUser> {
  if (
    process.env.NODE_ENV !== "test" ||
    process.env.DISABLE_DEMO_SWITCH === "true"
  ) {
    throw new AuthError("Chức năng tài khoản dùng thử đã bị vô hiệu hóa hoàn toàn.", 403);
  }
  const normalizedEmail = (email ?? "").trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.endsWith("@uniescrow.local")) {
    throw new AuthError(
      "Chỉ cho phép chuyển đổi nhanh các tài khoản dùng thử (@uniescrow.local).",
      403
    );
  }
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!user) {
    throw new AuthError(`Không tìm thấy tài khoản demo: ${normalizedEmail}`, 404);
  }
  await setSessionCookie(user.id);
  const sessionUser = await getSessionUserById(user.id);
  if (!sessionUser) {
    throw new AuthError("Tài khoản không khả dụng.", 403);
  }
  return sessionUser;
}
