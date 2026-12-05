# Cẩm Nang Cài Đặt Trọn Bộ Cho Tên Miền Chính Thức `assignmart.forum`

Tài liệu này được thiết kế riêng, **chính xác từng ô điền** cho tên miền chính thức **`https://assignmart.forum`**. Bạn chỉ cần làm lần lượt từ Bước 1 đến Bước 6 (tổng khoảng 20 phút, toàn bộ các dịch vụ đi kèm đều dùng gói **Miễn phí 100%**).

---

## Bước 1 — Trỏ tên miền `assignmart.forum` vào Vercel (3 phút)

1. Mở trang quản trị dự án trên **Vercel → chọn Project → Settings → Domains**.
2. Gõ **`assignmart.forum`** vào ô tên miền → bấm **Add**.
   - Nếu Vercel hỏi cách cấu hình `www`, chọn **Redirect `www.assignmart.forum` to `assignmart.forum` (Recommended)** rồi bấm **Add**.
3. Mở trang quản lý DNS của nơi bạn vừa mua tên miền `assignmart.forum` (Namecheap, Porkbun, Spaceship, GoDaddy, Tenten...), xóa các bản ghi `A` / `CNAME` mặc định (Parking page) và thêm đúng **2 bản ghi chuẩn của Vercel**:

| Loại (Type) | Tên (Host / Name) | Giá trị (Value / Target) | TTL |
|---|---|---|---|
| **A** | `@` | `76.76.21.21` | Automatic / 300 |
| **CNAME** | `www` | `cname.vercel-dns.com` *(hoặc giá trị `xxx.vercel-dns-017.com` hiện trên màn hình Vercel của bạn)* | Automatic / 300 |

4. Chờ 1–3 phút cho tới khi bên Vercel hiện 2 dấu tích xanh **`Valid Configuration`** (SSL `https://assignmart.forum` đã được cấp tự động).

---

## Bước 2 — Gắn Database PostgreSQL Lưu Vĩnh Viễn Trên Vercel (2 phút)

Mặc định web đã chạy được ngay nhờ bộ nhớ `/tmp`, nhưng để **ví tiền, đơn hàng, đơn rút tiền và tài khoản khách thật lưu vĩnh viễn không bao giờ mất**, bạn gắn thêm Database miễn phí ngay trong Vercel:

1. Trong dự án trên **Vercel → bấm tab `Storage` (trên thanh menu trên cùng) → bấm `Create Database`**.
2. Chọn **Neon (Serverless Postgres)** → chọn gói **Free ($0/tháng)** → bấm **Continue / Create**.
3. Bấm **Connect to Project** → tích chọn cả `Production`, `Preview`, `Development` → bấm **Connect**.
   *(Vercel sẽ tự động chèn biến `DATABASE_URL="postgresql://..."` vào dự án, và kịch bản `scripts/vercel-build.mjs` sẽ tự tạo đầy đủ bảng dữ liệu ở lần deploy kế tiếp!)*

---

## Bước 3 — Điền Bảng Biến Môi Trường Chuẩn Trên Vercel (`Settings → Environment Variables`)

Vào **Vercel → Project → Settings → Environment Variables**, thêm lần lượt các biến sau (áp dụng cho cả Production & Preview):

| Tên biến (`Key`) | Giá trị điền (`Value`) | Giải thích ngắn gọn |
|---|---|---|
| `APP_BASE_URL` | `https://assignmart.forum` | Khóa cứng tên miền chính thức cho Google Login, Email & Webhook |
| `ALLOW_PAYMENT_SIMULATOR` | `false` | **Bắt buộc `false`** để tắt chế độ nạp tiền thử nghiệm khi chạy thật |
| `SESSION_SECRET` | *(tự gõ 1 chuỗi bất kỳ dài > 32 ký tự, ví dụ `AM_Sess_2026_x9K8pL2mQ7vR4nT6wY1zB5`)* | Khóa mã hóa phiên đăng nhập |
| `WITHDRAWAL_HMAC_SECRET` | *(tự gõ 1 chuỗi bí mật riêng dài > 32 ký tự, ví dụ `AM_WdHmac_2026_p3N9vK5mR8xL2qW7tZ4`)* | Khóa chống sửa trộm đơn rút tiền trong DB |
| `PAY_PERSONAL_WEBHOOK_SECRET` | *(tự đặt 1 mật khẩu bí mật dùng chung với Google Apps Script, ví dụ `AM_PaySec_2026_h7J4kL9mN2pQ8rS5`)* | Chữ ký xác thực tiền về từ Google Apps Script |
| `GOOGLE_CLIENT_ID` | *(lấy ở Bước 4 bên dưới)* | Mã Client ID của Google Login |
| `GOOGLE_CLIENT_SECRET` | *(lấy ở Bước 4 bên dưới)* | Mã Client Secret của Google Login |

> Sau khi điền xong Bước 3 & Bước 4, vào tab **Deployments** trên Vercel → bấm dấu `•••` ở bản mới nhất → chọn **Redeploy** để áp dụng toàn bộ biến mới và khởi tạo bảng PostgreSQL!

---

## Bước 4 — Cài Google Cloud OAuth Cho `assignmart.forum` (Đang mở sẵn trên trình duyệt của bạn)

Trên trang [Google Cloud Console](https://console.cloud.google.com/) bạn đang mở:

1. **Tạo / Chọn Project:** Chọn project của bạn (hoặc tạo project mới tên `AssignMart`).
2. **Cấu hình màn hình đồng ý (`APIs & Services → OAuth consent screen` / `Google Auth Platform → Branding & Audience`):**
   - **App name:** `AssignMart`
   - **User support email:** Gmail của bạn
   - **App domain → Application home page:** `https://assignmart.forum`
   - **Application privacy policy link:** `https://assignmart.forum/dieu-khoan`
   - **Application terms of service link:** `https://assignmart.forum/dieu-khoan`
   - **Authorized domains:** bấm **+ Add domain** → gõ **`assignmart.forum`**
   - **Audience / Publishing status:** Chọn **External** và bấm **Publish App** (chuyển từ *Testing* sang *In production* để mọi khách hàng dùng Gmail bất kỳ đều đăng nhập được ngay mà không cần xin duyệt phức tạp vì web chỉ xin quyền cơ bản `email` & `profile`).
3. **Tạo khóa đăng nhập (`APIs & Services → Credentials → + CREATE CREDENTIALS → OAuth client ID`):**
   - **Application type:** `Web application`
   - **Name:** `AssignMart Production`
   - **Authorized JavaScript origins** *(bấm + Add URI)*:
     - `https://assignmart.forum`
     - `http://localhost:3000` *(thêm dòng này nếu bạn vẫn muốn test ở máy cá nhân)*
   - **Authorized redirect URIs** *(bấm + Add URI — **quan trọng nhất, phải gõ chính xác từng chữ**)*:
     - `https://assignmart.forum/api/auth/google/callback`
     - `http://localhost:3000/api/auth/google/callback`
   - Bấm **Create** → copy **Client ID** và **Client Secret** dán ngược lại vào `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trên Vercel (ở Bước 3) rồi bấm **Redeploy** trên Vercel!

---

## Bước 5 — Tạo Bot Telegram Dùng Chung Cho Cả Báo Đơn Khách Hàng & Kênh QR Rút Tiền (4 phút)

**Chỉ cần 1 con Bot Telegram duy nhất** là làm trọn gói cả 2 việc:
- **Việc A (Tự động cho Khách đặt bài & Người nhận bài):** Ngay sau khi người dùng đăng ký xong vào trang, một cửa sổ Modal tự hiện ra mời bấm **1 nút mở Telegram & nhấn Start**. Từ lúc đó, mỗi khi đơn được duyệt đăng, có người nhận, nộp bài xem trước, yêu cầu chỉnh sửa hoặc nghiệm thu giải ngân, Bot tự bắn tin nhắn kèm nút bấm cho họ **song song với Email**.
- **Việc B (Cho riêng Admin):** Gửi đơn rút tiền kèm **ảnh Mã QR VietQR hoàn tiền** vào Kênh riêng tư của Admin.

### Các bước cài:
1. Mở Telegram tìm **`@BotFather`** (tích xanh) → nhắn `/newbot` → đặt tên `AssignMart Bot` và username đuôi `bot` (ví dụ `assignmart_notify_bot`) → copy mã **Bot Token** (`123456:ABC...`).
2. Tạo 1 **Kênh riêng tư (Private Channel)** trên Telegram tên `AssignMart - Đơn Rút Tiền` → vào **Cài đặt Kênh → Quản trị viên (Administrators)** → thêm con Bot vừa tạo làm Admin với quyền **Đăng tin nhắn (Post Messages)**.
3. Nhắn chữ `test` vào kênh đó → **Chuyển tiếp (Forward)** tin nhắn đó sang **`@userinfobot`** hoặc **`@JsonDumpBot`** → copy dãy số âm bắt đầu bằng **`-100...`** (đó là **Channel ID**).
4. Đăng nhập tài khoản Google **`vule160404@gmail.com`** tại **`https://assignmart.forum/login`** để vào thẳng **`https://assignmart.forum/admin`** → mở tab **`Kết nối & Thông báo`**:
   - Dán **Telegram Bot Token** và **Telegram Channel ID (`-100...`)**.
   - Chọn **Ngân hàng nhận tiền giữ hộ của sàn** (42 ngân hàng NAPAS), nhập **Số tài khoản**, **Tên chủ tài khoản IN HOA KHÔNG DẤU**, và nhập đúng chuỗi **`PAY_PERSONAL_WEBHOOK_SECRET`** bạn đã đặt ở Bước 3 *(máy chủ lưu kín một chiều, không hiển thị lại khóa bí mật trên trình duyệt)*.
   - Bấm **Lưu cấu hình kết nối** → bấm **2 nút kiểm tra**:
     1. **"Kích hoạt Bot khách hàng"** *(tự động gắn Webhook HTTPS để khi khách/người làm bấm Start trên Telegram là liên kết ngay lập tức)*.
     2. **"Gửi thử QR Rút tiền"** *(Kênh riêng tư của Admin nổ ngay ảnh QR VietQR là xong 100%)*.

---

## Bước 6 — Cài Google Apps Script Tự Động Đọc Tiền Về & Gửi Email (5 phút — Không cần Cloudflare)

1. Ngay tại trang **`https://assignmart.forum/admin`** → tab **`Kết nối & Thông báo`**, bấm nút **"Sao chép mã Google Apps Script (Đã điền sẵn cấu hình)"**.
   *(Mã copy ra đã tự động điền sẵn `ASSIGNMART_BASE_URL = "https://assignmart.forum"`, số tài khoản ngân hàng và khóa bí mật HMAC của bạn!)*
2. Mở [https://script.google.com](https://script.google.com) bằng chính tài khoản Gmail nhận email thông báo biến động số dư ngân hàng của bạn → bấm **Dự án mới (New Project)** → đặt tên `AssignMart Bridge`.
3. Xóa trắng `Code.gs` → dán mã vừa sao chép vào → bấm **Lưu (`Ctrl + S`)**.
4. Trên thanh công cụ phía trên:
   - Chọn hàm **`installOneMinuteTrigger`** → bấm **Chạy (Run)** → bấm **Review permissions → chọn Gmail → Advanced → Go to AssignMart Bridge (unsafe) → Allow** *(tự tạo nhãn `AssignMart-Processed` và hẹn giờ quét email ngân hàng mỗi 1 phút)*.
   - Chọn hàm **`testConnectionToAssignMart`** → bấm **Chạy (Run)** → xem khung Nhật ký thực thi báo `Kết nối thành công tới https://assignmart.forum/api/webhooks/payment` là chữ ký HMAC đã thông suốt 100%!
5. Bấm nút **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**:
   - Chọn biểu tượng bánh răng → **Ứng dụng web (Web app)**.
   - **Thực thi dưới tên (Execute as):** `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)` *(đã được bảo vệ bằng khóa `WEBHOOK_SECRET`)*
   - Bấm **Triển khai (Deploy)** → copy đường link kết thúc bằng **`/exec`**.
6. Quay lại **`https://assignmart.forum/admin`** → tab **`Kết nối & Thông báo`** → dán link `/exec` đó vào ô **Google Apps Script Web App URL** → bấm **Lưu cấu hình kết nối**.

### Bật thông báo từ ngân hàng của bạn vào cầu nối này:
- **Nếu dùng Cake, ACB, Timo, VCB, TPBank, VPBank, BIDV, Sacombank...:** Chỉ cần bật **Thông báo biến động số dư qua Email** trong app ngân hàng về đúng Gmail vừa cài Apps Script là xong!
- **Nếu dùng MB Bank / Techcombank trên điện thoại muốn tiền nhảy tức thì `< 1 giây`:** Tạo 1 Tự động hóa trong **Phím tắt (Shortcuts)** trên iPhone hoặc app **Notification Forwarder** trên Android: khi nhận thông báo từ app ngân hàng thì gửi `POST` JSON tới link `/exec` vừa tạo:
  ```json
  {
    "action": "bank_push",
    "secret": "CHUOI_PAY_PERSONAL_WEBHOOK_SECRET_CUA_BAN",
    "sender": "MBBank",
    "text": "<Nội dung thông báo>"
  }
  ```

---

## Bảng Kiểm Tra Nhanh Trước Khi Khai Trương `assignmart.forum`

- [ ] Mở `https://assignmart.forum` hiện ổ khóa HTTPS xanh & giao diện AssignMart V4 mượt mà.
- [ ] Bấm **"Đăng nhập / Đăng ký bằng Google"** tại `https://assignmart.forum/login` đăng nhập thành công, chuyển sang `/onboarding` bắt buộc nhập SĐT & Nickname tiếng Anh (với Người làm bài).
- [ ] Tạo thử 1 yêu cầu rút tiền ở `https://assignmart.forum/settings?tab=withdraw` → thấy trạng thái `Đang chờ Admin duyệt (PENDING)` và Kênh Telegram nhận ngay ảnh QR VietQR hoàn tiền có tích xanh `✓ Chống gian lận: Hợp lệ`.
- [ ] Tạo thử mã QR nạp ví `50.000đ` ở tab **Nạp tiền QR**, quét chuyển thật vào tài khoản sàn → tiền tự động cộng vào **Số dư khả dụng** trong vòng `< 1 phút`.
