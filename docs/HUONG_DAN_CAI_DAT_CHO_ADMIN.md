# Hướng Dẫn Cài Đặt Cho Admin — AssignMart (100% Google Apps Script — Không cần Cloudflare)

Tài liệu này hướng dẫn từng bước **dễ hiểu, làm được ngay** cho những phần cần tài khoản cá nhân của Admin (chủ sàn) để kích hoạt đầy đủ 4 tính năng thực chiến trên **AssignMart**. Toàn bộ phần nhận biến động ngân hàng và gửi Email tự động đều chạy trực tiếp bằng **Google Apps Script miễn phí 100%** trên chính Gmail của Admin — **không cần tạo tài khoản Cloudflare, không cần mua tên miền riêng cho Email Routing, không cần cài CLI**.

| # | Tính năng cần Admin cắm thông tin | Làm ở đâu? | Thời gian | Chi phí |
|---|---|---|---|---|
| 1 | **Thanh toán QR tự động bằng Google Apps Script** — Khách quét QR chuyển khoản, Apps Script đọc email/thông báo ngân hàng → ký HMAC → bắn về web cộng tiền ví tự động | Trong `/admin` → tab **Kết nối & Thông báo** + `script.google.com` | ~7 phút | Miễn phí 100% |
| 2 | **Kênh Telegram nhận đơn rút tiền + ảnh QR hoàn tiền** — Có đơn rút là nổ ting-ting kèm ảnh QR để quét chuyển ngay | Trong `/admin` → tab **Kết nối & Thông báo** (hoặc `.env`) | ~5 phút | Miễn phí 100% |
| 3 | **Đăng nhập bằng Google** — Đảm bảo 100% khách & người làm dùng email thật để nhận thông báo | File `.env` (từ Google Cloud Console) | ~5 phút | Miễn phí 100% |
| 4 | **Gửi Email tự động** — Dùng luôn link Web App của Google Apps Script ở Mục 1 (hoặc Resend) | Trong `/admin` → tab **Kết nối & Thông báo** | ~1 phút | Miễn phí 100% |

> **Mẹo nhanh:** File mã Google Apps Script mẫu cũng được lưu sẵn tại `scripts/google-apps-script-pay-personal.gs`, nhưng **cách nhanh nhất** là lấy trực tiếp trong `/admin` → tab **Kết nối & Thông báo** vì web đã **điền sẵn toàn bộ số tài khoản, tên miền và mật khẩu bí mật của bạn** vào mã script rồi!

---

## Phần 1 — Cài đặt Cầu nối Thanh toán QR & Email tự động bằng Google Apps Script (Thay Cloudflare)

Hệ thống AssignMart đã tích hợp sẵn toàn bộ chuẩn 42 ngân hàng NAPAS VietQR, thuật toán tạo mã QR EMVCo (`img.vietqr.io` không cần server ngoài) và bộ nhận Webhook ký HMAC chuẩn `pay-personal`. Thay vì dùng Cloudflare Workers + Email Routing, ta dùng **1 file Google Apps Script duy nhất** chạy ngay trên Gmail của bạn để làm cả 2 việc:
- **Việc 1:** Tự động quét email biến động số dư từ ngân hàng (Cake by VPBank, ACB, Timo, Vietcombank, TPBank, VPBank, BIDV, Sacombank, VietinBank, Agribank, MB, Techcombank...) mỗi **1 phút** (hoặc nhận ngay tức thì `< 1 giây` từ Phím tắt iPhone / app Android) → ký chữ ký bí mật **HMAC-SHA256** → bắn tín hiệu về `/api/webhooks/payment` để cộng tiền vào ví khách.
- **Việc 2:** Nhận lệnh gửi **Email xác nhận đơn hàng** từ AssignMart và gửi trực tiếp bằng hộp thư Gmail của bạn (có khóa mật khẩu `secret` bảo vệ, người ngoài không gửi ké được).

### Bước 1: Điền số tài khoản ngân hàng & lấy mã Apps Script đã điền sẵn
1. Đăng nhập tài khoản **Admin**, vào **`/admin`** → chọn tab **`Kết nối & Thông báo`**.
2. Trong mục **Tài khoản ngân hàng sàn & Cầu nối Google Apps Script**:
   - Chọn **Ngân hàng nhận tiền** từ 42 ngân hàng chuẩn NAPAS (ví dụ: `MB`, `VCB`, `TCB`, `ACB`, `CAKE`, `TIMO`...).
   - Nhập đúng **Số tài khoản** và **Tên chủ tài khoản** (chữ in hoa không dấu, ví dụ: `NGUYEN VAN A`).
   - Đặt **Khóa bí mật chữ ký HMAC** (ví dụ: `AssignMart_BiMat_2026_9f8a7b6c5d4e`).
   - Bấm **Lưu cấu hình kết nối** ở cuối cột phải.
3. Quay lên mục **Cầu nối tự động Google Apps Script** → bấm nút **"Sao chép mã Google Apps Script (Đã điền sẵn cấu hình)"** (hoặc bấm **Tải file `.gs`**).

### Bước 2: Dán vào Google Apps Script & bật tự động quét mỗi 1 phút
1. Mở trình duyệt truy cập [https://script.google.com](https://script.google.com) bằng chính tài khoản Gmail nhận email thông báo biến động số dư ngân hàng của bạn.
2. Bấm **Dự án mới (New Project)** → đặt tên dự án là `AssignMart PayPersonal Bridge`.
3. Xóa hết nội dung mặc định trong file `Code.gs` → **dán toàn bộ mã bạn vừa sao chép ở Bước 1** vào → bấm biểu tượng đĩa mềm **Lưu (Ctrl + S)**.
4. Ở thanh công cụ phía trên, chọn hàm **`installOneMinuteTrigger`** → bấm nút **Chạy (Run)**:
   - Lần đầu Google sẽ hỏi cấp quyền truy cập Gmail & gửi request ra ngoài: bấm **Xem lại quyền (Review permissions)** → chọn Gmail của bạn → bấm **Nâng cao (Advanced)** → bấm **Đi tới AssignMart PayPersonal Bridge (không an toàn)** → bấm **Cho phép (Allow)**. *(Đây là mã của chính bạn tự tạo nên Google hiện cảnh báo ứng dụng chưa xuất bản lên chợ, hoàn toàn an toàn).*
   - Sau khi chạy xong, Google Apps Script tự tạo nhãn Gmail **`AssignMart-Processed`** và tự hẹn giờ quét email ngân hàng **mỗi 1 phút 1 lần** hoàn toàn tự động!
5. *(Khuyên làm)* Đổi dropdown hàm sang **`testConnectionToAssignMart`** → bấm **Chạy (Run)** để kiểm tra xem Google Apps Script đã kết nối & xác thực chữ ký HMAC thành công với web AssignMart chưa (hàm test này gửi giao dịch `0đ` loại tiền ra nên tuyệt đối không cộng tiền ảo vào ví ai).

> **Lưu ý nếu bạn đang chạy thử web trên máy cá nhân (`http://localhost:3000`):**
> Google Apps Script chạy trên máy chủ của Google nên không thể gọi vào địa chỉ `localhost:3000` trên máy tính của bạn.
> - **Khi đưa web lên hosting/VPS/Vercel có tên miền thật (`https://...`)**: chỉ cần đặt `APP_BASE_URL="https://tenmiencuaban.vn"` trong `.env` là Google Apps Script gọi thẳng được ngay!
> - **Khi muốn test thật ngay trên máy tính cá nhân (không cần Cloudflare):** mở tab **Ports** ngay trong VS Code / Antigravity → nhập port `3000` → chuột phải chọn **Port Visibility → Public** → lấy link `https://...devtunnels.ms` dán vào `APP_BASE_URL` trong `.env` rồi copy lại mã Apps Script!

### Bước 3: Bật biến động số dư về Gmail (hoặc bắn tức thì từ điện thoại)
- **Cách 1 — Qua Email biến động số dư (Khuyên dùng cho Cake, ACB, Timo, VCB, TPBank, VPBank, BIDV, Sacombank...):**
  - Mở ứng dụng ngân hàng của bạn → bật tính năng **Nhận thông báo biến động số dư qua Email** về đúng Gmail chạy Apps Script ở Bước 2.
  - Từ giờ mỗi khi khách quét mã QR trên AssignMart chuyển khoản với nội dung `NAPVI K1024` (nạp ví) hoặc `UE <MãĐơn>` (đặt cọc đơn), trong vòng tối đa 1 phút Apps Script tự đọc email → ký HMAC → bắn về web cộng tiền vào ví khách ngay lập tức và gắn nhãn `AssignMart-Processed` để không bao giờ cộng trùng!
- **Cách 2 — Bắn tức thì `< 1 giây` từ điện thoại (Rất hợp cho MB Bank, Techcombank... chỉ báo qua App):**
  - Bấm **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)** → chọn loại **Ứng dụng web (Web app)**:
    - *Thực thi dưới tên*: **Tôi (Me)**
    - *Ai có quyền truy cập*: **Bất kỳ ai (Anyone)** *(an toàn tuyệt đối vì script kiểm tra đúng `WEBHOOK_SECRET` mới chạy)*
  - Copy đường link kết thúc bằng `/exec` (ví dụ `https://script.google.com/macros/s/AKfycb.../exec`).
  - Dán link `/exec` đó vào ô **Google Apps Script Web App URL** trong `/admin` → tab **Kết nối & Thông báo** → bấm **Lưu cấu hình** *(tự động kích hoạt luôn tính năng gửi Email đơn hàng ở Phần 4!)*.
  - Trên điện thoại (iPhone dùng app **Phím tắt / Shortcuts → Tự động hóa**, Android dùng **Notification Forwarder / MacroDroid**): tạo rule khi có thông báo từ app ngân hàng (MB Bank, VCB...) thì gửi `POST` JSON tới link `/exec`:
    ```json
    {
      "action": "bank_push",
      "secret": "CHUOI_WEBHOOK_SECRET_CUA_BAN",
      "sender": "MBBank",
      "text": "<Nội dung thông báo biến động số dư>"
    }
    ```
    Tiền sẽ nhảy vào ví khách trên web trong vòng **1–2 giây**!

### Quy ước chống cộng nhầm & an toàn
- **Khách / Người làm nạp tiền ví:** Nội dung chuyển khoản `NAPVI <MãTàiKhoản>` (ví dụ `NAPVI K1024`).
- **Khách đặt cọc thẳng đơn hàng:** Nội dung `UE <MãĐơn>`.
- **Giao dịch tiền RA (Admin hoàn tiền / trả lương):** Cả Google Apps Script lẫn API `/api/webhooks/payment` trên web đều **tự động bỏ qua 100% giao dịch tiền ra (`debit`/`out`)**, không bao giờ cộng nhầm tiền ngược lại ví người dùng.

---

## Phần 2 — Tạo Bot & Kênh Telegram nhận đơn rút tiền kèm ảnh Mã QR

Mỗi khi Khách hàng hoặc Người làm bài gửi yêu cầu rút tiền trong biểu tượng **Bánh răng (`⚙️`) → tab Rút tiền**, hệ thống sẽ kiểm tra chống gian lận sổ cái, tạo đơn **`Đang chờ Admin duyệt (PENDING)`**, và bắn ngay **ảnh Mã QR VietQR hoàn tiền** vào Kênh Telegram riêng của Admin để quét chuyển khoản ngay.

1. Mở Telegram tìm **`@BotFather`** → nhắn `/newbot` → đặt tên bot và username kết thúc bằng `bot` → lưu lại **Bot Token** (`123456:ABC...`).
2. Tạo 1 **Kênh riêng tư (Private Channel)** tên ví dụ `AssignMart - Đơn Rút Tiền` → vào **Cài đặt Kênh → Quản trị viên (Administrators)** → thêm con Bot vừa tạo với quyền **Đăng tin nhắn (Post Messages)**.
3. Gửi 1 chữ `test` vào kênh → **Chuyển tiếp (Forward)** tin nhắn đó sang **`@userinfobot`** hoặc **`@JsonDumpBot`** → lấy dãy số âm bắt đầu bằng **`-100...`** (đây là **Channel ID**).
4. Vào **`/admin`** → tab **`Kết nối & Thông báo`** → dán **Bot Token** và **Channel ID (`-100...`)** → bấm **Lưu cấu hình kết nối** → bấm nút **"Gửi thử QR lên Telegram"**. Nếu Kênh Telegram lập tức hiện ảnh QR VietQR thử nghiệm là xong 100%!

---

## Phần 3 — Bật Đăng nhập bằng tài khoản Google (Google OAuth 2.0)

Giúp đảm bảo 100% người đặt bài và người làm bài dùng địa chỉ Email đang hoạt động thật để nhận thông báo đơn hàng. Khi đăng nhập lần đầu, web tự đưa sang trang `/onboarding` để chọn vai trò, điền **Số điện thoại liên hệ**, và đặt **Nickname tiếng Anh không dấu không cách không ký tự đặc biệt** (nếu là Người làm bài).

1. Truy cập [https://console.cloud.google.com/](https://console.cloud.google.com/) → tạo dự án mới tên `AssignMart`.
2. Vào **APIs & Services → OAuth consent screen** → chọn **External** → điền tên ứng dụng `AssignMart` và Gmail của Admin → Lưu (và bấm **Publish App** để bất kỳ ai có Gmail đều đăng nhập được).
3. Vào **APIs & Services → Credentials → + CREATE CREDENTIALS → OAuth client ID** → chọn loại **Web application**.
4. Tại mục **Authorized redirect URIs**, thêm chính xác:
   - Khi chạy trên máy: `http://localhost:3000/api/auth/google/callback`
   - Khi đưa lên web thật: `https://<ten-mien-cua-ban>/api/auth/google/callback`
5. Copy **Client ID** và **Client Secret** dán vào file `.env`, rồi khởi động lại server:
   ```env
   APP_BASE_URL="http://localhost:3000"
   GOOGLE_CLIENT_ID="paste-client-id.apps.googleusercontent.com"
   GOOGLE_CLIENT_SECRET="GOCSPX-paste-client-secret"
   ```

---

## Phần 4 — Bật gửi Email thông báo tự động

Hệ thống tự động gửi Email khi:
1. **Khách đặt bài (`ORDER_CLAIMED_CLIENT`)**: đơn của họ có Người làm bài nhận (hoặc Admin nhận/giao đơn).
2. **Người làm bài (`ORDER_ASSIGNED_MENTOR`)**: đăng ký nhận đơn thành công hoặc được Admin bấm **"Duyệt & Giao cho Người làm bài"** trong `/admin`.

Bạn có 2 lựa chọn miễn phí:
- **Cách 1 (Nhanh nhất — Dùng luôn Google Apps Script ở Phần 1):** Nếu bạn đã bấm **Deploy → Web app** ở Bước 3 của Phần 1 và dán link `/exec` vào ô **Google Apps Script Web App URL** trong `/admin` → tab **Kết nối & Thông báo**, thì **không cần làm thêm gì nữa**! AssignMart sẽ tự gửi email qua chính Gmail của bạn (kèm `secret` xác thực an toàn) và ghi nhật ký đầy đủ ngay bảng phía dưới.
- **Cách 2 (Dùng Resend — 3.000 mail/tháng miễn phí, đẹp hơn khi có tên miền riêng):** Đăng ký tại [https://resend.com](https://resend.com) → tạo **API Key** (`re_...`) → dán vào ô **Resend API Key** trong `/admin` → tab **Kết nối & Thông báo** (`EMAIL_FROM="AssignMart <no-reply@tenmiencuaban.vn>"`).

---

## Phần 5 — Checklist Bảo Mật & Vận Hành Trước Khi Mở Cho Khách Thật

1. **Tắt chế độ mô phỏng thanh toán trong `.env`:** Đặt `ALLOW_PAYMENT_SIMULATOR="false"`. *(Mọi tài khoản khách đăng ký thật ngoài `@uniescrow.local` đã bị khóa cứng `HTTP 403` sẵn trong code).*
2. **Đổi các chuỗi bí mật dài tối thiểu 32 ký tự:** Thay `WITHDRAWAL_HMAC_SECRET` và `PAY_PERSONAL_WEBHOOK_SECRET` bằng chuỗi ngẫu nhiên khó đoán, không đưa `.env` lên GitHub công khai.
3. **Luôn nhìn dấu tích xanh `✓ Chống gian lận: Hợp lệ` trước khi quét QR hoàn tiền** trên Telegram hoặc trong `/admin` → tab **Duyệt Rút tiền & Khớp chuyển khoản**.
4. **Dùng Bộ tính Mùa Assignment (`/admin` → tab `Mùa Assignment`) đầu mỗi tháng** để dự báo lượng đơn mùa giữa kỳ / cuối kỳ / khóa luận, tính thiếu hụt người làm bài và chuẩn bị quỹ dự phòng rút tiền.

---

## Phần 6 — Deploy lên Vercel & Gắn Database Lưu Vĩnh Viễn (Miễn phí)

1. **Chạy ngay không cần cấu hình gì (Chế độ Demo / Kiểm thử nhanh):**
   - Kịch bản `scripts/vercel-build.mjs` đã tự động chạy `prisma generate` và đóng gói sẵn database mẫu vào `/tmp` của Vercel, nên chỉ cần nối GitHub với Vercel là web lên sóng thành công 100% ngay lập tức.
2. **Gắn Database PostgreSQL lưu dữ liệu khách thật vĩnh viễn (1 phút trên Vercel):**
   - Vì bộ nhớ `/tmp` của Vercel sẽ tự làm mới sau một thời gian không có người truy cập, trước khi đón khách thật bạn chỉ cần vào trang quản trị dự án trên **Vercel → tab Storage → Create Database → chọn Neon Postgres (Miễn phí)** rồi bấm **Connect to Project**.
   - Vercel sẽ tự điền biến `DATABASE_URL="postgresql://..."`. Bạn bấm **Redeploy** 1 lần: hệ thống tự nhận diện PostgreSQL (`prisma/schema.postgresql.prisma`), tự tạo toàn bộ bảng và giữ dữ liệu ví/đơn hàng vĩnh viễn 100%!
