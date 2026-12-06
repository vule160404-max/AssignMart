import type { Prisma } from "@prisma/client";
import {
  BRAND_CONFIG,
  calculateRequiredMentorBond,
  getTierFeeBps,
} from "@/config/brand";
import { DB_TX_OPTIONS, prisma } from "@/lib/db";
import {
  formatVnd,
  generateOrderCode,
  generatePaymentCode,
  toSafeVndNumber,
} from "@/lib/codes";
import {
  lockClientOrderEscrow,
  lockMentorBond,
  refundClientOrderEscrow,
  settleCompletedOrder,
  slashMentorBond,
  ensureWallet,
} from "@/modules/ledger/escrow.service";
import { computeHeartbeatDeadlines } from "@/modules/orders/heartbeat.service";
import { recalculateMentorReputation } from "@/modules/reputation/reputation.service";
import { scanChatMessageForLeaks, stripVietnameseDiacritics } from "@/modules/dlp";
import {
  sendDisputeOpenedTelegram,
  sendOrderApprovedClientTelegram,
  sendOrderAssignedMentorTelegram,
  sendOrderClaimedClientTelegram,
  sendOrderDeliveredClientTelegram,
  sendOrderFundedClientTelegram,
  sendOrderRejectedClientTelegram,
  sendOrderRevisionMentorTelegram,
  sendOrderSettledMentorTelegram,
} from "@/modules/notifications/telegram.service";
import { recordUserActivity } from "@/modules/activity/activity.service";
import {
  COMMUNITY_SEED_EMAIL_SUFFIX,
  isVirtualSeedEmail,
} from "@/modules/community/seed-orders.service";

export class OrderDomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "OrderDomainError";
    this.statusCode = statusCode;
  }
}

export class OrderAlreadyClaimedError extends OrderDomainError {
  constructor(
    message = "Đơn hàng này vừa được Chuyên gia khác nhận hoặc không còn ở trạng thái mở."
  ) {
    super(message, 409);
    this.name = "OrderAlreadyClaimedError";
  }
}

function toFiniteBigIntAmount(val: number | bigint, label: string): bigint {
  if (typeof val === "bigint") {
    return val;
  }
  if (typeof val !== "number" || !Number.isFinite(val)) {
    throw new OrderDomainError(`${label} không phải số tiền hợp lệ.`, 400);
  }
  return BigInt(Math.round(val));
}

const SOLICITATION_CUE_REGEX =
  /\b(?:lien\s+he|nhan|chat|ib|inbox|ket\s+ban|kb|add|goi|gui\s+qua|trao\s+doi\s+rieng|giao\s+dich\s+ngoai|ngoai\s+san|giam\s+phi)\b/i;

function assertOrderTextNoContactLeak(
  text: string,
  fieldLabel: string,
  strict = false
) {
  const scan = scanChatMessageForLeaks(text);
  if (scan.allowed) {
    return;
  }
  if (
    !strict &&
    scan.violations.length === 1 &&
    scan.violations[0] === "SOCIAL_HANDLE"
  ) {
    const ascii = stripVietnameseDiacritics(text).toLowerCase();
    const hasSolicitation =
      SOLICITATION_CUE_REGEX.test(ascii) ||
      /(?:^|\s)@[a-z][a-z0-9_]{2,31}\b/i.test(text) ||
      /\bz[\s._-]+a[\s._-]+l[\s._-]+o\b/i.test(ascii) ||
      /\bt[\s._-]+e[\s._-]+l[\s._-]+e\b/i.test(ascii);
    if (!hasSolicitation) {
      return;
    }
  }
  throw new OrderDomainError(
    `${fieldLabel} chứa thông tin liên hệ trái quy chế ẩn danh (${scan.violations.join(", ")}). Vui lòng xóa SĐT, Email, tài khoản mạng xã hội hoặc liên kết ngoài.`,
    422
  );
}

function stripLeadingHashes(code: string | null | undefined, fallback: string): string {
  const clean = (code ?? "").trim().replace(/^#+/, "");
  return clean || fallback;
}
// Per-order in-process queue so burst concurrent claims serialize cleanly on SQLite without SQLITE_BUSY
const claimLocks = new Map<string, Promise<unknown>>();

async function withOrderClaimSerialization<T>(
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  const previous = claimLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.catch(() => undefined).then(() => current);
  claimLocks.set(key, chained);
  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (claimLocks.get(key) === chained) {
      claimLocks.delete(key);
    }
  }
}

async function findOrderByIdentifier(
  db: Prisma.TransactionClient | typeof prisma,
  ref: { orderId?: string; orderCode?: string }
) {
  if (ref.orderId) {
    const byId = await db.order.findUnique({ where: { id: ref.orderId } });
    if (byId) return byId;
    const byCodeFallback = await db.order.findUnique({
      where: { orderCode: ref.orderId },
    });
    if (byCodeFallback) return byCodeFallback;
  }
  if (ref.orderCode) {
    const byCode = await db.order.findUnique({
      where: { orderCode: ref.orderCode },
    });
    if (byCode) return byCode;
  }
  throw new OrderDomainError("Không tìm thấy đơn hàng.", 404);
}

export async function createOrderDraft(params: {
  clientId: string;
  categoryId?: string;
  categorySlug?: string;
  academicLevel?: string;
  title: string;
  publicSummary: string;
  privateInstructions: string;
  orderAmount: number | bigint;
  deadlineAt: Date | string;
}) {
  const title = (params.title ?? "").trim();
  const publicSummary = (params.publicSummary ?? "").trim();
  const privateInstructions = (params.privateInstructions ?? "").trim();

  if (title.length < 5) {
    throw new OrderDomainError("Tiêu đề đơn hàng phải có ít nhất 5 ký tự.");
  }
  if (title.length > 240) {
    throw new OrderDomainError("Tiêu đề đơn hàng không được vượt quá 240 ký tự.");
  }
  if (publicSummary.length < 10) {
    throw new OrderDomainError("Tóm tắt công khai phải có ít nhất 10 ký tự.");
  }
  if (publicSummary.length > 2500) {
    throw new OrderDomainError("Tóm tắt công khai không được vượt quá 2.500 ký tự.");
  }
  if (privateInstructions.length < 10) {
    throw new OrderDomainError("Hướng dẫn chi tiết phải có ít nhất 10 ký tự.");
  }
  if (privateInstructions.length > 10000) {
    throw new OrderDomainError("Hướng dẫn chi tiết không được vượt quá 10.000 ký tự.");
  }

  assertOrderTextNoContactLeak(title, "Tiêu đề đơn hàng", false);
  assertOrderTextNoContactLeak(publicSummary, "Tóm tắt công khai", false);
  assertOrderTextNoContactLeak(privateInstructions, "Hướng dẫn chi tiết", false);

  const amountBig = toFiniteBigIntAmount(
    params.orderAmount,
    "Ngân sách đơn hàng"
  );

  if (amountBig < 50_000n) {
    throw new OrderDomainError("Ngân sách đơn hàng tối thiểu là 50.000đ.");
  }

  const deadlineDate =
    params.deadlineAt instanceof Date
      ? params.deadlineAt
      : new Date(params.deadlineAt);
  if (Number.isNaN(deadlineDate.getTime())) {
    throw new OrderDomainError("Hạn chót bàn giao không hợp lệ.");
  }
  if (deadlineDate.getTime() <= Date.now() + 30 * 60 * 1000) {
    throw new OrderDomainError(
      "Hạn chót bàn giao phải nằm trong tương lai (tối thiểu 30 phút).",
      400
    );
  }

  let category = params.categoryId
    ? await prisma.category.findUnique({ where: { id: params.categoryId } })
    : params.categorySlug
      ? await prisma.category.findUnique({ where: { slug: params.categorySlug } })
      : await prisma.category.findFirst({ orderBy: { sortOrder: "asc" } });

  if (!category && params.categoryId) {
    // Allow categorySlug accidentally passed as categoryId
    category = await prisma.category.findUnique({
      where: { slug: params.categoryId },
    });
  }

  if (!category) {
    throw new OrderDomainError("Chuyên mục học thuật không tồn tại.", 400);
  }

  let orderCode = generateOrderCode();
  let paymentCode = generatePaymentCode("ORDER");
  for (let attempt = 0; attempt < 6; attempt++) {
    const collision = await prisma.order.findFirst({
      where: { OR: [{ orderCode }, { paymentCode }] },
      select: { id: true },
    });
    if (!collision) break;
    orderCode = generateOrderCode();
    paymentCode = generatePaymentCode("ORDER");
  }
  const defaultMentorBond = calculateRequiredMentorBond(
    amountBig,
    "TIER_2_VERIFIED"
  );

  const createdOrder = await prisma.$transaction(async (tx) => {
    await ensureWallet(tx, params.clientId);

    const order = await tx.order.create({
      data: {
        orderCode,
        paymentCode,
        clientId: params.clientId,
        categoryId: category.id,
        academicLevel: params.academicLevel || "UNDERGRAD",
        title,
        publicSummary,
        privateInstructions,
        orderAmount: amountBig,
        escrowLockedAmount: 0n,
        platformFeeBps: BRAND_CONFIG.defaultPlatformFeeBps,
        mentorBondAmount: defaultMentorBond,
        mentorBondLocked: false,
        status: "DRAFT_UNPAID",
        deadlineAt: deadlineDate,
      },
    });

    const intent = await tx.paymentIntent.create({
      data: {
        userId: params.clientId,
        orderId: order.id,
        paymentCode,
        purpose: "FUND_ORDER",
        expectedAmount: amountBig,
        receivedAmount: 0n,
        status: "PENDING",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return {
      id: order.id,
      orderCode: order.orderCode,
      paymentCode: order.paymentCode,
      paymentIntentId: intent.id,
      status: order.status,
      orderAmount: toSafeVndNumber(order.orderAmount),
      mentorBondAmount: toSafeVndNumber(order.mentorBondAmount),
      deadlineAt: order.deadlineAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
    };
  }, DB_TX_OPTIONS);

  await recordUserActivity({
    userId: params.clientId,
    actorRole: "CLIENT",
    actionType: "ORDER_CREATED",
    title: `Tạo đơn bài mới #${createdOrder.orderCode}`,
    detail: `Đề tài: ${title} (${category.name})`,
    amountVnd: createdOrder.orderAmount,
    relatedOrderId: createdOrder.id,
    relatedOrderCode: createdOrder.orderCode,
  });

  return createdOrder;
}

export async function updateOpenOrderByClient(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
  title?: string;
  publicSummary?: string;
  privateInstructions?: string;
  academicLevel?: string;
  deadlineAt?: Date | string;
}) {
  const order = await prisma.order.findFirst({
    where: params.orderId
      ? { id: params.orderId }
      : { orderCode: params.orderCode?.trim().toUpperCase() },
  });

  if (!order) {
    throw new OrderDomainError("Không tìm thấy đơn hàng.", 404);
  }
  if (order.clientId !== params.clientId) {
    throw new OrderDomainError("Bạn không có quyền chỉnh sửa đơn hàng này.", 403);
  }

  const editableStatuses = [
    "DRAFT_UNPAID",
    "FUNDED_PENDING_APPROVAL",
    "PUBLISHED_OPEN",
  ];
  if (
    !editableStatuses.includes(order.status) ||
    order.mentorId !== null ||
    order.fulfilledInHouse
  ) {
    throw new OrderDomainError(
      "Đơn hàng đã có người nhận nên không thể tự sửa đề bài. Vui lòng nhắn bổ sung trong Phòng làm việc.",
      409
    );
  }

  const nextTitle =
    params.title !== undefined ? params.title.trim() : order.title;
  const nextPublicSummary =
    params.publicSummary !== undefined
      ? params.publicSummary.trim()
      : order.publicSummary;
  const nextPrivateInstructions =
    params.privateInstructions !== undefined
      ? params.privateInstructions.trim()
      : order.privateInstructions;
  const allowedLevels = new Set(["UNDERGRAD", "MASTER", "DOCTORAL", "OTHER"]);
  const nextAcademicLevel =
    params.academicLevel && allowedLevels.has(params.academicLevel)
      ? params.academicLevel
      : order.academicLevel;

  if (nextTitle.length < 5 || nextTitle.length > 240) {
    throw new OrderDomainError("Tiêu đề đơn hàng phải từ 5 đến 240 ký tự.");
  }
  if (nextPublicSummary.length < 10 || nextPublicSummary.length > 2500) {
    throw new OrderDomainError("Tóm tắt công khai phải từ 10 đến 2.500 ký tự.");
  }
  if (
    nextPrivateInstructions.length < 10 ||
    nextPrivateInstructions.length > 10000
  ) {
    throw new OrderDomainError(
      "Hướng dẫn chi tiết phải từ 10 đến 10.000 ký tự."
    );
  }

  assertOrderTextNoContactLeak(nextTitle, "Tiêu đề đơn hàng", false);
  assertOrderTextNoContactLeak(nextPublicSummary, "Tóm tắt công khai", false);
  assertOrderTextNoContactLeak(
    nextPrivateInstructions,
    "Hướng dẫn chi tiết",
    false
  );

  let nextDeadline = order.deadlineAt;
  if (params.deadlineAt !== undefined && params.deadlineAt !== "") {
    const parsed =
      params.deadlineAt instanceof Date
        ? params.deadlineAt
        : new Date(params.deadlineAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new OrderDomainError("Hạn chót bàn giao không hợp lệ.");
    }
    if (parsed.getTime() <= Date.now() + 30 * 60 * 1000) {
      throw new OrderDomainError(
        "Hạn chót bàn giao phải nằm trong tương lai (tối thiểu 30 phút).",
        400
      );
    }
    nextDeadline = parsed;
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      title: nextTitle,
      publicSummary: nextPublicSummary,
      privateInstructions: nextPrivateInstructions,
      academicLevel: nextAcademicLevel,
      deadlineAt: nextDeadline,
    },
  });

  await recordUserActivity({
    userId: params.clientId,
    actorRole: "CLIENT",
    actionType: "ORDER_UPDATED",
    title: `Cập nhật nội dung đề bài #${updated.orderCode}`,
    detail: `Đề tài: ${updated.title}`,
    relatedOrderId: updated.id,
    relatedOrderCode: updated.orderCode,
  });

  return {
    id: updated.id,
    orderCode: updated.orderCode,
    title: updated.title,
    publicSummary: updated.publicSummary,
    privateInstructions: updated.privateInstructions,
    academicLevel: updated.academicLevel,
    deadlineAt: updated.deadlineAt.toISOString(),
    status: updated.status,
  };
}

export async function fundOrderFromWallet(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
}) {
  const txOut = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.clientId !== params.clientId) {
      throw new OrderDomainError("Bạn không phải chủ sở hữu đơn hàng này.", 403);
    }
    if (
      order.status === "FUNDED_PENDING_APPROVAL" &&
      order.escrowLockedAmount >= order.orderAmount
    ) {
      return {
        id: order.id,
        orderCode: order.orderCode,
        title: order.title,
        status: order.status,
        orderAmountBig: order.orderAmount,
        orderAmount: toSafeVndNumber(order.orderAmount),
        escrowLockedAmount: toSafeVndNumber(order.escrowLockedAmount),
        alreadyFunded: true,
      };
    }
    if (order.status !== "DRAFT_UNPAID") {
      throw new OrderDomainError(
        `Đơn hàng đang ở trạng thái ${order.status}, không thể nạp cọc lại.`
      );
    }

    const claimedFund = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "DRAFT_UNPAID",
      },
      data: {
        status: "FUNDED_PENDING_APPROVAL",
      },
    });
    if (claimedFund.count === 0) {
      const latest = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
      if (
        latest.status === "FUNDED_PENDING_APPROVAL" &&
        latest.escrowLockedAmount >= latest.orderAmount
      ) {
        return {
          id: latest.id,
          orderCode: latest.orderCode,
          title: latest.title,
          status: latest.status,
          orderAmountBig: latest.orderAmount,
          orderAmount: toSafeVndNumber(latest.orderAmount),
          escrowLockedAmount: toSafeVndNumber(latest.escrowLockedAmount),
          alreadyFunded: true,
        };
      }
      throw new OrderDomainError(
        `Đơn hàng đang ở trạng thái ${latest.status}, không thể nạp cọc lại.`
      );
    }

    const shortfall = order.orderAmount - order.escrowLockedAmount;
    if (shortfall > 0n) {
      await lockClientOrderEscrow(
        {
          clientId: order.clientId,
          orderId: order.id,
          amount: shortfall,
          referenceCode: order.paymentCode,
          note: `Gửi đủ 100% tiền nhờ sàn giữ hộ cho đơn #${order.orderCode} từ số dư Ví`,
        },
        tx
      );
    }

    const updatedOrder = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
    });

    await tx.paymentIntent.updateMany({
      where: {
        orderId: order.id,
        purpose: "FUND_ORDER",
        status: { in: ["PENDING", "PARTIAL"] },
      },
      data: {
        receivedAmount: order.orderAmount,
        status: "COMPLETED",
      },
    });

    return {
      id: updatedOrder.id,
      orderCode: updatedOrder.orderCode,
      title: order.title,
      status: updatedOrder.status,
      orderAmountBig: order.orderAmount,
      orderAmount: toSafeVndNumber(updatedOrder.orderAmount),
      escrowLockedAmount: toSafeVndNumber(updatedOrder.escrowLockedAmount),
      alreadyFunded: false,
    };
  }, DB_TX_OPTIONS);

  if (!txOut.alreadyFunded) {
    await Promise.all([
      prisma.publicActivityEvent
        .create({
          data: {
            eventType: "ORDER_FUNDED",
            orderCode: txOut.orderCode,
            amountVnd: txOut.orderAmountBig,
            maskedMessage: `Khách vừa gửi đủ ${formatVnd(txOut.orderAmountBig)} nhờ sàn giữ hộ cho đơn #${txOut.orderCode} (${txOut.title.slice(0, 48)})`,
          },
        })
        .catch(() => undefined),
      recordUserActivity({
        userId: params.clientId,
        actorRole: "CLIENT",
        actionType: "ORDER_FUNDED",
        title: `Khóa tiền giữ hộ 100% cho đơn #${txOut.orderCode}`,
        detail: `Đề tài: ${txOut.title} — Đang chờ Quản trị viên duyệt đăng lên Sảnh đơn.`,
        amountVnd: txOut.orderAmount,
        relatedOrderId: txOut.id,
        relatedOrderCode: txOut.orderCode,
      }),
      sendOrderFundedClientTelegram({
        clientId: params.clientId,
        orderId: txOut.id,
        orderCode: txOut.orderCode,
        orderTitle: txOut.title,
        orderAmount: txOut.orderAmount,
      }).catch(() => undefined),
    ]);
  }

  return {
    id: txOut.id,
    orderCode: txOut.orderCode,
    status: txOut.status,
    orderAmount: txOut.orderAmount,
    escrowLockedAmount: txOut.escrowLockedAmount,
  };
}

export async function boostOrderBudget(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
  additionalAmount: number | bigint;
}) {
  const deltaBig = toFiniteBigIntAmount(
    params.additionalAmount,
    "Số tiền tăng ngân sách"
  );

  if (deltaBig < 20_000n) {
    throw new OrderDomainError("Mức tăng ngân sách tối thiểu mỗi lần là 20.000đ.");
  }

  return prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.clientId !== params.clientId) {
      throw new OrderDomainError("Bạn không có quyền điều chỉnh đơn này.", 403);
    }
    if (!["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"].includes(order.status)) {
      throw new OrderDomainError(
        "Chỉ có thể tăng ngân sách khi đơn chưa có Chuyên gia nhận."
      );
    }

    const boostApplied = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"] },
        mentorId: null,
      },
      data: {
        orderAmount: { increment: deltaBig },
      },
    });
    if (boostApplied.count === 0) {
      throw new OrderDomainError(
        "Chỉ có thể tăng ngân sách khi đơn chưa có Chuyên gia nhận."
      );
    }

    await lockClientOrderEscrow(
      {
        clientId: order.clientId,
        orderId: order.id,
        amount: deltaBig,
        note: `Nộp bổ sung tăng ngân sách đơn #${order.orderCode}`,
      },
      tx
    );

    const postBoost = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    const newTotal = postBoost.orderAmount;
    const newBond = calculateRequiredMentorBond(newTotal, "TIER_2_VERIFIED");

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        mentorBondAmount: newBond,
      },
    });

    await tx.publicActivityEvent.create({
      data: {
        eventType: "ORDER_FUNDED",
        orderCode: order.orderCode,
        amountVnd: newTotal,
        maskedMessage: `Khách vừa nâng tổng chi phí gửi sàn giữ hộ cho đơn #${order.orderCode} lên ${formatVnd(newTotal)}`,
      },
    });

    return {
      id: updated.id,
      orderCode: updated.orderCode,
      orderAmount: toSafeVndNumber(updated.orderAmount),
      escrowLockedAmount: toSafeVndNumber(updated.escrowLockedAmount),
      mentorBondAmount: toSafeVndNumber(updated.mentorBondAmount),
    };
  }, DB_TX_OPTIONS);
}

export async function approveOrderForForum(params: {
  orderId?: string;
  orderCode?: string;
  adminId?: string;
  approvalNote?: string;
}) {
  const preOrder = await findOrderByIdentifier(prisma, params);
  const [client, category] = await Promise.all([
    prisma.user.findUnique({
      where: { id: preOrder.clientId },
      select: { email: true },
    }),
    prisma.category.findUnique({
      where: { id: preOrder.categoryId },
    }),
  ]);
  const isVirtualSeed = isVirtualSeedEmail(client?.email);

  const txOut = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: preOrder.id } });

    if (
      order.status !== "FUNDED_PENDING_APPROVAL" ||
      (!isVirtualSeed && order.escrowLockedAmount < order.orderAmount)
    ) {
      throw new OrderDomainError(
        "Từ chối duyệt đăng: Đơn hàng chưa được khóa đủ 100% tiền ký quỹ hoặc không ở trạng thái chờ duyệt."
      );
    }

    const preserveSeedMeta =
      isVirtualSeed && Boolean(order.approvalNote?.startsWith("SEED_META:"));

    const approved = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "FUNDED_PENDING_APPROVAL",
        ...(!isVirtualSeed ? { escrowLockedAmount: { gte: order.orderAmount } } : {}),
      },
      data: {
        status: "PUBLISHED_OPEN",
        approvalNote: preserveSeedMeta
          ? order.approvalNote
          : (params.approvalNote ??
            "Đã kiểm tra nội dung hợp lệ & xác nhận sàn đang giữ đủ 100% tiền."),
      },
    });
    if (approved.count === 0) {
      throw new OrderDomainError(
        "Đơn hàng đã thay đổi trạng thái hoặc bị hủy trước khi duyệt."
      );
    }
    const updated = await tx.order.findUniqueOrThrow({ where: { id: order.id } });

    return {
      id: updated.id,
      clientId: order.clientId,
      isVirtualSeed,
      title: order.title,
      categoryName: category?.name ?? "Học thuật",
      deadlineAt: order.deadlineAt,
      orderCode: updated.orderCode,
      status: updated.status,
      orderAmountBig: updated.orderAmount,
      orderAmount: toSafeVndNumber(updated.orderAmount),
    };
  }, DB_TX_OPTIONS);

  await prisma.publicActivityEvent
    .create({
      data: {
        eventType: "ORDER_PUBLISHED",
        orderCode: txOut.orderCode,
        amountVnd: txOut.orderAmountBig,
        maskedMessage: `Đơn #${txOut.orderCode} (${txOut.categoryName}) vừa mở tìm người nhận bài — Sàn đã giữ đủ ${formatVnd(txOut.orderAmountBig)}`,
      },
    })
    .catch(() => undefined);

  if (!txOut.isVirtualSeed) {
    try {
      await Promise.all([
        sendOrderApprovedClientTelegram({
          clientId: txOut.clientId,
          orderId: txOut.id,
          orderCode: txOut.orderCode,
          orderTitle: txOut.title,
          orderAmount: txOut.orderAmount,
        }),
        recordUserActivity({
          userId: txOut.clientId,
          actorRole: "CLIENT",
          actionType: "ORDER_APPROVED",
          title: `Đơn #${txOut.orderCode} đã được duyệt đăng lên Sảnh đơn`,
          detail: `Đề tài: ${txOut.title} (${txOut.categoryName})`,
          amountVnd: txOut.orderAmount,
          relatedOrderId: txOut.id,
          relatedOrderCode: txOut.orderCode,
        }),
      ]);
    } catch {
      // Non-fatal
    }
  }

  return {
    id: txOut.id,
    orderCode: txOut.orderCode,
    status: txOut.status,
    orderAmount: txOut.orderAmount,
  };
}

export async function rejectOrderAndRefund(params: {
  orderId?: string;
  orderCode?: string;
  adminId?: string;
  reason: string;
}) {
  if (!params.reason.trim()) {
    throw new OrderDomainError("Vui lòng nêu rõ lý do từ chối duyệt đơn.");
  }

  const txOut = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.status !== "FUNDED_PENDING_APPROVAL") {
      throw new OrderDomainError(
        "Chỉ có thể từ chối đơn đang chờ duyệt (FUNDED_PENDING_APPROVAL)."
      );
    }

    const client = await tx.user.findUnique({
      where: { id: order.clientId },
      select: { email: true },
    });
    const isVirtualSeed = isVirtualSeedEmail(client?.email);

    const preserveSeedMeta =
      isVirtualSeed && Boolean(order.approvalNote?.startsWith("SEED_META:"));

    const claimedReject = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "FUNDED_PENDING_APPROVAL",
      },
      data: {
        status: "REJECTED_REFUNDED",
        approvalNote: preserveSeedMeta ? order.approvalNote : params.reason.trim(),
      },
    });
    if (claimedReject.count === 0) {
      throw new OrderDomainError(
        "Đơn hàng đã được xử lý hoặc bị khách hủy trước đó."
      );
    }

    let refundedAmount = 0;
    if (!isVirtualSeed || order.escrowLockedAmount > 0n) {
      const refund = await refundClientOrderEscrow(
        {
          orderId: order.id,
          reason: `Hoàn 100% tiền ký quỹ do từ chối duyệt đăng: ${params.reason.trim()}`,
        },
        tx
      );
      refundedAmount = refund.refundedAmount;
    }

    const updated = await tx.order.findUniqueOrThrow({ where: { id: order.id } });

    return {
      id: updated.id,
      clientId: order.clientId,
      isVirtualSeed,
      title: order.title,
      orderCode: updated.orderCode,
      status: updated.status,
      refundedAmount,
    };
  }, DB_TX_OPTIONS);

  if (!txOut.isVirtualSeed) {
    await Promise.all([
      sendOrderRejectedClientTelegram({
        clientId: txOut.clientId,
        orderId: txOut.id,
        orderCode: txOut.orderCode,
        orderTitle: txOut.title,
        refundedAmount: txOut.refundedAmount,
        reason: params.reason.trim(),
      }).catch(() => undefined),
      recordUserActivity({
        userId: txOut.clientId,
        actorRole: "CLIENT",
        actionType: "ORDER_REJECTED",
        title: `Đơn #${txOut.orderCode} bị từ chối & đã hoàn 100% tiền về ví`,
        detail: `Lý do: ${params.reason.trim()}`,
        amountVnd: txOut.refundedAmount,
        relatedOrderId: txOut.id,
        relatedOrderCode: txOut.orderCode,
      }),
    ]);
  }

  return {
    id: txOut.id,
    orderCode: txOut.orderCode,
    status: txOut.status,
    refundedAmount: txOut.refundedAmount,
  };
}

export async function cancelOpenOrderByClient(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.clientId !== params.clientId) {
      throw new OrderDomainError("Bạn không có quyền hủy đơn hàng này.", 403);
    }

    const transitioned = await tx.order.updateMany({
      where: {
        id: order.id,
        clientId: params.clientId,
        mentorId: null,
        status: {
          in: ["DRAFT_UNPAID", "FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"],
        },
      },
      data: {
        status: "CANCELLED_REFUNDED",
      },
    });

    if (transitioned.count === 0) {
      throw new OrderDomainError(
        "Không thể hủy đơn vì đơn đã có Chuyên gia nhận hoặc đã xử lý trước đó.",
        409
      );
    }

    await tx.paymentIntent.updateMany({
      where: {
        orderId: order.id,
        purpose: "FUND_ORDER",
        status: { in: ["PENDING", "PARTIAL"] },
      },
      data: {
        status: "EXPIRED",
      },
    });

    let refundedAmount = 0;
    if (order.escrowLockedAmount > 0n) {
      const refund = await refundClientOrderEscrow(
        {
          orderId: order.id,
          reason:
            params.reason ??
            `Khách hàng hủy đơn #${order.orderCode} trước khi có Chuyên gia nhận — Hoàn 100% tiền cọc`,
        },
        tx
      );
      refundedAmount = refund.refundedAmount;
    }

    return {
      id: order.id,
      orderCode: order.orderCode,
      status: "CANCELLED_REFUNDED",
      refundedAmount,
    };
  }, DB_TX_OPTIONS);
}

export async function claimOrderAsMentor(params: {
  orderId?: string;
  orderCode?: string;
  mentorId: string;
}) {
  const target = await findOrderByIdentifier(prisma, params);

  return withOrderClaimSerialization(target.id, async () => {
    // Perform read-only actor lookups & eligibility checks before opening the interactive transaction
    // so remote Postgres round-trips never bloat the critical write lock window.
    const [mentor, client] = await Promise.all([
      prisma.user.findUnique({
        where: { id: params.mentorId },
        include: { mentorProfile: true },
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: target.clientId },
        select: { publicCode: true, email: true, notifyEmail: true },
      }),
    ]);

    if (!mentor || !mentor.mentorProfile) {
      throw new OrderDomainError(
        "Bạn cần hoàn tất đăng ký và được duyệt hồ sơ Cộng tác viên trước khi nhận đơn.",
        403
      );
    }

    if (mentor.status !== "ACTIVE") {
      throw new OrderDomainError("Tài khoản Chuyên gia đang bị tạm khóa.", 403);
    }

    if (mentor.mentorProfile.verificationStatus !== "VERIFIED") {
      throw new OrderDomainError(
        "Chỉ Chuyên gia đã được xác thực bằng cấp (VERIFIED) mới được phép nhận đơn.",
        403
      );
    }

    if (target.clientId === mentor.id) {
      throw new OrderDomainError("Không thể tự nhận đơn do chính mình đăng.", 400);
    }

    const requiredBond = calculateRequiredMentorBond(
      target.orderAmount,
      mentor.mentorProfile.tier,
      mentor.mentorProfile.customBondBps
    );
    const feeBps = getTierFeeBps(
      mentor.mentorProfile.tier,
      mentor.mentorProfile.customFeeBps
    );

    const claimedAt = new Date();
    const { heartbeat50DueAt, heartbeat80DueAt } = computeHeartbeatDeadlines(
      claimedAt,
      target.deadlineAt
    );

    const bondLock = await prisma.$transaction(
      async (tx) => {
        // Race-safe atomic state transition (clearing any stale rescue fields)
        const claimed = await tx.order.updateMany({
          where: {
            id: target.id,
            status: "PUBLISHED_OPEN",
            mentorId: null,
          },
          data: {
            status: "IN_PROGRESS",
            mentorId: mentor.id,
            fulfilledInHouse: false,
            platformFeeBps: feeBps,
            mentorBondAmount: requiredBond,
            claimedAt,
            heartbeat50DueAt,
            heartbeat50DoneAt: null,
            heartbeat50Note: null,
            heartbeat80DueAt,
            heartbeat80DoneAt: null,
            heartbeat80Note: null,
            deliveredAt: null,
            deliveryNote: null,
          },
        });

        if (claimed.count === 0) {
          throw new OrderAlreadyClaimedError();
        }

        // Lock mentor security bond inside the exact same transaction (rolls back order claim on InsufficientBalanceError!)
        return lockMentorBond(
          {
            mentorId: mentor.id,
            orderId: target.id,
            bondAmount: requiredBond,
            referenceCode: target.orderCode,
          },
          tx
        );
      },
      DB_TX_OPTIONS
    );

    const cleanClientCode = stripLeadingHashes(client.publicCode, "K-0000");
    const cleanMentorCode = stripLeadingHashes(mentor.publicCode, "M-000");
    const clientAlias = `Khách hàng #${cleanClientCode}`;
    const mentorAlias = `Chuyên gia #${cleanMentorCode}`;

    // Provision workspace chat room + public event right after atomic commit so TX never times out
    const [room] = await Promise.all([
      prisma.chatRoom.upsert({
        where: { orderId: target.id },
        update: {
          clientAlias,
          mentorAlias,
          isLocked: false,
        },
        create: {
          orderId: target.id,
          clientAlias,
          mentorAlias,
          isLocked: false,
        },
      }),
      prisma.publicActivityEvent
        .create({
          data: {
            eventType: "BOND_LOCKED",
            orderCode: target.orderCode,
            amountVnd: requiredBond,
            maskedMessage: `#${cleanMentorCode} đã nhận đơn #${target.orderCode} (cọc đúng hạn ${formatVnd(requiredBond)})`,
          },
        })
        .catch(() => undefined),
    ]);

    await prisma.chatMessage
      .create({
        data: {
          roomId: room.id,
          senderId: mentor.id,
          senderRole: "ADMIN_SYSTEM",
          content: `Phòng làm việc đã mở: #${cleanClientCode} & #${cleanMentorCode}${
            requiredBond > 0n ? ` (cọc đúng hạn ${formatVnd(requiredBond)})` : ""
          }.`,
        },
      })
      .catch(() => undefined);

    const txOut = {
      orderId: target.id,
      orderCode: target.orderCode,
      orderTitle: target.title,
      orderAmount: target.orderAmount,
      deadlineAt: target.deadlineAt,
      clientId: target.clientId,
      clientEmail: client.email,
      clientNotifyEmail: client.notifyEmail,
      mentorId: mentor.id,
      mentorEmail: mentor.email,
      mentorNotifyEmail: mentor.notifyEmail,
      mentorAlias,
      status: "IN_PROGRESS",
      mentorBondLocked: bondLock.lockedBond,
      platformFeeBps: feeBps,
      heartbeat50DueAt: heartbeat50DueAt.toISOString(),
      heartbeat80DueAt: heartbeat80DueAt.toISOString(),
    };

    const isVirtualSeedClient = isVirtualSeedEmail(txOut.clientEmail);
    try {
      await Promise.all([
        ...(isVirtualSeedClient
          ? []
          : [
              sendOrderClaimedClientTelegram({
                clientId: txOut.clientId,
                orderId: txOut.orderId,
                orderCode: txOut.orderCode,
                orderTitle: txOut.orderTitle,
                mentorAlias: txOut.mentorAlias,
                deadlineAt: txOut.deadlineAt,
              }),
              recordUserActivity({
                userId: txOut.clientId,
                actorRole: "CLIENT",
                actionType: "ORDER_CLAIMED",
                title: `Đơn #${txOut.orderCode} đã có chuyên gia nhận làm`,
                detail: `Đề tài: ${txOut.orderTitle}`,
                amountVnd: txOut.orderAmount,
                relatedOrderId: txOut.orderId,
                relatedOrderCode: txOut.orderCode,
                counterpartyLabel: txOut.mentorAlias,
              }),
            ]),
        sendOrderAssignedMentorTelegram({
          mentorId: txOut.mentorId,
          orderId: txOut.orderId,
          orderCode: txOut.orderCode,
          orderTitle: txOut.orderTitle,
          orderAmount: txOut.orderAmount,
          platformFeeBps: txOut.platformFeeBps,
          deadlineAt: txOut.deadlineAt,
          assignedByAdmin: false,
        }),
        recordUserActivity({
          userId: txOut.mentorId,
          actorRole: "MENTOR",
          actionType: "ORDER_CLAIMED",
          title: `Đặt cọc ${formatVnd(txOut.mentorBondLocked)} nhận đơn #${txOut.orderCode}`,
          detail: `Đề tài: ${txOut.orderTitle} — Giá trị đơn ${formatVnd(txOut.orderAmount)}`,
          amountVnd: txOut.orderAmount,
          relatedOrderId: txOut.orderId,
          relatedOrderCode: txOut.orderCode,
        }),
      ]);
    } catch {
      // Non-fatal: email provider failure never rolls back a committed order claim
    }

    return {
      orderId: txOut.orderId,
      orderCode: txOut.orderCode,
      status: txOut.status,
      mentorBondLocked: txOut.mentorBondLocked,
      platformFeeBps: txOut.platformFeeBps,
      heartbeat50DueAt: txOut.heartbeat50DueAt,
      heartbeat80DueAt: txOut.heartbeat80DueAt,
    };
  });
}

export async function claimOrderInHouseByAdmin(params: {
  orderId?: string;
  orderCode?: string;
  adminId: string;
}) {
  const target = await findOrderByIdentifier(prisma, params);

  return withOrderClaimSerialization(target.id, async () => {
    const [admin, client] = await Promise.all([
      prisma.user.findUnique({
        where: { id: params.adminId },
        include: { mentorProfile: true },
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: target.clientId },
        select: { publicCode: true, email: true, notifyEmail: true },
      }),
    ]);

    if (!admin || admin.role !== "ADMIN") {
      throw new OrderDomainError(
        "Chỉ Quản trị viên Ban Chuyên Môn mới có quyền nhận đơn nội bộ.",
        403
      );
    }

    if (target.clientId === admin.id) {
      throw new OrderDomainError(
        "Không thể nhận nội bộ đơn hàng do chính tài khoản này đăng.",
        400
      );
    }

    if (isVirtualSeedEmail(client.email)) {
      throw new OrderDomainError(
        "Đây là ĐƠN ẢO (Seed cộng đồng) — đội ngũ sàn không cần tự nhận làm."
      );
    }

    if (!admin.mentorProfile) {
      await prisma.mentorProfile.upsert({
        where: { userId: admin.id },
        update: {},
        create: {
          userId: admin.id,
          verificationStatus: "VERIFIED",
          tier: "IN_HOUSE_ADMIN",
          degreeLevel: "Ban Chuyên Môn",
          verifiedBadgeLabel: "Ban Chuyên Môn Nội Bộ",
          specialties: JSON.stringify(["Đa ngành", "Kiểm định học thuật"]),
          isInHouse: true,
        },
      });
    }

    const claimedAt = new Date();
    const { heartbeat50DueAt, heartbeat80DueAt } = computeHeartbeatDeadlines(
      claimedAt,
      target.deadlineAt
    );

    const txOut = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: target.id },
      });

      if (order.escrowLockedAmount < order.orderAmount) {
        throw new OrderDomainError(
          "Đơn hàng chưa đóng đủ 100% tiền ký quỹ, chưa thể nhận thực hiện."
        );
      }

      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          status: { in: ["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"] },
          mentorId: null,
        },
        data: {
          status: "IN_PROGRESS",
          mentorId: admin.id,
          fulfilledInHouse: true,
          platformFeeBps: 0,
          mentorBondAmount: 0n,
          mentorBondLocked: false,
          claimedAt,
          heartbeat50DueAt,
          heartbeat50DoneAt: null,
          heartbeat50Note: null,
          heartbeat80DueAt,
          heartbeat80DoneAt: null,
          heartbeat80Note: null,
          deliveredAt: null,
          deliveryNote: null,
        },
      });

      if (claimed.count === 0) {
        throw new OrderAlreadyClaimedError();
      }

      return {
        orderId: order.id,
        orderCode: order.orderCode,
        orderTitle: order.title,
        orderAmount: order.orderAmount,
        deadlineAt: order.deadlineAt,
        clientId: order.clientId,
      };
    }, DB_TX_OPTIONS);

    const rawAdminCode = stripLeadingHashes(admin.publicCode, "M-001");
    const inHouseCode = rawAdminCode.startsWith("M-") ? rawAdminCode : "M-001";
    const cleanClientCode = stripLeadingHashes(client.publicCode, "K-0000");
    const clientAlias = `Khách hàng #${cleanClientCode}`;
    const mentorAlias = `Chuyên gia #${inHouseCode} • Ban Chuyên Môn`;

    const [room] = await Promise.all([
      prisma.chatRoom.upsert({
        where: { orderId: txOut.orderId },
        update: {
          clientAlias,
          mentorAlias,
          isLocked: false,
        },
        create: {
          orderId: txOut.orderId,
          clientAlias,
          mentorAlias,
          isLocked: false,
        },
      }),
      prisma.publicActivityEvent
        .create({
          data: {
            eventType: "BOND_LOCKED",
            orderCode: txOut.orderCode,
            amountVnd: txOut.orderAmount,
            maskedMessage: `${mentorAlias} đã tiếp nhận đơn #${txOut.orderCode}`,
          },
        })
        .catch(() => undefined),
    ]);

    await prisma.chatMessage
      .create({
        data: {
          roomId: room.id,
          senderId: admin.id,
          senderRole: "ADMIN_SYSTEM",
          content: `Phòng làm việc đã mở: #${cleanClientCode} & ${mentorAlias}.`,
        },
      })
      .catch(() => undefined);

    try {
      await sendOrderClaimedClientTelegram({
        clientId: txOut.clientId,
        orderId: txOut.orderId,
        orderCode: txOut.orderCode,
        orderTitle: txOut.orderTitle,
        mentorAlias,
        deadlineAt: txOut.deadlineAt,
      });
    } catch {
      // Non-fatal: Telegram failure never rolls back an In-House claim
    }

    return {
      orderId: txOut.orderId,
      orderCode: txOut.orderCode,
      status: "IN_PROGRESS",
      fulfilledInHouse: true,
      mentorBondLocked: 0,
      platformFeeBps: 0,
      mentorAlias,
      heartbeat50DueAt: heartbeat50DueAt.toISOString(),
      heartbeat80DueAt: heartbeat80DueAt.toISOString(),
    };
  });
}

export async function assignOrderToMentorByAdmin(params: {
  orderId?: string;
  orderCode?: string;
  mentorUserId: string;
  adminUserId: string;
  note?: string;
}) {
  const target = await findOrderByIdentifier(prisma, params);

  return withOrderClaimSerialization(target.id, async () => {
    const [admin, mentor, client] = await Promise.all([
      prisma.user.findUnique({ where: { id: params.adminUserId } }),
      prisma.user.findUnique({
        where: { id: params.mentorUserId },
        include: { mentorProfile: true, wallet: true },
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: target.clientId },
        select: { publicCode: true, email: true, notifyEmail: true },
      }),
    ]);

    if (!admin || admin.role !== "ADMIN") {
      throw new OrderDomainError("Chỉ Admin mới có quyền điều phối gán đơn.", 403);
    }
    if (!mentor || !mentor.mentorProfile) {
      throw new OrderDomainError("Tài khoản được gán chưa có hồ sơ Cộng tác viên hợp lệ.", 400);
    }
    if (mentor.status !== "ACTIVE" || mentor.mentorProfile.verificationStatus !== "VERIFIED") {
      throw new OrderDomainError(
        "Chỉ có thể gán đơn cho Chuyên gia đang hoạt động và đã duyệt bằng cấp.",
        400
      );
    }
    if (target.clientId === mentor.id) {
      throw new OrderDomainError("Không thể gán đơn cho chính Khách hàng tạo đơn.", 400);
    }
    if (isVirtualSeedEmail(client.email)) {
      throw new OrderDomainError(
        "Đây là ĐƠN ẢO (Seed cộng đồng) — không dùng nút gán CTV có thanh toán thật."
      );
    }

    const feeBps = getTierFeeBps(
      mentor.mentorProfile.tier,
      mentor.mentorProfile.customFeeBps
    );
    const requiredBond = calculateRequiredMentorBond(
      target.orderAmount,
      mentor.mentorProfile.tier,
      mentor.mentorProfile.customBondBps
    );
    const claimedAt = new Date();
    const { heartbeat50DueAt, heartbeat80DueAt } = computeHeartbeatDeadlines(
      claimedAt,
      target.deadlineAt
    );

    const txOut = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: target.id },
      });

      if (
        !["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN", "IN_PROGRESS"].includes(
          order.status
        )
      ) {
        throw new OrderDomainError(
          `Không thể điều phối gán đơn đang ở trạng thái ${order.status}.`,
          409
        );
      }
      if (order.escrowLockedAmount < order.orderAmount) {
        throw new OrderDomainError(
          "Đơn hàng chưa gửi đủ 100% ngân sách tại sàn, chưa thể gán Chuyên gia."
        );
      }

      // If reassigning from a previous unslashed mentor whose bond was locked, release old bond cleanly first
      if (
        order.mentorId &&
        order.mentorId !== mentor.id &&
        order.mentorBondLocked &&
        order.mentorBondAmount > 0n
      ) {
        const claimedOldBond = await tx.order.updateMany({
          where: { id: order.id, mentorBondLocked: true },
          data: { mentorBondLocked: false },
        });
        if (claimedOldBond.count > 0) {
          const oldMentorWallet = await ensureWallet(tx, order.mentorId);
          const releasedOld = await tx.wallet.updateMany({
            where: {
              id: oldMentorWallet.id,
              lockedMentorBond: { gte: order.mentorBondAmount },
            },
            data: {
              lockedMentorBond: { decrement: order.mentorBondAmount },
              availableBalance: { increment: order.mentorBondAmount },
            },
          });
          if (releasedOld.count === 0) {
            throw new OrderDomainError(
              "Số dư cọc khóa của Chuyên gia cũ không khớp để hoàn trả.",
              409
            );
          }
          await tx.ledgerEntry.create({
            data: {
              walletId: oldMentorWallet.id,
              orderId: order.id,
              entryType: "RELEASE_MENTOR_BOND",
              bucket: "AVAILABLE",
              direction: "CREDIT",
              amount: order.mentorBondAmount,
              balanceAfter: oldMentorWallet.availableBalance + order.mentorBondAmount,
              referenceCode: order.orderCode,
              note: `Hoàn cọc do Admin điều phối chuyển đơn #${order.orderCode}`,
            },
          });
        }
      }

      const alreadySameMentorBonded =
        order.mentorId === mentor.id && order.mentorBondLocked;
      const mentorWallet = await ensureWallet(tx, mentor.id);
      const canLockBond =
        !alreadySameMentorBonded &&
        mentorWallet.availableBalance >= requiredBond &&
        requiredBond > 0n;

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "IN_PROGRESS",
          mentorId: mentor.id,
          fulfilledInHouse: false,
          platformFeeBps: feeBps,
          mentorBondAmount: alreadySameMentorBonded
            ? order.mentorBondAmount
            : canLockBond
              ? requiredBond
              : 0n,
          mentorBondLocked: alreadySameMentorBonded ? true : false,
          claimedAt,
          approvalNote: params.note?.trim() || order.approvalNote,
          heartbeat50DueAt,
          heartbeat50DoneAt: null,
          heartbeat50Note: null,
          heartbeat80DueAt,
          heartbeat80DoneAt: null,
          heartbeat80Note: null,
          deliveredAt: null,
          deliveryNote: null,
        },
      });

      let lockedBondNum = alreadySameMentorBonded
        ? toSafeVndNumber(order.mentorBondAmount)
        : 0;
      if (canLockBond) {
        const locked = await lockMentorBond(
          {
            mentorId: mentor.id,
            orderId: order.id,
            bondAmount: requiredBond,
            referenceCode: order.orderCode,
            note: `Cọc đúng hạn đơn #${order.orderCode} (Admin giao đơn)`,
          },
          tx
        );
        lockedBondNum = locked.lockedBond;
      }

      return {
        orderId: order.id,
        orderCode: order.orderCode,
        orderTitle: order.title,
        orderAmount: order.orderAmount,
        deadlineAt: order.deadlineAt,
        platformFeeBps: feeBps,
        mentorBondLocked: lockedBondNum,
        clientId: order.clientId,
        mentorId: mentor.id,
      };
    }, DB_TX_OPTIONS);

    const cleanClientCode = stripLeadingHashes(client.publicCode, "K-0000");
    const cleanMentorCode = stripLeadingHashes(mentor.publicCode, "M-000");
    const clientAlias = `Khách hàng #${cleanClientCode}`;
    const mentorAlias = `Chuyên gia #${cleanMentorCode}`;

    const [room] = await Promise.all([
      prisma.chatRoom.upsert({
        where: { orderId: txOut.orderId },
        update: { clientAlias, mentorAlias, isLocked: false },
        create: { orderId: txOut.orderId, clientAlias, mentorAlias, isLocked: false },
      }),
      prisma.publicActivityEvent
        .create({
          data: {
            eventType: "BOND_LOCKED",
            orderCode: txOut.orderCode,
            amountVnd: txOut.orderAmount,
            maskedMessage: `Đơn #${txOut.orderCode} đã giao cho #${cleanMentorCode}`,
          },
        })
        .catch(() => undefined),
    ]);

    await prisma.chatMessage
      .create({
        data: {
          roomId: room.id,
          senderId: admin.id,
          senderRole: "ADMIN_SYSTEM",
          content: `Admin đã giao đơn cho #${cleanMentorCode}${
            txOut.mentorBondLocked > 0
              ? ` (cọc đúng hạn ${formatVnd(txOut.mentorBondLocked)})`
              : ""
          }.${params.note ? ` Ghi chú: ${params.note.trim()}` : ""}`,
        },
      })
      .catch(() => undefined);

    try {
      await Promise.all([
        sendOrderClaimedClientTelegram({
          clientId: txOut.clientId,
          orderId: txOut.orderId,
          orderCode: txOut.orderCode,
          orderTitle: txOut.orderTitle,
          mentorAlias,
          deadlineAt: txOut.deadlineAt,
        }),
        sendOrderAssignedMentorTelegram({
          mentorId: txOut.mentorId,
          orderId: txOut.orderId,
          orderCode: txOut.orderCode,
          orderTitle: txOut.orderTitle,
          orderAmount: txOut.orderAmount,
          platformFeeBps: txOut.platformFeeBps,
          deadlineAt: txOut.deadlineAt,
          assignedByAdmin: true,
          adminNote: params.note,
        }),
        recordUserActivity({
          userId: txOut.clientId,
          actorRole: "CLIENT",
          actionType: "ORDER_ASSIGNED",
          title: `Admin giao đơn #${txOut.orderCode}`,
          detail: `Đề tài: ${txOut.orderTitle}`,
          amountVnd: txOut.orderAmount,
          relatedOrderId: txOut.orderId,
          relatedOrderCode: txOut.orderCode,
          counterpartyLabel: mentorAlias,
        }),
        recordUserActivity({
          userId: txOut.mentorId,
          actorRole: "MENTOR",
          actionType: "ORDER_ASSIGNED",
          title: `Được Admin giao đơn #${txOut.orderCode}`,
          detail: `Đề tài: ${txOut.orderTitle}`,
          amountVnd: txOut.orderAmount,
          relatedOrderId: txOut.orderId,
          relatedOrderCode: txOut.orderCode,
        }),
      ]);
    } catch {
      // Non-fatal
    }

    return {
      orderId: txOut.orderId,
      orderCode: txOut.orderCode,
      status: "IN_PROGRESS",
      mentorAlias,
      mentorBondLocked: txOut.mentorBondLocked,
      platformFeeBps: txOut.platformFeeBps,
    };
  });
}

export async function submitHeartbeatCheckin(params: {
  orderId?: string;
  orderCode?: string;
  actorId: string;
  stage: 50 | 80 | "50" | "80";
  note: string;
}) {
  const cleanNote = params.note.trim();
  if (!cleanNote) {
    throw new OrderDomainError("Vui lòng nhập ghi chú báo cáo tiến độ.");
  }

  return prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    const actor = await tx.user.findUnique({ where: { id: params.actorId } });
    const isAuthorized =
      order.mentorId === params.actorId || actor?.role === "ADMIN";

    if (!isAuthorized) {
      throw new OrderDomainError("Bạn không phải Chuyên gia phụ trách đơn này.", 403);
    }

    if (!["IN_PROGRESS", "REVISION_REQUESTED"].includes(order.status)) {
      throw new OrderDomainError("Đơn hàng không ở trạng thái đang thực hiện.");
    }

    const stageNum = Number(params.stage);
    if (stageNum !== 50 && stageNum !== 80) {
      throw new OrderDomainError("Mốc tiến độ chỉ nhận giá trị 50 hoặc 80.");
    }

    const now = new Date();
    const updated = await tx.order.update({
      where: { id: order.id },
      data:
        stageNum === 50
          ? { heartbeat50DoneAt: now, heartbeat50Note: cleanNote }
          : { heartbeat80DoneAt: now, heartbeat80Note: cleanNote },
    });

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.actorId,
          senderRole: "ADMIN_SYSTEM",
          content: `Tiến độ ${stageNum}%: ${cleanNote}`,
        },
      });
    }

    return {
      orderId: updated.id,
      orderCode: updated.orderCode,
      stage: stageNum,
      doneAt: now.toISOString(),
      note: cleanNote,
    };
  }, DB_TX_OPTIONS);
}

export async function submitDeliverable(params: {
  orderId?: string;
  orderCode?: string;
  actorId: string;
  deliveryNote?: string;
}) {
  const txResult = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    const actor = await tx.user.findUnique({ where: { id: params.actorId } });
    const isAuthorized =
      order.mentorId === params.actorId || actor?.role === "ADMIN";

    if (!isAuthorized) {
      throw new OrderDomainError("Bạn không có quyền nộp bàn giao cho đơn này.", 403);
    }

    if (
      ![
        "IN_PROGRESS",
        "REVISION_REQUESTED",
        "SUBMITTED_QA_PENDING",
        "DELIVERED_AWAITING_CLIENT",
      ].includes(order.status)
    ) {
      throw new OrderDomainError(
        `Không thể nộp bàn giao khi đơn ở trạng thái ${order.status}.`
      );
    }

    const now = new Date();
    // Ensure FINAL_DELIVERABLE files remain locked until client accepts, while WATERMARKED_PREVIEW stays unlocked
    await tx.orderFile.updateMany({
      where: { orderId: order.id, fileStage: "FINAL_DELIVERABLE" },
      data: { isUnlockedForClient: false },
    });
    await tx.orderFile.updateMany({
      where: { orderId: order.id, fileStage: "WATERMARKED_PREVIEW" },
      data: { isUnlockedForClient: true },
    });

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "DELIVERED_AWAITING_CLIENT",
        deliveredAt: now,
        deliveryNote:
          params.deliveryNote?.trim() ||
          "Đã gửi bài làm hoàn chỉnh (đã tự động xóa tên thật ẩn trong file) kèm Bản xem trước có chữ mờ bảo vệ.",
        heartbeat50DoneAt: order.heartbeat50DoneAt ?? now,
        heartbeat80DoneAt: order.heartbeat80DoneAt ?? now,
      },
    });

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.actorId,
          senderRole: "ADMIN_SYSTEM",
          content: `Đã gửi bài kèm bản xem trước. Khách kiểm tra và xác nhận để tải file gốc.`,
        },
      });
    }

    const client = await tx.user.findUnique({ where: { id: order.clientId } });

    return {
      orderId: updated.id,
      orderCode: updated.orderCode,
      orderTitle: order.title,
      clientId: order.clientId,
      clientEmail: client?.email ?? "",
      clientNotifyEmail: client?.notifyEmail ?? true,
      status: updated.status,
      deliveredAt: now.toISOString(),
    };
  }, DB_TX_OPTIONS);

  try {
    await Promise.all([
      sendOrderDeliveredClientTelegram({
        clientId: txResult.clientId,
        orderId: txResult.orderId,
        orderCode: txResult.orderCode,
        orderTitle: txResult.orderTitle,
      }),
      recordUserActivity({
        userId: params.actorId,
        actorRole: "MENTOR",
        actionType: "ORDER_DELIVERED",
        title: `Đã nộp bài xem trước đơn #${txResult.orderCode}`,
        detail: `Đề tài: ${txResult.orderTitle}`,
        relatedOrderId: txResult.orderId,
        relatedOrderCode: txResult.orderCode,
      }),
      recordUserActivity({
        userId: txResult.clientId,
        actorRole: "CLIENT",
        actionType: "ORDER_DELIVERED",
        title: `Nhận bản xem trước bài làm đơn #${txResult.orderCode}`,
        detail: `Đề tài: ${txResult.orderTitle} — Chờ nghiệm thu.`,
        relatedOrderId: txResult.orderId,
        relatedOrderCode: txResult.orderCode,
      }),
    ]);
  } catch {
    // Non-fatal
  }

  return {
    orderId: txResult.orderId,
    orderCode: txResult.orderCode,
    status: txResult.status,
    deliveredAt: txResult.deliveredAt,
  };
}

export async function acceptDeliverable(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
}) {
  const txResult = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    const [actor, orderClient] = await Promise.all([
      tx.user.findUnique({ where: { id: params.clientId } }),
      tx.user.findUnique({
        where: { id: order.clientId },
        select: { email: true },
      }),
    ]);

    if (order.clientId !== params.clientId && actor?.role !== "ADMIN") {
      throw new OrderDomainError("Chỉ Khách hàng của đơn mới có quyền nghiệm thu.", 403);
    }

    if (
      isVirtualSeedEmail(orderClient?.email) &&
      order.escrowLockedAmount < order.orderAmount
    ) {
      throw new OrderDomainError(
        "Đơn ảo (Seed cộng đồng) chưa có nguồn tiền ký quỹ thật — không thể nghiệm thu giải ngân. Dùng nút Hủy đơn ảo & Hoàn 100% cọc CTV."
      );
    }

    if (
      !["DELIVERED_AWAITING_CLIENT", "COMPLETED_WARRANTY_HOLD", "IN_PROGRESS"].includes(
        order.status
      )
    ) {
      throw new OrderDomainError(
        `Đơn hàng ở trạng thái ${order.status}, chưa thể nghiệm thu.`
      );
    }

    // Unlock all original clean FINAL_DELIVERABLE files for the Client
    await tx.orderFile.updateMany({
      where: { orderId: order.id, fileStage: "FINAL_DELIVERABLE" },
      data: { isUnlockedForClient: true },
    });

    const now = new Date();
    const warrantyEndsAt = new Date(
      now.getTime() + BRAND_CONFIG.warrantyHours * 60 * 60 * 1000
    );

    const settlement = await settleCompletedOrder({ orderId: order.id }, tx);

    await tx.order.update({
      where: { id: order.id },
      data: {
        acceptedAt: now,
        warrantyEndsAt,
      },
    });

    if (order.mentorId && !order.fulfilledInHouse) {
      await recalculateMentorReputation(order.mentorId, tx);
    }

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatRoom.update({
        where: { id: room.id },
        data: { isLocked: true },
      });
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.clientId,
          senderRole: "ADMIN_SYSTEM",
          content: `Khách đã nghiệm thu đơn #${order.orderCode}. Phòng chat đã đóng và hoàn tất thanh toán. Các tệp bài làm lưu tải lại trong 7 ngày tại mục Theo dõi đơn.`,
        },
      });
    }

    await tx.publicActivityEvent.create({
      data: {
        eventType: "ORDER_COMPLETED",
        orderCode: order.orderCode,
        amountVnd: order.orderAmount,
        maskedMessage: `Đơn #${order.orderCode} đã hoàn thành đúng hẹn (${formatVnd(order.orderAmount)})`,
      },
    });

    const mentor =
      order.mentorId && !order.fulfilledInHouse
        ? await tx.user.findUnique({ where: { id: order.mentorId } })
        : null;

    return {
      orderId: order.id,
      orderCode: order.orderCode,
      orderTitle: order.title,
      mentorId: mentor?.id ?? null,
      mentorEmail: mentor?.email ?? "",
      mentorNotifyEmail: mentor?.notifyEmail ?? true,
      status: "SETTLED",
      acceptedAt: now.toISOString(),
      warrantyEndsAt: warrantyEndsAt.toISOString(),
      settlement,
    };
  }, DB_TX_OPTIONS);

  if (txResult.mentorId) {
    try {
      const netPayout = txResult.settlement.mentorPayout ?? 0;
      await Promise.all([
        sendOrderSettledMentorTelegram({
          mentorId: txResult.mentorId,
          orderId: txResult.orderId,
          orderCode: txResult.orderCode,
          orderTitle: txResult.orderTitle,
          netPayout,
        }),
        recordUserActivity({
          userId: params.clientId,
          actorRole: "CLIENT",
          actionType: "ORDER_SETTLED",
          title: `Nghiệm thu & mở khóa file gốc đơn #${txResult.orderCode}`,
          detail: `Đề tài: ${txResult.orderTitle}`,
          amountVnd: netPayout,
          relatedOrderId: txResult.orderId,
          relatedOrderCode: txResult.orderCode,
        }),
        recordUserActivity({
          userId: txResult.mentorId,
          actorRole: "MENTOR",
          actionType: "ORDER_SETTLED",
          title: `Được giải ngân +${formatVnd(netPayout)} đơn #${txResult.orderCode}`,
          detail: `Đề tài: ${txResult.orderTitle} — Đã hoàn cọc cam kết đúng hẹn.`,
          amountVnd: netPayout,
          relatedOrderId: txResult.orderId,
          relatedOrderCode: txResult.orderCode,
        }),
      ]);
    } catch {
      // Non-fatal
    }
  }

  return {
    orderId: txResult.orderId,
    orderCode: txResult.orderCode,
    status: txResult.status,
    acceptedAt: txResult.acceptedAt,
    warrantyEndsAt: txResult.warrantyEndsAt,
    settlement: txResult.settlement,
  };
}

export async function autoAcceptExpiredDeliverables(referenceNow: Date = new Date()) {
  const cutoff = new Date(
    referenceNow.getTime() - BRAND_CONFIG.autoAcceptHours * 60 * 60 * 1000
  );
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: "DELIVERED_AWAITING_CLIENT",
      deliveredAt: { lt: cutoff },
      client: {
        email: { not: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
      },
    },
  });

  const settledCodes: string[] = [];
  for (const ord of expiredOrders) {
    try {
      await acceptDeliverable({ orderId: ord.id, clientId: ord.clientId });
      settledCodes.push(ord.orderCode);
    } catch (err) {
      console.error(
        `[AutoAccept] Bỏ qua đơn #${ord.orderCode} lỗi khi tự giải ngân:`,
        err
      );
    }
  }
  return { count: settledCodes.length, settledCodes };
}

export async function requestRevision(params: {
  orderId?: string;
  orderCode?: string;
  clientId: string;
  reason: string;
}) {
  const reason = params.reason.trim();
  if (!reason) {
    throw new OrderDomainError("Vui lòng mô tả nội dung cần chỉnh sửa.");
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.clientId !== params.clientId) {
      throw new OrderDomainError("Bạn không phải Khách hàng của đơn này.", 403);
    }
    if (order.status !== "DELIVERED_AWAITING_CLIENT") {
      throw new OrderDomainError(
        "Chỉ có thể yêu cầu chỉnh sửa khi đơn đang chờ nghiệm thu."
      );
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "REVISION_REQUESTED",
        revisionCount: { increment: 1 },
      },
    });

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.clientId,
          senderRole: "ADMIN_SYSTEM",
          content: `Yêu cầu chỉnh sửa #${updated.revisionCount}: ${reason}`,
        },
      });
    }

    return {
      orderId: updated.id,
      orderCode: updated.orderCode,
      orderTitle: order.title,
      mentorId: order.fulfilledInHouse ? null : order.mentorId,
      status: updated.status,
      revisionCount: updated.revisionCount,
    };
  }, DB_TX_OPTIONS);

  if (txResult.mentorId) {
    try {
      await sendOrderRevisionMentorTelegram({
        mentorId: txResult.mentorId,
        orderId: txResult.orderId,
        orderCode: txResult.orderCode,
        orderTitle: txResult.orderTitle,
        revisionCount: txResult.revisionCount,
        reason,
      });
    } catch {
      // Non-fatal
    }
  }

  return {
    orderId: txResult.orderId,
    orderCode: txResult.orderCode,
    status: txResult.status,
    revisionCount: txResult.revisionCount,
  };
}

export async function openDispute(params: {
  orderId?: string;
  orderCode?: string;
  openedById: string;
  reason: string;
}) {
  const reason = params.reason.trim();
  if (reason.length < 10) {
    throw new OrderDomainError("Vui lòng mô tả chi tiết lý do khiếu nại (tối thiểu 10 ký tự).");
  }

  const txOut = await prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    const actor = await tx.user.findUnique({ where: { id: params.openedById } });
    const isParty =
      order.clientId === params.openedById ||
      order.mentorId === params.openedById ||
      actor?.role === "ADMIN";

    if (!isParty) {
      throw new OrderDomainError("Bạn không có quyền mở tranh chấp cho đơn này.", 403);
    }

    if (
      !["IN_PROGRESS", "DELIVERED_AWAITING_CLIENT", "REVISION_REQUESTED"].includes(
        order.status
      )
    ) {
      throw new OrderDomainError(
        `Không thể mở tranh chấp khi đơn ở trạng thái ${order.status}.`
      );
    }

    const claimedDispute = await tx.order.updateMany({
      where: {
        id: order.id,
        status: {
          in: ["IN_PROGRESS", "DELIVERED_AWAITING_CLIENT", "REVISION_REQUESTED"],
        },
      },
      data: {
        status: "DISPUTED",
      },
    });
    if (claimedDispute.count === 0) {
      throw new OrderDomainError(
        "Đơn hàng đã chuyển trạng thái hoặc đã hoàn tất, không thể mở tranh chấp."
      );
    }

    const dispute = await tx.dispute.create({
      data: {
        orderId: order.id,
        openedById: params.openedById,
        reason,
        status: "OPEN",
      },
    });

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.openedById,
          senderRole: "ADMIN_SYSTEM",
          content: `Đã mở khiếu nại đơn #${order.orderCode}. Giao dịch tạm giữ chờ Admin phân xử.`,
        },
      });
    }

    return {
      disputeId: dispute.id,
      orderId: order.id,
      orderCode: order.orderCode,
      orderTitle: order.title,
      clientId: order.clientId,
      mentorId: order.mentorId,
      status: "DISPUTED",
      createdAt: dispute.createdAt.toISOString(),
    };
  }, DB_TX_OPTIONS);

  await Promise.all([
    sendDisputeOpenedTelegram({
      userId: txOut.clientId,
      orderId: txOut.orderId,
      orderCode: txOut.orderCode,
      orderTitle: txOut.orderTitle,
      reason,
    }).catch(() => undefined),
    ...(txOut.mentorId
      ? [
          sendDisputeOpenedTelegram({
            userId: txOut.mentorId,
            orderId: txOut.orderId,
            orderCode: txOut.orderCode,
            orderTitle: txOut.orderTitle,
            reason,
          }).catch(() => undefined),
        ]
      : []),
    recordUserActivity({
      userId: params.openedById,
      actionType: "DISPUTE_OPENED",
      title: `Mở khiếu nại đơn #${txOut.orderCode}`,
      detail: reason,
      relatedOrderId: txOut.orderId,
      relatedOrderCode: txOut.orderCode,
    }),
  ]);

  return {
    disputeId: txOut.disputeId,
    orderId: txOut.orderId,
    orderCode: txOut.orderCode,
    status: txOut.status,
    createdAt: txOut.createdAt,
  };
}

export async function resolveDisputeByAdmin(params: {
  disputeId: string;
  adminId: string;
  resolution: "REFUND_CLIENT" | "PAY_MENTOR" | "SPLIT";
  slashBond?: boolean;
  clientRefundAmount?: number;
  resolutionNote: string;
}) {
  const note = params.resolutionNote.trim() || "Phán quyết của Ban Trọng Tài Sàn";

  return prisma.$transaction(async (tx) => {
    const dispute = await tx.dispute.findUnique({
      where: { id: params.disputeId },
      include: {
        order: {
          include: {
            client: { select: { email: true } },
          },
        },
      },
    });

    if (!dispute) {
      throw new OrderDomainError("Không tìm thấy hồ sơ tranh chấp.", 404);
    }
    if (dispute.status !== "OPEN") {
      throw new OrderDomainError("Tranh chấp này đã được phân xử trước đó.");
    }

    const order = dispute.order;
    const isVirtualSeed = isVirtualSeedEmail(order.client.email);
    const now = new Date();

    if (
      isVirtualSeed &&
      (params.resolution === "PAY_MENTOR" ||
        params.resolution === "SPLIT" ||
        (params.resolution === "REFUND_CLIENT" && params.slashBond))
    ) {
      throw new OrderDomainError(
        "Đơn này là ĐƠN ẢO (không có nguồn tiền ký quỹ thật). Vui lòng bấm Hoàn 100% khách (Trả lại cọc) hoặc dùng nút Hủy đơn ảo & Hoàn 100% cọc CTV."
      );
    }

    // Atomically claim OPEN dispute so concurrent Admin resolution clicks can never double-refund/double-pay
    const targetDisputeStatus =
      params.resolution === "REFUND_CLIENT"
        ? "RESOLVED_REFUND_CLIENT"
        : params.resolution === "PAY_MENTOR"
          ? "RESOLVED_PAY_MENTOR"
          : "RESOLVED_SPLIT";
    const claimedDisputeRow = await tx.dispute.updateMany({
      where: { id: dispute.id, status: "OPEN" },
      data: {
        status: targetDisputeStatus,
        resolutionNote: note,
        resolvedBy: params.adminId,
        resolvedAt: now,
      },
    });
    if (claimedDisputeRow.count === 0) {
      throw new OrderDomainError("Tranh chấp này đang được phân xử hoặc đã hoàn tất trước đó.");
    }

    if (params.resolution === "REFUND_CLIENT") {
      let bondSlashed = false;
      if (params.slashBond && order.mentorId && order.mentorBondLocked && order.mentorBondAmount > 0n) {
        await slashMentorBond(
          {
            orderId: order.id,
            clientCompensationBps: 5000,
            refundClientOrder: true,
            reason: note,
          },
          tx
        );
        bondSlashed = true;
      } else {
        // Return mentor bond unslashed if locked, then refund client 100%
        if (order.mentorId && order.mentorBondLocked && order.mentorBondAmount > 0n) {
          const claimedBond = await tx.order.updateMany({
            where: { id: order.id, mentorBondLocked: true },
            data: { mentorBondLocked: false },
          });
          if (claimedBond.count > 0) {
            const mentorWallet = await ensureWallet(tx, order.mentorId);
            const releasedBond = await tx.wallet.updateMany({
              where: {
                id: mentorWallet.id,
                lockedMentorBond: { gte: order.mentorBondAmount },
              },
              data: {
                lockedMentorBond: { decrement: order.mentorBondAmount },
                availableBalance: { increment: order.mentorBondAmount },
              },
            });
            if (releasedBond.count === 0) {
              throw new OrderDomainError(
                "Số dư cọc khóa của Chuyên gia không khớp để hoàn trả."
              );
            }
            await tx.ledgerEntry.create({
              data: {
                walletId: mentorWallet.id,
                orderId: order.id,
                entryType: "RELEASE_MENTOR_BOND",
                bucket: "AVAILABLE",
                direction: "CREDIT",
                amount: order.mentorBondAmount,
                balanceAfter: mentorWallet.availableBalance + order.mentorBondAmount,
                referenceCode: order.orderCode,
                note: `Hoàn cọc trách nhiệm theo phán quyết trọng tài đơn #${order.orderCode}`,
              },
            });
          }
        }
        if (order.escrowLockedAmount > 0n) {
          await refundClientOrderEscrow({ orderId: order.id, reason: note }, tx);
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED_REFUNDED",
            mentorBondLocked: false,
          },
        });
      }

      const updatedDispute = await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          status: "RESOLVED_REFUND_CLIENT",
          resolutionNote: note,
          clientRefundAmount: order.orderAmount,
          mentorPayoutAmount: 0n,
          bondSlashed,
          resolvedBy: params.adminId,
          resolvedAt: now,
        },
      });

      return {
        disputeId: updatedDispute.id,
        status: updatedDispute.status,
        orderCode: order.orderCode,
        bondSlashed,
      };
    }

    if (params.resolution === "PAY_MENTOR") {
      await tx.orderFile.updateMany({
        where: { orderId: order.id, fileStage: "FINAL_DELIVERABLE" },
        data: { isUnlockedForClient: true },
      });

      const settlement = await settleCompletedOrder({ orderId: order.id }, tx);
      if (order.mentorId && !order.fulfilledInHouse) {
        await recalculateMentorReputation(order.mentorId, tx);
      }
      const updatedDispute = await tx.dispute.update({
        where: { id: dispute.id },
        data: {
          status: "RESOLVED_PAY_MENTOR",
          resolutionNote: note,
          clientRefundAmount: 0n,
          mentorPayoutAmount: BigInt(settlement.mentorPayout),
          bondSlashed: false,
          resolvedBy: params.adminId,
          resolvedAt: now,
        },
      });

      return {
        disputeId: updatedDispute.id,
        status: updatedDispute.status,
        orderCode: order.orderCode,
        settlement,
      };
    }

    // SPLIT resolution
    const totalEscrow = order.escrowLockedAmount > 0n ? order.escrowLockedAmount : order.orderAmount;
    if (
      params.clientRefundAmount !== undefined &&
      (typeof params.clientRefundAmount !== "number" ||
        !Number.isFinite(params.clientRefundAmount))
    ) {
      throw new OrderDomainError("Số tiền hoàn chia tách không hợp lệ.", 400);
    }
    const clientRefundBig =
      params.clientRefundAmount !== undefined
        ? BigInt(Math.round(params.clientRefundAmount))
        : totalEscrow / 2n;

    if (clientRefundBig < 0n || clientRefundBig > totalEscrow) {
      throw new OrderDomainError("Số tiền hoàn chia tách không hợp lệ.");
    }

    const remainderForMentorSide = totalEscrow - clientRefundBig;
    if (clientRefundBig > 0n) {
      await refundClientOrderEscrow(
        {
          orderId: order.id,
          refundAmount: clientRefundBig,
          reason: `Hoàn tiền một phần theo phán quyết trọng tài: ${note}`,
        },
        tx
      );
    }

    let mentorNetPayout = 0n;
    let splitBondSlashed = false;
    if (remainderForMentorSide > 0n) {
      const settlement = await settleCompletedOrder({ orderId: order.id }, tx);
      mentorNetPayout = BigInt(settlement.mentorPayout);
      if (order.mentorId && !order.fulfilledInHouse) {
        await recalculateMentorReputation(order.mentorId, tx);
      }
    } else {
      // 100% of client escrow was refunded in SPLIT; handle Mentor's locked bond cleanly!
      if (
        params.slashBond &&
        order.mentorId &&
        order.mentorBondLocked &&
        order.mentorBondAmount > 0n
      ) {
        await slashMentorBond(
          {
            orderId: order.id,
            clientCompensationBps: 5000,
            refundClientOrder: false,
            reason: note,
          },
          tx
        );
        splitBondSlashed = true;
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED_REFUNDED",
            mentorBondAmount: 0n,
            mentorBondLocked: false,
          },
        });
      } else {
        if (
          order.mentorId &&
          order.mentorBondLocked &&
          order.mentorBondAmount > 0n
        ) {
          const claimedBond = await tx.order.updateMany({
            where: { id: order.id, mentorBondLocked: true },
            data: { mentorBondLocked: false },
          });
          if (claimedBond.count > 0) {
            const mentorWallet = await ensureWallet(tx, order.mentorId);
            const releasedBond = await tx.wallet.updateMany({
              where: {
                id: mentorWallet.id,
                lockedMentorBond: { gte: order.mentorBondAmount },
              },
              data: {
                lockedMentorBond: { decrement: order.mentorBondAmount },
                availableBalance: { increment: order.mentorBondAmount },
              },
            });
            if (releasedBond.count === 0) {
              throw new OrderDomainError(
                "Số dư cọc khóa của Chuyên gia không khớp để hoàn trả."
              );
            }
            await tx.ledgerEntry.create({
              data: {
                walletId: mentorWallet.id,
                orderId: order.id,
                entryType: "RELEASE_MENTOR_BOND",
                bucket: "AVAILABLE",
                direction: "CREDIT",
                amount: order.mentorBondAmount,
                balanceAfter:
                  mentorWallet.availableBalance + order.mentorBondAmount,
                referenceCode: order.orderCode,
                note: `Hoàn cọc trách nhiệm theo phán quyết trọng tài SPLIT đơn #${order.orderCode}`,
              },
            });
          }
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED_REFUNDED",
            mentorBondLocked: false,
          },
        });
      }
    }

    await tx.orderFile.updateMany({
      where: { orderId: order.id, fileStage: "FINAL_DELIVERABLE" },
      data: { isUnlockedForClient: true },
    });

    const updatedDispute = await tx.dispute.update({
      where: { id: dispute.id },
      data: {
        status: "RESOLVED_SPLIT",
        resolutionNote: note,
        clientRefundAmount: clientRefundBig,
        mentorPayoutAmount: mentorNetPayout,
        bondSlashed: splitBondSlashed,
        resolvedBy: params.adminId,
        resolvedAt: now,
      },
    });

    return {
      disputeId: updatedDispute.id,
      status: updatedDispute.status,
      orderCode: order.orderCode,
      clientRefundAmount: toSafeVndNumber(clientRefundBig),
      mentorPayoutAmount: toSafeVndNumber(mentorNetPayout),
    };
  }, DB_TX_OPTIONS);
}

export async function submitOrderReview(params: {
  orderId?: string;
  orderCode?: string;
  reviewerId: string;
  stars: number;
  qualityScore?: number;
  timelinessScore?: number;
  publicComment: string;
}) {
  if (typeof params.stars !== "number" || !Number.isFinite(params.stars)) {
    throw new OrderDomainError("Điểm đánh giá sao không phải số hợp lệ.", 400);
  }
  const stars = Math.round(params.stars);
  if (stars < 1 || stars > 5) {
    throw new OrderDomainError("Điểm đánh giá sao phải từ 1 đến 5.");
  }
  if (
    params.qualityScore !== undefined &&
    (typeof params.qualityScore !== "number" || !Number.isFinite(params.qualityScore))
  ) {
    throw new OrderDomainError("Điểm chất lượng không hợp lệ.", 400);
  }
  if (
    params.timelinessScore !== undefined &&
    (typeof params.timelinessScore !== "number" ||
      !Number.isFinite(params.timelinessScore))
  ) {
    throw new OrderDomainError("Điểm đúng hạn không hợp lệ.", 400);
  }
  const comment = (params.publicComment ?? "").trim();
  if (comment.length < 5) {
    throw new OrderDomainError("Nhận xét đánh giá phải có ít nhất 5 ký tự.");
  }
  if (comment.length > 2000) {
    throw new OrderDomainError("Nhận xét đánh giá không được vượt quá 2.000 ký tự.");
  }
  assertOrderTextNoContactLeak(comment, "Nhận xét đánh giá công khai", true);

  return prisma.$transaction(async (tx) => {
    const order = await findOrderByIdentifier(tx, params);
    if (order.clientId !== params.reviewerId) {
      throw new OrderDomainError("Chỉ Khách hàng của đơn mới có quyền gửi đánh giá.", 403);
    }
    if (order.status !== "SETTLED") {
      throw new OrderDomainError("Chỉ có thể đánh giá sau khi đơn hàng đã nghiệm thu hoàn tất.");
    }
    if (!order.mentorId) {
      throw new OrderDomainError("Đơn hàng không có Chuyên gia để đánh giá.");
    }

    const existing = await tx.orderReview.findUnique({
      where: { orderId: order.id },
    });
    if (existing) {
      throw new OrderDomainError("Đơn hàng này đã được đánh giá trước đó.", 409);
    }

    const review = await tx.orderReview.create({
      data: {
        orderId: order.id,
        reviewerId: params.reviewerId,
        mentorId: order.mentorId,
        stars,
        qualityScore: params.qualityScore ?? stars,
        timelinessScore: params.timelinessScore ?? stars,
        publicComment: comment,
      },
    });

    if (!order.fulfilledInHouse) {
      await recalculateMentorReputation(order.mentorId, tx);
    }

    const mentorUser = await tx.user.findUnique({
      where: { id: order.mentorId },
      select: { publicCode: true },
    });
    const rawMentorCode = stripLeadingHashes(mentorUser?.publicCode, "M-001");
    const maskedMentorCode = order.fulfilledInHouse
      ? "M-001"
      : rawMentorCode;

    await tx.publicActivityEvent.create({
      data: {
        eventType: "ORDER_COMPLETED",
        orderCode: order.orderCode,
        amountVnd: order.orderAmount,
        maskedMessage: `Chuyên gia #${maskedMentorCode} vừa hoàn thành bài đúng hẹn (#${order.orderCode}) — Khách đánh giá ${stars}.0★`,
      },
    });

    return {
      id: review.id,
      orderCode: order.orderCode,
      stars: review.stars,
      qualityScore: review.qualityScore,
      timelinessScore: review.timelinessScore,
      publicComment: review.publicComment,
      createdAt: review.createdAt.toISOString(),
    };
  }, DB_TX_OPTIONS);
}

export const claimOrder = claimOrderAsMentor;
export const claimOrderByAdminInHouse = claimOrderInHouseByAdmin;
