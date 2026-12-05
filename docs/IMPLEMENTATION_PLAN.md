# UniEscrow Dual-Escrow Academic Forum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng hoàn chỉnh nền tảng diễn đàn giao dịch hỗ trợ học thuật ẩn danh hai chiều với cơ chế ký quỹ kép (Khách nộp 100% tiền đơn trước khi đăng + Chuyên gia cọc trách nhiệm khi nhận đơn), phòng chat lọc thông tin liên hệ tự động, tẩy metadata tài liệu, chế độ Admin tự nhận đơn nội bộ và cổng Webhook khớp mã thanh toán tự động.

**Architecture:** Ứng dụng Full-stack Monolith sử dụng Next.js App Router (SSR cho diễn đàn công khai chuẩn SEO + Route Handlers/Server Actions bảo mật cho nghiệp vụ ẩn danh), cơ sở dữ liệu quan hệ PostgreSQL với sổ cái kế toán kép bất biến (`ledger_entries` chạy trong `SERIALIZABLE` / row-level lock `SELECT ... FOR UPDATE`), và tầng Adapter thanh toán độc lập (`PaymentWebhookAdapter`) để gắn repo thanh toán ngoài chỉ qua một file cấu hình.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, PostgreSQL + Prisma ORM, Auth.js / Iron-Session (RBAC: Client / Mentor / Admin), Vitest (Unit & Integration Tests), `jszip` + `fast-xml-parser` (tẩy metadata OOXML `.docx/.xlsx/.pptx`), `pdf-lib` (tẩy metadata `.pdf` & đóng dấu Watermark bản xem trước), `sharp` + `jsqr` (quét chặn mã QR trong ảnh chat).

**Spec:** `C:\Users\vule1\.gemini\antigravity\scratch\uniescrow\docs\SPEC.md`

## Global Constraints

- **Đơn vị tiền tệ:** Lưu trữ toàn bộ số tiền dưới dạng số nguyên `BigInt` / integer đơn vị VNĐ đồng chẵn, tuyệt đối không dùng `Float` để tránh sai số làm tròn kế toán.
- **Bảo mật Ẩn danh 2 chiều (Zero Identity Leak):** Mọi DTO trả về cho `CLIENT` và `MENTOR` bắt buộc đi qua mapper ẩn danh; cấm trả `email`, `phone`, `realName`, `userId` gốc của đối phương trong bất kỳ API hay HTML payload nào.
- **Cấu hình Thương hiệu Tập trung:** Toàn bộ tên sàn, tiền tố mã đơn (`UE`), tỷ lệ phí sàn mặc định (`20%`) và tỷ lệ cọc CTV mặc định (`15%`, tối thiểu `50_000` VNĐ) đọc từ `src/config/brand.ts` + bảng `system_settings`.
- **Tính bất biến Sổ cái:** Bảng `ledger_entries` chỉ cho phép `INSERT`, cấm `UPDATE` hoặc `DELETE`; mọi thay đổi số dư trong `wallets` phải diễn ra trong cùng một database transaction với bản ghi `ledger_entries` tương ứng.
- **Chống xử lý trùng Webhook:** Mọi tín hiệu thanh toán có cùng `externalTransactionId` phải trả kết quả idempotent, không bao giờ cộng tiền hai lần khi webhook bắn lặp lại.

## Review Focus

1. **Race condition khi 2 Chuyên gia bấm "Nhận đơn" cùng một mili-giây:** Phải khóa dòng đơn hàng (`UPDATE orders ... WHERE id = $1 AND status = 'PUBLISHED_OPEN'`) trong transaction; chỉ đúng 1 người khóa cọc thành công, người thứ hai nhận thông báo đơn vừa có người nhận và không bị trừ tiền cọc.
2. **Webhook thanh toán bắn về số tiền lẻ / thiếu / dư hoặc nội dung chuyển khoản dính ký tự ngân hàng (`MBVCB.12345.UEORD839201.CT tu...`):** Bộ phân tích memo phải tách đúng mã `UEORD839201` không phân biệt hoa thường; chuyển dư phải tự động cất phần thừa vào `availableBalance`, chuyển thiếu phải giữ tiền an toàn ở Ví và báo số tiền cần nạp bù.
3. **Người dùng lách bộ lọc chat bằng tiếng Việt viết chữ kết hợp ký tự phân tách (`không.chín.8.bảy_654_321` hoặc ảnh chụp màn hình mã QR Zalo):** Bộ lọc DLP phải chuẩn hóa từ số tiếng Việt về chữ số trước khi quét chuỗi liên tiếp và quét pixel ảnh chặn mã QR.
4. **Lộ tên thật của Sinh viên hoặc Giảng viên qua thuộc tính ẩn `Author` / `LastModifiedBy` của file Microsoft Word (`.docx`) hoặc PDF:** Mọi file tải lên bắt buộc đi qua `sanitizeDocumentBuffer()` xóa sạch metadata trước khi lưu đĩa/cloud; nếu bước tẩy metadata lỗi thì từ chối lưu file thay vì cho lọt file gốc.
5. **Admin tự nhận đơn nội bộ (`fulfilledInHouse = true`):** Không thu tiền cọc trách nhiệm của Admin, không tính phí hoa hồng trung gian khống, trên phòng chat Khách hàng vẫn thấy bí danh Chuyên gia chuyên nghiệp, và khi quyết toán ghi nhận 100% vào ngăn doanh thu nội bộ (`IN_HOUSE_REVENUE`).

---

## Cấu Trúc Thư Mục Dự Án (`C:\Users\vule1\.gemini\antigravity\scratch\uniescrow`)

```text
uniescrow/
├── prisma/
│   ├── schema.prisma                     # Toàn bộ lược đồ CSDL PostgreSQL
│   └── seed.ts                           # Dữ liệu khởi tạo: Chuyên mục, Hồ sơ Ban Chuyên Môn, Bài mẫu thư viện
├── src/
│   ├── config/
│   │   └── brand.ts                      # Cấu hình tên dự án, tiền tố mã đơn, thông số mặc định
│   ├── lib/
│   │   ├── db.ts                         # Prisma client singleton & transaction helper
│   │   └── codes.ts                      # Bộ sinh mã đơn (UE-YYMMDD-XXXX), mã thanh toán (UEORD...), bí danh ẩn
│   ├── modules/
│   │   ├── ledger/
│   │   │   ├── escrow.service.ts         # Khóa cọc Khách 100%, Khóa cọc CTV, Quyết toán, Phạt cọc, Hoàn tiền
│   │   │   └── wallet.service.ts         # Tra cứu số dư 4 ngăn, yêu cầu rút tiền, báo cáo kế toán Admin
│   │   ├── payments/
│   │   │   ├── types.ts                  # Interface chuẩn NormalizedPaymentSignal & PaymentWebhookAdapter
│   │   │   ├── memo-parser.ts            # Bóc tách mã UEORD / UEWAL từ chuỗi mô tả ngân hàng
│   │   │   ├── webhook-processor.ts      # Xử lý idempotent khớp đơn (đủ / dư / thiếu / không khớp mã)
│   │   │   └── adapters/
│   │   │       └── hmac-webhook.adapter.ts # Adapter mặc định chờ gắn repo thanh toán của boss man
│   │   ├── dlp/
│   │   │   ├── text-dlp.ts               # Chuẩn hóa chữ số tiếng Việt & chặn SĐT, Email, Zalo, Tele, Link
│   │   │   ├── qr-scanner.ts             # Quét chặn mã QR trong ảnh chat
│   │   │   └── doc-sanitizer.ts          # Xóa metadata .docx/.xlsx/.pptx/.pdf & tạo bản PDF Preview đóng dấu
│   │   ├── orders/
│   │   │   ├── order.service.ts          # Tạo đơn, Duyệt đăng, CTV nhận đơn, Admin nhận nội bộ, Nộp bài, Nghiệm thu
│   │   │   ├── heartbeat.service.ts      # Tính mốc 50%/80%, nộp minh chứng tiến độ, quét cảnh báo trễ hạn
│   │   │   └── dto-mapper.ts             # Bộ lọc ẩn danh dữ liệu đơn hàng theo từng vai trò người xem
│   │   ├── chat/
│   │   │   └── chat.service.ts           # Phòng chat ẩn danh theo đơn, tích hợp cứng DLP & tính điểm phạt Strike
│   │   └── reputation/
│   │       └── reputation.service.ts     # Công thức tính Điểm Uy Tín, thăng/giáng bậc CTV tự động
│   └── app/                              # Giao diện Next.js App Router
│       ├── (public)/                     # Sảnh Diễn Đàn, Chi tiết đơn công khai, Xếp hạng CTV, Tra cứu Escrow, Thư viện
│       ├── (client)/client/              # Đăng đơn & Nộp cọc QR, Quản lý đơn, Phòng làm việc & Nghiệm thu
│       ├── (mentor)/mentor/              # Nộp KYC bằng cấp, Chợ đơn chuyên ngành, Bàn làm việc & Ví CTV
│       ├── (admin)/admin/                # Duyệt đơn, Nhận nội bộ, Duyệt KYC, Giám sát DLP, Xử lý tranh chấp, Sổ cái
│       └── api/
│           ├── webhooks/payment/route.ts # Endpoint nhận tín hiệu từ repo thanh toán tự động
│           └── ...                       # Các API nội bộ cho upload file, realtime polling/SSE
└── tests/                                # Bộ kiểm thử tự động theo từng module
```

---

### Task 1: Khởi tạo Dự án, Cấu hình Thương hiệu & Lược đồ CSDL Prisma

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`
- Create: `src/config/brand.ts`
- Create: `src/lib/codes.ts`
- Create: `prisma/schema.prisma`
- Test: `tests/lib/codes.test.ts`

**Interfaces:**
- Produces:
  - `BRAND_CONFIG` in `src/config/brand.ts`: `{ appName: string, codePrefix: string, defaultPlatformFeeBps: number, tierBondBps: Record<MentorTier, number>, minMentorBondVnd: bigint }`
  - `generateOrderCode(date?: Date): string` -> `"UE-261204-XXXX"`
  - `generatePaymentCode(kind: 'ORDER' | 'WALLET'): string` -> `"UEORD..."` | `"UEWAL..."`
  - `generatePublicAlias(role: 'CLIENT' | 'MENTOR', seq: number): string` -> `"K-1024"` | `"M-0042"`
  - Prisma models matching Section 6 of `SPEC.md`.

- [ ] **Step 1: Viết kiểm thử cho bộ sinh mã giao dịch và bí danh ẩn danh**
  Trong `tests/lib/codes.test.ts`, kiểm tra `generateOrderCode` sinh đúng tiền tố từ `BRAND_CONFIG.codePrefix`, `generatePaymentCode('ORDER')` chỉ chứa chữ hoa `A-Z` và số `0-9` (an toàn cho nội dung chuyển khoản ngân hàng không dấu), và `generatePublicAlias` định dạng chuẩn.
- [ ] **Step 2: Chạy test xác nhận fail ban đầu**
  Run: `npx vitest run tests/lib/codes.test.ts` -> Expected: FAIL (chưa có module).
- [ ] **Step 3: Cài đặt cấu hình `brand.ts`, `codes.ts` và lược đồ `prisma/schema.prisma`**
  Định nghĩa đầy đủ các bảng `User`, `MentorProfile`, `MentorKycDocument`, `Wallet`, `LedgerEntry`, `PaymentIntent`, `PaymentTransaction`, `Category`, `Order`, `OrderFile`, `OrderReview`, `Dispute`, `ChatRoom`, `ChatMessage`, `DlpIncident`, `PublicActivityEvent` với kiểu `BigInt` cho mọi trường tiền VNĐ.
- [ ] **Step 4: Kiểm tra tính hợp lệ của Prisma Schema và chạy lại unit test**
  Run: `npx prisma validate ; npx vitest run tests/lib/codes.test.ts` -> Expected: Schema valid & PASS.
- [ ] **Step 5: Commit nền tảng dữ liệu**
  `git commit -m "feat: scaffold project config, code generators, and dual-escrow prisma schema"`

---

### Task 2: Sổ Cái Kế Toán Kép & Động Cơ Ký Quỹ Hai Đầu (Dual-Escrow Engine)

**Files:**
- Create: `src/modules/ledger/escrow.service.ts`
- Create: `src/modules/ledger/wallet.service.ts`
- Test: `tests/modules/ledger/escrow.service.test.ts`

**Interfaces:**
- Consumes: Prisma client & `BRAND_CONFIG`
- Produces:
  - `lockClientOrderEscrow(tx, params: { clientId: string; orderId: string; amount: bigint }): Promise<void>`
  - `refundClientOrderEscrow(tx, params: { orderId: string; reason: string }): Promise<void>`
  - `lockMentorBond(tx, params: { mentorId: string; orderId: string; bondAmount: bigint }): Promise<void>`
  - `settleCompletedOrder(tx, params: { orderId: string }): Promise<{ mentorPayout: bigint; bondReturned: bigint; platformFee: bigint; inHouseRevenue: bigint }>`
  - `slashMentorBond(tx, params: { orderId: string; clientCompensationBps: number; refundClientOrder: boolean; reason: string }): Promise<void>`

- [ ] **Step 1: Viết bộ kiểm thử các kịch bản dòng tiền và bất biến tổng số dư**
  Trong `tests/modules/ledger/escrow.service.test.ts`, kiểm thử:
  1. Khóa `1_000_000n` tiền đơn của Khách + Khóa `150_000n` tiền cọc CTV -> Quyết toán phí sàn `20%`: CTV nhận lại `150_000n` cọc + `800_000n` thù lao (`950_000n` tổng cộng vào ví khả dụng), Sàn ghi nhận `200_000n` phí.
  2. Chuyên gia bùng đơn bị `slashMentorBond` (tỷ lệ đền bù 50/50, hoàn đơn cho Khách): Khách nhận lại `1_000_000n` gốc + `75_000n` đền bù, Sàn nhận `75_000n` phí sự cố, `lockedMentorBond` về `0n`.
  3. Đơn do Admin tự nhận nội bộ (`fulfilledInHouse = true`, `mentorBond = 0n`): Quyết toán ghi `1_000_000n` vào `inHouseRevenue`, phí sàn `0n`.
  4. Không đủ số dư Ví khi khóa cọc -> Ném lỗi `InsufficientBalanceError` và rollback hoàn toàn.
- [ ] **Step 2: Chạy test xác nhận fail**
  Run: `npx vitest run tests/modules/ledger/escrow.service.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Triển khai `escrow.service.ts` và `wallet.service.ts`**
  Sử dụng khóa bi quan hoặc kiểm tra điều kiện số dư không âm trực tiếp trong câu lệnh cập nhật nguyên tử, ghi đầy đủ `LedgerEntry` cho từng biến động ngăn ví.
- [ ] **Step 4: Chạy test xác nhận toàn bộ kịch bản kế toán PASS**
  Run: `npx vitest run tests/modules/ledger/escrow.service.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit động cơ ký quỹ kép**
  `git commit -m "feat: implement atomic double-entry wallet and dual-escrow settlement engine"`

---

### Task 3: Module Webhook Thanh Toán Tự Động Khớp Mã Đơn (Pluggable Payment Adapter)

**Files:**
- Create: `src/modules/payments/types.ts`
- Create: `src/modules/payments/memo-parser.ts`
- Create: `src/modules/payments/webhook-processor.ts`
- Create: `src/modules/payments/adapters/hmac-webhook.adapter.ts`
- Create: `src/app/api/webhooks/payment/route.ts`
- Test: `tests/modules/payments/webhook-processor.test.ts`

**Interfaces:**
- Consumes: `escrow.service.ts`, `BRAND_CONFIG`
- Produces:
  - `extractPaymentCode(rawMemo: string, prefix?: string): string | null`
  - `processInboundPaymentSignal(signal: NormalizedPaymentSignal): Promise<PaymentProcessResult>`
  - `PaymentWebhookAdapter` interface để cắm repo thanh toán của `boss man` vào mà không đụng tới logic đơn hàng.

- [ ] **Step 1: Viết kiểm thử đầy đủ 5 tình huống thanh toán thực tế (bao gồm Review Focus #2)**
  Kiểm thử:
  1. Nội dung ngân hàng phức tạp `"MBVCB.99812.09123.ueord839201 CT tu NGUYEN VAN A"` -> Tách chính xác `"UEORD839201"`.
  2. Chuyển đúng số tiền đơn `500_000n` -> Khóa thẳng vào cọc đơn, đẩy đơn sang `FUNDED_PENDING_APPROVAL`.
  3. Chuyển dư `600_000n` cho đơn `500_000n` -> Khóa `500_000n` vào đơn, cộng `100_000n` vào `availableBalance` của Khách.
  4. Chuyển thiếu `300_000n` cho đơn `500_000n` -> Cộng `300_000n` vào `availableBalance`, đánh dấu `PARTIAL` và trả về số tiền còn thiếu `200_000n`.
  5. Gửi lặp lại cùng `externalTransactionId` lần thứ 2 -> Trả `alreadyProcessed: true`, số dư không đổi.
- [ ] **Step 2: Chạy test xác nhận fail**
  Run: `npx vitest run tests/modules/payments/webhook-processor.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Cài đặt `memo-parser.ts`, `webhook-processor.ts`, `hmac-webhook.adapter.ts` và API route**
  Xác thực chữ ký `HMAC-SHA256` qua header `x-payment-signature`, lưu nguyên bản `rawPayload` để đối soát và xử lý khớp lệnh trong một transaction duy nhất.
- [ ] **Step 4: Chạy test xác nhận PASS**
  Run: `npx vitest run tests/modules/payments/webhook-processor.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit cổng thanh toán tự động**
  `git commit -m "feat: add pluggable payment webhook adapter with exact/over/underpayment matching"`

---

### Task 4: Bộ Lọc Chặn Thông Tin Liên Hệ 4 Lớp (DLP) & Tẩy Metadata Tài Liệu

**Files:**
- Create: `src/modules/dlp/text-dlp.ts`
- Create: `src/modules/dlp/qr-scanner.ts`
- Create: `src/modules/dlp/doc-sanitizer.ts`
- Test: `tests/modules/dlp/dlp-and-sanitizer.test.ts`

**Interfaces:**
- Produces:
  - `scanChatMessageForLeaks(text: string): { allowed: boolean; violations: DlpRuleType[]; normalizedSample: string }`
  - `scanImageForQrCode(imageBuffer: Buffer): Promise<{ hasQr: boolean; decodedPreview?: string }>`
  - `sanitizeDocumentBuffer(buffer: Buffer, mimeType: string, cleanBaseName: string): Promise<{ cleanBuffer: Buffer; sanitizedFilename: string }>`
  - `generateWatermarkedPdfPreview(pdfBuffer: Buffer, orderCode: string): Promise<Buffer>`

- [ ] **Step 1: Viết kiểm thử cho các thủ thuật lách luật liên hệ và rò rỉ Metadata (Review Focus #3 & #4)**
  Kiểm thử:
  1. Chặn SĐT chuẩn (`0987654321`), SĐT chèn ký tự (`098.765.4321`), và SĐT viết chữ tiếng Việt (`liên hệ không chín tám bảy 654 ba hai một`), từ khóa `zalo`, `tele`, `@gmail.com`, link ngoài; nhưng **cho phép** số tiền hợp lệ (`850.000đ`), năm học (`2025-2026`), và mã đơn (`UE-261204-8392`).
  2. Tạo một buffer `.docx` và `.pdf` có gắn `Author = "Nguyen Van That"` -> Qua `sanitizeDocumentBuffer` phải xóa sạch `"Nguyen Van That"` khỏi file đầu ra.
  3. Ảnh PNG chứa mã QR -> `scanImageForQrCode` trả về `hasQr: true`.
- [ ] **Step 2: Chạy test xác nhận fail**
  Run: `npx vitest run tests/modules/dlp/dlp-and-sanitizer.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Cài đặt bộ lọc văn bản tiếng Việt, bộ quét QR ảnh và bộ tẩy Metadata OOXML/PDF**
  Đảm bảo fail-closed: nếu file tài liệu bị hỏng cấu trúc không thể xóa metadata thì từ chối nhận file thay vì lưu nguyên bản gốc.
- [ ] **Step 4: Chạy test xác nhận PASS**
  Run: `npx vitest run tests/modules/dlp/dlp-and-sanitizer.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit lá chắn DLP & tẩy Metadata**
  `git commit -m "feat: implement 4-layer anti-bypass DLP filter, QR blocker, and document metadata sanitizer"`

---

### Task 5: Vòng Đời Đơn Hàng, Chế Độ Admin Nhận Nội Bộ, Heartbeat & Điểm Uy Tín

**Files:**
- Create: `src/modules/orders/order.service.ts`
- Create: `src/modules/orders/heartbeat.service.ts`
- Create: `src/modules/orders/dto-mapper.ts`
- Create: `src/modules/reputation/reputation.service.ts`
- Test: `tests/modules/orders/order-lifecycle.test.ts`

**Interfaces:**
- Consumes: `escrow.service.ts`, `doc-sanitizer.ts`
- Produces:
  - `createOrderDraft`, `approveOrderForForum`, `rejectOrderAndRefund`, `claimOrderAsMentor`, `claimOrderInHouseByAdmin`
  - `submitHeartbeatCheckin`, `scanOverdueHeartbeats`
  - `submitDeliverable`, `acceptDeliverable`, `autoAcceptExpiredDeliverables`
  - `toPublicOrderCardDto`, `toMaskedWorkspaceOrderDto` (kiểm soát ẩn danh tuyệt đối)
  - `recalculateMentorReputation(mentorId: string)`

- [ ] **Step 1: Viết kiểm thử vòng đời đơn, tranh chấp race-condition nhận đơn & ẩn danh DTO (Review Focus #1 & #5)**
  Kiểm thử:
  1. Đơn chưa đóng cọc 100% không thể duyệt lên sàn `PUBLISHED_OPEN`.
  2. Hai Chuyên gia gọi `claimOrderAsMentor` đồng thời trên 1 đơn -> Chỉ 1 người thành công, người còn lại nhận lỗi đơn đã có người nhận và số dư ví nguyên vẹn.
  3. Admin gọi `claimOrderInHouseByAdmin` -> Đơn chuyển sang `IN_PROGRESS`, không trừ cọc, `toMaskedWorkspaceOrderDto` trả về bí danh Ban Chuyên Môn mà không lộ tài khoản Admin.
  4. Kiểm tra `toMaskedWorkspaceOrderDto` cho cả phía Client và Mentor không chứa bất kỳ trường định danh thật nào của đối phương.
- [ ] **Step 2: Chạy test xác nhận fail**
  Run: `npx vitest run tests/modules/orders/order-lifecycle.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Cài đặt `order.service.ts`, `heartbeat.service.ts`, `dto-mapper.ts` và `reputation.service.ts`**
  Tự động tính mốc `heartbeat50DueAt` và `heartbeat80DueAt` ngay thời điểm nhận đơn; tự động phát sinh bản ghi `PublicActivityEvent` (ẩn danh) mỗi khi đơn được nạp cọc, lên sàn hoặc hoàn tất.
- [ ] **Step 4: Chạy test xác nhận PASS**
  Run: `npx vitest run tests/modules/orders/order-lifecycle.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit nghiệp vụ vòng đời đơn hàng**
  `git commit -m "feat: implement blind order lifecycle, race-safe claiming, heartbeats, and reputation"`

---

### Task 6: Phòng Chat Ẩn Danh Thời Gian Thực & Luồng Xem Trước File Đóng Dấu

**Files:**
- Create: `src/modules/chat/chat.service.ts`
- Create: `src/app/api/orders/[orderCode]/messages/route.ts`
- Create: `src/app/api/orders/[orderCode]/files/[fileId]/route.ts`
- Test: `tests/modules/chat/chat.service.test.ts`

**Interfaces:**
- Consumes: `text-dlp.ts`, `qr-scanner.ts`, `doc-sanitizer.ts`, `order.service.ts`
- Produces:
  - `sendOrderMessage(params: { orderId: string; senderId: string; text?: string; attachment?: UploadedFile }): Promise<MaskedChatMessageDto>`
  - `streamProtectedOrderFile(params: { fileId: string; requesterId: string }): Promise<FileStreamResult>` (chỉ trả bản Preview đóng dấu nếu Khách chưa bấm Nghiệm thu; mở khóa bản gốc sạch Metadata sau khi Nghiệm thu).

- [ ] **Step 1: Viết kiểm thử chặn tin nhắn vi phạm, khóa tạm thời sau 3 lỗi (Strike) & khóa tải file gốc trước nghiệm thu**
  Kiểm thử:
  1. Gửi tin nhắn sạch -> Lưu thành công, hiển thị bí danh `Khách #K-...` / `Chuyên gia #M-...`.
  2. Gửi 3 tin nhắn chứa SĐT/Zalo liên tiếp -> Cả 3 bị chặn, tạo 3 `DlpIncident`, tin nhắn thứ 4 (dù sạch) trong thời gian phạt 15 phút bị từ chối với lỗi `ChatTemporarilyMutedError`.
  3. Khách gọi tải file `FINAL_DELIVERABLE` khi đơn đang `DELIVERED_AWAITING_CLIENT` -> Bị từ chối tải bản `.docx` gốc, chỉ cho phép tải `WATERMARKED_PREVIEW`; sau khi `acceptDeliverable` -> Tải bản gốc thành công.
- [ ] **Step 2: Chạy test xác nhận fail**
  Run: `npx vitest run tests/modules/chat/chat.service.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Triển khai dịch vụ phòng chat ẩn danh và cổng phân phối file có kiểm soát quyền**
- [ ] **Step 4: Chạy test xác nhận PASS**
  Run: `npx vitest run tests/modules/chat/chat.service.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit phòng chat ẩn danh và khóa bản quyền file**
  `git commit -m "feat: add anonymous order chat with auto-strike DLP and watermarked deliverable gate"`

---

### Task 7: Giao Diện Sảnh Diễn Đàn Công Khai & Hệ Thống Tín Hiệu Uy Tín Lâu Đời

**Files:**
- Create: `src/app/(public)/layout.tsx`, `src/app/(public)/page.tsx`
- Create: `src/app/(public)/orders/[orderCode]/page.tsx`
- Create: `src/app/(public)/mentors/page.tsx`, `src/app/(public)/mentors/[publicCode]/page.tsx`
- Create: `src/app/(public)/escrow-verify/page.tsx`
- Create: `src/app/(public)/library/page.tsx`, `src/app/(public)/rules/page.tsx`
- Create: `src/components/forum/LiveActivityTicker.tsx`, `src/components/forum/OrderForumTable.tsx`, `src/components/forum/DualEscrowBadge.tsx`

- [ ] **Step 1: Xây dựng Layout Diễn Đàn Mật Độ Cao & Thanh Ticker Sự Kiện Trực Tiếp**
  Thiết kế bảng màu xanh navy đậm kết hợp nền xám sáng học thuật, chữ sắc nét, thanh `LiveActivityTicker` chạy các sự kiện ký quỹ/bàn giao thực tế, cùng khối thống kê minh bạch thời gian thực ở cột bên.
- [ ] **Step 2: Xây dựng Bảng Niêm Yết Đơn Hàng theo Chuyên Mục & Trang Chi Tiết Đơn Công Khai**
  Hiển thị thẻ tiền tố màu (`[ĐÃ KÝ QUỸ 100%]`, `[ĐANG THỰC HIỆN]`, `[HOÀN TẤT 5.0★]`), đồng hồ đếm ngược hạn nộp, mức giá công khai, mức cọc CTV yêu cầu và hộp bảo mật ẩn nội dung đề chi tiết đối với khách vãng lai.
- [ ] **Step 3: Xây dựng Trang Tra Cứu Biên Lai Ký Quỹ (`/escrow-verify`), Bảng Xếp Hạng Chuyên Gia Ẩn Danh & Thư Viện Học Thuật**
  Hiển thị hồ sơ năng lực ẩn danh kèm huy hiệu bằng cấp đã xác thực, tỷ lệ đúng hạn, danh sách đánh giá gắn mã đơn thật và kho bài viết hướng dẫn mẫu từ `seed.ts`.
- [ ] **Step 4: Kiểm tra build giao diện công khai & kết xuất SSR**
  Run: `npm run build` -> Expected: Build thành công không lỗi TypeScript/Next.js.
- [ ] **Step 5: Commit giao diện sảnh diễn đàn công khai**
  `git commit -m "feat: build high-trust public forum UI, live escrow ticker, and receipt verifier"`

---

### Task 8: Cổng Khách Hàng, Cổng Chuyên Gia & Trung Tâm Chỉ Huy Admin

**Files:**
- Create: `src/app/(client)/client/...` (Form Tạo Đơn + Nộp Cọc QR Tự Động, Quản Lý Đơn, Phòng Làm Việc & Nghiệm Thu)
- Create: `src/app/(mentor)/mentor/...` (Nộp Hồ Sơ KYC Học Lực, Chợ Đơn Chuyên Ngành & Khóa Cọc Nhận Đơn, Nộp Tiến Độ Heartbeat & Ví Rút Tiền)
- Create: `src/app/(admin)/admin/...` (Hàng Đợi Duyệt Đơn + Nút **"Nhận Đơn Nội Bộ"**, Duyệt KYC, Bảng Cảnh Báo DLP, Trọng Tài Tranh Chấp, Sổ Cái 4 Ngăn & Gán Giao Dịch Lệch Mã)
- Test: `tests/e2e/full-escrow-flow.test.ts`

- [ ] **Step 1: Xây dựng Cổng Khách Hàng (Đăng đơn -> Màn hình chờ QR tự động cập nhật khi Webhook nổ -> Phòng chat & Nghiệm thu)**
- [ ] **Step 2: Xây dựng Cổng Chuyên Gia (Form KYC bằng cấp riêng tư -> Nhận đơn khóa cọc -> Check-in 50%/80% -> Nộp bài & Rút tiền)**
- [ ] **Step 3: Xây dựng Trung Tâm Chỉ Huy Admin (Duyệt bài, 1-click Nhận đơn nội bộ, Xử lý phạt cọc/tranh chấp, Sổ cái tài chính 4 ngăn)**
- [ ] **Step 4: Viết và chạy Integration Test toàn trình (`full-escrow-flow.test.ts`)**
  Mô phỏng trọn vẹn 2 luồng từ đầu đến cuối:
  - Luồng A: Khách tạo đơn -> Bắn Webhook thanh toán khớp mã -> Admin duyệt -> CTV xác minh khóa cọc nhận đơn -> Chat ẩn danh (test cả chặn SĐT) -> Nộp file `.docx` được tẩy metadata -> Khách nghiệm thu -> Quyết toán hoàn cọc + chia phí chính xác.
  - Luồng B: Khách tạo đơn -> Webhook thanh toán -> Admin bấm "Nhận đơn nội bộ" -> Bàn giao -> Khách nghiệm thu -> Ghi nhận 100% doanh thu nội bộ.
  Run: `npx vitest run` -> Expected: 100% test suites PASS.
- [ ] **Step 5: Commit hoàn thiện toàn bộ cổng người dùng và quản trị**
  `git commit -m "feat: complete client portal, mentor workspace, admin command center, and e2e tests"`
