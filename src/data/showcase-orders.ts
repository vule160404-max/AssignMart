import { BRAND_CONFIG } from "@/config/brand";

export type ShowcaseCategory = "all" | "slide" | "econ" | "tech" | "lang";

export type ShowcaseOrderStatus = "open" | "working" | "review";

export interface ShowcaseOrder {
  codeParam: string;
  displayCode: string;
  title: string;
  subjectNote: string;
  studentBrief: string;
  levelLabel: string;
  deliverables: readonly string[];
  postedAgo: string;
  category: Exclude<ShowcaseCategory, "all">;
  categoryLabel: string;
  dueLabel: string;
  priceVnd: number;
  workerStakeVnd: number;
  status: ShowcaseOrderStatus;
  statusLabel: string;
  progressPct: number;
  buyerAlias: string;
  workerAlias?: string;
}

export interface CategoryFilterOption {
  id: ShowcaseCategory;
  label: string;
}

export const SHOWCASE_CATEGORY_FILTERS: readonly CategoryFilterOption[] = [
  { id: "all", label: "Tất cả" },
  { id: "slide", label: "Slide & Bài lẻ" },
  { id: "econ", label: "Kinh tế & Quản trị" },
  { id: "tech", label: "CNTT & Dữ liệu" },
  { id: "lang", label: "Ngôn ngữ & Luận văn" },
] as const;

function stakeOf(priceVnd: number): number {
  return Math.round(priceVnd * BRAND_CONFIG.workerStakeRate);
}

export const SHOWCASE_ORDERS: readonly ShowcaseOrder[] = [
  {
    codeParam: "AM-8614",
    displayCode: "#AM-8614",
    title:
      "Chạy SPSS kiểm định Cronbach's Alpha, EFA và hồi quy đa biến cho 265 phiếu khảo sát hành vi mua sắm TikTok Shop",
    subjectNote: "Marketing định lượng · Có sẵn file Excel dữ liệu thô 265 dòng",
    studentBrief:
      "Mình đã thu đủ 265 phiếu khảo sát sinh viên TP.HCM nhưng chạy EFA đang bị nhảy nhân tố ở biến Tin cậy. Cần người xử lý sạch dữ liệu, chạy lại SPSS chuẩn mô hình 5 biến độc lập và viết phần nhận xét từng bảng khoảng 6–7 trang Word.",
    levelLabel: "Đại học (Năm 3–4)",
    deliverables: ["File SPSS .sav & .spv", "Word nhận xét bảng chuẩn APA"],
    postedAgo: "18 phút trước",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 3 ngày",
    priceVnd: 1_150_000,
    workerStakeVnd: stakeOf(1_150_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3418",
  },
  {
    codeParam: "AM-8611",
    displayCode: "#AM-8611",
    title:
      "Tiểu luận Marketing căn bản (~2.500 từ): So sánh chiến lược định vị thương hiệu của Highlands Coffee và Phúc Long",
    subjectNote: "Marketing căn bản · Trích dẫn APA 7th, có khung chấm điểm của giảng viên",
    studentBrief:
      "Yêu cầu phân tích STP và 4P của hai chuỗi, có bảng so sánh số liệu doanh thu/số lượng cửa hàng giai đoạn 2022–2025 và đề xuất 3 giải pháp thực tế cho nhóm khách Gen Z. Không sao chép văn mẫu, tỷ lệ trùng lặp thấp.",
    levelLabel: "Đại học (Năm 2)",
    deliverables: ["File Word hoàn chỉnh", "Danh mục 10+ nguồn trích dẫn"],
    postedAgo: "42 phút trước",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 4 ngày",
    priceVnd: 480_000,
    workerStakeVnd: stakeOf(480_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3412",
  },
  {
    codeParam: "AM-8608",
    displayCode: "#AM-8608",
    title:
      "Thiết kế lại bố cục & biểu đồ cho 16 slide PowerPoint thuyết trình nhóm môn Quản trị chiến lược",
    subjectNote: "Quản trị chiến lược · Nhóm đã soạn sẵn nội dung trên file Word",
    studentBrief:
      "Nhóm mình đã viết xong toàn bộ nội dung phân tích ma trận SWOT và SPACE cho VinFast, cần chỉnh lại 16 slide gọn mắt, tone xanh navy hiện đại, có ghi chú thuyết trình ngắn dưới mỗi slide để các bạn dễ đọc.",
    levelLabel: "Đại học (Năm 3)",
    deliverables: ["File .pptx chỉnh sửa được", "Bản PDF dự phòng"],
    postedAgo: "1 giờ trước",
    category: "slide",
    categoryLabel: "Slide & Bài lẻ",
    dueLabel: "Hạn giao: Còn 36 giờ",
    priceVnd: 220_000,
    workerStakeVnd: stakeOf(220_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3405",
  },
  {
    codeParam: "AM-8604",
    displayCode: "#AM-8604",
    title:
      "Bài tập lớn Python: Xây dựng mô hình dự đoán khách hàng rời bỏ (Churn Prediction) bằng Random Forest & XGBoost",
    subjectNote: "Khoa học dữ liệu · Bộ dữ liệu Telco 7.043 dòng trên Kaggle",
    studentBrief:
      "Cần làm sạch dữ liệu, xử lý mất cân bằng lớp bằng SMOTE, trực quan hóa EDA 6 biểu đồ đẹp, huấn luyện & so sánh 3 mô hình (Logistic, Random Forest, XGBoost) kèm ma trận nhầm lẫn và file báo cáo giải thích kết quả.",
    levelLabel: "Đại học (Năm 3–4)",
    deliverables: ["Jupyter Notebook .ipynb", "Báo cáo phân tích 12 trang"],
    postedAgo: "2 giờ trước",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 5 ngày",
    priceVnd: 1_650_000,
    workerStakeVnd: stakeOf(1_650_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3397",
  },
  {
    codeParam: "AM-8599",
    displayCode: "#AM-8599",
    title:
      "Giải 6 bài tập Excel Tài chính doanh nghiệp: Tính NPV, IRR, WACC và phân tích độ nhạy dự án đầu tư",
    subjectNote: "Tài chính doanh nghiệp · Giữ nguyên công thức động trên từng ô Excel",
    studentBrief:
      "Đề gồm 6 bài tính dòng tiền dự án mở rộng nhà xưởng (khấu hao đường thẳng, vốn lưu động ròng, thuế TNDN 20%) và lập bảng Data Table 2 chiều phân tích độ nhạy NPV theo sản lượng & chi phí vốn. Kèm lời giải thích ngắn để mình ôn thi.",
    levelLabel: "Đại học (Năm 2–3)",
    deliverables: ["File Excel có công thức động", "Tóm tắt công thức ôn tập"],
    postedAgo: "2 giờ trước",
    category: "slide",
    categoryLabel: "Slide & Bài lẻ",
    dueLabel: "Hạn giao: Còn 2 ngày",
    priceVnd: 320_000,
    workerStakeVnd: stakeOf(320_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3391",
  },
  {
    codeParam: "AM-8595",
    displayCode: "#AM-8595",
    title:
      "Xử lý dữ liệu bảng (Panel Data) trên Stata 18: 45 doanh nghiệp niêm yết 2019–2024, kiểm định FEM/REM/Hausman & FGLS",
    subjectNote: "Kinh tế lượng ứng dụng · Đã có sẵn bộ dữ liệu cân bằng từ FiinPro",
    studentBrief:
      "Nghiên cứu tác động của cấu trúc vốn tới ROA/ROE. Cần chạy thống kê mô tả, ma trận tương quan, kiểm định đa cộng tuyến VIF, lựa chọn mô hình Pool/FEM/REM, kiểm định phương sai sai số thay đổi, tự tương quan và khắc phục bằng FGLS.",
    levelLabel: "Cao học / Thạc sĩ",
    deliverables: ["File lệnh .do sạch", "File log kết quả & Word diễn giải"],
    postedAgo: "3 giờ trước",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 5 ngày",
    priceVnd: 1_900_000,
    workerStakeVnd: stakeOf(1_900_000),
    status: "working",
    statusLabel: "Đang làm · 60%",
    progressPct: 60,
    buyerAlias: "#K-3384",
    workerAlias: "#M-0419",
  },
  {
    codeParam: "AM-8591",
    displayCode: "#AM-8591",
    title:
      "Academic Essay 1.800 từ (tiếng Anh, chuẩn Harvard): Impact of Generative AI on Entry-Level Software Jobs",
    subjectNote: "Tiếng Anh học thuật · Yêu cầu tối thiểu 12 bài báo peer-reviewed từ 2022–2025",
    studentBrief:
      "Bài luận cần cấu trúc lập luận phản biện hai chiều (cơ hội tăng năng suất vs rủi ro cắt giảm vị trí junior), văn phong học thuật tự nhiên (không dùng câu sáo rỗng AI), trích dẫn trong bài chuẩn Harvard kèm danh mục tài liệu tham khảo.",
    levelLabel: "Chương trình Quốc tế",
    deliverables: ["Essay Word 1.800 từ", "Reference list chuẩn Harvard"],
    postedAgo: "4 giờ trước",
    category: "lang",
    categoryLabel: "Ngôn ngữ & Luận văn",
    dueLabel: "Hạn giao: Còn 4 ngày",
    priceVnd: 780_000,
    workerStakeVnd: stakeOf(780_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3379",
  },
  {
    codeParam: "AM-8586",
    displayCode: "#AM-8586",
    title:
      "Báo cáo phân tích báo cáo tài chính 3 năm (2022–2024) của Vinamilk (VNM): Thanh khoản, sinh lời & mô hình DuPont",
    subjectNote: "Phân tích tài chính · Số liệu từ BCTC hợp nhất kiểm toán của VNM",
    studentBrief:
      "Cần lập bảng tính Excel tổng hợp 14 chỉ số tài chính chính qua 3 năm, phân tích tách nhân tố ROE theo mô hình DuPont 3 bước và viết báo cáo nhận xét 15 trang có biểu đồ cột/đường trực quan.",
    levelLabel: "Đại học (Năm 3)",
    deliverables: ["Bảng tính Excel số liệu", "Báo cáo Word 15 trang"],
    postedAgo: "5 giờ trước",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 3 ngày",
    priceVnd: 690_000,
    workerStakeVnd: stakeOf(690_000),
    status: "working",
    statusLabel: "Đang làm · 80%",
    progressPct: 80,
    buyerAlias: "#K-3365",
    workerAlias: "#M-0624",
  },
  {
    codeParam: "AM-8582",
    displayCode: "#AM-8582",
    title:
      "Đồ án Cơ sở dữ liệu SQL Server: Thiết kế ERD 12 bảng cho phòng khám nha khoa kèm script truy vấn & báo cáo",
    subjectNote: "Hệ quản trị CSDL · SQL Server 2022 + chuẩn hóa 3NF",
    studentBrief:
      "Quản lý lịch hẹn, bệnh nhân, bác sĩ, hồ sơ điều trị, đơn thuốc và hóa đơn. Cần sơ đồ ERD & lược đồ quan hệ chuẩn 3NF, file script .sql tạo bảng + chèn dữ liệu mẫu + 15 câu truy vấn (View, Trigger, Stored Procedure) chạy không lỗi.",
    levelLabel: "Đại học (Năm 2–3)",
    deliverables: ["File .sql chạy mượt", "Sơ đồ ERD & Báo cáo 22 trang"],
    postedAgo: "6 giờ trước",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 6 ngày",
    priceVnd: 1_400_000,
    workerStakeVnd: stakeOf(1_400_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3351",
  },
  {
    codeParam: "AM-8578",
    displayCode: "#AM-8578",
    title:
      "Tổng quan tài liệu & khung lý thuyết Chương 2 khóa luận ngành Ngôn ngữ Anh (3.200 từ, trích dẫn APA 7th)",
    subjectNote: "Khóa luận tốt nghiệp · Đề tài ứng dụng shadowing luyện nói cho sinh viên năm nhất",
    studentBrief:
      "Mình đã duyệt xong đề cương Chương 1 với giảng viên hướng dẫn. Cần viết Chương 2 tổng hợp 18–20 công trình nghiên cứu quốc tế (2018–2025), chỉ ra khoảng trống nghiên cứu và vẽ sơ đồ khung khái niệm rõ ràng.",
    levelLabel: "Đại học (Năm 4)",
    deliverables: ["Bản thảo Chương 2 (Word)", "Bảng tổng hợp 20 bài báo"],
    postedAgo: "Hôm qua",
    category: "lang",
    categoryLabel: "Ngôn ngữ & Luận văn",
    dueLabel: "Đang chờ khách xem trước",
    priceVnd: 1_550_000,
    workerStakeVnd: stakeOf(1_550_000),
    status: "review",
    statusLabel: "Chờ khách xem trước · 95%",
    progressPct: 95,
    buyerAlias: "#K-3328",
    workerAlias: "#M-0812",
  },
  {
    codeParam: "AM-8573",
    displayCode: "#AM-8573",
    title:
      "Viết bài phân tích tình huống (Case Study 1.800 từ) môn Quản trị chuỗi cung ứng: Tối ưu tồn kho chuỗi cửa hàng tiện lợi",
    subjectNote: "Logistics & Chuỗi cung ứng · Áp dụng mô hình EOQ & phân loại ABC",
    studentBrief:
      "Đề bài cho sẵn bảng số liệu 30 mã hàng tồn kho (sản lượng bán, chi phí đặt hàng, chi phí lưu kho). Cần tính phân loại ABC, điểm đặt hàng lại ROP và viết phân tích đề xuất giảm tồn kho hàng cận date.",
    levelLabel: "Đại học (Năm 3)",
    deliverables: ["File Word phân tích", "Sheet Excel tính EOQ & ABC"],
    postedAgo: "Hôm qua",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 3 ngày",
    priceVnd: 420_000,
    workerStakeVnd: stakeOf(420_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3319",
  },
  {
    codeParam: "AM-8569",
    displayCode: "#AM-8569",
    title:
      "Phân tích định lượng luận văn Thạc sĩ Tài chính – Ngân hàng trên SmartPLS 4 (310 mẫu): Mô hình đo lường & cấu trúc SEM",
    subjectNote: "Luận văn Thạc sĩ · Đề tài chấp nhận dịch vụ ngân hàng số của khách hàng cá nhân",
    studentBrief:
      "Cần kiểm định độ tin cậy tổng hợp CR, AVE, giá trị phân biệt HTMT, đánh giá đa cộng tuyến VIF, chạy Bootstrap 5.000 mẫu kiểm định 7 giả thuyết + phân tích vai trò trung gian và viết trọn bộ Chương 4 theo chuẩn trường.",
    levelLabel: "Cao học / Thạc sĩ",
    deliverables: ["Project SmartPLS 4", "Báo cáo Chương 4 hoàn chỉnh"],
    postedAgo: "Hôm qua",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 7 ngày",
    priceVnd: 2_800_000,
    workerStakeVnd: stakeOf(2_800_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3304",
  },
] as const;

export function filterShowcaseOrders(
  category: ShowcaseCategory
): readonly ShowcaseOrder[] {
  if (category === "all") {
    return SHOWCASE_ORDERS;
  }
  return SHOWCASE_ORDERS.filter((item) => item.category === category);
}

export function findOpenShowcaseOrder(
  codeParam: unknown
): ShowcaseOrder | null {
  if (typeof codeParam !== "string" || !/^AM-\d{4}$/.test(codeParam)) {
    return null;
  }
  const found = SHOWCASE_ORDERS.find(
    (item) => item.codeParam === codeParam && item.status === "open"
  );
  return found ?? null;
}
