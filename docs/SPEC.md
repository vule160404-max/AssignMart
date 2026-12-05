# ĐẶC TẢ HỆ THỐNG & NGHIỆP VỤ TOÀN DIỆN — UNIESCROW (v1.0)

> **Tên mã dự án (White-label Codename):** `UniEscrow` (Toàn bộ tên thương hiệu, slogan, tiền tố mã đơn `UE` được gom vào một file cấu hình duy nhất `src/config/brand.ts` để thay đổi trong 30 giây khi chốt tên chính thức).
> **Mô hình cốt lõi:** Diễn đàn Niêm yết Đơn Hỗ trợ Học thuật kết hợp Sàn Trung gian Ký quỹ Kép (Dual-Escrow) & Ẩn danh Tuyệt đối 2 Chiều (Double-Blind).

---

## 1. Tổng Quan Cơ Chế Kinh Doanh Đã Chốt

### 1.1. Quy tắc Định giá & Ký quỹ Kép (Dual-Sided Escrow)
Hệ thống bảo vệ tuyệt đối cả Khách hàng, Chuyên gia và Sàn thông qua cơ chế **khóa tiền hai đầu** trước khi bắt đầu công việc:

1. **Đầu Khách hàng (Client Order Escrow — 100% Giá trị đơn):**
   - Khách hàng tự đặt **Mức giá mong muốn công khai (`order_amount`)** kèm đề bài, chuyên ngành và hạn chót (`deadline`).
   - **Điều kiện tiên quyết để đăng đơn:** Khách phải thanh toán đủ `100% order_amount` cho Sàn giữ (qua mã QR tự động khớp lệnh hoặc trừ từ Số dư Ví khả dụng).
   - Sau khi hệ thống xác nhận đã thu đủ tiền (`client_escrow_status = LOCKED`) **và** Admin duyệt nội dung hợp lệ (không vi phạm quy chế, không lộ thông tin cá nhân trong tiêu đề/mô tả công khai), đơn chính thức xuất hiện trên Sảnh Diễn Đàn với nhãn bảo chứng **`[ĐÃ KÝ QUỸ 100%]`**.
   - **Cơ chế hoàn trả minh bạch cho Khách:**
     - Nếu Admin **Từ chối duyệt đăng** (ví dụ: nội dung không phù hợp hoặc mức giá quá bất hợp lý so với khối lượng): `100% order_amount` tự động mở khóa ngay lập tức về **Ví khả dụng của Khách** để Khách điều chỉnh giá/nội dung đăng lại hoặc rút về ngân hàng.
     - Nếu đơn chưa có Chuyên gia nào nhận và Khách chủ động bấm **Hủy đơn** (hoặc hết hạn chờ nhận đơn): Hoàn `100% order_amount` về Ví khả dụng của Khách.
     - Trong thời gian chờ mà chưa ai nhận do giá thấp, Khách có tính năng **"Tăng Ngân Sách Đơn (Top-up Budget)"**: chỉ cần nộp thêm phần chênh lệch để đẩy đơn lên đầu diễn đàn.

2. **Đầu Chuyên gia (Mentor Security Bond — Cọc Trách Nhiệm Nhận Đơn):**
   - Chỉ tài khoản đã được Admin **Xác minh Học lực (`VERIFIED`)** mới được phép bấm **"Nhận đơn"**.
   - Khi bấm nhận đơn, Chuyên gia bắt buộc phải khóa một khoản **Tiền Cọc Trách Nhiệm (`mentor_bond_amount`)** từ Ví cá nhân sang ngăn Ký quỹ Bảo đảm Đơn.
   - **Tỷ lệ cọc mặc định (Admin tùy chỉnh được trên Dashboard):**
     - `Bậc 1 - Tập sự`: Cọc `20%` giá trị đơn (tối thiểu `50.000đ`).
     - `Bậc 2 - Chính thức`: Cọc `15%` giá trị đơn.
     - `Bậc 3 - Ưu tú`: Cọc `10%` giá trị đơn.
     - `Ban Chuyên Môn Nội Bộ (Admin tự nhận đơn)`: Cọc `0đ` (miễn cọc).

3. **Phí Trung Gian của Sàn (`platform_fee_rate`):**
   - Sàn thu phần trăm hoa hồng tính trên `order_amount` khi đơn hoàn tất:
     - Mặc định: `20%` (Bậc 1 & 2), ưu đãi `15%` (Bậc 3), và `0%` nếu Admin tự thực hiện nội bộ.
   - Công thức quyết toán khi đơn **Hoàn tất thành công**:
     - Chuyên gia nhận về Ví khả dụng:
       $$\text{Tổng nhận} = \text{mentor\_bond\_amount (Hoàn cọc 100\%)} + \left[\text{order\_amount} \times (1 - \text{platform\_fee\_rate})\right]$$
     - Sàn ghi nhận doanh thu ròng:
       $$\text{Doanh thu phí sàn} = \text{order\_amount} \times \text{platform\_fee\_rate}$$

4. **Chế tài Xử lý Vi phạm / Bùng đơn sát Deadline (`Bond Slash Rules`):**
   - Khi Chuyên gia bùng đơn sát hạn, bỏ lỡ mốc kiểm tra tiến độ (`Heartbeat`) không lý do và bị thu hồi đơn, nộp bài sai lệch nghiêm trọng/đạo văn không khắc phục, hoặc cố tình tuồn thông tin liên hệ để giao dịch ngoài:
     - **Tịch thu `100% mentor_bond_amount`**.
     - **Phân bổ khoản tiền phạt (Admin cấu hình tỷ lệ, mặc định 50/50):**
       - `50%` chuyển vào Ví Khách hàng dưới dạng **Tiền Đền Bù Trễ Hạn** (hoặc cộng làm **Thưởng Khẩn Cấp** cho Chuyên gia dự phòng/Admin nhảy vào giải cứu đơn sát giờ).
       - `50%` chuyển vào **Quỹ Bảo Hiểm & Phí Vận Hành Sàn**.
     - `100% order_amount` gốc của Khách vẫn an toàn tuyệt đối (dùng để trả cho người giải cứu đơn hoặc hoàn trả đủ 100% nếu Khách chọn hủy đơn).
     - Hệ thống tự động trừ điểm uy tín, giáng bậc hoặc khóa vĩnh viễn hồ sơ học lực (blacklist CCCD/Bằng cấp).

---

## 2. Máy Trạng Thái Đơn Hàng (Order State Machine)

```
DRAFT_UNPAID (Vừa tạo nháp, chờ Khách thanh toán QR)
   │
   ├──► [Webhook nhận đủ tiền cọc] ──► FUNDED_PENDING_APPROVAL (Đã thu tiền, chờ Admin duyệt bài)
   │                                       │
   │                                       ├──► [Admin Từ chối] ──► REJECTED_REFUNDED (Hoàn 100% về Ví Khách)
   │                                       └──► [Admin Duyệt đăng] ──► PUBLISHED_OPEN (Đang mở trên Sảnh Diễn Đàn)
   │
PUBLISHED_OPEN
   ├──► [Khách Hủy trước khi có người nhận] ──► CANCELLED_REFUNDED (Hoàn 100% về Ví Khách)
   ├──► [Chuyên gia khóa Cọc trách nhiệm & Nhận đơn] ──► IN_PROGRESS (Mở Phòng Chat Ẩn Danh)
   └──► [Admin bấm "Nhận đơn nội bộ"] ──► IN_PROGRESS (Gán vào hồ sơ Ban Chuyên Môn)
   │
IN_PROGRESS
   ├──► [Báo cáo tiến độ 50% / 80%] ──► IN_PROGRESS (Cập nhật nhãn tiến độ xanh)
   ├──► [Quá hạn Check-in / Bùng đơn] ──► DISPUTED_OR_REASSIGNING (Cắt cọc CTV cũ -> Cứu đơn / Hoàn tiền)
   └──► [Chuyên gia nộp bài] ──► SUBMITTED_QA_PENDING (Chờ kiểm duyệt định dạng & tạo bản Preview)
   │
SUBMITTED_QA_PENDING
   └──► [Hệ thống tẩy Metadata + Tạo Preview đóng dấu (hoặc Admin duyệt)] ──► DELIVERED_AWAITING_CLIENT
   │
DELIVERED_AWAITING_CLIENT
   ├──► [Khách yêu cầu chỉnh sửa hợp lệ] ──► REVISION_REQUESTED ──► IN_PROGRESS
   ├──► [Khách khiếu nại chất lượng] ──► DISPUTED (Đóng băng cả 2 khoản cọc chờ Admin phân xử)
   └──► [Khách bấm Nghiệm thu HOẶC quá 72h không phản hồi] ──► COMPLETED_WARRANTY_HOLD (Giữ 24-48h bảo hành)
                                                                   │
                                                                   └──► SETTLED (Hoàn cọc CTV + Trả thù lao + Thu phí sàn)
```

---

## 3. Phòng Chat Ẩn Danh & Bộ Lọc Chặn Tự Động Đa Tầng (DLP Engine)

### 3.1. Kiến trúc Ẩn danh 2 Chiều ở Tầng Server
- Database lưu `client_user_id` và `mentor_user_id`, nhưng **API trả dữ liệu xuống trình duyệt tuyệt đối không bao giờ gửi `user_id` thật, email, SĐT hay tên thật** cho phía đối diện.
- Mỗi đơn hàng sinh cặp bí danh cố định trong phạm vi đơn đó:
  - Phía Khách nhìn thấy: `Chuyên gia #M-024 • ThS. Tài chính (4.95★ | 42 đơn hoàn tất)`.
  - Phía Chuyên gia nhìn thấy: `Khách hàng #K-7391 • Đã ký quỹ 100%`.
- Khi Admin sử dụng tính năng **"Nhận đơn nội bộ"**, Admin nhắn tin trực tiếp từ giao diện Quản trị dưới danh nghĩa hồ sơ chuyên gia nội bộ (VD: `Chuyên gia #M-001 • Ban Chuyên Môn`).

### 3.2. Bộ Lọc Chặn Thông Tin Liên Hệ 4 Lớp (Anti-Bypass DLP)
Mọi tin nhắn văn bản và tệp đính kèm đều đi qua pipeline kiểm duyệt trên Server trước khi lưu vào CSDL và phát qua WebSocket:

| Lớp bảo vệ | Cơ chế xử lý kỹ thuật | Hành động khi phát hiện |
| :--- | :--- | :--- |
| **Lớp 1: Chuẩn hóa chuỗi lách luật (`TextNormalizer`)** | Xóa ký tự ẩn (zero-width), gộp khoảng trắng/dấu chấm/dấu gạch nối rời rạc (`0.9.8.1...`, `0 9 8...`), dịch từ chỉ số tiếng Việt/lóng sang chữ số (`không chín tám` → `098`, `o9` → `09`). | Đưa chuỗi đã chuẩn hóa sang Lớp 2 để quét. |
| **Lớp 2: Nhận diện Mẫu Liên Hệ (`ContactPatternScanner`)** | Quét SĐT di động/cố định (`8–12` số liên tiếp ngoại trừ mã đơn hợp lệ), Email (`@`, `gmail`, `outlook`, `yahoo`), Link/Domain (`.com`, `.vn`, `.net`, `t.me`, `zalo.me`, `fb.com`), Từ khóa điều hướng (`zalo`, `zl`, `telegram`, `tele`, `viber`, `whatsapp`, `stk`, `chuyển khoản ngoài`, `kết bạn`, `inbox riêng`). | **Chặn cứng (Hard Block):** Tin nhắn không gửi đi, trả lỗi cảnh báo tức thì cho người gửi + Ghi log gốc vào `dlp_incidents` báo đỏ cho Admin. |
| **Lớp 3: Quét Mã QR trong Ảnh (`ImageQrDetector`)** | Đọc pixel ảnh `.png/.jpg/.webp` tải lên bằng thư viện giải mã QR/Barcode phía server (`sharp` + `jsqr`). | Nếu ảnh chứa mã QR (QR Zalo, QR Ngân hàng cá nhân, QR link ngoài) → **Từ chối tải ảnh** + Ghi nhận vi phạm DLP. |
| **Lớp 4: Tẩy Metadata Tài liệu (`DocumentSanitizer`)** | Giải nén cấu trúc OOXML của `.docx`, `.xlsx`, `.pptx` để xóa trắng `dc:creator`, `cp:lastModifiedBy`, `Company` trong `docProps/core.xml` & `app.xml`; dùng `pdf-lib` xóa `Author`, `Creator`, `Producer` của `.pdf`. Đổi tên file thành `UE-ORD-XXXX_File_01.ext`. | Xử lý tự động ngầm 100% cho mọi file đề bài và file bàn giao. |

### 3.3. Cơ chế Đếm Lỗi Tự Động (Strike Policy)
- **Vi phạm lần 1–2:** Chặn tin nhắn + Hiển thị hộp thoại nhắc nhở quy định bảo hiểm giao dịch qua sàn.
- **Vi phạm lần 3 trong 24h:** Tạm khóa quyền gửi tin nhắn trong 15 phút + Đẩy thông báo ưu tiên cao lên Dashboard của Admin để kiểm tra xem có hành vi cố tình rủ rê giao dịch ngoài hay không.

---

## 4. Kiến Trúc Tích Hợp Cổng Thanh Toán Tự Động (Pluggable Payment Webhook)

Để sẵn sàng gắn repo thanh toán riêng của anh vào mà không phải sửa lại cấu trúc Ví hay Đơn hàng, hệ thống tách riêng tầng **Payment Adapter**:

### 4.1. Định dạng Mã Thanh Toán Chuẩn (`Payment Reference Code`)
- Mỗi yêu cầu thu tiền (Khách đóng cọc đăng đơn, Khách tăng giá đơn, hoặc Chuyên gia nạp Ví để cọc nhận đơn) sinh ra một bản ghi `payment_intents` với mã ngắn duy nhất không dấu, dễ nhận diện trong nội dung chuyển khoản ngân hàng:
  - Cọc trực tiếp cho đơn: `UEORD839201`
  - Nạp vào Ví tài khoản: `UEWAL551029`

### 4.2. Chuẩn Giao Tiếp Webhook Nội Bộ (`POST /api/webhooks/payment`)
Hệ thống định nghĩa sẵn interface `PaymentWebhookAdapter`:
```typescript
export interface NormalizedPaymentSignal {
  externalTransactionId: string; // Mã giao dịch ngân hàng (chống cộng tiền 2 lần)
  amount: number;                // Số tiền thực nhận (VNĐ)
  rawDescription: string;        // Nội dung chuyển khoản gốc từ ngân hàng
  extractedCode: string | null;  // Mã UEORD... hoặc UEWAL... bóc tách được
  paidAt: Date;
  bankCode?: string;
  rawPayload: unknown;           // Lưu nguyên bản JSON từ repo thanh toán để đối soát
}
```

### 4.3. Quy trình Tự Động Xử Lý Khi Có Tín Hiệu Bắn Về
1. **Xác thực nguồn gọi:** Kiểm tra `HMAC-SHA256` hoặc `X-Webhook-Secret` từ repo thanh toán.
2. **Chống trùng lặp (Idempotency):** Kiểm tra `externalTransactionId` trong bảng `payment_transactions`. Nếu đã xử lý trước đó -> trả `200 OK` bỏ qua ngay, tuyệt đối không cộng tiền hai lần.
3. **Khớp Mã Đơn & Xử lý Sai lệch Số tiền (Atomic Ledger Transaction):**
   - **Trường hợp 1 — Khớp đúng mã `UEORD...` và `amount == order_amount`:**
     - Cộng tiền vào sổ cái -> Khóa thẳng vào `Order Escrow` -> Chuyển trạng thái đơn sang `FUNDED_PENDING_APPROVAL` (hoặc `PUBLISHED_OPEN` nếu đã duyệt trước) -> Phát sự kiện Realtime cập nhật giao diện Khách từ *"Đang chờ thanh toán..."* sang *"Thanh toán thành công!"* ngay tức khắc.
   - **Trường hợp 2 — Khách chuyển DƯ (`amount > order_amount`):**
     - Khóa đủ `order_amount` cho đơn -> Phần tiền thừa cộng tự động vào **Ví khả dụng (`wallet_available`)** của Khách kèm thông báo rõ ràng.
   - **Trường hợp 3 — Khách chuyển THIẾU (`amount < order_amount`):**
     - Cộng toàn bộ số tiền vừa nhận vào Ví của Khách -> Giữ đơn ở trạng thái chờ nạp bù và hiển thị số tiền còn thiếu (`remaining = order_amount - wallet_available`), cho phép quét QR nạp nốt phần thiếu hoặc bấm gộp số dư Ví.
   - **Trường hợp 4 — Chuyển sai/quên ghi mã nội dung (`extractedCode == null`):**
     - Lưu vào hàng đợi **`Unmatched Transactions`** trên Admin Dashboard để Admin bấm nút "Gán thủ công vào đơn" chỉ bằng 1 cú click.

---

## 5. Thiết Kế Hệ Thống Tín Hiệu "Uy Tín Lâu Đời" (Trust Architecture)

1. **Thanh Trạng Thái Sàn Thời Gian Thực (Live Escrow Activity Ticker):**
   - Chạy trực tiếp từ bảng sự kiện thật của hệ thống (đã ẩn danh):
     - `[Vừa xong] Đơn #UE-2612-084 (Xử lý dữ liệu Stata - Kinh tế lượng) đã khóa cọc 100% (850.000đ)`
     - `[12 phút trước] Chuyên gia #M-018 hoàn tất bàn giao đúng hạn đơn #UE-2612-071 — Đánh giá 5.0★`
     - `[45 phút trước] Hồ sơ #M-053 đã được Ban Quản Trị xác thực Bằng Thạc sĩ Công nghệ Thông tin`
2. ** Bảng Niêm Yết Đơn Kiểu Diễn Đàn Mật Độ Cao (Forum Board View):**
   - Chia theo Chuyên mục Học thuật lớn (Kinh tế - Quản trị, Tài chính - Kế toán, CNTT - Khoa học Dữ liệu, Kỹ thuật - Tự động hóa, Ngôn ngữ - Dịch thuật học thuật, Thống kê SPSS/R/Stata/EViews, Hướng dẫn Đề cương & Luận văn).
   - Mỗi dòng đơn hiển thị đầy đủ các con số tạo niềm tin: `Mã đơn`, `Trạng thái cọc [ĐÃ GIỮ TIỀN 100%]`, `Cấp học`, `Đồng hồ đếm ngược Deadline`, `Giá niêm yết công khai`, `Mức cọc trách nhiệm CTV yêu cầu`, `Lượt xem`.
3. **Thẻ Chứng Thực Bảo Hiểm Kép trên Từng Đơn:**
   - Hiển thị trực quan 2 ổ khóa xanh:
     - 🔒 **Quỹ Khách Hàng:** Đã nộp đủ 100% tại Sàn.
     - 🛡️ **Quỹ Bảo Đảm Chuyên Gia:** Đã khóa cọc trách nhiệm chống trễ hạn.
4. **Tra Cứu Chứng Từ Ký Quỹ Công Khai (`/escrow-verify`):**
   - Bất kỳ ai có Mã Biên Lai đều kiểm tra được trạng thái phong tỏa tiền thật theo thời gian thực.
5. **Thư Viện Tài Liệu Mẫu & Quy Chế Trọng Tài:**
   - Khu vực bài viết chuyên môn cố định giúp sàn dày dặn nội dung học thuật ngay từ ngày đầu ra mắt và thu hút tìm kiếm tự nhiên từ sinh viên/học viên cao học.

---

## 6. Thiết Kế Cơ Sở Dữ Liệu Cốt Lõi (PostgreSQL Schema)

### 6.1. Nhóm Tài khoản & Hồ sơ Học lực
- `users`: `id`, `email`, `password_hash`, `role` (`CLIENT`, `MENTOR`, `ADMIN`), `status` (`ACTIVE`, `SUSPENDED`, `BANNED`), `public_code` (`K-xxxx` / `M-xxxx`), `created_at`.
- `mentor_profiles`: `user_id`, `verification_status` (`PENDING`, `VERIFIED`, `REJECTED`), `tier` (`TIER_1_NOVICE`, `TIER_2_VERIFIED`, `TIER_3_ELITE`, `IN_HOUSE_ADMIN`), `degree_level`, `verified_badge_label`, `specialties` (`text[]`), `completed_orders_count`, `on_time_rate`, `avg_rating`, `reputation_score`, `custom_fee_rate`, `custom_bond_rate`, `is_in_house` (`boolean`).
- `mentor_kyc_documents` *(Private — Admin only)*: `id`, `mentor_id`, `doc_type` (`ID_CARD`, `DEGREE`, `TRANSCRIPT`, `SAMPLE_WORK`), `private_storage_key`, `id_number_hash` (dùng chặn đăng ký lại nếu bị ban), `reviewed_by`, `reviewed_at`.

### 6.2. Nhóm Ví & Sổ Cái Kế Toán Kép (Double-Entry Wallet & Escrow Ledger)
- `wallets`: `user_id`, `available_balance` (số dư rút/dùng được), `locked_client_escrow` (tiền khách đang cọc cho đơn), `locked_mentor_bond` (tiền CTV đang cọc nhận đơn), `pending_clearance` (tiền thù lao đang trong giờ bảo hành), `updated_at`.
- `ledger_entries` *(Append-only — Bất biến)*: `id`, `wallet_id`, `order_id`, `entry_type` (`DEPOSIT_WEBHOOK`, `LOCK_ORDER_ESCROW`, `REFUND_ORDER_ESCROW`, `LOCK_MENTOR_BOND`, `RELEASE_MENTOR_BOND`, `SLASH_MENTOR_BOND`, `PAYOUT_EARNING`, `PLATFORM_FEE`, `COMPENSATION_CREDIT`, `WITHDRAWAL`), `amount` (`bigint` — lưu đơn vị VNĐ nguyên), `balance_after`, `reference_code`, `note`, `created_at`.
- `payment_intents`: `id`, `user_id`, `order_id` (nullable), `payment_code` (`unique`), `purpose` (`FUND_ORDER`, `BOOST_ORDER`, `TOPUP_WALLET`), `expected_amount`, `received_amount`, `status` (`PENDING`, `COMPLETED`, `PARTIAL`, `EXPIRED`), `expires_at`.
- `payment_transactions`: `id`, `external_tx_id` (`unique`), `payment_intent_id` (nullable), `amount`, `raw_description`, `extracted_code`, `match_status` (`MATCHED`, `OVERPAID`, `UNDERPAID`, `UNMATCHED`), `raw_payload` (`jsonb`), `processed_at`.
- `withdrawal_requests`: `id`, `user_id`, `amount`, `bank_name`, `bank_account_no_encrypted`, `bank_account_holder`, `status` (`PENDING`, `APPROVED_PAID`, `REJECTED`), `processed_by`, `processed_at`.

### 6.3. Nhóm Diễn Đàn Đơn Hàng, Tiến Độ & Bàn Giao
- `categories`: `id`, `slug`, `name`, `description`, `sort_order`, `icon`.
- `orders`:
  - `id`, `order_code` (`UE-YYMMDD-XXXX`), `client_id`, `mentor_id` (nullable), `fulfilled_in_house` (`boolean`).
  - `category_id`, `academic_level` (`UNDERGRAD`, `MASTER`, `DOCTORAL`, `OTHER`), `title`, `public_summary` (hiển thị công khai), `private_instructions` (chỉ mở cho CTV xác minh / người nhận đơn).
  - `order_amount`, `platform_fee_rate`, `mentor_bond_amount`, `deadline_at`.
  - `status` (theo máy trạng thái Mục 2), `approval_note`.
  - `heartbeat_50_due_at`, `heartbeat_50_done_at`, `heartbeat_80_due_at`, `heartbeat_80_done_at`.
  - `delivered_at`, `accepted_at`, `warranty_ends_at`, `settled_at`, `created_at`.
- `order_files`: `id`, `order_id`, `uploaded_by_role` (`CLIENT`, `MENTOR`, `ADMIN`), `file_stage` (`PROMPT_ATTACHMENT`, `HEARTBEAT_PROOF`, `FINAL_DELIVERABLE`, `WATERMARKED_PREVIEW`), `sanitized_filename`, `storage_key`, `mime_type`, `byte_size`, `metadata_stripped` (`boolean`), `is_unlocked_for_client` (`boolean`).
- `order_reviews`: `id`, `order_id` (`unique`), `reviewer_id`, `mentor_id`, `stars` (`1..5`), `quality_score`, `timeliness_score`, `public_comment`, `created_at`.
- `disputes`: `id`, `order_id`, `opened_by`, `reason`, `status` (`OPEN`, `RESOLVED_REFUND_CLIENT`, `RESOLVED_PAY_MENTOR`, `RESOLVED_SPLIT`), `resolution_note`, `client_refund_amount`, `mentor_payout_amount`, `bond_slashed` (`boolean`), `resolved_by`, `resolved_at`.

### 6.4. Nhóm Phòng Chat Ẩn Danh & Kiểm Soát DLP
- `chat_rooms`: `id`, `order_id` (`unique`), `client_alias`, `mentor_alias`, `is_locked` (`boolean`).
- `chat_messages`: `id`, `room_id`, `sender_id`, `sender_role` (`CLIENT`, `MENTOR`, `ADMIN_SYSTEM`), `content`, `attachment_file_id` (nullable), `created_at`.
- `dlp_incidents`: `id`, `room_id`, `order_id`, `offender_user_id`, `raw_blocked_content`, `matched_rule` (`PHONE`, `EMAIL`, `SOCIAL_HANDLE`, `EXTERNAL_LINK`, `QR_IMAGE`), `strike_number`, `reviewed_by_admin` (`boolean`), `created_at`.
- `public_activity_events`: `id`, `event_type` (`ORDER_FUNDED`, `ORDER_PUBLISHED`, `ORDER_COMPLETED`, `MENTOR_VERIFIED`, `BOND_LOCKED`), `masked_message`, `order_code` (nullable), `created_at`.

---

## 7. Gợi Ý Tên Thương Hiệu (Thay Thế Được Ngay Trong 1 Dòng Cấu Hình)

Trong thời gian chưa chốt tên cuối cùng, hệ thống dùng tên mặc định **`UniEscrow`**. Dưới đây là 4 phương án tên mang sắc thái uy tín, lâu đời để lựa chọn sau:

1. **Tín Nghĩa Học Thuật (`TinNghiaEdu` — Mã đơn `TN-...`):** Gợi cảm giác diễn đàn trung gian trọng chữ Tín lâu năm tại Việt Nam.
2. **Viện Giao Dịch Học Thuật (`AcadEx` — Mã đơn `AX-...`):** Ngắn gọn, mang âm hưởng sàn giao dịch chuyên nghiệp.
3. **Cổng Bảo Chứng Tri Thức (`UniTrust` — Mã đơn `UT-...`):** Nhấn mạnh trực diện vào sự an toàn tiền cọc và chất lượng đã kiểm chứng.
4. **Diễn Đàn Học Thuật Trung Gian (`HocThuat247` — Mã đơn `HT-...`):** Dễ nhớ, thân thiện SEO tiếng Việt.
