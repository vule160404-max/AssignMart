export interface ProcessStepItem {
  num: string;
  title: string;
  description: string;
}

export interface ProcessScenario {
  id: "on-time" | "late-penalty" | "wrong-transfer";
  tabLabel: string;
  steps: readonly [
    ProcessStepItem,
    ProcessStepItem,
    ProcessStepItem,
    ProcessStepItem,
  ];
  calloutLead: string;
  calloutBody: string;
}

export const PROCESS_SCENARIOS: readonly ProcessScenario[] = [
  {
    id: "on-time",
    tabLabel: "Đúng hẹn êm đẹp",
    steps: [
      {
        num: "01.",
        title: "Khách gửi tiền sàn giữ",
        description:
          "Đặt mức giá từ 200.000đ, tiền nằm an toàn tại két sàn, chưa chuyển cho người làm.",
      },
      {
        num: "02.",
        title: "Người nhận đặt cọc 15%",
        description:
          "Cam kết giao bài đúng hạn; bỏ ngang hay trễ hẹn tự động đền bù cho khách.",
      },
      {
        num: "03.",
        title: "Đọc kiểm tra bản xem trước",
        description:
          "Xem trọn bài làm có phủ lớp dấu mờ ngay trên trình duyệt để kiểm tra chất lượng.",
      },
      {
        num: "04.",
        title: "Ưng bài, mở khóa trả tiền",
        description:
          "Tải bản gốc sạch sẽ, sàn chuyển thù lao và hoàn đủ tiền cọc cho người làm.",
      },
    ],
    calloutLead: "Bảo vệ quyền lợi Cố vấn hướng dẫn chi tiết:",
    calloutBody:
      "Quá 72 giờ kể từ lúc nộp bài mà khách quên bấm xác nhận và không có yêu cầu sửa lại, hệ thống tự động quyết toán đủ tiền công và hoàn cọc.",
  },
  {
    id: "late-penalty",
    tabLabel: "Người làm trễ hạn",
    steps: [
      {
        num: "01.",
        title: "Nhắc tiến độ mốc 50% & 80%",
        description:
          "Hệ thống tự động kiểm tra tiến độ giữa chừng; bỏ bẵng sát giờ nộp khách có quyền báo trễ.",
      },
      {
        num: "02.",
        title: "Thu hồi quyền nhận đơn",
        description:
          "Sàn ngắt quyền giữ bài của người vi phạm để khách chủ động đổi người làm mới kịp thời hạn.",
      },
      {
        num: "03.",
        title: "Khấu trừ 15% tiền cọc",
        description:
          "Khoản cọc 15% tiền túi của người nhận làm trễ hẹn bị giữ lại để đền bù thiệt hại cho khách.",
      },
      {
        num: "04.",
        title: "Hoàn 100% gốc + 15% đền bù",
        description:
          "Khách nhận lại nguyên vẹn tiền bài đã gửi cộng thêm trọn 15% tiền phạt cọc vào số dư ví.",
      },
    ],
    calloutLead: "Chấm dứt cảnh sát giờ nộp bị bỏ rơi:",
    calloutBody:
      "Vì phải khóa 15% tiền túi thật trước khi nhận đề, người nhận bài chỉ bấm nhận khi chắc chắn sắp xếp kịp thời gian hoàn thành.",
  },
  {
    id: "wrong-transfer",
    tabLabel: "Chuyển nhầm tiền",
    steps: [
      {
        num: "01.",
        title: "Lỡ chuyển dư tiền bài",
        description:
          "Sàn chỉ khóa đúng mức giá của đơn, phần tiền dư được cộng thẳng ngay vào số dư ví của bạn.",
      },
      {
        num: "02.",
        title: "Chuyển thiếu số tiền lẻ",
        description:
          "Khoản vừa chuyển vẫn nằm an toàn trong ví, màn hình hiển thị rõ đúng phần chênh lệch cần nạp bù.",
      },
      {
        num: "03.",
        title: "Quên ghi mã đơn AMxxxx",
        description:
          "Giao dịch thiếu mã đơn có mục tra cứu mã giao dịch ngân hàng để khớp lại vào đơn ngay sau khi đăng nhập.",
      },
      {
        num: "04.",
        title: "Rút tiền nhàn rỗi trong ngày",
        description:
          "Đơn chưa có người nhận hoặc tiền dư trong ví đều rút lại về tài khoản ngân hàng nội địa dễ dàng.",
      },
    ],
    calloutLead: "Chuyển khoản ban đêm vẫn an tâm tuyệt đối:",
    calloutBody:
      "Mỗi mã giao dịch ngân hàng được đối soát tự động một lần duy nhất, đảm bảo không thất lạc dù chỉ một đồng.",
  },
] as const;

export interface ComparisonCriterion {
  id: string;
  criterion: string;
  chatGroupRisk: string;
  assignMartProtection: string;
}

export const COMPARISON_CRITERIA: readonly ComparisonCriterion[] = [
  {
    id: "escrow-hold",
    criterion: "Giữ tiền đặt cọc",
    chatGroupRisk:
      "Chuyển khoản trước dễ bị tài khoản ảo chặn tin nhắn mất trắng, không ai đứng ra đòi lại.",
    assignMartProtection:
      "Sàn giữ tiền trung gian an toàn tại két, khách đọc kiểm tra ưng bài mới mở khóa trả tiền.",
  },
  {
    id: "deadline-stake",
    criterion: "Cam kết đúng hạn nộp",
    chatGroupRisk:
      "Hứa miệng cho xong, sát giờ nộp báo bận hoặc bỏ ngang khiến khách vừa mất cọc vừa trễ hạn.",
    assignMartProtection:
      "Người nhận phải khóa 15% tiền túi làm cọc trách nhiệm; trễ hẹn tự động đền ngay cho khách.",
  },
  {
    id: "school-privacy",
    criterion: "Bảo mật thông tin trường lớp",
    chatGroupRisk:
      "Lộ tài khoản thật, số điện thoại và tên trường lớp, dễ bị làm phiền hoặc lưu tên lạ trong file.",
    assignMartProtection:
      "Trao đổi hoàn toàn qua mã ẩn danh #K-xxxx và #M-xxxx, tự xóa sạch tên người soạn ẩn trong file.",
  },
  {
    id: "quality-anti-ai",
    criterion: "Kiểm soát chất lượng & chống chép AI",
    chatGroupRisk:
      "Trả đủ tiền nhận file xong mới phát hiện bài viết sơ sài, sai số liệu hoặc chép nguyên từ AI.",
    assignMartProtection:
      "Xem trước toàn bộ nội dung qua lớp dấu mờ suốt 72 giờ, yêu cầu sửa đúng đề rồi mới giải ngân.",
  },
  {
    id: "transparent-pricing",
    criterion: "Mức giá bài nhận",
    chatGroupRisk:
      "Thường ép giá cao thất thường hoặc mập mờ vòi thêm phụ phí lúc sát giờ giao bài.",
    assignMartProtection:
      "Minh bạch ngay từ bài tập lẻ 200.000đ, sửa slide, bảng tính Excel tới tiểu luận và đồ án lớn.",
  },
] as const;

export interface RolePricingCard {
  id: "buyer" | "worker";
  roleTitle: string;
  anonymousCode: string;
  feeHeadline: string;
  feeSubnote: string;
  benefits: ReadonlyArray<{
    lead: string;
    detail: string;
  }>;
  ctaLabel: string;
  ctaHref: string;
  ctaVariant: "primary" | "secondary";
}

export const PRICING_CARDS: readonly [RolePricingCard, RolePricingCard] = [
  {
    id: "buyer",
    roleTitle: "Người học cần định hướng phương pháp",
    anonymousCode: "#K-xxxx",
    feeHeadline: "Phí dịch vụ: 0đ",
    feeSubnote: "Miễn phí đăng bài & giữ tiền",
    benefits: [
      {
        lead: "Đăng bài từ 200.000đ, báo giá bao nhiêu chỉ nạp đúng bấy nhiêu:",
        detail:
          "Không cộng thêm bất kỳ khoản phụ phí ẩn nào khi tạo đơn hay quét mã gửi tiền vào két sàn.",
      },
      {
        lead: "Đọc bài ưng ý mới mở khóa trả tiền:",
        detail:
          "Kiểm tra trọn vẹn lập luận, bảng biểu trên bản xem trước suốt 72 giờ trước khi bấm duyệt giải ngân.",
      },
      {
        lead: "Nhận lại 100% tiền bài cộng 15% tiền đền bù nếu người làm bỏ ngang:",
        detail:
          "Bảo vệ kép cả tiến độ lẫn túi tiền; rút lại số dư nhàn rỗi về ngân hàng bất cứ lúc nào.",
      },
    ],
    ctaLabel: "Đăng bài miễn phí",
    ctaHref: "/dang-nhap?vai-tro=khach",
    ctaVariant: "primary",
  },
  {
    id: "worker",
    roleTitle: "Cố vấn hướng dẫn chi tiết",
    anonymousCode: "#M-xxxx",
    feeHeadline: "Nhận 80% thù lao + Hoàn 100% cọc",
    feeSubnote: "Phí vận hành sàn 20% chỉ thu khi giao dịch thành công",
    benefits: [
      {
        lead: "100% đơn trên sảnh đều đã nạp sẵn đủ tiền thật:",
        detail:
          "Không còn cảnh thức trắng đêm làm xong bài rồi bị khách chặn tin nhắn bùng tiền công (0% rủi ro quỵt tiền).",
      },
      {
        lead: "Phí vận hành sàn 20% chỉ thu khi hoàn tất đơn:",
        detail:
          "Khoản cọc trách nhiệm 15% được hoàn trả nguyên vẹn 100% cùng tiền thù lao ngay khi nghiệm thu.",
      },
      {
        lead: "Tự động mở khóa thù lao sau 72 giờ:",
        detail:
          "Nếu khách bận quên bấm duyệt và không gửi yêu cầu sửa bài, hệ thống tự quyết toán đủ tiền về ví của bạn.",
      },
    ],
    ctaLabel: "Nhận bài kiếm thu nhập",
    ctaHref: "/dang-nhap?vai-tro=nguoi-lam",
    ctaVariant: "secondary",
  },
] as const;

export interface FaqItemData {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItemData[] = [
  {
    id: "small-order-200k",
    question: "Bài tập nhỏ tầm 200 đến 300 nghìn sàn có nhận không?",
    answer:
      "Có, sàn hỗ trợ đầy đủ từ mức tối thiểu 200.000đ cho bài tập cá nhân lẻ, chỉnh sửa định dạng slide thuyết trình, chạy bảng tính Excel nhỏ cho tới tiểu luận chuyên ngành và đồ án lớn.",
  },
  {
    id: "how-to-start",
    question: "Tôi muốn đăng bài hoặc nhận đơn thì bắt đầu ở đâu?",
    answer:
      "Trang chủ là nơi giới thiệu cơ chế bảo vệ và tính thử mức cọc; bạn chỉ cần bấm Đăng nhập tạo tài khoản trong 30 giây để nhận mã ẩn danh #K-xxxx hoặc #M-xxxx và vào khu vực đăng bài, quét VietQR hoặc nhận đơn riêng biệt.",
  },
  {
    id: "anti-sloppy-ai",
    question: "Làm sao tránh tình trạng người nhận dùng AI viết bài sơ sài?",
    answer:
      "Bạn được đọc kiểm tra toàn bộ lập luận, bảng biểu và số liệu trên bản xem trước đóng dấu mờ suốt 72 giờ, đồng thời có quyền yêu cầu chỉnh sửa tới khi đúng yêu cầu đề bài rồi mới bấm mở khóa trả tiền.",
  },
  {
    id: "late-refund-compensation",
    question:
      "Nếu người nhận bài trễ hẹn sát giờ nộp thì tiền của tôi xử lý thế nào?",
    answer:
      "Hệ thống tự động hoàn trả ngay 100% số tiền bài bạn đã gửi cộng thêm toàn bộ 15% tiền cọc trách nhiệm của người nhận bài vào ví của bạn để rút về ngân hàng hoặc đăng tìm người nhận mới.",
  },
  {
    id: "overpay-or-missing-memo",
    question:
      "Lỡ chuyển khoản dư tiền hoặc quên ghi mã đơn thì có bị mất không?",
    answer:
      "Không bao giờ mất: phần tiền dư được cộng thẳng vào số dư ví tài khoản của bạn, còn giao dịch thiếu mã đơn có mục tra cứu mã giao dịch ngân hàng để khớp lại ngay sau khi đăng nhập.",
  },
] as const;
