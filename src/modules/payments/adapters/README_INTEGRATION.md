# Hướng Dẫn Tích Hợp Repo Thanh Toán Tự Động Ngoài Vào UniEscrow

Tài liệu này hướng dẫn kết nối trực tiếp hệ thống đọc biến động số dư / cổng thanh toán riêng của anh (**external payment-detection repository**, SePay, Casso, VietQR webhook...) vào UniEscrow mà **không cần sửa bất kỳ dòng code nào của Ví (`wallets`), Sổ cái (`ledger_entries`) hay Đơn hàng (`orders`)**.

---

## 1. Kiến Trúc Tách Lớp (Pluggable Payment Adapter)

```text
[Repo Thanh Toán Ngoài / Bank Listener]
          │  POST /api/webhooks/payment
          │  Header: x-payment-signature (HMAC-SHA256)
          ▼
[PaymentWebhookAdapter]  <-- Chỉ thay hoặc thêm 1 file adapter tại đây
          │  verifySignature() + parsePayload()
          ▼
[NormalizedPaymentSignal]
          │
          ▼
[processInboundPaymentSignal()]  <-- Atomic Prisma $transaction
  ├── Chống cộng trùng theo externalTransactionId (Idempotency)
  ├── Bóc tách mã UEORD... / UEWAL... từ nội dung CK ngân hàng
  ├── Khớp đủ -> Khóa 100% Escrow & chuyển đơn sang FUNDED_PENDING_APPROVAL
  ├── Chuyển dư -> Khóa đúng giá trị đơn + cộng phần thừa vào Ví khả dụng
  ├── Chuyển thiếu -> Cộng tạm vào Ví khả dụng + đánh dấu PARTIAL + báo số thiếu
  └── Sai/thiếu mã -> Lưu UNMATCHED để Admin gán thủ công 1-click trên /admin
```

---

## 2. Cách 1: Bắn Webhook Chuẩn Vào `POST /api/webhooks/payment` (Khuyên Dùng)

Từ repo thanh toán ngoài của anh, mỗi khi phát hiện giao dịch tiền vào tài khoản ngân hàng, chỉ cần bắn HTTP `POST` tới:

- **Endpoint:** `POST /api/webhooks/payment`
- **Biến môi trường bí mật (`.env`):** `PAYMENT_WEBHOOK_SECRET="uniescrow-hmac-secret-2026"` *(nhớ đổi chuỗi mạnh khi lên production)*
- **Header bắt buộc:**
  - `Content-Type: application/json`
  - `x-payment-signature`: mã hex `HMAC-SHA256` tính trên **raw JSON body string** bằng `PAYMENT_WEBHOOK_SECRET` (hỗ trợ cả dạng `<hex>` lẫn `sha256=<hex>`).

### Ví dụ Payload JSON Chuẩn

```json
{
  "externalTransactionId": "VCB-FT261204998123",
  "amount": 850000,
  "rawDescription": "MBVCB.738291.091234.ueord839201 CT tu NGUYEN VAN A",
  "paidAt": "2026-12-04T16:10:00.000Z",
  "bankCode": "VCB"
}
```

### Ví dụ Code Ký Payload từ Repo Thanh Toán Ngoài (Node.js)

```ts
import crypto from "node:crypto";

const payload = JSON.stringify({
  externalTransactionId: tx.bankRefId,
  amount: tx.amountVnd,
  rawDescription: tx.memo,
  paidAt: tx.occurredAt,
  bankCode: tx.bankCode,
});

const signature = crypto
  .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET!)
  .update(payload, "utf8")
  .digest("hex");

await fetch("https://your-uniescrow-domain.com/api/webhooks/payment", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-payment-signature": signature,
  },
  body: payload,
});
```

---

## 3. Cách 2: Gắn Adapter Riêng Cho SePay / Casso / Format Khác

Nếu repo thanh toán của anh dùng sẵn header hoặc JSON schema riêng (không muốn đổi phía gửi), chỉ cần tạo 1 file adapter mới trong `src/modules/payments/adapters/` implement interface `PaymentWebhookAdapter` trong `src/modules/payments/types.ts`:

```ts
import type { PaymentWebhookAdapter } from "../types";
import { extractPaymentCode } from "../memo-parser";

export const customPaymentAdapter: PaymentWebhookAdapter = {
  name: "custom-bank-repo",

  verifySignature(rawBody, headers, secret) {
    // Ví dụ mapping linh hoạt cho SePay / Casso / Custom Header:
    // - SePay: headers.get("authorization") === `Apikey ${secret}`
    // - Casso: headers.get("secure-token") === secret
    // - Custom HMAC header: headers.get("x-webhook-secret") hoặc HMAC-SHA256
    const token =
      headers.get("x-webhook-secret") ??
      headers.get("secure-token") ??
      headers.get("authorization")?.replace(/^Apikey\s+/i, "");

    return token === secret;
  },

  parsePayload(rawBody) {
    const data = JSON.parse(rawBody);
    const rawDescription = String(data.content ?? data.description ?? "");

    return {
      externalTransactionId: String(data.referenceCode ?? data.id),
      amount: Number(data.transferAmount ?? data.amount),
      rawDescription,
      extractedCode: extractPaymentCode(rawDescription),
      paidAt: new Date(data.transactionDate ?? Date.now()),
      bankCode: data.gateway,
      rawPayload: data,
    };
  },
};
```

Sau đó mở `src/app/api/webhooks/payment/route.ts` và đổi đúng 1 dòng chọn adapter:

```ts
const adapter = customPaymentAdapter; // thay cho hmacWebhookAdapter
```

---

## 4. Quy Ước Mã Thanh Toán & Kịch Bản Xử Lý

- **Mã nạp cọc đơn hàng:** `UEORDxxxxxx` (hỗ trợ đổi tiền tố `UE` trong `src/config/brand.ts`)
- **Mã nạp tiền vào ví:** `UEWALxxxxxx`
- Bộ phân tích `extractPaymentCode()` tự động nhận diện không phân biệt hoa/thường ngay cả khi ngân hàng chèn tiền tố/hậu tố rối như `"MBVCB.738291.091234.ueord839201 CT tu NGUYEN VAN A"`.
- **Idempotency:** Gửi lại cùng `externalTransactionId` nhiều lần luôn trả HTTP `200` với `status: "DUPLICATE"` và tuyệt đối không cộng tiền lần thứ 2.
- **Test nhanh không cần ngân hàng thật:** Có thể bấm nút **"Giả lập bắn Webhook Thanh toán khớp Mã Đơn"** ngay trên màn hình thanh toán QR của Client hoặc gọi `POST /api/payments/simulate`.
