# AssignMart

Nền tảng kết nối hỗ trợ bài tập & luận văn học thuật ẩn danh hai chiều với cơ chế **Khóa Cọc Hai Đầu**, **Chống lộ thông tin 4 lớp (DLP + Tẩy Metadata Word/PDF)**, **Thanh toán VietQR tự động qua Google Apps Script**, **Rút tiền chống gian lận sổ cái kèm QR Telegram**, và **Bộ tính Mùa Assignment cho Admin**.

## Hướng dẫn cài đặt cho Admin
Xem hướng dẫn từng bước đầy đủ tại: [`docs/HUONG_DAN_CAI_DAT_CHO_ADMIN.md`](./docs/HUONG_DAN_CAI_DAT_CHO_ADMIN.md).

## Chạy thử trên máy
```bash
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```
