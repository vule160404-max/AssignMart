import { V4Icon, type V4IconName } from "./v4-icons";

export interface MinimalValueCardItem {
  icon: V4IconName;
  title: string;
  body: string;
}

export const MINIMAL_VALUE_CARDS: readonly MinimalValueCardItem[] = [
  {
    icon: "eye-scan",
    title: "Phí dịch vụ 0đ, xem kỹ mới trả tiền",
    body: "Đặt mức ngân sách bài làm bao nhiêu chỉ nạp đúng bấy nhiêu từ 200.000đ. Xem trước trọn vẹn lập luận và số liệu trên trình duyệt rồi mới mở khóa thanh toán.",
  },
  {
    icon: "clock-guard",
    title: "Trễ hẹn tự động đền bù +15%",
    body: "Người nhận bài bắt buộc khóa 15% khoản bảo chứng đúng giờ trước khi bắt đầu. Quá hạn bàn giao đã hẹn, hệ thống hoàn ngay 100% tiền gốc kèm 15% đền bù cho bạn.",
  },
  {
    icon: "anon-vault",
    title: "Giữ kín danh tính hai đầu tuyệt đối",
    body: "Làm việc hoàn toàn qua bí danh #K-xxxx và #M-xxxx, tự động che số điện thoại cá nhân và làm sạch dấu vết tên người soạn bên trong tệp tài liệu.",
  },
] as const;

export function MinimalValueCards() {
  return (
    <section
      className="v4-sec-white"
      id="cam-ket-gia-tri"
      aria-labelledby="v4-values-heading"
    >
      <div className="v4-wrap">
        <div className="v4-values-head">
          <p className="v4-eyebrow">CAM KẾT BẢO VỆ HAI CHIỀU</p>
          <h2 className="v4-sec-h2" id="v4-values-heading">
            Khác hẳn cảnh thấp thỏm khi giao dịch tự phát qua nhóm chat.
          </h2>
          <p className="v4-sec-lead">
            Mỗi bài làm đều vận hành trên một chuẩn mực duy nhất: rõ ràng chất
            lượng trước khi giải ngân, kỷ luật đúng hẹn và riêng tư trường lớp.
          </p>
        </div>

        <div className="v4-minimal-3-grid">
          {MINIMAL_VALUE_CARDS.map((card) => (
            <article key={card.title} className="v4-minimal-card">
              <span className="v4-min-ic" aria-hidden="true">
                <V4Icon name={card.icon} />
              </span>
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
