import { V4Icon, type V4IconName } from "./v4-icons";

export interface MinimalValueCardItem {
  icon: V4IconName;
  eyebrow: string;
  title: string;
  body: string;
}

export const MINIMAL_VALUE_CARDS: readonly MinimalValueCardItem[] = [
  {
    icon: "eye-scan",
    eyebrow: "GIẢI QUYẾT NỖI LO CHUYỂN TIỀN BỊ BÙNG",
    title: "Khách giữ quyền chủ động, xem kỹ mới trả tiền",
    body: "Đặt bài với phí dịch vụ 0đ từ 200.000đ. Tiền nằm an toàn tại sàn, khách đọc kiểm tra trọn vẹn bản thảo có dấu mờ trên trình duyệt rồi mới mở khóa thanh toán.",
  },
  {
    icon: "clock-guard",
    eyebrow: "GIẢI QUYẾT CẢNH TRỄ HẸN & QUỴT CÔNG",
    title: "Cộng tác viên chắc chắn có tiền, khách đúng hạn",
    body: "100% đơn mở nhận đã nạp sẵn đủ tiền tại sàn nên cộng tác viên không lo bị bùng công. Đổi lại, cộng tác viên đặt cọc 15% cam kết: trễ hạn hoàn 100% gốc kèm đền bù cho khách.",
  },
  {
    icon: "anon-vault",
    eyebrow: "GIẢI QUYẾT NỖI LO LỘ DANH TÍNH & THÔNG TIN",
    title: "Ẩn danh hai chiều, tự làm sạch thông tin cá nhân",
    body: "Trao đổi kín qua mã #K-xxxx và #M-xxxx, tự chặn SĐT/Zalo trong khung chat và tự xóa tên tác giả ẩn bên trong tệp Word, PowerPoint, PDF trước khi giao.",
  },
] as const;

export function MinimalValueCards() {
  return (
    <section
      className="v4-sec-white"
      id="giai-phap"
      aria-labelledby="v4-values-heading"
    >
      <div className="v4-wrap">
        <div className="v4-values-head">
          <p className="v4-eyebrow">GIẢI PHÁP CHO HAI CHIỀU</p>
          <h2 className="v4-sec-h2" id="v4-values-heading">
            AssignMart giải quyết trọn vẹn rủi ro khi thuê và nhận làm bài ngoài nhóm chat.
          </h2>
          <p className="v4-sec-lead">
            Khách hàng hết lo chuyển cọc xong bị chặn, nhận bài chép AI sơ sài.
            Cộng tác viên hết cảnh thức trắng đêm làm xong rồi bị khách im lặng quỵt tiền công.
          </p>
        </div>

        <div className="v4-minimal-3-grid">
          {MINIMAL_VALUE_CARDS.map((card) => (
            <article key={card.title} className="v4-minimal-card">
              <span className="v4-min-ic" aria-hidden="true">
                <V4Icon name={card.icon} />
              </span>
              <p className="mt-3 text-[11px] font-bold tracking-wider text-[#2447E5] uppercase">
                {card.eyebrow}
              </p>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default MinimalValueCards;
