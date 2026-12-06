import { BRAND_CONFIG, calculateRequiredMentorBond } from "@/config/brand";
import { prisma } from "@/lib/db";
import { toSafeVndNumber } from "@/lib/codes";
import type { SessionUser } from "@/lib/auth";
import {
  isVirtualSeedEmail,
  sanitizeSeedPrivateInstructionsForMentor,
} from "@/modules/community/seed-orders.service";

export interface PublicOrderCardDto {
  id: string;
  orderCode: string;
  title: string;
  publicSummary: string;
  academicLevel: string;
  categorySlug: string;
  categoryName: string;
  status: string;
  orderAmount: number;
  escrowLockedAmount: number;
  isClientEscrow100Locked: boolean;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  clientAlias: string;
  mentorAlias: string | null;
  deadlineAt: string;
  isUrgent: boolean;
  viewsCount: number;
  reviewStars: number | null;
  createdAt: string;
}

export interface PublicOrderDetailDto extends PublicOrderCardDto {
  platformFeeBps: number;
  estimatedMentorNetPayout: number;
  heartbeat50DueAt: string | null;
  heartbeat50DoneAt: string | null;
  heartbeat80DueAt: string | null;
  heartbeat80DoneAt: string | null;
  deliveredAt: string | null;
  settledAt: string | null;
  warrantyHours: number;
  canOpenWorkspace: boolean;
  canClaimAsMentor: boolean;
  privateInstructionsPreviewNote: string;
  privateInstructions?: string; // Included ONLY if viewer is verified MENTOR, order's CLIENT, or ADMIN
  review: {
    stars: number;
    qualityScore: number;
    timelinessScore: number;
    publicComment: string;
    createdAt: string;
  } | null;
}

export interface MaskedOrderFileDto {
  id: string;
  uploadedByRole: string;
  fileStage: string;
  sanitizedFilename: string;
  mimeType: string;
  byteSize: number;
  metadataStripped: boolean;
  isUnlockedForClient: boolean;
  canViewerDownload: boolean;
  createdAt: string;
}

export interface MaskedWorkspaceOrderDto {
  id: string;
  orderCode: string;
  paymentCode?: string; // Shown only to CLIENT owner or ADMIN
  title: string;
  publicSummary: string;
  privateInstructions: string;
  academicLevel: string;
  categoryName: string;
  categorySlug: string;
  status: string;
  approvalNote: string | null;
  orderAmount: number;
  escrowLockedAmount: number;
  isClientEscrow100Locked: boolean;
  platformFeeBps: number;
  platformFeeAmount: number;
  estimatedMentorNetPayout: number;
  mentorBondAmount: number;
  mentorBondLocked: boolean;
  fulfilledInHouse: boolean;
  clientAlias: string;
  mentorAlias: string | null;
  viewerRole: "CLIENT" | "MENTOR" | "ADMIN";
  isViewerClient: boolean;
  isViewerMentor: boolean;
  isViewerAdmin: boolean;
  isVirtualSeed?: boolean; // Exposed ONLY when isViewerAdmin === true
  deadlineAt: string;
  claimedAt: string | null;
  heartbeat50DueAt: string | null;
  heartbeat50DoneAt: string | null;
  heartbeat50Note: string | null;
  heartbeat80DueAt: string | null;
  heartbeat80DoneAt: string | null;
  heartbeat80Note: string | null;
  deliveredAt: string | null;
  deliveryNote: string | null;
  revisionCount: number;
  acceptedAt: string | null;
  warrantyEndsAt: string | null;
  settledAt: string | null;
  createdAt: string;
  files: MaskedOrderFileDto[];
  review: {
    stars: number;
    qualityScore: number;
    timelinessScore: number;
    publicComment: string;
    createdAt: string;
  } | null;
  openDispute: {
    id: string;
    reason: string;
    status: string;
    resolutionNote: string | null;
    createdAt: string;
  } | null;
}

export interface MentorDossierDto {
  publicCode: string;
  username: string | null;
  displayAlias: string;
  verificationStatus: string;
  tier: string;
  degreeLevel: string;
  verifiedBadgeLabel: string;
  bio: string;
  specialties: string[];
  completedOrdersCount: number;
  onTimeRate: number;
  avgRating: number;
  reputationScore: number;
  isInHouse: boolean;
  memberSince: string;
  recentReviews: Array<{
    orderCode: string;
    orderTitle: string;
    categoryName: string;
    stars: number;
    qualityScore: number;
    timelinessScore: number;
    publicComment: string;
    createdAt: string;
  }>;
}

const PUBLIC_VISIBLE_STATUSES = [
  "PUBLISHED_OPEN",
  "IN_PROGRESS",
  "SUBMITTED_QA_PENDING",
  "DELIVERED_AWAITING_CLIENT",
  "REVISION_REQUESTED",
  "COMPLETED_WARRANTY_HOLD",
  "SETTLED",
];

function normalizePublicCode(
  code: string | null | undefined,
  fallback: string
): string {
  const cleaned = (code ?? "").trim().replace(/^#+/, "");
  return cleaned || fallback;
}

function normalizeAliasHashes(alias: string): string {
  return alias.replace(/#{2,}/g, "#");
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function formatMaskedMentorAlias(order: {
  fulfilledInHouse: boolean;
  mentor?: {
    publicCode: string;
    mentorProfile?: {
      verifiedBadgeLabel: string;
    } | null;
  } | null;
}): string | null {
  if (order.fulfilledInHouse) {
    const rawCode = normalizePublicCode(order.mentor?.publicCode, "M-001");
    const code = rawCode.startsWith("M-") ? rawCode : "M-001";
    return `Chuyên gia #${code} • Ban Chuyên Môn`;
  }
  if (!order.mentor) {
    return null;
  }
  const cleanMentorCode = normalizePublicCode(order.mentor.publicCode, "M-000");
  return `Chuyên gia #${cleanMentorCode}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toPublicOrderCardDto(order: any): PublicOrderCardDto {
  const orderAmount = toSafeVndNumber(order.orderAmount);
  const escrowLockedAmount = toSafeVndNumber(order.escrowLockedAmount);
  const rawBond = toSafeVndNumber(order.mentorBondAmount);
  const mentorBondAmount =
    rawBond > 0
      ? rawBond
      : order.fulfilledInHouse
        ? 0
        : toSafeVndNumber(
            calculateRequiredMentorBond(order.orderAmount, "TIER_2_VERIFIED")
          );

  const hoursLeft =
    (new Date(order.deadlineAt).getTime() - Date.now()) / (1000 * 60 * 60);
  const isUrgent =
    hoursLeft > 0 &&
    hoursLeft <= 24 &&
    ["PUBLISHED_OPEN", "IN_PROGRESS"].includes(order.status);

  const clientCode = normalizePublicCode(order.client?.publicCode, "K-0000");

  return {
    id: order.id,
    orderCode: order.orderCode,
    title: order.title,
    publicSummary: order.publicSummary,
    academicLevel: order.academicLevel,
    categorySlug: order.category?.slug ?? "general",
    categoryName: order.category?.name ?? "Học thuật",
    status: order.status,
    orderAmount,
    escrowLockedAmount,
    isClientEscrow100Locked:
      escrowLockedAmount >= orderAmount ||
      ["PUBLISHED_OPEN", "IN_PROGRESS", "DELIVERED_AWAITING_CLIENT", "SETTLED"].includes(
        order.status
      ),
    mentorBondAmount,
    mentorBondLocked: Boolean(order.mentorBondLocked || order.fulfilledInHouse),
    clientAlias: `Khách hàng #${clientCode}`,
    mentorAlias: formatMaskedMentorAlias(order),
    deadlineAt: new Date(order.deadlineAt).toISOString(),
    isUrgent,
    viewsCount: order.viewsCount ?? 1,
    reviewStars: order.review?.stars ?? null,
    createdAt: new Date(order.createdAt).toISOString(),
  };
}

export function toPublicOrderDetailDto(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  order: any,
  viewer?: SessionUser | null
): PublicOrderDetailDto {
  const card = toPublicOrderCardDto(order);
  const feeBps = order.platformFeeBps ?? BRAND_CONFIG.defaultPlatformFeeBps;
  const feeAmount = Math.floor((card.orderAmount * feeBps) / 10000);
  const estimatedMentorNetPayout = card.orderAmount - feeAmount;

  const isClientOwner = Boolean(viewer && viewer.id === order.clientId);
  const isAssignedMentor = Boolean(
    viewer && order.mentorId && viewer.id === order.mentorId
  );
  const isAdmin = Boolean(viewer && viewer.role === "ADMIN");
  const isVerifiedMentor = Boolean(
    viewer &&
      viewer.status === "ACTIVE" &&
      viewer.mentorProfile?.verificationStatus === "VERIFIED"
  );

  const canOpenWorkspace = Boolean(
    (isClientOwner || isAssignedMentor || isAdmin) &&
      order.status !== "DRAFT_UNPAID"
  );
  const canClaimAsMentor = Boolean(
    isVerifiedMentor &&
      order.status === "PUBLISHED_OPEN" &&
      !isClientOwner
  );

  const canSeePrivateInstructions = Boolean(
    isClientOwner ||
      isAssignedMentor ||
      isAdmin ||
      (isVerifiedMentor && order.status === "PUBLISHED_OPEN" && !order.mentorId)
  );
  const isVirtualSeed = isVirtualSeedEmail(order.client?.email);
  const displayPrivateInstructions =
    isVirtualSeed && !isAdmin
      ? sanitizeSeedPrivateInstructionsForMentor(
          order.privateInstructions,
          order.publicSummary
        )
      : order.privateInstructions;

  return {
    ...card,
    platformFeeBps: feeBps,
    estimatedMentorNetPayout,
    heartbeat50DueAt: order.heartbeat50DueAt
      ? new Date(order.heartbeat50DueAt).toISOString()
      : null,
    heartbeat50DoneAt: order.heartbeat50DoneAt
      ? new Date(order.heartbeat50DoneAt).toISOString()
      : null,
    heartbeat80DueAt: order.heartbeat80DueAt
      ? new Date(order.heartbeat80DueAt).toISOString()
      : null,
    heartbeat80DoneAt: order.heartbeat80DoneAt
      ? new Date(order.heartbeat80DoneAt).toISOString()
      : null,
    deliveredAt: order.deliveredAt
      ? new Date(order.deliveredAt).toISOString()
      : null,
    settledAt: order.settledAt ? new Date(order.settledAt).toISOString() : null,
    warrantyHours: BRAND_CONFIG.warrantyHours,
    canOpenWorkspace,
    canClaimAsMentor,
    privateInstructionsPreviewNote: canSeePrivateInstructions
      ? "Đã xác thực quyền xem mô tả chi tiết (tệp tài liệu đính kèm chỉ mở khóa sau khi Cộng tác viên được duyệt đặt cọc nhận đơn)."
      : "Nội dung đề bài gốc & tệp dữ liệu đính kèm được bảo mật, chỉ mở khóa khi Cộng tác viên đã được duyệt bằng cấp nhận đơn này.",
    ...(canSeePrivateInstructions
      ? { privateInstructions: displayPrivateInstructions }
      : {}),
    review: order.review
      ? {
          stars: order.review.stars,
          qualityScore: order.review.qualityScore,
          timelinessScore: order.review.timelinessScore,
          publicComment: order.review.publicComment,
          createdAt: new Date(order.review.createdAt).toISOString(),
        }
      : null,
  };
}

export function toMaskedWorkspaceOrderDto(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  order: any,
  viewerRole: "CLIENT" | "MENTOR" | "ADMIN",
  viewerUserId?: string
): MaskedWorkspaceOrderDto {
  const orderAmount = toSafeVndNumber(order.orderAmount);
  const escrowLockedAmount = toSafeVndNumber(order.escrowLockedAmount);
  const feeBps = order.fulfilledInHouse
    ? 0
    : order.platformFeeBps ?? BRAND_CONFIG.defaultPlatformFeeBps;
  const platformFeeAmount = Math.floor((orderAmount * feeBps) / 10000);
  const estimatedMentorNetPayout = order.fulfilledInHouse
    ? orderAmount
    : orderAmount - platformFeeAmount;

  const clientCode = normalizePublicCode(order.client?.publicCode, "K-0000");
  const isViewerAdmin = viewerRole === "ADMIN";
  const isViewerClient = viewerUserId
    ? viewerUserId === order.clientId
    : viewerRole === "CLIENT";
  const isViewerMentor = viewerUserId
    ? Boolean(
        (order.mentorId && viewerUserId === order.mentorId) ||
          (order.fulfilledInHouse &&
            isViewerAdmin &&
            viewerUserId !== order.clientId)
      )
    : viewerRole === "MENTOR";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const files: MaskedOrderFileDto[] = (order.files ?? []).map((f: any) => {
    const canViewerDownload =
      isViewerAdmin ||
      isViewerMentor ||
      f.uploadedByRole === "CLIENT" ||
      f.fileStage !== "FINAL_DELIVERABLE" ||
      Boolean(f.isUnlockedForClient) ||
      order.status === "SETTLED";

    const maskedUploadedByRole =
      !isViewerAdmin && f.uploadedByRole === "ADMIN"
        ? "MENTOR"
        : f.uploadedByRole;

    return {
      id: f.id,
      uploadedByRole: maskedUploadedByRole,
      fileStage: f.fileStage,
      sanitizedFilename: f.sanitizedFilename,
      mimeType: f.mimeType,
      byteSize: f.byteSize,
      metadataStripped: Boolean(f.metadataStripped),
      isUnlockedForClient: Boolean(f.isUnlockedForClient),
      canViewerDownload,
      createdAt: new Date(f.createdAt).toISOString(),
    };
  });

  const latestDispute =
    Array.isArray(order.disputes) && order.disputes.length > 0
      ? order.disputes[0]
      : null;

  const isVirtualSeed = isVirtualSeedEmail(order.client?.email);
  const displayPrivateInstructions =
    isVirtualSeed && !isViewerAdmin
      ? sanitizeSeedPrivateInstructionsForMentor(
          order.privateInstructions,
          order.publicSummary
        )
      : order.privateInstructions;
  const cleanApprovalNote =
    !isViewerAdmin && order.approvalNote?.startsWith("SEED_META:")
      ? null
      : (order.approvalNote ?? null);

  return {
    id: order.id,
    orderCode: order.orderCode,
    ...(isViewerClient || isViewerAdmin
      ? { paymentCode: order.paymentCode }
      : {}),
    title: order.title,
    publicSummary: order.publicSummary,
    privateInstructions: displayPrivateInstructions,
    academicLevel: order.academicLevel,
    categoryName: order.category?.name ?? "Học thuật",
    categorySlug: order.category?.slug ?? "general",
    status: order.status,
    approvalNote: cleanApprovalNote,
    orderAmount,
    escrowLockedAmount,
    isClientEscrow100Locked:
      escrowLockedAmount >= orderAmount ||
      order.status === "SETTLED" ||
      (isVirtualSeed && !isViewerAdmin),
    platformFeeBps: feeBps,
    platformFeeAmount,
    estimatedMentorNetPayout,
    mentorBondAmount: toSafeVndNumber(order.mentorBondAmount),
    mentorBondLocked: Boolean(order.mentorBondLocked),
    fulfilledInHouse: Boolean(order.fulfilledInHouse),
    clientAlias: normalizeAliasHashes(
      order.chatRoom?.clientAlias ?? `Khách hàng #${clientCode}`
    ),
    mentorAlias: order.chatRoom?.mentorAlias
      ? normalizeAliasHashes(order.chatRoom.mentorAlias)
      : formatMaskedMentorAlias(order),
    viewerRole,
    isViewerClient,
    isViewerMentor,
    isViewerAdmin,
    ...(isViewerAdmin ? { isVirtualSeed } : {}),
    deadlineAt: new Date(order.deadlineAt).toISOString(),
    claimedAt: order.claimedAt ? new Date(order.claimedAt).toISOString() : null,
    heartbeat50DueAt: order.heartbeat50DueAt
      ? new Date(order.heartbeat50DueAt).toISOString()
      : null,
    heartbeat50DoneAt: order.heartbeat50DoneAt
      ? new Date(order.heartbeat50DoneAt).toISOString()
      : null,
    heartbeat50Note: order.heartbeat50Note ?? null,
    heartbeat80DueAt: order.heartbeat80DueAt
      ? new Date(order.heartbeat80DueAt).toISOString()
      : null,
    heartbeat80DoneAt: order.heartbeat80DoneAt
      ? new Date(order.heartbeat80DoneAt).toISOString()
      : null,
    heartbeat80Note: order.heartbeat80Note ?? null,
    deliveredAt: order.deliveredAt
      ? new Date(order.deliveredAt).toISOString()
      : null,
    deliveryNote: order.deliveryNote ?? null,
    revisionCount: order.revisionCount ?? 0,
    acceptedAt: order.acceptedAt
      ? new Date(order.acceptedAt).toISOString()
      : null,
    warrantyEndsAt: order.warrantyEndsAt
      ? new Date(order.warrantyEndsAt).toISOString()
      : null,
    settledAt: order.settledAt ? new Date(order.settledAt).toISOString() : null,
    createdAt: new Date(order.createdAt).toISOString(),
    files,
    review: order.review
      ? {
          stars: order.review.stars,
          qualityScore: order.review.qualityScore,
          timelinessScore: order.review.timelinessScore,
          publicComment: order.review.publicComment,
          createdAt: new Date(order.review.createdAt).toISOString(),
        }
      : null,
    openDispute: latestDispute
      ? {
          id: latestDispute.id,
          reason: latestDispute.reason,
          status: latestDispute.status,
          resolutionNote: latestDispute.resolutionNote ?? null,
          createdAt: new Date(latestDispute.createdAt).toISOString(),
        }
      : null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toMentorDossierDto(user: any): MentorDossierDto {
  const profile = user.mentorProfile;
  const code = normalizePublicCode(user.publicCode, "M-000");
  const badge = profile?.verifiedBadgeLabel || profile?.degreeLevel || "Chuyên gia";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recentReviews = (user.reviewsReceived ?? []).map((r: any) => ({
    orderCode: r.order?.orderCode ?? "UE-HIDDEN",
    orderTitle: r.order?.title ?? "Đơn hỗ trợ học thuật",
    categoryName: r.order?.category?.name ?? "Học thuật",
    stars: r.stars,
    qualityScore: r.qualityScore,
    timelinessScore: r.timelinessScore,
    publicComment: r.publicComment,
    createdAt: new Date(r.createdAt).toISOString(),
  }));

  return {
    publicCode: code,
    username: profile?.username ?? user.username ?? null,
    displayAlias: `Chuyên gia #${code} • ${badge}`,
    verificationStatus: profile?.verificationStatus ?? "PENDING",
    tier: profile?.tier ?? "TIER_1_NOVICE",
    degreeLevel: profile?.degreeLevel ?? "Cử nhân",
    verifiedBadgeLabel: profile?.verifiedBadgeLabel ?? "",
    bio: profile?.bio ?? "",
    specialties: parseJsonArray(profile?.specialties),
    completedOrdersCount: profile?.completedOrdersCount ?? 0,
    onTimeRate: profile?.onTimeRate ?? 100,
    avgRating: profile?.avgRating ?? 5.0,
    reputationScore: profile?.reputationScore ?? 100,
    isInHouse: Boolean(profile?.isInHouse),
    memberSince: new Date(user.createdAt).toISOString(),
    recentReviews,
  };
}

export async function listPublicForumOrders(filters?: {
  categorySlug?: string;
  statusGroup?: string; // ALL | OPEN | IN_PROGRESS | COMPLETED
  status?: string;
  search?: string;
  limit?: number;
}): Promise<PublicOrderCardDto[]> {
  const publicVisibleStatuses = PUBLIC_VISIBLE_STATUSES;

  let targetStatuses = publicVisibleStatuses;
  if (filters?.status && publicVisibleStatuses.includes(filters.status)) {
    targetStatuses = [filters.status];
  } else if (filters?.statusGroup === "OPEN") {
    targetStatuses = ["PUBLISHED_OPEN"];
  } else if (filters?.statusGroup === "IN_PROGRESS") {
    targetStatuses = [
      "IN_PROGRESS",
      "SUBMITTED_QA_PENDING",
      "DELIVERED_AWAITING_CLIENT",
      "REVISION_REQUESTED",
    ];
  } else if (filters?.statusGroup === "COMPLETED") {
    targetStatuses = ["COMPLETED_WARRANTY_HOLD", "SETTLED"];
  }

  const search = filters?.search?.trim();

  const orders = await prisma.order.findMany({
    where: {
      status: { in: targetStatuses },
      ...(filters?.categorySlug && filters.categorySlug !== "all"
        ? { category: { slug: filters.categorySlug } }
        : {}),
      ...(search
        ? {
            OR: [
              { orderCode: { contains: search } },
              { title: { contains: search } },
              { publicSummary: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      category: true,
      client: { select: { publicCode: true } },
      mentor: {
        select: {
          publicCode: true,
          mentorProfile: { select: { verifiedBadgeLabel: true } },
        },
      },
      review: { select: { stars: true } },
    },
    orderBy: [{ createdAt: "desc" }],
    take: Math.min(Math.max(1, filters?.limit ?? 60), 120),
  });

  return orders.map(toPublicOrderCardDto);
}

export async function getPublicOrderByCode(
  orderCode: string,
  viewer?: SessionUser | null
): Promise<PublicOrderDetailDto | null> {
  const cleanCode = orderCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { orderCode: cleanCode },
    include: {
      category: true,
      client: { select: { publicCode: true, email: true } },
      mentor: {
        select: {
          publicCode: true,
          mentorProfile: { select: { verifiedBadgeLabel: true } },
        },
      },
      review: true,
    },
  });

  if (!order) {
    return null;
  }

  // Draft/unapproved/disputed orders are only visible to their participants or Admin
  const isRestrictedStatus = [
    "DRAFT_UNPAID",
    "FUNDED_PENDING_APPROVAL",
    "REJECTED_REFUNDED",
    "CANCELLED_REFUNDED",
    "DISPUTED",
    "DISPUTED_OR_REASSIGNING",
  ].includes(order.status);

  if (
    isRestrictedStatus &&
    (!viewer ||
      (viewer.id !== order.clientId &&
        viewer.id !== order.mentorId &&
        viewer.role !== "ADMIN"))
  ) {
    return null;
  }

  return toPublicOrderDetailDto(order, viewer);
}

export async function getMaskedWorkspaceOrder(
  orderCode: string,
  viewer: { id: string; role: "CLIENT" | "MENTOR" | "ADMIN" }
): Promise<MaskedWorkspaceOrderDto | null> {
  const cleanCode = orderCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { orderCode: cleanCode },
    include: {
      category: true,
      client: { select: { publicCode: true, email: true } },
      mentor: {
        select: {
          publicCode: true,
          mentorProfile: { select: { verifiedBadgeLabel: true } },
        },
      },
      chatRoom: true,
      files: {
        orderBy: { createdAt: "desc" },
      },
      review: true,
      disputes: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!order) {
    return null;
  }

  const isAuthorized =
    viewer.role === "ADMIN" ||
    order.clientId === viewer.id ||
    (order.mentorId !== null && order.mentorId === viewer.id);

  if (!isAuthorized) {
    return null;
  }

  return toMaskedWorkspaceOrderDto(order, viewer.role, viewer.id);
}

export interface EscrowReceiptDto {
  found: true;
  orderCode: string;
  receiptReference: string;
  title: string;
  categoryName: string;
  status: string;
  clientAlias: string;
  mentorAlias: string | null;
  orderAmount: number;
  escrowLockedAmount: number;
  isClientEscrow100Verified: boolean;
  mentorBondAmount: number;
  isMentorBondVerified: boolean;
  fulfilledInHouse: boolean;
  warrantyHours: number;
  deadlineAt: string;
  createdAt: string;
  settledAt: string | null;
  ledgerAuditTrail: Array<{
    entryType: string;
    bucket: string;
    direction: string;
    amount: number;
    note: string | null;
    createdAt: string;
  }>;
}

export async function getEscrowReceiptByCode(
  rawCode: string
): Promise<EscrowReceiptDto | null> {
  const code = rawCode.trim().replace(/^#+/, "").toUpperCase();
  if (!code) {
    return null;
  }

  const order = await prisma.order.findFirst({
    where: {
      OR: [{ orderCode: code }, { paymentCode: code }],
    },
    include: {
      category: true,
      client: { select: { publicCode: true } },
      mentor: {
        select: {
          publicCode: true,
          mentorProfile: { select: { verifiedBadgeLabel: true } },
        },
      },
      ledgerEntries: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) {
    return null;
  }

  const orderAmount = toSafeVndNumber(order.orderAmount);
  const escrowLockedAmount = toSafeVndNumber(order.escrowLockedAmount);
  const clientCode = normalizePublicCode(order.client.publicCode, "K-0000");

  return {
    found: true,
    orderCode: order.orderCode,
    receiptReference: order.paymentCode,
    title: order.title,
    categoryName: order.category.name,
    status: order.status,
    clientAlias: `Khách hàng #${clientCode}`,
    mentorAlias: formatMaskedMentorAlias(order),
    orderAmount,
    escrowLockedAmount,
    isClientEscrow100Verified:
      escrowLockedAmount >= orderAmount || order.status === "SETTLED",
    mentorBondAmount: toSafeVndNumber(order.mentorBondAmount),
    isMentorBondVerified: Boolean(
      order.mentorBondLocked || order.fulfilledInHouse
    ),
    fulfilledInHouse: order.fulfilledInHouse,
    warrantyHours: BRAND_CONFIG.warrantyHours,
    deadlineAt: order.deadlineAt.toISOString(),
    createdAt: order.createdAt.toISOString(),
    settledAt: order.settledAt ? order.settledAt.toISOString() : null,
    ledgerAuditTrail: order.ledgerEntries.map((entry) => ({
      entryType: entry.entryType,
      bucket: entry.bucket,
      direction: entry.direction,
      amount: toSafeVndNumber(entry.amount),
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function listVerifiedMentorDossiers(filters?: {
  specialty?: string;
  tier?: string;
}): Promise<MentorDossierDto[]> {
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      mentorProfile: {
        verificationStatus: "VERIFIED",
        ...(filters?.tier && filters.tier !== "ALL"
          ? { tier: filters.tier }
          : {}),
      },
    },
    include: {
      mentorProfile: true,
      reviewsReceived: {
        include: {
          order: {
            select: {
              orderCode: true,
              title: true,
              category: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
    orderBy: {
      mentorProfile: {
        reputationScore: "desc",
      },
    },
  });

  let dossiers = users.map(toMentorDossierDto);
  if (filters?.specialty) {
    const tokens = filters.specialty
      .trim()
      .toLowerCase()
      .split(/[|,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length > 0) {
      dossiers = dossiers.filter((d) => {
        const hay = `${d.specialties.join(" ")} ${d.verifiedBadgeLabel} ${d.degreeLevel} ${d.bio} ${d.username ?? ""} ${d.publicCode}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      });
    }
  }
  return dossiers;
}

export async function getMentorDossierByCode(
  publicCode: string
): Promise<MentorDossierDto | null> {
  const cleanCode = publicCode.trim().replace(/^#+/, "").toUpperCase();
  const user = await prisma.user.findUnique({
    where: { publicCode: cleanCode },
    include: {
      mentorProfile: true,
      reviewsReceived: {
        include: {
          order: {
            select: {
              orderCode: true,
              title: true,
              category: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!user || !user.mentorProfile || user.mentorProfile.verificationStatus !== "VERIFIED") {
    return null;
  }

  return toMentorDossierDto(user);
}

export interface LiveActivityEventDto {
  id: string;
  eventType: string;
  maskedMessage: string;
  orderCode: string | null;
  amountVnd: number | null;
  createdAt: string;
}

export async function listLiveActivityEvents(
  limit = 15
): Promise<LiveActivityEventDto[]> {
  const events = await prisma.publicActivityEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(1, limit), 50),
  });

  return events.map((ev) => ({
    id: ev.id,
    eventType: ev.eventType,
    maskedMessage: ev.maskedMessage,
    orderCode: ev.orderCode,
    amountVnd: ev.amountVnd !== null ? toSafeVndNumber(ev.amountVnd) : null,
    createdAt: ev.createdAt.toISOString(),
  }));
}

export interface PlatformPublicStatsDto {
  activeEscrowPoolVnd: number;
  activeClientEscrowVnd: number;
  activeMentorBondVnd: number;
  openOrdersCount: number;
  inProgressOrdersCount: number;
  settledOrdersCount: number;
  verifiedMentorsCount: number;
  averageOnTimeRate: number;
}

export async function getPlatformPublicStats(): Promise<PlatformPublicStatsDto> {
  const [
    walletAgg,
    openOrdersCount,
    inProgressOrdersCount,
    settledOrdersCount,
    mentorStatsAgg,
  ] = await Promise.all([
    prisma.wallet.aggregate({
      _sum: {
        lockedClientEscrow: true,
        lockedMentorBond: true,
      },
    }),
    prisma.order.count({
      where: { status: "PUBLISHED_OPEN" },
    }),
    prisma.order.count({
      where: {
        status: {
          in: [
            "IN_PROGRESS",
            "SUBMITTED_QA_PENDING",
            "DELIVERED_AWAITING_CLIENT",
            "REVISION_REQUESTED",
          ],
        },
      },
    }),
    prisma.order.count({
      where: { status: "SETTLED" },
    }),
    prisma.mentorProfile.aggregate({
      where: { verificationStatus: "VERIFIED" },
      _count: { id: true },
      _avg: { onTimeRate: true },
    }),
  ]);

  const activeClientEscrowVnd = toSafeVndNumber(
    walletAgg._sum.lockedClientEscrow ?? 0n
  );
  const activeMentorBondVnd = toSafeVndNumber(
    walletAgg._sum.lockedMentorBond ?? 0n
  );

  return {
    activeEscrowPoolVnd: activeClientEscrowVnd + activeMentorBondVnd,
    activeClientEscrowVnd,
    activeMentorBondVnd,
    openOrdersCount,
    inProgressOrdersCount,
    settledOrdersCount,
    verifiedMentorsCount: mentorStatsAgg._count.id,
    averageOnTimeRate:
      mentorStatsAgg._avg.onTimeRate !== null
        ? Math.round(mentorStatsAgg._avg.onTimeRate * 10) / 10
        : 99.2,
  };
}

export async function listForumCategories() {
  const cats = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: {
        select: {
          orders: {
            where: {
              status: {
                in: PUBLIC_VISIBLE_STATUSES,
              },
            },
          },
        },
      },
    },
  });

  return cats.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    sortOrder: c.sortOrder,
    icon: c.icon,
    publicOrdersCount: c._count.orders,
  }));
}

export async function listLibraryArticlesDto() {
  const articles = await prisma.libraryArticle.findMany({
    orderBy: { publishedAt: "desc" },
  });

  return articles.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    categoryName: a.categoryName,
    academicLevel: a.academicLevel,
    summary: a.summary,
    contentMarkdown: a.contentMarkdown,
    toolTags: parseJsonArray(a.toolTags),
    readingMinutes: a.readingMinutes,
    viewsCount: a.viewsCount,
    publishedAt: a.publishedAt.toISOString(),
  }));
}
