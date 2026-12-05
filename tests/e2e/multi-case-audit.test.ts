import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// In-memory Next.js cookie store mock so App Router API Route Handlers run directly in Vitest
const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
}));

import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  createSignedSessionToken,
  getSessionUserById,
  registerUserAccount,
} from "@/lib/auth";
import { generatePublicAlias } from "@/lib/codes";
import {
  depositToWalletFromWebhook,
  getPlatformLedgerSummary,
  slashMentorBond,
} from "@/modules/ledger/escrow.service";
import {
  createWithdrawalRequest,
  getUserWalletSummary,
  processWithdrawalRequest,
} from "@/modules/ledger/wallet.service";
import {
  OrderDomainError,
  acceptDeliverable,
  approveOrderForForum,
  boostOrderBudget,
  cancelOpenOrderByClient,
  claimOrderAsMentor,
  claimOrderInHouseByAdmin,
  createOrderDraft,
  fundOrderFromWallet,
  openDispute,
  rejectOrderAndRefund,
  requestRevision,
  resolveDisputeByAdmin,
  submitDeliverable,
  submitHeartbeatCheckin,
  submitOrderReview,
} from "@/modules/orders/order.service";
import { scanOverdueHeartbeats } from "@/modules/orders/heartbeat.service";
import {
  getEscrowReceiptByCode,
  getMaskedWorkspaceOrder,
  getMentorDossierByCode,
  getPublicOrderByCode,
  listPublicForumOrders,
  listVerifiedMentorDossiers,
  toMaskedWorkspaceOrderDto,
  toMentorDossierDto,
  toPublicOrderCardDto,
  toPublicOrderDetailDto,
} from "@/modules/orders/dto-mapper";
import { processInboundPaymentSignal } from "@/modules/payments/webhook-processor";
import { sanitizeDocumentBuffer } from "@/modules/dlp";
import {
  ChatAccessError,
  ChatDlpBlockedError,
  ChatTemporarilyMutedError,
  ChatValidationError,
  getOrderChatMessages,
  sendOrderMessage,
  streamProtectedOrderFile,
  uploadOrderDeliverable,
} from "@/modules/chat/chat.service";

// Direct Next.js Route Handlers
import { POST as demoSwitchPost } from "@/app/api/auth/demo-switch/route";
import { GET as authMeGet } from "@/app/api/auth/me/route";
import { GET as ordersGet, POST as ordersPost } from "@/app/api/orders/route";
import { GET as orderDetailGet } from "@/app/api/orders/[orderCode]/route";
import { POST as orderFundPost } from "@/app/api/orders/[orderCode]/fund/route";
import { POST as orderReviewPost } from "@/app/api/orders/[orderCode]/review/route";
import { POST as adminKycPost } from "@/app/api/admin/kyc/[userId]/route";
import { GET as adminOverviewGet } from "@/app/api/admin/overview/route";
import { POST as adminMatchPaymentPost } from "@/app/api/admin/payments/match/route";

function setSessionForUser(userId: string) {
  cookieJar.set(SESSION_COOKIE_NAME, createSignedSessionToken(userId));
}

function clearSession() {
  cookieJar.clear();
}

async function createSyntheticDocx(author: string, bodyText = "Ket qua hoi quy System-GMM p < 0.01"): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-officedocument.core-properties+xml"/>
</Types>`
  );
  zip.file(
    "docProps/core.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>Ban Thao Nghien Cuu</dc:title>
  <dc:creator>${author}</dc:creator>
  <cp:lastModifiedBy>${author}</cp:lastModifiedBy>
</cp:coreProperties>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body><w:p><w:r><w:t>${bodyText}</w:t></w:r></w:p></w:body>
</w:document>`
  );
  return await zip.generateAsync({ type: "nodebuffer" });
}

async function createSyntheticQrPng(payload: string): Promise<Buffer> {
  const bytes = Buffer.from(payload, "ascii");
  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) exp[i] = exp[i - 255];
  const gfMul = (a: number, b: number) =>
    a === 0 || b === 0 ? 0 : exp[log[a] + log[b]];

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < 19 * 8; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i + j];
    dataCodewords.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < 19) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  let gen = [1];
  for (let i = 0; i < 7; i += 1) {
    const next = new Array<number>(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j += 1) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], exp[i]);
    }
    gen = next;
  }
  const ec = new Array<number>(7).fill(0);
  for (const cw of dataCodewords) {
    const factor = cw ^ ec[0];
    ec.shift();
    ec.push(0);
    for (let j = 0; j < 7; j += 1) ec[j] ^= gfMul(gen[j + 1], factor);
  }
  const allCodewords = [...dataCodewords, ...ec];
  const bitStream: number[] = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i -= 1) bitStream.push((cw >> i) & 1);
  }

  const size = 21;
  const matrix: number[][] = Array.from({ length: size }, () =>
    new Array<number>(size).fill(0)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false)
  );
  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  };
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r, c, isDark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);
  for (let i = 8; i < size - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }
  setFixed(13, 8, true);
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i += 1) reserved[8][i] = true;
  for (let i = size - 7; i < size; i += 1) reserved[i][8] = true;

  let bitIdx = 0;
  let goingUp = true;
  for (let rightCol = size - 1; rightCol > 0; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = goingUp ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = rightCol - dx;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          bitIdx += 1;
          matrix[r][c] = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
        }
      }
    }
    goingUp = !goingUp;
  }

  const data5 = 0b01000;
  let rem = data5 << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  const fmt = ((data5 << 10) | rem) ^ 0x5412;
  const copy1Coords: Array<[number, number]> = [
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
    [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  ];
  const copy2Coords: Array<[number, number]> = [
    [8, 20], [8, 19], [8, 18], [8, 17], [8, 16], [8, 15], [8, 14], [8, 13],
    [14, 8], [15, 8], [16, 8], [17, 8], [18, 8], [19, 8], [20, 8],
  ];
  for (let i = 0; i < 15; i += 1) {
    const bit = ((fmt >> i) & 1) === 1 ? 1 : 0;
    matrix[copy1Coords[i][0]][copy1Coords[i][1]] = bit;
    matrix[copy2Coords[i][0]][copy2Coords[i][1]] = bit;
  }

  const quiet = 4;
  const scale = 10;
  const imgDim = (size + quiet * 2) * scale;
  const rawRgba = Buffer.alloc(imgDim * imgDim * 4, 255);
  for (let mr = 0; mr < size; mr += 1) {
    for (let mc = 0; mc < size; mc += 1) {
      if (matrix[mr][mc] === 1) {
        const startY = (mr + quiet) * scale;
        const startX = (mc + quiet) * scale;
        for (let py = startY; py < startY + scale; py += 1) {
          for (let px = startX; px < startX + scale; px += 1) {
            const off = (py * imgDim + px) * 4;
            rawRgba[off] = 0;
            rawRgba[off + 1] = 0;
            rawRgba[off + 2] = 0;
            rawRgba[off + 3] = 255;
          }
        }
      }
    }
  }
  return await sharp(rawRgba, {
    raw: { width: imgDim, height: imgDim, channels: 4 },
  })
    .png()
    .toBuffer();
}

describe("UniEscrow Adversarial 14-Case Multi-Flow & Edge-Case Audit Suite", () => {
  const createdStorageOrders: string[] = [];
  let categoryId = "";

  async function createActors(opts?: {
    clientBalance?: bigint;
    mentorTier?: "TIER_1_NOVICE" | "TIER_2_VERIFIED" | "TIER_3_ELITE";
    mentorVerified?: boolean;
    mentorBalance?: bigint;
    adminCode?: string;
  }) {
    const tag = crypto.randomBytes(4).toString("hex");
    const codeTag = tag.toUpperCase();

    const client = await prisma.user.create({
      data: {
        email: `audit-client-${tag}@uniescrow.local`,
        passwordHash: "hashed-pw",
        role: "CLIENT",
        publicCode: `K-${codeTag.slice(0, 6)}`,
        wallet: { create: {} },
      },
    });

    const mentor = await prisma.user.create({
      data: {
        email: `audit-mentor-${tag}@uniescrow.local`,
        passwordHash: "hashed-pw",
        role: "MENTOR",
        publicCode: `M-${codeTag.slice(0, 6)}`,
        wallet: { create: {} },
        mentorProfile: {
          create: {
            verificationStatus: opts?.mentorVerified === false ? "PENDING" : "VERIFIED",
            tier: opts?.mentorTier ?? "TIER_2_VERIFIED",
            degreeLevel: "Tiến sĩ",
            verifiedBadgeLabel:
              opts?.mentorVerified === false
                ? "Chờ xác thực"
                : "TS. Kinh tế lượng",
            specialties: JSON.stringify(["Stata", "Python"]),
          },
        },
      },
    });

    const admin = await prisma.user.create({
      data: {
        email: `audit-admin-${tag}@uniescrow.local`,
        passwordHash: "hashed-pw",
        role: "ADMIN",
        publicCode: opts?.adminCode ?? `M-001-${codeTag.slice(0, 4)}`,
        wallet: { create: {} },
        mentorProfile: {
          create: {
            verificationStatus: "VERIFIED",
            tier: "IN_HOUSE_ADMIN",
            degreeLevel: "Ban Chuyên Môn",
            verifiedBadgeLabel: "Ban Chuyên Môn Nội Bộ",
            specialties: JSON.stringify(["Đa ngành"]),
            isInHouse: true,
          },
        },
      },
    });

    if ((opts?.clientBalance ?? 0n) > 0n) {
      await depositToWalletFromWebhook({
        userId: client.id,
        amount: opts!.clientBalance!,
        referenceCode: `INIT-C-${codeTag}`,
      });
    }

    if ((opts?.mentorBalance ?? 0n) > 0n) {
      await depositToWalletFromWebhook({
        userId: mentor.id,
        amount: opts!.mentorBalance!,
        referenceCode: `INIT-M-${codeTag}`,
      });
    }

    return { tag: codeTag, client, mentor, admin };
  }

  beforeAll(async () => {
    const cat = await prisma.category.upsert({
      where: { slug: "audit-econometrics" },
      update: {},
      create: {
        slug: "audit-econometrics",
        name: "Thống kê & Kinh tế lượng (Audit)",
        sortOrder: 1,
      },
    });
    categoryId = cat.id;
  });

  beforeEach(() => {
    clearSession();
  });

  afterAll(async () => {
    for (const code of createdStorageOrders) {
      const dir = path.resolve(process.cwd(), "storage", "orders", code);
      await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  // =========================================================================
  // CASE 1: Alias / Prefix Formatting Consistency
  // =========================================================================
  describe("Case 1 — Alias / Prefix Formatting Consistency", () => {
    it("formats standard K-xxxx / M-xxx codes without double ## or identity leaks across DTOs", async () => {
      expect(generatePublicAlias("CLIENT", 1024)).toBe("K-1024");
      expect(generatePublicAlias("MENTOR", 18)).toBe("M-018");

      const { client, mentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 500_000n,
      });

      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Kiểm định định dạng bí danh công khai chuẩn hóa",
        publicSummary: "Tóm tắt công khai kiểm tra bí danh không sinh hai dấu thăng.",
        privateInstructions: "Hướng dẫn chi tiết nội bộ cho chuyên gia xác thực.",
        orderAmount: 600_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
      await approveOrderForForum({ orderId: draft.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: draft.id, mentorId: mentor.id });

      const [publicDetail, workspaceClient, dossier, receipt, sessionUser] =
        await Promise.all([
          getPublicOrderByCode(draft.orderCode),
          getMaskedWorkspaceOrder(draft.orderCode, {
            id: client.id,
            role: "CLIENT",
          }),
          getMentorDossierByCode(mentor.publicCode),
          getEscrowReceiptByCode(draft.orderCode),
          getSessionUserById(client.id),
        ]);

      const serialized = JSON.stringify({
        publicDetail,
        workspaceClient,
        dossier,
        receipt,
        displayAlias: sessionUser?.displayAlias,
      });

      expect(serialized).not.toContain("##");
      expect(serialized).not.toContain(client.email);
      expect(serialized).not.toContain(mentor.email);
    });

    it("strips leading # in DTO mappers so pre-prefixed #K / #M codes never render double ##", async () => {
      const cardDto = toPublicOrderCardDto({
        id: "ord-hash-test",
        orderCode: "UE-261204-9999",
        title: "Test hash prefix normalization",
        publicSummary: "Summary text valid",
        academicLevel: "MASTER",
        status: "IN_PROGRESS",
        orderAmount: 500_000n,
        escrowLockedAmount: 500_000n,
        mentorBondAmount: 75_000n,
        mentorBondLocked: true,
        fulfilledInHouse: false,
        client: { publicCode: "#K-1024" },
        mentor: {
          publicCode: "#M-018",
          mentorProfile: { verifiedBadgeLabel: "TS. Kinh tế" },
        },
        deadlineAt: new Date(Date.now() + 3600_000),
        createdAt: new Date(),
      });
      const workspaceDto = toMaskedWorkspaceOrderDto(
        {
          id: "ord-hash-ws",
          orderCode: "UE-261204-9998",
          paymentCode: "UEORDHASH9998",
          title: "Test workspace hash normalization",
          publicSummary: "Summary text valid",
          privateInstructions: "Private text valid",
          academicLevel: "MASTER",
          status: "IN_PROGRESS",
          orderAmount: 500_000n,
          escrowLockedAmount: 500_000n,
          mentorBondAmount: 75_000n,
          mentorBondLocked: true,
          fulfilledInHouse: false,
          client: { publicCode: "#K-1024" },
          mentor: {
            publicCode: "#M-018",
            mentorProfile: { verifiedBadgeLabel: "TS. Kinh tế" },
          },
          deadlineAt: new Date(Date.now() + 3600_000),
          createdAt: new Date(),
          files: [],
          disputes: [],
        },
        "CLIENT"
      );
      const dossierDto = toMentorDossierDto({
        publicCode: "#M-018",
        createdAt: new Date(),
        mentorProfile: {
          verificationStatus: "VERIFIED",
          tier: "TIER_3_ELITE",
          degreeLevel: "Tiến sĩ",
          verifiedBadgeLabel: "TS. Kinh tế",
          specialties: "[]",
        },
        reviewsReceived: [],
      });

      expect(cardDto.clientAlias).not.toContain("##");
      expect(cardDto.mentorAlias).not.toContain("##");
      expect(workspaceDto.clientAlias).not.toContain("##");
      expect(workspaceDto.mentorAlias).not.toContain("##");
      expect(dossierDto.displayAlias).not.toContain("##");
    });

    it("normalizes non-M Admin publicCode to #M-001 in chat fallback and localizes Admin overview dispute aliases", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_200_000n,
        mentorBalance: 300_000n,
        adminCode: `ADM-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử chuẩn hóa mã Admin nhận nội bộ",
        publicSummary: "Tóm tắt công khai kiểm tra bí danh Ban Chuyên Môn.",
        privateInstructions: "Hướng dẫn chi tiết kiểm tra phòng chat ẩn danh.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
      await claimOrderInHouseByAdmin({ orderId: draft.id, adminId: admin.id });
      await prisma.chatRoom.deleteMany({ where: { orderId: draft.id } });

      const thread = await getOrderChatMessages({
        orderId: draft.id,
        requesterId: client.id,
      });
      expect(thread.mentorAlias).toContain("#M-001");
      expect(thread.mentorAlias).not.toContain("ADM-");

      // Also verify /api/admin/overview localizes openedByAlias instead of raw English role enum
      const dispOrder = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử nhãn vai trò tiếng Việt trong bảng tranh chấp Admin",
        publicSummary: "Tóm tắt công khai hợp lệ cho bài kiểm thử overview.",
        privateInstructions: "Hướng dẫn chi tiết hợp lệ cho bài kiểm thử overview.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: dispOrder.id, clientId: client.id });
      await approveOrderForForum({ orderId: dispOrder.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: dispOrder.id, mentorId: mentor.id });
      const disp = await openDispute({
        orderId: dispOrder.id,
        openedById: client.id,
        reason: "Kiểm tra định dạng bí danh người mở tranh chấp",
      });

      setSessionForUser(admin.id);
      const ovJson = await (await adminOverviewGet()).json();
      const foundDisp = ovJson.disputes.find(
        (d: { id: string }) => d.id === disp.disputeId
      );
      expect(foundDisp.openedByAlias).not.toMatch(/^(CLIENT|MENTOR)\s+#/);
    });
  });

  // =========================================================================
  // CASE 2: Demo Switcher & Role Portal Guards + Session Wallet Sync
  // =========================================================================
  describe("Case 2 — Demo Switcher Security & Session Wallet Sync", () => {
    it("switches demo personas cleanly and syncs /api/auth/me wallet balance after mutations", async () => {
      const demoClient = await prisma.user.upsert({
        where: { email: "client1@uniescrow.local" },
        update: {},
        create: {
          email: "client1@uniescrow.local",
          passwordHash: "hashed-pw",
          role: "CLIENT",
          publicCode: "K-1024",
          wallet: { create: { availableBalance: 1_200_000n } },
        },
      });
      await prisma.wallet.upsert({
        where: { userId: demoClient.id },
        update: { availableBalance: 1_200_000n, lockedClientEscrow: 0n },
        create: { userId: demoClient.id, availableBalance: 1_200_000n },
      });

      const switchRes = await demoSwitchPost(
        new Request("http://localhost/api/auth/demo-switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "client1@uniescrow.local" }),
        })
      );
      expect(switchRes.status).toBe(200);

      const meBefore = await (await authMeGet()).json();
      expect(meBefore.user.availableBalance).toBe(1_200_000);

      const draft = await createOrderDraft({
        clientId: demoClient.id,
        categoryId,
        title: "Đơn kiểm thử đồng bộ số dư ví sau khi khóa cọc",
        publicSummary: "Tóm tắt công khai kiểm tra cập nhật số dư phiên.",
        privateInstructions: "Hướng dẫn chi tiết nội bộ kiểm tra đồng bộ ví.",
        orderAmount: 700_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: draft.id, clientId: demoClient.id });

      const meAfter = await (await authMeGet()).json();
      expect(meAfter.user.availableBalance).toBe(500_000);
      expect(meAfter.user.lockedClientEscrow).toBe(700_000);
    });

    it("blocks passwordless /api/auth/demo-switch takeover of non-demo user accounts", async () => {
      const realEmail = `real.researcher.${Date.now()}@university.edu.vn`;
      await registerUserAccount({
        email: realEmail,
        password: "StrongPassword!2026",
        role: "CLIENT",
      });
      clearSession();

      const hijackRes = await demoSwitchPost(
        new Request("http://localhost/api/auth/demo-switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: realEmail }),
        })
      );

      expect([401, 403]).toContain(hijackRes.status);
      const me = await (await authMeGet()).json();
      expect(me.user).toBeNull();
    });
  });

  // =========================================================================
  // CASE 3: Client Partial Underpayment -> Second Installment / Wallet Completion
  // =========================================================================
  describe("Case 3 — Client Partial Underpayment & Completion Flows", () => {
    it("completes 800k order cleanly via (a) 300k + 500k two-installment bank webhooks", async () => {
      const { client } = await createActors({ clientBalance: 0n });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k thanh toán 2 đợt qua Webhook ngân hàng",
        publicSummary: "Kiểm thử nộp thiếu 300k rồi chuyển khoản bù 500k.",
        privateInstructions: "Đề bài chi tiết cho kịch bản chuyển khoản 2 lần.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });

      const tx1 = await processInboundPaymentSignal({
        externalTransactionId: `TX-PARTIAL-1-${draft.id}`,
        amount: 300_000,
        rawDescription: `MBVCB ${draft.paymentCode} dot 1`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: { step: 1 },
      });

      expect(tx1.status).toBe("UNDERPAID");
      expect(tx1.creditedWalletAmount).toBe(300_000);
      expect(tx1.lockedEscrowAmount).toBe(0);
      expect(tx1.remainingShortfall).toBe(500_000);

      const intentAfter1 = await prisma.paymentIntent.findUniqueOrThrow({
        where: { paymentCode: draft.paymentCode },
      });
      expect(intentAfter1.status).toBe("PARTIAL");
      expect(Number(intentAfter1.receivedAmount)).toBe(300_000);

      const tx2 = await processInboundPaymentSignal({
        externalTransactionId: `TX-PARTIAL-2-${draft.id}`,
        amount: 500_000,
        rawDescription: `MBVCB ${draft.paymentCode} dot 2`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: { step: 2 },
      });

      expect(tx2.status).toBe("MATCHED");
      expect(tx2.lockedEscrowAmount).toBe(800_000);
      expect(tx2.remainingShortfall).toBe(0);

      const wallet = await getUserWalletSummary(client.id);
      expect(wallet.availableBalance).toBe(0);
      expect(wallet.lockedClientEscrow).toBe(800_000);

      const intentAfter2 = await prisma.paymentIntent.findUniqueOrThrow({
        where: { paymentCode: draft.paymentCode },
      });
      expect(intentAfter2.status).toBe("COMPLETED");
      expect(Number(intentAfter2.receivedAmount)).toBe(800_000);
    });

    it("completes 800k order cleanly via (b) 300k partial webhook + Fund from Wallet with 500k prior balance", async () => {
      const { client } = await createActors({ clientBalance: 500_000n });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k gộp 300k chuyển thiếu và 500k số dư Ví",
        publicSummary: "Kiểm thử chuyển thiếu 300k rồi bấm Thanh toán bằng Ví.",
        privateInstructions: "Đề bài chi tiết cho kịch bản gộp số dư Ví khả dụng.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });

      await processInboundPaymentSignal({
        externalTransactionId: `TX-PARTIAL-WALLET-${draft.id}`,
        amount: 300_000,
        rawDescription: `VCB ${draft.paymentCode}`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });

      setSessionForUser(client.id);
      const fundRes = await orderFundPost(
        new Request(`http://localhost/api/orders/${draft.orderCode}/fund`, {
          method: "POST",
        }),
        { params: Promise.resolve({ orderCode: draft.orderCode }) }
      );
      expect(fundRes.status).toBe(200);

      const wallet = await getUserWalletSummary(client.id);
      expect(wallet.availableBalance).toBe(0);
      expect(wallet.lockedClientEscrow).toBe(800_000);

      const intent = await prisma.paymentIntent.findUniqueOrThrow({
        where: { paymentCode: draft.paymentCode },
      });
      expect(intent.status).toBe("COMPLETED");
    });

    it("returns accurate 500k remainingShortfall in GET /api/orders/[orderCode] after 300k partial deposit", async () => {
      const { client } = await createActors({ clientBalance: 0n });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k kiểm tra số tiền còn thiếu trên màn hình QR",
        publicSummary: "Sau khi nộp 300k, API phải báo còn thiếu đúng 500k.",
        privateInstructions: "Không được báo thiếu 800k làm khách chuyển thừa.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });

      await processInboundPaymentSignal({
        externalTransactionId: `TX-SHORTFALL-API-${draft.id}`,
        amount: 300_000,
        rawDescription: `TCB ${draft.paymentCode}`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });

      setSessionForUser(client.id);
      const res = await orderDetailGet(
        new Request(`http://localhost/api/orders/${draft.orderCode}`),
        { params: Promise.resolve({ orderCode: draft.orderCode }) }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.paymentIntent.status).toBe("PARTIAL");
      expect(json.paymentIntent.receivedAmount).toBe(300_000);
      expect(json.paymentIntent.remainingShortfall).toBe(500_000);
    });

    it("locks 800k escrow on 3rd webhook top-up if wallet spent part of 1st partial deposit in between", async () => {
      const { client } = await createActors({ clientBalance: 0n });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k nộp bù lần 3 sau khi ví biến động",
        publicSummary: "Kiểm thử tính nhất quán của remainingExpected và orderNeeded.",
        privateInstructions: "Đảm bảo đơn không bị kẹt vĩnh viễn ở DRAFT_UNPAID.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });

      // 1) Deposit 300k partial
      await processInboundPaymentSignal({
        externalTransactionId: `TX-3STEP-1-${draft.id}`,
        amount: 300_000,
        rawDescription: draft.paymentCode,
        extractedCode: draft.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });

      // Client withdraws 100k from availableBalance -> 200k left in wallet
      await createWithdrawalRequest({
        userId: client.id,
        amount: 100_000,
        bankName: "VCB",
        bankAccountNo: "0011009999",
        bankAccountHolder: "CLIENT TEST",
      });

      // 2) Client sends 500k -> wallet becomes 700k (still short 100k for 800k order)
      const step2 = await processInboundPaymentSignal({
        externalTransactionId: `TX-3STEP-2-${draft.id}`,
        amount: 500_000,
        rawDescription: draft.paymentCode,
        extractedCode: draft.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(step2.status).toBe("UNDERPAID");
      expect(step2.remainingShortfall).toBe(100_000);

      // 3) Client sends final 100k -> wallet reaches 800k -> MUST lock 800k and fund order!
      const step3 = await processInboundPaymentSignal({
        externalTransactionId: `TX-3STEP-3-${draft.id}`,
        amount: 100_000,
        rawDescription: draft.paymentCode,
        extractedCode: draft.paymentCode,
        paidAt: new Date(),
        rawPayload: {},
      });

      expect(step3.lockedEscrowAmount).toBe(800_000);
      const updatedOrder = await prisma.order.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect(updatedOrder.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(Number(updatedOrder.escrowLockedAmount)).toBe(800_000);
    });
  });

  // =========================================================================
  // CASE 4: Order Budget Boost Invariant (boostOrderBudget)
  // =========================================================================
  describe("Case 4 — Order Budget Boost Invariant", () => {
    it("recalculates mentorBondAmount proportionally on PUBLISHED_OPEN and blocks invalid states", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 2_000_000n,
        mentorBalance: 500_000n,
      });

      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử tăng ngân sách công khai trên sảnh",
        publicSummary: "Tăng từ 800k lên 1.000k phải tăng tương ứng cọc CTV tham chiếu.",
        privateInstructions: "Hướng dẫn chi tiết nội bộ cho bài kiểm thử boost.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });

      // Reject boost on DRAFT_UNPAID
      await expect(
        boostOrderBudget({
          orderId: draft.id,
          clientId: client.id,
          additionalAmount: 200_000,
        })
      ).rejects.toThrow(OrderDomainError);

      await fundOrderFromWallet({ orderId: draft.id, clientId: client.id });
      await approveOrderForForum({ orderId: draft.id, adminId: admin.id });

      const boosted = await boostOrderBudget({
        orderId: draft.id,
        clientId: client.id,
        additionalAmount: 200_000,
      });
      expect(boosted.orderAmount).toBe(1_000_000);
      expect(boosted.escrowLockedAmount).toBe(1_000_000);
      expect(boosted.mentorBondAmount).toBe(150_000); // 15% TIER_2 reference on 1,000,000

      // Claim -> IN_PROGRESS -> reject boost
      await claimOrderAsMentor({ orderId: draft.id, mentorId: mentor.id });
      await expect(
        boostOrderBudget({
          orderId: draft.id,
          clientId: client.id,
          additionalAmount: 100_000,
        })
      ).rejects.toThrow(OrderDomainError);

      // Settle -> SETTLED -> reject boost
      await submitDeliverable({ orderId: draft.id, actorId: mentor.id });
      await acceptDeliverable({ orderId: draft.id, clientId: client.id });
      await expect(
        boostOrderBudget({
          orderId: draft.id,
          clientId: client.id,
          additionalAmount: 100_000,
        })
      ).rejects.toThrow(OrderDomainError);
    });
  });

  // =========================================================================
  // CASE 5: Admin Reject Funded Order & Client Cancel Open Order
  // =========================================================================
  describe("Case 5 — Admin Reject & Client Cancel Atomic 100% Refunds", () => {
    it("atomically unlocks 100% escrow on Admin reject and Client cancel while blocking invalid transitions", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_500_000n,
        mentorBalance: 500_000n,
      });

      // 1) Admin Reject on FUNDED_PENDING_APPROVAL
      const orderA = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn chờ duyệt bị Admin từ chối hoàn 100%",
        publicSummary: "Kiểm thử mở khóa hoàn trả toàn bộ tiền cọc về ví khách.",
        privateInstructions: "Nội dung chi tiết đơn A.",
        orderAmount: 600_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: orderA.id, clientId: client.id });
      const rejected = await rejectOrderAndRefund({
        orderId: orderA.id,
        adminId: admin.id,
        reason: "Ngân sách chưa tương xứng khối lượng mô hình.",
      });
      expect(rejected.status).toBe("REJECTED_REFUNDED");
      expect(rejected.refundedAmount).toBe(600_000);

      // Double-reject must fail
      await expect(
        rejectOrderAndRefund({
          orderId: orderA.id,
          adminId: admin.id,
          reason: "Từ chối lần 2",
        })
      ).rejects.toThrow(OrderDomainError);

      // 2) Client Cancel on PUBLISHED_OPEN -> 100% refund; reject admin reject on PUBLISHED_OPEN
      const orderB = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn đang niêm yết khách chủ động hủy hoàn 100%",
        publicSummary: "Kiểm thử hủy đơn mở và chặn hủy sau khi có chuyên gia nhận.",
        privateInstructions: "Nội dung chi tiết đơn B.",
        orderAmount: 700_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: orderB.id, clientId: client.id });
      await approveOrderForForum({ orderId: orderB.id, adminId: admin.id });

      await expect(
        rejectOrderAndRefund({
          orderId: orderB.id,
          adminId: admin.id,
          reason: "Đã đăng không thể dùng API reject chờ duyệt",
        })
      ).rejects.toThrow(OrderDomainError);

      const cancelled = await cancelOpenOrderByClient({
        orderId: orderB.id,
        clientId: client.id,
      });
      expect(cancelled.status).toBe("CANCELLED_REFUNDED");
      expect(cancelled.refundedAmount).toBe(700_000);

      const walletRestored = await getUserWalletSummary(client.id);
      expect(walletRestored.availableBalance).toBe(1_500_000);
      expect(walletRestored.lockedClientEscrow).toBe(0);

      // 3) Cannot cancel once IN_PROGRESS
      const orderC = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn đã có CTV nhận không thể tự ý hủy",
        publicSummary: "Bảo vệ quyền lợi chuyên gia khi đã khóa cọc nhận đơn.",
        privateInstructions: "Nội dung chi tiết đơn C.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: orderC.id, clientId: client.id });
      await approveOrderForForum({ orderId: orderC.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: orderC.id, mentorId: mentor.id });

      await expect(
        cancelOpenOrderByClient({ orderId: orderC.id, clientId: client.id })
      ).rejects.toThrow(OrderDomainError);
    });
  });

  // =========================================================================
  // CASE 6: Pending KYC Mentor (#M-099) Gate -> Admin Approval -> Novice Claim (20% bond)
  // =========================================================================
  describe("Case 6 — Pending KYC Mentor Gate -> Admin Approval -> Novice 20% Claim", () => {
    it("gates private instructions & claiming until KYC approval to TIER_1_NOVICE (20% bond, min 50k)", async () => {
      const { client, mentor: pendingMentor, admin } = await createActors({
        clientBalance: 2_000_000n,
        mentorVerified: false,
        mentorTier: "TIER_1_NOVICE",
        mentorBalance: 500_000n,
      });

      const order800k = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k kiểm tra cổng KYC và tỷ lệ cọc 20% Bậc 1",
        publicSummary: "Tóm tắt công khai ai cũng đọc được.",
        privateInstructions: "BÍ MẬT ĐỀ BÀI: Bộ biến kiểm soát ROA, ROE, Size, Lev.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: order800k.id, clientId: client.id });
      await approveOrderForForum({ orderId: order800k.id, adminId: admin.id });

      const order200k = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 200k kiểm tra mức sàn cọc tối thiểu 50.000đ",
        publicSummary: "20% của 200k là 40k nhưng phải áp mức sàn 50.000đ.",
        privateInstructions: "Hướng dẫn chi tiết cho đơn nhỏ 200k.",
        orderAmount: 200_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: order200k.id, clientId: client.id });
      await approveOrderForForum({ orderId: order200k.id, adminId: admin.id });

      // While PENDING: cannot see privateInstructions in public DTO or market API, and cannot claim
      const mentorSessionBefore = await getSessionUserById(pendingMentor.id);
      const detailBefore = await getPublicOrderByCode(
        order800k.orderCode,
        mentorSessionBefore
      );
      expect(detailBefore?.privateInstructions).toBeUndefined();

      setSessionForUser(pendingMentor.id);
      const marketBefore = await (
        await ordersGet(new Request("http://localhost/api/orders?scope=market"))
      ).json();
      const targetInMarketBefore = marketBefore.orders.find(
        (o: { orderCode: string }) => o.orderCode === order800k.orderCode
      );
      expect(targetInMarketBefore.privateInstructions).toBeNull();

      await expect(
        claimOrderAsMentor({
          orderId: order800k.id,
          mentorId: pendingMentor.id,
        })
      ).rejects.toThrow(OrderDomainError);

      // Admin approves mentor into TIER_1_NOVICE
      setSessionForUser(admin.id);
      const kycRes = await adminKycPost(
        new Request(`http://localhost/api/admin/kyc/${pendingMentor.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "APPROVE",
            tier: "TIER_1_NOVICE",
            verifiedBadgeLabel: "ThS. Tài chính Xác thực",
          }),
        }),
        { params: Promise.resolve({ userId: pendingMentor.id }) }
      );
      expect(kycRes.status).toBe(200);

      // Now verified TIER_1_NOVICE can read privateInstructions & claim with 20% bond (160k) + min 50k floor
      const mentorSessionAfter = await getSessionUserById(pendingMentor.id);
      const detailAfter = await getPublicOrderByCode(
        order800k.orderCode,
        mentorSessionAfter
      );
      expect(detailAfter?.privateInstructions).toContain("BÍ MẬT ĐỀ BÀI");

      const claim1 = await claimOrderAsMentor({
        orderId: order800k.id,
        mentorId: pendingMentor.id,
      });
      expect(claim1.mentorBondLocked).toBe(160_000); // 20% of 800,000

      const claim2 = await claimOrderAsMentor({
        orderId: order200k.id,
        mentorId: pendingMentor.id,
      });
      expect(claim2.mentorBondLocked).toBe(50_000); // min floor (20% of 200k = 40k -> 50k)

      const mentorWallet = await getUserWalletSummary(pendingMentor.id);
      expect(mentorWallet.lockedMentorBond).toBe(210_000);
      expect(mentorWallet.availableBalance).toBe(290_000);
    });
  });

  // =========================================================================
  // CASE 7: Admin In-House Self-Fulfillment Double-Blind Check
  // =========================================================================
  describe("Case 7 — Admin In-House Fulfillment & Double-Blind Chat Check", () => {
    it("claims from both FUNDED_PENDING_APPROVAL & PUBLISHED_OPEN at 0 bond and books 100% to inHouseRevenue", async () => {
      const { client, admin } = await createActors({
        clientBalance: 2_500_000n,
        adminCode: `M-001`,
      });
      // Ensure unique publicCode when test runs alongside others
      await prisma.user.update({
        where: { id: admin.id },
        data: { publicCode: `M-001${crypto.randomBytes(2).toString("hex").toUpperCase()}` },
      });

      const ledgerBefore = await getPlatformLedgerSummary();

      // Order 1: Claim directly from FUNDED_PENDING_APPROVAL
      const ordPending = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn nhận nội bộ trực tiếp từ hàng đợi duyệt",
        publicSummary: "Kiểm thử 0đ cọc và quyết toán 100% doanh thu nội bộ.",
        privateInstructions: "Hướng dẫn kỹ thuật chi tiết đơn 1.",
        orderAmount: 900_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      createdStorageOrders.push(ordPending.orderCode);
      await fundOrderFromWallet({ orderId: ordPending.id, clientId: client.id });
      const claimPending = await claimOrderInHouseByAdmin({
        orderId: ordPending.id,
        adminId: admin.id,
      });
      expect(claimPending.mentorBondLocked).toBe(0);
      expect(claimPending.fulfilledInHouse).toBe(true);

      // Order 2: Claim from PUBLISHED_OPEN
      const ordOpen = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn nhận nội bộ từ sảnh đang mở công khai",
        publicSummary: "Kiểm thử chat ẩn danh và nộp bài từ Ban Chuyên Môn.",
        privateInstructions: "Hướng dẫn kỹ thuật chi tiết đơn 2.",
        orderAmount: 1_100_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      createdStorageOrders.push(ordOpen.orderCode);
      await fundOrderFromWallet({ orderId: ordOpen.id, clientId: client.id });
      await approveOrderForForum({ orderId: ordOpen.id, adminId: admin.id });
      await claimOrderInHouseByAdmin({ orderId: ordOpen.id, adminId: admin.id });

      // Assigned Admin sends chat message & uploads deliverable -> Client sees Chuyên gia #M-...
      await sendOrderMessage({
        orderId: ordOpen.id,
        senderId: admin.id,
        text: "Chào bạn, mình đã tiếp nhận bộ dữ liệu và đang xử lý kiểm định.",
      });
      const docx = await createSyntheticDocx("Admin Real Name Leak Test");
      await uploadOrderDeliverable({
        orderId: ordOpen.id,
        uploaderId: admin.id,
        buffer: docx,
        filename: "ket-qua-inhouse.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const clientThread = await getOrderChatMessages({
        orderId: ordOpen.id,
        requesterId: client.id,
      });
      const mentorMsgs = clientThread.messages.filter(
        (m) => m.senderRole === "MENTOR"
      );
      expect(mentorMsgs.length).toBe(1);
      expect(mentorMsgs[0].senderAlias).toContain("Chuyên gia #M-001");
      expect(mentorMsgs[0].senderAlias).not.toContain("Ban Quản Trị");

      // Settle both orders -> 100% (900k + 1,100k = 2,000,000) goes to inHouseRevenue, 0 to platformFeeRevenue
      await submitDeliverable({ orderId: ordPending.id, actorId: admin.id });
      await acceptDeliverable({ orderId: ordPending.id, clientId: client.id });
      await acceptDeliverable({ orderId: ordOpen.id, clientId: client.id });

      const ledgerAfter = await getPlatformLedgerSummary();
      expect(ledgerAfter.inHouseRevenue - ledgerBefore.inHouseRevenue).toBe(
        2_000_000
      );
      expect(
        ledgerAfter.platformFeeRevenue - ledgerBefore.platformFeeRevenue
      ).toBe(0);
    });

    it("preserves double-blind MENTOR role when a second Admin team member chats/delivers on an in-house order", async () => {
      const { client, admin } = await createActors({ clientBalance: 1_500_000n });
      const adminColleague = await prisma.user.create({
        data: {
          email: `admin-colleague-${Date.now()}@uniescrow.local`,
          passwordHash: "pw",
          role: "ADMIN",
          publicCode: `M-001C${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
          wallet: { create: {} },
        },
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn nội bộ có thành viên thứ 2 trong Ban Chuyên Môn hỗ trợ",
        publicSummary: "Không được lộ uploadedByRole: ADMIN hay senderRole: ADMIN_SYSTEM.",
        privateInstructions: "Hướng dẫn chi tiết cho bài kiểm thử double-blind.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      createdStorageOrders.push(ord.orderCode);
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await claimOrderInHouseByAdmin({ orderId: ord.id, adminId: admin.id });

      const msg = await sendOrderMessage({
        orderId: ord.id,
        senderId: adminColleague.id,
        text: "Mình gửi cập nhật tiến độ phân tích định lượng cho bạn nhé.",
      });
      expect(msg.senderRole).toBe("MENTOR");
      expect(msg.senderAlias).toContain("Chuyên gia #");

      const docx = await createSyntheticDocx("Internal Staff");
      await uploadOrderDeliverable({
        orderId: ord.id,
        uploaderId: adminColleague.id,
        buffer: docx,
        filename: "deliverable.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const clientWorkspace = await getMaskedWorkspaceOrder(ord.orderCode, {
        id: client.id,
        role: "CLIENT",
      });
      for (const f of clientWorkspace?.files ?? []) {
        expect(f.uploadedByRole).not.toBe("ADMIN");
      }
    });

    it("blocks claimOrderInHouseByAdmin self-dealing when Admin is also the order clientId", async () => {
      const { admin } = await createActors();
      await depositToWalletFromWebhook({
        userId: admin.id,
        amount: 600_000n,
        referenceCode: `ADM-SELF-${Date.now()}`,
      });
      const adminOwnOrder = await createOrderDraft({
        clientId: admin.id,
        categoryId,
        title: "Đơn do chính tài khoản Admin tạo thử nghiệm",
        publicSummary: "Không cho phép vừa là Client vừa tự nhận nội bộ cùng ID.",
        privateInstructions: "Kiểm tra chặn xung đột vai trò Client === Mentor.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({
        orderId: adminOwnOrder.id,
        clientId: admin.id,
      });
      await expect(
        claimOrderInHouseByAdmin({
          orderId: adminOwnOrder.id,
          adminId: admin.id,
        })
      ).rejects.toThrow(OrderDomainError);
    });
  });

  // =========================================================================
  // CASE 8: Ghosting / Overdue Bond Slash + Order Rescue Re-open
  // =========================================================================
  describe("Case 8 — Ghosting Bond Slash + Order Rescue Re-open", () => {
    it("slashes ghosting mentor bond 50/50, cleanly resets heartbeat/claim fields on rescue, and lets Mentor 2 finish using intact escrow", async () => {
      const { client, mentor: ghostMentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 500_000n,
      });
      const rescueMentor = await prisma.user.create({
        data: {
          email: `rescue-mentor-${Date.now()}@uniescrow.local`,
          passwordHash: "pw",
          role: "MENTOR",
          publicCode: `M-R${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
          wallet: { create: { availableBalance: 500_000n } },
          mentorProfile: {
            create: {
              verificationStatus: "VERIFIED",
              tier: "TIER_2_VERIFIED",
              degreeLevel: "Tiến sĩ",
              verifiedBadgeLabel: "TS. Giải cứu đơn",
              specialties: JSON.stringify(["Stata"]),
            },
          },
        },
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử cắt cọc CTV bùng hạn và mở lại cứu đơn",
        publicSummary: "Tiền gốc 800k của khách phải nguyên vẹn để CTV thứ 2 nhận tiếp.",
        privateInstructions: "Hướng dẫn chi tiết cho bài kiểm thử giải cứu đơn.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 20 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });

      // Mentor 1 claims (15% of 800k = 120k bond), checks in 50%, then misses 80% deadline
      await claimOrderAsMentor({ orderId: ord.id, mentorId: ghostMentor.id });
      await submitHeartbeatCheckin({
        orderId: ord.id,
        actorId: ghostMentor.id,
        stage: 50,
        note: "Đã làm 50% rồi biến mất",
      });

      // Simulate overdue 80% heartbeat
      const alerts = await scanOverdueHeartbeats(
        new Date(Date.now() + 19 * 3600 * 1000)
      );
      expect(alerts.some((a) => a.orderId === ord.id && a.missedStage === "80%")).toBe(
        true
      );

      // Admin slashes Mentor 1's bond with refundClientOrder: false (RESCUE MODE)
      const slashRes = await slashMentorBond({
        orderId: ord.id,
        clientCompensationBps: 5000,
        refundClientOrder: false,
        reason: "Bỏ lỡ mốc 80% — tịch thu cọc và mở lại đơn để giải cứu",
      });
      expect(slashRes.bondSlashed).toBe(120_000);
      expect(slashRes.clientCompensation).toBe(60_000);
      expect(slashRes.platformIncidentFund).toBe(60_000);
      expect(slashRes.refundedOrderAmount).toBe(0);

      // Client gets +60k compensation in availableBalance AND still has 800k locked in escrow!
      const clientWalletMid = await getUserWalletSummary(client.id);
      expect(clientWalletMid.availableBalance).toBe(260_000); // 200k leftover + 60k compensation
      expect(clientWalletMid.lockedClientEscrow).toBe(800_000);

      // Rescued order MUST be PUBLISHED_OPEN with clean null heartbeats & non-zero reference bond!
      const reopened = await prisma.order.findUniqueOrThrow({
        where: { id: ord.id },
      });
      expect(reopened.status).toBe("PUBLISHED_OPEN");
      expect(reopened.mentorId).toBeNull();
      expect(reopened.mentorBondLocked).toBe(false);
      expect(Number(reopened.mentorBondAmount)).toBeGreaterThan(0);
      expect(reopened.claimedAt).toBeNull();
      expect(reopened.heartbeat50DueAt).toBeNull();
      expect(reopened.heartbeat50DoneAt).toBeNull();
      expect(reopened.heartbeat50Note).toBeNull();
      expect(reopened.heartbeat80DueAt).toBeNull();
      expect(reopened.heartbeat80DoneAt).toBeNull();

      // Mentor 2 claims the rescued order and settles cleanly using Client's intact 800k escrow!
      await claimOrderAsMentor({ orderId: ord.id, mentorId: rescueMentor.id });
      const afterReclaim = await prisma.order.findUniqueOrThrow({
        where: { id: ord.id },
      });
      expect(afterReclaim.heartbeat50DoneAt).toBeNull();

      await submitDeliverable({ orderId: ord.id, actorId: rescueMentor.id });
      const settled = await acceptDeliverable({
        orderId: ord.id,
        clientId: client.id,
      });
      expect(settled.settlement.mentorPayout).toBe(640_000);
      expect(settled.settlement.bondReturned).toBe(120_000);
      expect(settled.settlement.platformFee).toBe(160_000);
    });
  });

  // =========================================================================
  // CASE 9: Deliverable Watermark Gate -> Revision -> Re-delivery v2 -> Accept -> Review
  // =========================================================================
  describe("Case 9 — Deliverable Gate, Revision v2, Settlement & Review", () => {
    it("enforces 403 on original .docx before accept, supports revision + v2 re-delivery, unlocks clean file on accept, and updates reputation on review", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_200_000n,
        mentorBalance: 500_000n,
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử trọn vòng đời Watermark -> Sửa bài v2 -> Nghiệm thu -> Review",
        publicSummary: "Kiểm tra khóa tải file gốc trước nghiệm thu và tẩy sạch tác giả ẩn.",
        privateInstructions: "Yêu cầu nộp file Word sạch metadata.",
        orderAmount: 1_000_000,
        deadlineAt: new Date(Date.now() + 72 * 3600 * 1000),
      });
      createdStorageOrders.push(ord.orderCode);
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: ord.id, mentorId: mentor.id });

      // Upload Deliverable v1 (.docx with real author metadata)
      const docxV1 = await createSyntheticDocx(
        "Nguyen Van Giang Vien",
        "Version 1 draft regression table"
      );
      const v1 = await uploadOrderDeliverable({
        orderCode: ord.orderCode,
        uploaderId: mentor.id,
        buffer: docxV1,
        filename: "ban-thao-v1.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        deliveryNote: "Bản nộp lần 1",
      });

      // Original .docx is locked (403) for Client before acceptance, while watermarked PDF preview works!
      await expect(
        streamProtectedOrderFile({
          orderCode: ord.orderCode,
          fileId: v1.deliverableFile.id,
          requesterId: client.id,
        })
      ).rejects.toMatchObject({ statusCode: 403 });

      const previewStream = await streamProtectedOrderFile({
        orderCode: ord.orderCode,
        fileId: v1.previewFile!.id,
        requesterId: client.id,
      });
      expect(previewStream.mimeType).toBe("application/pdf");
      expect(previewStream.buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");

      // Client requests revision -> REVISION_REQUESTED
      const rev = await requestRevision({
        orderCode: ord.orderCode,
        clientId: client.id,
        reason: "Cần bổ sung kiểm định tự tương quan bậc 2 AR(2).",
      });
      expect(rev.status).toBe("REVISION_REQUESTED");
      expect(rev.revisionCount).toBe(1);

      // Mentor uploads Deliverable v2
      const docxV2 = await createSyntheticDocx(
        "Nguyen Van Giang Vien",
        "Version 2 final with AR(2) p = 0.412"
      );
      const v2 = await uploadOrderDeliverable({
        orderCode: ord.orderCode,
        uploaderId: mentor.id,
        buffer: docxV2,
        filename: "ban-thao-v2-final.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        deliveryNote: "Bản hoàn thiện lần 2 đã bổ sung AR(2)",
      });

      // Still locked before accept
      await expect(
        streamProtectedOrderFile({
          orderCode: ord.orderCode,
          fileId: v2.deliverableFile.id,
          requesterId: client.id,
        })
      ).rejects.toBeInstanceOf(ChatAccessError);

      // Client accepts -> unlocks clean .docx (zero author leak!), settles 800k + 150k bond return
      const accepted = await acceptDeliverable({
        orderCode: ord.orderCode,
        clientId: client.id,
      });
      expect(accepted.status).toBe("SETTLED");
      expect(accepted.settlement.mentorPayout).toBe(800_000);
      expect(accepted.settlement.bondReturned).toBe(150_000);

      const unlockedDocx = await streamProtectedOrderFile({
        orderCode: ord.orderCode,
        fileId: v2.deliverableFile.id,
        requesterId: client.id,
      });
      const unpackedZip = await JSZip.loadAsync(unlockedDocx.buffer);
      const coreXml = await unpackedZip.file("docProps/core.xml")!.async("string");
      expect(coreXml).not.toContain("Nguyen Van Giang Vien");

      // Submit 5-star review -> updates dossier & prevents duplicate review
      await submitOrderReview({
        orderCode: ord.orderCode,
        reviewerId: client.id,
        stars: 5,
        qualityScore: 5,
        timelinessScore: 5,
        publicComment: "Bài làm chất lượng xuất sắc, kiểm định đầy đủ và đúng hạn.",
      });

      const dossier = await getMentorDossierByCode(mentor.publicCode);
      expect(dossier?.completedOrdersCount).toBe(1);
      expect(dossier?.avgRating).toBe(5);
      expect(dossier?.reputationScore).toBeGreaterThan(100);

      await expect(
        submitOrderReview({
          orderCode: ord.orderCode,
          reviewerId: client.id,
          stars: 4,
          publicComment: "Đánh giá trùng lặp lần 2.",
        })
      ).rejects.toThrow(OrderDomainError);
    });

    it("rejects uploadOrderDeliverable on SETTLED or DISPUTED orders BEFORE persisting orphaned OrderFile rows", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 800_000n,
        mentorBalance: 300_000n,
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử chống tạo file mồ côi khi đã quyết toán",
        publicSummary: "Không được lưu OrderFile nếu trạng thái đơn không cho phép nộp bài.",
        privateInstructions: "Kiểm tra tính nguyên tử của uploadOrderDeliverable.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      createdStorageOrders.push(ord.orderCode);
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: ord.id, mentorId: mentor.id });
      await submitDeliverable({ orderId: ord.id, actorId: mentor.id });
      await acceptDeliverable({ orderId: ord.id, clientId: client.id });

      const filesBefore = await prisma.orderFile.count({
        where: { orderId: ord.id },
      });

      const docx = await createSyntheticDocx("Late Uploader");
      await expect(
        uploadOrderDeliverable({
          orderCode: ord.orderCode,
          uploaderId: mentor.id,
          buffer: docx,
          filename: "late-after-settled.docx",
          mimeType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        })
      ).rejects.toThrow();

      const filesAfter = await prisma.orderFile.count({
        where: { orderId: ord.id },
      });
      expect(filesAfter).toBe(filesBefore);
    });
  });

  // =========================================================================
  // CASE 10: Dispute Lifecycle (All 3 Outcomes)
  // =========================================================================
  describe("Case 10 — Dispute Lifecycle & VND Conservation Across All 3 Outcomes", () => {
    it("blocks acceptDeliverable while DISPUTED and conserves every VND across REFUND_CLIENT, PAY_MENTOR, and SPLIT", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 3_000_000n,
        mentorBalance: 1_000_000n,
      });
      const feeBefore = (await getPlatformLedgerSummary()).platformFeeRevenue;

      // Helper to spin up a disputed 1,000,000đ order (mentor bond = 150,000đ, fee = 20%)
      async function createDisputedOrder(label: string) {
        const o = await createOrderDraft({
          clientId: client.id,
          categoryId,
          title: `Đơn tranh chấp trọng tài ${label}`,
          publicSummary: "Kiểm thử bảo toàn tổng số dư VNĐ qua trọng tài.",
          privateInstructions: "Hướng dẫn chi tiết cho hồ sơ tranh chấp.",
          orderAmount: 1_000_000,
          deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
        });
        await fundOrderFromWallet({ orderId: o.id, clientId: client.id });
        await approveOrderForForum({ orderId: o.id, adminId: admin.id });
        await claimOrderAsMentor({ orderId: o.id, mentorId: mentor.id });
        await submitDeliverable({ orderId: o.id, actorId: mentor.id });
        const disp = await openDispute({
          orderId: o.id,
          openedById: client.id,
          reason: `Khiếu nại chất lượng thực nghiệm cho kịch bản ${label}`,
        });
        return { order: o, disputeId: disp.disputeId };
      }

      const d1 = await createDisputedOrder("Outcome A - Refund Client");
      const d2 = await createDisputedOrder("Outcome B - Pay Mentor");
      const d3 = await createDisputedOrder("Outcome C - Split 40/60");

      // DISPUTED must block acceptDeliverable
      await expect(
        acceptDeliverable({ orderId: d1.order.id, clientId: client.id })
      ).rejects.toThrow(OrderDomainError);

      // (a) REFUND_CLIENT (unslashed: Client +1,000k, Mentor bond +150k returned)
      await resolveDisputeByAdmin({
        disputeId: d1.disputeId,
        adminId: admin.id,
        resolution: "REFUND_CLIENT",
        slashBond: false,
        resolutionNote: "Hoàn tiền 100% cho Khách và trả cọc CTV.",
      });

      // (b) PAY_MENTOR (Mentor +800k net + 150k bond, Platform +200k fee)
      await resolveDisputeByAdmin({
        disputeId: d2.disputeId,
        adminId: admin.id,
        resolution: "PAY_MENTOR",
        resolutionNote: "Bài làm đúng yêu cầu đề bài — giải ngân cho CTV.",
      });

      // (c) SPLIT: 400k refund to Client; remaining 600k -> 480k Mentor net + 120k Platform fee (400k + 480k + 120k == 1,000k)
      const splitRes = await resolveDisputeByAdmin({
        disputeId: d3.disputeId,
        adminId: admin.id,
        resolution: "SPLIT",
        clientRefundAmount: 400_000,
        resolutionNote: "Chia 40% hoàn Khách / 60% quyết toán CTV.",
      });
      expect(splitRes.clientRefundAmount).toBe(400_000);
      expect(splitRes.mentorPayoutAmount).toBe(480_000);

      const [cWallet, mWallet, summaryAfter] = await Promise.all([
        getUserWalletSummary(client.id),
        getUserWalletSummary(mentor.id),
        getPlatformLedgerSummary(),
      ]);

      expect(cWallet.lockedClientEscrow).toBe(0);
      expect(mWallet.lockedMentorBond).toBe(0);
      expect(cWallet.availableBalance).toBe(1_400_000); // 1,000k + 0 + 400k
      expect(mWallet.availableBalance).toBe(2_280_000); // 1,000k initial + 800k + 480k (all 3 bonds returned)
      const platformDelta = summaryAfter.platformFeeRevenue - feeBefore;
      expect(platformDelta).toBe(320_000); // 200k + 120k
      // Exact conservation: 1,400k + 2,280k + 320k == 4,000,000 total initial funds!
      expect(cWallet.availableBalance + mWallet.availableBalance + platformDelta).toBe(
        4_000_000
      );
    });

    it("releases Mentor lockedMentorBond when SPLIT dispute refunds 100% (clientRefundAmount === orderAmount)", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 400_000n,
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn tranh chấp SPLIT hoàn 100% không làm kẹt cọc CTV",
        publicSummary: "Kiểm thử nhánh remainderForMentorSide === 0 trong SPLIT.",
        privateInstructions: "Phải mở khóa trả lại cọc CTV khi không cắt cọc.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: ord.id, mentorId: mentor.id }); // locks 120k bond

      const disp = await openDispute({
        orderId: ord.id,
        openedById: client.id,
        reason: "Hai bên thống nhất hoàn 100% cho Khách qua phán quyết SPLIT.",
      });

      await resolveDisputeByAdmin({
        disputeId: disp.disputeId,
        adminId: admin.id,
        resolution: "SPLIT",
        clientRefundAmount: 800_000,
        slashBond: false,
        resolutionNote: "Hoàn 800k cho Khách, không phạt cọc CTV.",
      });

      const mWallet = await getUserWalletSummary(mentor.id);
      const updatedOrd = await prisma.order.findUniqueOrThrow({
        where: { id: ord.id },
      });
      expect(mWallet.lockedMentorBond).toBe(0);
      expect(mWallet.availableBalance).toBe(400_000);
      expect(updatedOrd.mentorBondLocked).toBe(false);
    });
  });

  // =========================================================================
  // CASE 11: Withdrawal Request Double-Spend & Admin Withdrawal Queue
  // =========================================================================
  describe("Case 11 — Withdrawal Double-Spend Guard & Admin Withdrawal Queue", () => {
    it("prevents simultaneous 500k withdrawal double-spend and refunds availableBalance on REJECT", async () => {
      const { mentor, admin } = await createActors({ mentorBalance: 500_000n });

      const outcomes = await Promise.allSettled([
        createWithdrawalRequest({
          userId: mentor.id,
          amount: 500_000,
          bankName: "Vietcombank",
          bankAccountNo: "0011008888",
          bankAccountHolder: "MENTOR ONE",
        }),
        createWithdrawalRequest({
          userId: mentor.id,
          amount: 500_000,
          bankName: "Vietcombank",
          bankAccountNo: "0011008888",
          bankAccountHolder: "MENTOR ONE",
        }),
      ]);

      const succeeded = outcomes.filter((o) => o.status === "fulfilled");
      const failed = outcomes.filter((o) => o.status === "rejected");
      expect(succeeded).toHaveLength(1);
      expect(failed).toHaveLength(1);

      const walletAfterReq = await getUserWalletSummary(mentor.id);
      expect(walletAfterReq.availableBalance).toBe(0);

      const reqId = (
        succeeded[0] as PromiseFulfilledResult<{ id: string }>
      ).value.id;

      await processWithdrawalRequest({
        requestId: reqId,
        adminId: admin.id,
        action: "REJECT",
        note: "Sai tên chủ tài khoản nhận tiền",
      });

      const walletAfterReject = await getUserWalletSummary(mentor.id);
      expect(walletAfterReject.availableBalance).toBe(500_000);
    });

    it("exposes bankAccountNo in /api/admin/overview and provides /api/admin/withdrawals/[requestId] approval/rejection endpoint", async () => {
      const { mentor, admin } = await createActors({ mentorBalance: 600_000n });
      const wd = await createWithdrawalRequest({
        userId: mentor.id,
        amount: 300_000,
        bankName: "Techcombank",
        bankAccountNo: "19038889999012",
        bankAccountHolder: "NGUYEN CHUYEN GIA",
      });

      setSessionForUser(admin.id);
      const overviewRes = await adminOverviewGet();
      const overviewJson = await overviewRes.json();
      const queued = overviewJson.pendingWithdrawals.find(
        (w: { id: string }) => w.id === wd.id
      );
      expect(queued).toBeDefined();
      expect(queued.bankAccountNo).toBe("19038889999012");

      // Admin must have an API route to approve/reject pending withdrawals
      const dynamicRoutePath = "@/app/api/admin/withdrawals/[requestId]/route";
      const mod = (await import(dynamicRoutePath)) as {
        POST: (
          req: Request,
          ctx: { params: Promise<{ requestId: string }> }
        ) => Promise<Response>;
      };

      const rejectRes = await mod.POST(
        new Request(`http://localhost/api/admin/withdrawals/${wd.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "REJECT", note: "Đối soát lại STK" }),
        }),
        { params: Promise.resolve({ requestId: wd.id }) }
      );
      expect(rejectRes.status).toBe(200);

      const restoredWallet = await getUserWalletSummary(mentor.id);
      expect(restoredWallet.availableBalance).toBe(600_000);
    });
  });

  // =========================================================================
  // CASE 12: Unmatched Bank Webhook Manual Matching (/api/admin/payments/match)
  // =========================================================================
  describe("Case 12 — Unmatched Bank Webhook Manual Matching", () => {
    it("matches exact and overpaid UNMATCHED transactions to DRAFT_UNPAID orders and blocks double-matching", async () => {
      const { client, admin } = await createActors({ clientBalance: 0n });
      const draft = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn 800k khách chuyển khoản quên ghi mã UEORD",
        publicSummary: "Admin đối soát gán thủ công giao dịch thừa 950k vào đơn 800k.",
        privateInstructions: "Hướng dẫn chi tiết cho bài kiểm thử gán giao dịch lệch mã.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });

      const unmatched = await processInboundPaymentSignal({
        externalTransactionId: `VCB-UNMATCHED-OVER-${draft.id}`,
        amount: 950_000,
        rawDescription: "NGUYEN VAN A chuyen tien nho ho tro bai luan",
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(unmatched.status).toBe("UNMATCHED");

      setSessionForUser(admin.id);
      const matchRes = await adminMatchPaymentPost(
        new Request("http://localhost/api/admin/payments/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionId: unmatched.transactionId,
            orderCode: draft.orderCode,
          }),
        })
      );
      expect(matchRes.status).toBe(200);

      const wallet = await getUserWalletSummary(client.id);
      expect(wallet.lockedClientEscrow).toBe(800_000);
      expect(wallet.availableBalance).toBe(150_000); // 950k - 800k excess preserved!

      // Second match attempt on same transaction MUST be rejected
      const secondMatch = await adminMatchPaymentPost(
        new Request("http://localhost/api/admin/payments/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionId: unmatched.transactionId,
            orderCode: draft.orderCode,
          }),
        })
      );
      expect(secondMatch.ok).toBe(false);

      const walletAfterSecond = await getUserWalletSummary(client.id);
      expect(walletAfterSecond.availableBalance).toBe(150_000);
    });

    it("handles underpaid manual match consistently with PARTIAL PaymentIntent and rejects matching onto SETTLED orders", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 600_000n,
        mentorBalance: 300_000n,
      });

      // 1) Underpaid manual match (300k onto 800k DRAFT_UNPAID order where client starts with 0 available)
      const { client: zeroClient } = await createActors({ clientBalance: 0n });
      const draft800 = await createOrderDraft({
        clientId: zeroClient.id,
        categoryId,
        title: "Đơn 800k Admin khớp thủ công khoản chuyển thiếu 300k",
        publicSummary: "Sau khi khớp 300k, khách chuyển tiếp 500k đúng mã phải lên FUNDED.",
        privateInstructions: "Không được làm kẹt 300k hoặc lệch receivedAmount.",
        orderAmount: 800_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });

      const unmatched300 = await processInboundPaymentSignal({
        externalTransactionId: `VCB-UNMATCHED-UNDER-${draft800.id}`,
        amount: 300_000,
        rawDescription: "Chuyen truoc 300k quen ghi ma",
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });

      setSessionForUser(admin.id);
      const matchUnderRes = await adminMatchPaymentPost(
        new Request("http://localhost/api/admin/payments/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionId: unmatched300.transactionId,
            orderCode: draft800.orderCode,
          }),
        })
      );
      expect(matchUnderRes.status).toBe(200);

      // Client sends remaining 500k via automated bank webhook -> MUST reach 800k locked & FUNDED_PENDING_APPROVAL!
      const secondInstallment = await processInboundPaymentSignal({
        externalTransactionId: `VCB-FOLLOWUP-500K-${draft800.id}`,
        amount: 500_000,
        rawDescription: `MBVCB ${draft800.paymentCode} nop not 500k`,
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });
      expect(secondInstallment.status).toBe("MATCHED");

      const fundedOrd = await prisma.order.findUniqueOrThrow({
        where: { id: draft800.id },
      });
      expect(fundedOrd.status).toBe("FUNDED_PENDING_APPROVAL");
      expect(Number(fundedOrd.escrowLockedAmount)).toBe(800_000);

      // 2) Matching an UNMATCHED tx onto an already SETTLED order must be rejected (400/409), not 200 or 500
      const settledOrd = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn đã tất toán không được phép gán nhầm giao dịch lệch mã",
        publicSummary: "Chặn Admin gõ nhầm mã đơn cũ đã SETTLED.",
        privateInstructions: "Hướng dẫn chi tiết đơn đã hoàn tất.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: settledOrd.id, clientId: client.id });
      await approveOrderForForum({ orderId: settledOrd.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: settledOrd.id, mentorId: mentor.id });
      await submitDeliverable({ orderId: settledOrd.id, actorId: mentor.id });
      await acceptDeliverable({ orderId: settledOrd.id, clientId: client.id });

      const strayTx = await processInboundPaymentSignal({
        externalTransactionId: `VCB-STRAY-${settledOrd.id}`,
        amount: 500_000,
        rawDescription: "Giao dich khong ro ma",
        extractedCode: null,
        paidAt: new Date(),
        rawPayload: {},
      });

      const badMatchRes = await adminMatchPaymentPost(
        new Request("http://localhost/api/admin/payments/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionId: strayTx.transactionId,
            orderCode: settledOrd.orderCode,
          }),
        })
      );
      expect([400, 409]).toContain(badMatchRes.status);
    });
  });

  // =========================================================================
  // CASE 13: 4-Layer Chat DLP + 3-Strike Mute + XSS / Boundary Inputs
  // =========================================================================
  describe("Case 13 — 4-Layer Chat DLP, 3-Strike Auto-Mute & Boundary Validation", () => {
    it("blocks VN obfuscated phone words, Zalo/Tele links & QR PNGs, mutes after 3 strikes, preserves literal <script>, and rejects <= 0 amounts", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 300_000n,
      });

      // Zero and negative orderAmount rejected
      await expect(
        createOrderDraft({
          clientId: client.id,
          categoryId,
          title: "Đơn giá bằng 0 không hợp lệ",
          publicSummary: "Kiểm thử chặn ngân sách bằng 0 VNĐ.",
          privateInstructions: "Hướng dẫn chi tiết hợp lệ.",
          orderAmount: 0,
          deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
        })
      ).rejects.toThrow(OrderDomainError);

      await expect(
        createOrderDraft({
          clientId: client.id,
          categoryId,
          title: "Đơn giá âm không hợp lệ",
          publicSummary: "Kiểm thử chặn ngân sách âm VNĐ.",
          privateInstructions: "Hướng dẫn chi tiết hợp lệ.",
          orderAmount: -250_000,
          deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
        })
      ).rejects.toThrow(OrderDomainError);

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử DLP 4 lớp và khóa mõm 15 phút sau 3 lỗi",
        publicSummary: "Kiểm tra chặn SĐT chữ Việt, link Zalo/Tele, QR PNG và XSS.",
        privateInstructions: "Trao đổi qua phòng làm việc bảo mật.",
        orderAmount: 600_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      createdStorageOrders.push(ord.orderCode);
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: ord.id, mentorId: mentor.id });

      // XSS payload without external link/contact leak is stored literally (escaped at React render)
      const xssMsg = await sendOrderMessage({
        orderId: ord.id,
        senderId: client.id,
        text: `<script>alert('xss')</script> Kiểm định biến phụ thuộc Y = beta_0 + beta_1*X`,
      });
      expect(xssMsg.content).toContain("<script>alert('xss')</script>");

      // Strike 1: Vietnamese obfuscated phone words
      await expect(
        sendOrderMessage({
          orderId: ord.id,
          senderId: mentor.id,
          text: "Gọi mình số không.chín.8.bảy_654_ba hai một nhé",
        })
      ).rejects.toBeInstanceOf(ChatDlpBlockedError);

      // Strike 2: Spaced Zalo / Telegram bypass
      await expect(
        sendOrderMessage({
          orderId: ord.id,
          senderId: mentor.id,
          text: "Kết bạn z.a.l.o hoặc nhắn qua tele để gửi riêng nhé",
        })
      ).rejects.toBeInstanceOf(ChatDlpBlockedError);

      // Strike 3: Embedded QR PNG image -> triggers 15m mute!
      const qrPng = await createSyntheticQrPng("0987654321");
      await expect(
        sendOrderMessage({
          orderId: ord.id,
          senderId: mentor.id,
          attachment: {
            buffer: qrPng,
            filename: "zalo-qr.png",
            mimeType: "image/png",
          },
        })
      ).rejects.toBeInstanceOf(ChatDlpBlockedError);

      // 4th clean message while muted -> 429 ChatTemporarilyMutedError
      await expect(
        sendOrderMessage({
          orderId: ord.id,
          senderId: mentor.id,
          text: "Em gửi lại bảng kiểm định phương sai thay đổi bình thường ạ.",
        })
      ).rejects.toBeInstanceOf(ChatTemporarilyMutedError);
    });

    it("rejects past deadlines and NaN amounts/stars with 400 (never unhandled 500)", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 300_000n,
      });

      // 1) Past deadline must be rejected
      await expect(
        createOrderDraft({
          clientId: client.id,
          categoryId,
          title: "Đơn có hạn chót nằm trong quá khứ năm 2020",
          publicSummary: "Không cho phép tạo đơn đã quá hạn ngay lúc khởi tạo.",
          privateInstructions: "Hướng dẫn chi tiết kiểm tra hạn nộp.",
          orderAmount: 500_000,
          deadlineAt: new Date(Date.now() - 24 * 3600 * 1000),
        })
      ).rejects.toThrow(OrderDomainError);

      // 2) NaN orderAmount on POST /api/orders must return 400 (not unhandled RangeError 500)
      setSessionForUser(client.id);
      const nanOrderRes = await ordersPost(
        new Request("http://localhost/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryId,
            title: "Đơn gửi số tiền không phải số hợp lệ",
            publicSummary: "Kiểm tra không văng lỗi 500 khi orderAmount là chuỗi chữ.",
            privateInstructions: "Hướng dẫn chi tiết hợp lệ cho bài test.",
            orderAmount: "not-a-number",
            deadlineAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
          }),
        })
      );
      expect(nanOrderRes.status).toBe(400);

      // 3) NaN stars on POST /api/orders/[orderCode]/review must return 400 (not Prisma 500)
      const cleanOrd = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử chống lỗi 500 khi stars là NaN",
        publicSummary: "Tóm tắt công khai sạch thông tin liên hệ.",
        privateInstructions: "Hướng dẫn chi tiết sạch thông tin liên hệ.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: cleanOrd.id, clientId: client.id });
      await approveOrderForForum({ orderId: cleanOrd.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: cleanOrd.id, mentorId: mentor.id });
      await submitDeliverable({ orderId: cleanOrd.id, actorId: mentor.id });
      await acceptDeliverable({ orderId: cleanOrd.id, clientId: client.id });

      setSessionForUser(client.id);
      const nanStarsRes = await orderReviewPost(
        new Request(`http://localhost/api/orders/${cleanOrd.orderCode}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stars: "invalid-stars",
            publicComment: "Nhận xét hợp lệ đủ độ dài",
          }),
        }),
        { params: Promise.resolve({ orderCode: cleanOrd.orderCode }) }
      );
      expect(nanStarsRes.status).toBe(400);
    });

    it("scans createOrderDraft fields and submitOrderReview publicComment for DLP contact leaks", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 1_000_000n,
        mentorBalance: 300_000n,
      });

      await expect(
        createOrderDraft({
          clientId: client.id,
          categoryId,
          title: "Cần chạy gấp mô hình SEM liên hệ Zalo 0987654321",
          publicSummary: "Nhắn trực tiếp Zalo không chín tám bảy 654 321 để giảm phí sàn.",
          privateInstructions: "Kết bạn Zalo giao dịch ngoài sàn.",
          orderAmount: 600_000,
          deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
        })
      ).rejects.toThrow();

      const cleanOrd = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử chặn tuồn SĐT trong nhận xét đánh giá công khai",
        publicSummary: "Tóm tắt công khai sạch thông tin liên hệ.",
        privateInstructions: "Hướng dẫn chi tiết sạch thông tin liên hệ.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: cleanOrd.id, clientId: client.id });
      await approveOrderForForum({ orderId: cleanOrd.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: cleanOrd.id, mentorId: mentor.id });
      await submitDeliverable({ orderId: cleanOrd.id, actorId: mentor.id });
      await acceptDeliverable({ orderId: cleanOrd.id, clientId: client.id });

      await expect(
        submitOrderReview({
          orderId: cleanOrd.id,
          reviewerId: client.id,
          stars: 5,
          publicComment: "Làm rất tốt, lần sau gọi mình 0987654321 qua Zalo nhé!",
        })
      ).rejects.toThrow();
    });

    it("rejects oversized 5,000-character chat messages with ChatValidationError (400)", async () => {
      const { client, mentor, admin } = await createActors({
        clientBalance: 800_000n,
        mentorBalance: 300_000n,
      });

      const ord = await createOrderDraft({
        clientId: client.id,
        categoryId,
        title: "Đơn kiểm thử giới hạn độ dài tin nhắn 5.000 ký tự",
        publicSummary: "Chặn payload quá lớn làm nghẽn bộ quét biểu thức chính quy.",
        privateInstructions: "Hướng dẫn chi tiết kiểm thử giới hạn chat.",
        orderAmount: 500_000,
        deadlineAt: new Date(Date.now() + 48 * 3600 * 1000),
      });
      await fundOrderFromWallet({ orderId: ord.id, clientId: client.id });
      await approveOrderForForum({ orderId: ord.id, adminId: admin.id });
      await claimOrderAsMentor({ orderId: ord.id, mentorId: mentor.id });

      const hugeText = "Phân tích hồi quy dữ liệu bảng chuẩn mực học thuật. ".repeat(
        105
      ); // > 5,000 chars
      expect(hugeText.length).toBeGreaterThan(5000);

      await expect(
        sendOrderMessage({
          orderId: ord.id,
          senderId: client.id,
          text: hugeText,
        })
      ).rejects.toBeInstanceOf(ChatValidationError);
    });
  });

  // =========================================================================
  // CASE 14: break-ui Worst-Case Data, Long Filenames & Empty/Optional Fallbacks
  // =========================================================================
  describe("Case 14 — break-ui Worst-Case Payloads, Unbroken Filenames & Empty Fallbacks", () => {
    it("clamps 160-char unbroken filenames safely in sanitizeDocumentBuffer and handles missing optional DTO fields & zero-item filters", async () => {
      const docx = await createSyntheticDocx("Aleksandra Wisniewska-Kowalczyk");
      const longBaseName =
        "Q3_Board_Deck_FINAL_revised_v12_approved_by_academic_committee_econometrics_panel_data_HOSE_120_firms_2016_2026_full_appendix";
      const sanitized = await sanitizeDocumentBuffer(docx, "docx", longBaseName);

      expect(sanitized.metadataStripped).toBe(true);
      expect(sanitized.sanitizedFilename.endsWith(".docx")).toBe(true);
      expect(sanitized.sanitizedFilename.length).toBeLessThanOrEqual(86);

      // Missing optional fields on MentorDossierDto (empty bio, empty badge, malformed specialties JSON)
      const sparseDossier = toMentorDossierDto({
        publicCode: "M-777",
        createdAt: new Date(),
        mentorProfile: {
          verificationStatus: "VERIFIED",
          tier: "TIER_1_NOVICE",
          degreeLevel: "Đặng Thị Ngọc Hân — Thạc sĩ",
          verifiedBadgeLabel: "",
          bio: "",
          specialties: "{corrupt-json",
        },
        reviewsReceived: [],
      });
      expect(sparseDossier.specialties).toEqual([]);
      expect(sparseDossier.displayAlias).toContain("#M-777");

      // Zero-item filter queries return clean empty arrays without throwing
      const emptyOrders = await listPublicForumOrders({
        search: "__NON_EXISTENT_WORST_CASE_QUERY_999999__",
      });
      const emptyMentors = await listVerifiedMentorDossiers({
        specialty: "__NON_EXISTENT_SPECIALTY_999999__",
      });
      expect(emptyOrders).toEqual([]);
      expect(emptyMentors).toEqual([]);
    });
  });
});
