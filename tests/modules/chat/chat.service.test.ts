import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { PDFDocument, StandardFonts } from "pdf-lib";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  acceptDeliverable,
  approveOrderForForum,
  claimOrderAsMentor,
  createOrderDraft,
  fundOrderFromWallet,
} from "@/modules/orders/order.service";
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

async function createSyntheticDocx(author: string): Promise<Buffer> {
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
  <dc:title>Luan Van Mau</dc:title>
  <dc:creator>${author}</dc:creator>
  <cp:lastModifiedBy>${author}</cp:lastModifiedBy>
</cp:coreProperties>`
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body><w:p><w:r><w:t>Ket qua hoi quy Stata R-squared = 0.842</w:t></w:r></w:p></w:body>
</w:document>`
  );
  return await zip.generateAsync({ type: "nodebuffer" });
}

describe("Anonymous Chat Service, 3-Strike DLP Auto-Mute & Deliverable Preview Gate", () => {
  const createdUserIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdOrderCodes: string[] = [];
  let clientUserId = "";
  let mentorUserId = "";
  let outsiderUserId = "";
  let orderId = "";
  let orderCode = "";
  let testCategoryId = "";

  beforeAll(async () => {
    const existingCat = await prisma.category.findFirst();
    if (existingCat) {
      testCategoryId = existingCat.id;
    } else {
      const cat = await prisma.category.create({
        data: {
          slug: `chat-test-cat-${Date.now()}`,
          name: "Phân tích Dữ liệu (Chat Test)",
          sortOrder: 98,
        },
      });
      testCategoryId = cat.id;
    }

    const suf = crypto.randomBytes(3).toString("hex").toUpperCase();
    const client = await prisma.user.create({
      data: {
        email: `chat-client-${suf}@uniescrow.local`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-C${suf}`,
        wallet: {
          create: {
            availableBalance: 2_000_000n,
          },
        },
      },
    });
    const mentor = await prisma.user.create({
      data: {
        email: `chat-mentor-${suf}@uniescrow.local`,
        passwordHash: "hash",
        role: "MENTOR",
        publicCode: `M-C${suf}`,
        wallet: {
          create: {
            availableBalance: 1_000_000n,
          },
        },
        mentorProfile: {
          create: {
            verificationStatus: "VERIFIED",
            tier: "TIER_2_VERIFIED",
            degreeLevel: "Thạc sĩ",
            verifiedBadgeLabel: "ThS. Kinh tế lượng",
            specialties: JSON.stringify(["Stata", "Kinh tế lượng"]),
          },
        },
      },
    });
    const outsider = await prisma.user.create({
      data: {
        email: `chat-outsider-${suf}@uniescrow.local`,
        passwordHash: "hash",
        role: "CLIENT",
        publicCode: `K-O${suf}`,
        wallet: { create: { availableBalance: 0n } },
      },
    });

    clientUserId = client.id;
    mentorUserId = mentor.id;
    outsiderUserId = outsider.id;
    createdUserIds.push(client.id, mentor.id, outsider.id);

    const draft = await createOrderDraft({
      clientId: clientUserId,
      categoryId: testCategoryId,
      academicLevel: "MASTER",
      title: "Hồi quy dữ liệu bảng Stata cho đề tài ngân hàng",
      publicSummary: "Chạy mô hình FEM/REM và kiểm định Hausman trên bộ dữ liệu 30 ngân hàng.",
      privateInstructions: "Dữ liệu 2018-2024, cần xuất bảng Word và file log Stata.",
      orderAmount: 1_000_000,
      deadlineAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    });
    orderId = draft.id;
    orderCode = draft.orderCode;
    createdOrderIds.push(orderId);
    createdOrderCodes.push(orderCode);

    await fundOrderFromWallet({ orderId, clientId: clientUserId });
    await approveOrderForForum({ orderId });
    await claimOrderAsMentor({ orderId, mentorId: mentorUserId });
  });

  afterAll(async () => {
    for (const code of createdOrderCodes) {
      await fs
        .rm(path.resolve(process.cwd(), "storage", "orders", code), {
          recursive: true,
          force: true,
        })
        .catch(() => undefined);
    }
    if (createdOrderCodes.length > 0) {
      await prisma.publicActivityEvent.deleteMany({
        where: { orderCode: { in: createdOrderCodes } },
      });
    }
    if (createdOrderIds.length > 0) {
      await prisma.dlpIncident.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.ledgerEntry.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.paymentIntent.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.dlpIncident.deleteMany({
        where: { offenderUserId: { in: createdUserIds } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  it("rejects unauthorized outsiders from reading or posting in order chat", async () => {
    await expect(
      getOrderChatMessages({ orderCode, requesterId: outsiderUserId })
    ).rejects.toThrow(ChatAccessError);

    await expect(
      sendOrderMessage({
        orderCode,
        senderId: outsiderUserId,
        text: "Xin chao",
      })
    ).rejects.toThrow(ChatAccessError);
  });

  it("saves clean messages with strict 2-way masked aliases and zero email/userId leaks", async () => {
    const sent = await sendOrderMessage({
      orderCode,
      senderId: clientUserId,
      text: "Chào chuyên gia, tổng ngân sách đơn 1.000.000đ cho dữ liệu năm 2024 đã khóa cọc đầy đủ nhé.",
    });

    expect(sent.senderAlias).toMatch(/Khách.*#K-/);
    expect(sent.isSelf).toBe(true);
    expect(JSON.stringify(sent)).not.toContain("@uniescrow.local");
    expect(JSON.stringify(sent)).not.toContain(clientUserId);
    expect(JSON.stringify(sent)).not.toContain(mentorUserId);

    const threadForMentor = await getOrderChatMessages({
      orderCode,
      requesterId: mentorUserId,
    });
    const serialized = JSON.stringify(threadForMentor);
    expect(serialized).not.toContain("@uniescrow.local");
    expect(serialized).not.toContain(clientUserId);
    expect(serialized).not.toContain(mentorUserId);
    expect(threadForMentor.messages.some((m) => m.content.includes("1.000.000đ"))).toBe(
      true
    );
  });

  it("blocks QR code images and records QR_IMAGE DLP incident", async () => {
    const qrPng = await createSyntheticQrPng("zalo.me/0987654");
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: mentorUserId,
        attachment: {
          buffer: qrPng,
          filename: "my-qr.png",
          mimeType: "image/png",
          fileStage: "CHAT_ATTACHMENT",
        },
      })
    ).rejects.toThrow(ChatDlpBlockedError);

    const qrIncident = await prisma.dlpIncident.findFirst({
      where: {
        orderId,
        offenderUserId: mentorUserId,
        matchedRule: "QR_IMAGE",
      },
    });
    expect(qrIncident).not.toBeNull();
  });

  it("enforces 3-strike DLP blocking and mutes offender for 15 minutes", async () => {
    // Strike 1: obfuscated Vietnamese phone number
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: clientUserId,
        text: "Lien he minh qua so khong chin tam bay 654 ba hai mot nhe",
      })
    ).rejects.toMatchObject({
      name: "ChatDlpBlockedError",
      strikeNumber: 1,
      mutedUntil: null,
    });

    // Strike 2: Zalo handle keyword
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: clientUserId,
        text: "Add zalo minh trao doi cho nhanh nha",
      })
    ).rejects.toMatchObject({
      name: "ChatDlpBlockedError",
      strikeNumber: 2,
      mutedUntil: null,
    });

    // Strike 3: external link -> triggers 15-minute mute
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: clientUserId,
        text: "Gui qua link https://zalo.me/0987654321",
      })
    ).rejects.toMatchObject({
      name: "ChatDlpBlockedError",
      strikeNumber: 3,
    });

    const incidents = await prisma.dlpIncident.findMany({
      where: { orderId, offenderUserId: clientUserId },
      orderBy: { strikeNumber: "asc" },
    });
    expect(incidents).toHaveLength(3);

    // Ensure none of the blocked messages leaked into ChatMessage
    const msgs = await prisma.chatMessage.findMany({
      where: { room: { orderId } },
    });
    const combinedContent = msgs.map((m) => m.content).join("\n");
    expect(combinedContent).not.toContain("khong chin tam bay");
    expect(combinedContent).not.toContain("zalo.me");

    // 4th attempt (even clean text) is rejected with ChatTemporarilyMutedError
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: clientUserId,
        text: "Tin nhan sach hoan toan",
      })
    ).rejects.toThrow(ChatTemporarilyMutedError);
  });

  it("strips DOCX author metadata, locks original deliverable until acceptance, and serves watermarked PDF preview", async () => {
    const rawDocx = await createSyntheticDocx("Nguyen Van That");
    expect(rawDocx.toString("latin1")).toContain("Nguyen Van That");

    const result = await uploadOrderDeliverable({
      orderCode,
      uploaderId: mentorUserId,
      buffer: rawDocx,
      filename: "bai_hoan_chinh_NguyenVanThat.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      deliveryNote: "Hoàn thành mô hình FEM/REM và giải thích kết quả.",
    });

    expect(result.deliverableFile.metadataStripped).toBe(true);
    expect(result.deliverableFile.isUnlockedForClient).toBe(false);
    expect(result.previewFile).not.toBeNull();
    expect(result.delivery.status).toBe("DELIVERED_AWAITING_CLIENT");

    // Client CANNOT download original FINAL_DELIVERABLE before acceptance
    await expect(
      streamProtectedOrderFile({
        orderCode,
        fileId: result.deliverableFile.id,
        requesterId: clientUserId,
      })
    ).rejects.toThrow(ChatAccessError);

    // Client CAN download WATERMARKED_PREVIEW before acceptance
    const previewStream = await streamProtectedOrderFile({
      orderCode,
      fileId: result.previewFile!.id,
      requesterId: clientUserId,
    });
    expect(previewStream.mimeType).toBe("application/pdf");
    const previewDoc = await PDFDocument.load(previewStream.buffer);
    expect(previewDoc.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(previewDoc.getTitle()).toContain(orderCode);

    // Also verify PDF deliverable creation & watermarking before acceptance
    const rawPdf = await PDFDocument.create();
    rawPdf.setAuthor("Nguyen Van That");
    const font = await rawPdf.embedFont(StandardFonts.Helvetica);
    const page = rawPdf.addPage([400, 300]);
    page.drawText("Clean Academic Output", { x: 40, y: 200, size: 14, font });
    const rawPdfBytes = Buffer.from(await rawPdf.save());

    const pdfUpload = await uploadOrderDeliverable({
      orderCode,
      uploaderId: mentorUserId,
      buffer: rawPdfBytes,
      filename: "report.pdf",
      mimeType: "application/pdf",
    });
    expect(pdfUpload.deliverableFile.metadataStripped).toBe(true);
    expect(pdfUpload.previewFile).not.toBeNull();

    // Client accepts deliverable -> unlocks original clean files
    const settled = await acceptDeliverable({
      orderCode,
      clientId: clientUserId,
    });
    expect(settled.status).toBe("SETTLED");

    const originalStream = await streamProtectedOrderFile({
      orderCode,
      fileId: result.deliverableFile.id,
      requesterId: clientUserId,
    });
    expect(originalStream.filename.endsWith(".docx")).toBe(true);

    // Verify "Nguyen Van That" was completely stripped from saved DOCX metadata
    const cleanZip = await JSZip.loadAsync(originalStream.buffer);
    const coreXml = await cleanZip.file("docProps/core.xml")?.async("string");
    expect(coreXml).toBeDefined();
    expect(coreXml).not.toContain("Nguyen Van That");
  });

  it("rejects >2000-char messages and blocks uploadOrderDeliverable on SETTLED orders without orphaned OrderFile rows", async () => {
    const oversized = "A".repeat(2500);
    await expect(
      sendOrderMessage({
        orderCode,
        senderId: mentorUserId,
        text: oversized,
      })
    ).rejects.toThrow(ChatValidationError);

    const filesBefore = await prisma.orderFile.count({ where: { orderId } });
    const rawDocx = await createSyntheticDocx("Leaker");

    await expect(
      uploadOrderDeliverable({
        orderCode,
        uploaderId: mentorUserId,
        buffer: rawDocx,
        filename: "late_deliverable.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
    ).rejects.toThrow(ChatValidationError);

    const filesAfter = await prisma.orderFile.count({ where: { orderId } });
    expect(filesAfter).toBe(filesBefore);
  });

  it("supports 2-file deliverable upload (PDF preview + any-format download-only final), blocks .exe, and supports incremental afterIso delta chat polling", async () => {
    const draft2 = await createOrderDraft({
      clientId: clientUserId,
      categoryId: testCategoryId,
      academicLevel: "UNDERGRAD",
      title: "Phân tích dữ liệu Python Jupyter Notebook và báo cáo PDF",
      publicSummary: "Chạy phân tích thống kê và xuất file Jupyter Notebook kèm báo cáo PDF.",
      privateInstructions: "Cần file .ipynb chạy được và báo cáo PDF chi tiết.",
      orderAmount: 500_000,
      deadlineAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
    });
    createdOrderIds.push(draft2.id);
    createdOrderCodes.push(draft2.orderCode);

    await fundOrderFromWallet({ orderId: draft2.id, clientId: clientUserId });
    await approveOrderForForum({ orderId: draft2.id });
    await claimOrderAsMentor({ orderId: draft2.id, mentorId: mentorUserId });

    // Delta polling test
    const initialThread = await getOrderChatMessages({
      orderCode: draft2.orderCode,
      requesterId: clientUserId,
    });
    const cursorIso =
      initialThread.messages[initialThread.messages.length - 1]?.createdAt;
    const emptyDelta = await getOrderChatMessages({
      orderCode: draft2.orderCode,
      requesterId: clientUserId,
      afterIso: cursorIso,
    });
    expect(emptyDelta.messages.length).toBe(0);

    const newMsg = await sendOrderMessage({
      orderCode: draft2.orderCode,
      senderId: mentorUserId,
      text: "Mình bắt đầu chạy dữ liệu ngay nhé",
    });
    const afterDelta = await getOrderChatMessages({
      orderCode: draft2.orderCode,
      requesterId: clientUserId,
      afterIso: cursorIso,
    });
    expect(afterDelta.messages.length).toBe(1);
    expect(afterDelta.messages[0].id).toBe(newMsg.id);

    // Build real 2-page PDF preview
    const previewDoc = await PDFDocument.create();
    previewDoc.addPage([595, 842]);
    previewDoc.addPage([595, 842]);
    const previewBytes = Buffer.from(await previewDoc.save());

    // Executable deliverable MUST be rejected fail-closed
    await expect(
      uploadOrderDeliverable({
        orderCode: draft2.orderCode,
        uploaderId: mentorUserId,
        buffer: Buffer.from("MZ-fake-exe"),
        filename: "malware.exe",
        mimeType: "application/x-msdownload",
        previewPdf: {
          buffer: previewBytes,
          filename: "preview.pdf",
          mimeType: "application/pdf",
        },
      })
    ).rejects.toThrow(ChatValidationError);

    // Upload .ipynb final deliverable + 2-page PDF preview
    const ipynbPayload = Buffer.from(
      JSON.stringify({ cells: [{ cell_type: "code", source: ["print('Tiếng Việt: α + β = ∑x')"] }] }),
      "utf8"
    );
    const twoFileUpload = await uploadOrderDeliverable({
      orderCode: draft2.orderCode,
      uploaderId: mentorUserId,
      buffer: ipynbPayload,
      filename: "analysis_final.ipynb",
      mimeType: "application/x-ipynb+json",
      previewPdf: {
        buffer: previewBytes,
        filename: "bao_cao_xem_truoc.pdf",
        mimeType: "application/pdf",
      },
      deliveryNote: "Đã gửi bản PDF xem trước và tệp Notebook hoàn chỉnh.",
    });

    expect(twoFileUpload.deliverableFile.sanitizedFilename.endsWith(".ipynb")).toBe(true);
    expect(twoFileUpload.deliverableFile.isUnlockedForClient).toBe(false);
    expect(twoFileUpload.previewFile).not.toBeNull();

    // Preview PDF keeps all 2 original pages (not collapsed to 1 ASCII page!)
    const previewStream = await streamProtectedOrderFile({
      orderCode: draft2.orderCode,
      fileId: twoFileUpload.previewFile!.id,
      requesterId: clientUserId,
    });
    expect(previewStream.fileStage).toBe("WATERMARKED_PREVIEW");
    const loadedPreview = await PDFDocument.load(previewStream.buffer);
    expect(loadedPreview.getPageCount()).toBe(2);

    // Final .ipynb is strictly locked (403) before client acceptance
    await expect(
      streamProtectedOrderFile({
        orderCode: draft2.orderCode,
        fileId: twoFileUpload.deliverableFile.id,
        requesterId: clientUserId,
      })
    ).rejects.toThrow(ChatAccessError);

    // After acceptance -> exact untouched bytes unlock as FINAL_DELIVERABLE
    await acceptDeliverable({ orderCode: draft2.orderCode, clientId: clientUserId });
    const finalStream = await streamProtectedOrderFile({
      orderCode: draft2.orderCode,
      fileId: twoFileUpload.deliverableFile.id,
      requesterId: clientUserId,
    });
    expect(finalStream.fileStage).toBe("FINAL_DELIVERABLE");
    expect(finalStream.buffer.toString("utf8")).toContain("Tiếng Việt: α + β = ∑x");
  });
});
