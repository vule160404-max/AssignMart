import { BRAND_CONFIG } from "@/config/brand";

export type ShowcaseCategory = "all" | "econ" | "tech" | "lang";

export type ShowcaseOrderStatus = "open" | "working" | "review";

export interface ShowcaseOrder {
  codeParam: string;
  displayCode: string;
  title: string;
  subjectNote: string;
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
  { id: "econ", label: "Kinh tế & Quản trị" },
  { id: "tech", label: "CNTT & Dữ liệu" },
  { id: "lang", label: "Ngôn ngữ & Luận văn" },
] as const;

function stakeOf(priceVnd: number): number {
  return Math.round(priceVnd * BRAND_CONFIG.workerStakeRate);
}

export const SHOWCASE_ORDERS: readonly ShowcaseOrder[] = [
  {
    codeParam: "AM-8524",
    displayCode: "#AM-8524",
    title: "Căn chỉnh bố cục và hiệu ứng 14 trang Slide thuyết trình nhóm",
    subjectNote: "Quản trị học · Có sẵn nội dung thô trên PowerPoint",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 2 ngày",
    priceVnd: 200_000,
    workerStakeVnd: stakeOf(200_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3142",
  },
  {
    codeParam: "AM-8521",
    displayCode: "#AM-8521",
    title: "Giải bài tập Excel tài chính doanh nghiệp (NPV, IRR, dòng tiền)",
    subjectNote: "Tài chính doanh nghiệp · Giữ nguyên công thức từng ô",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 3 ngày",
    priceVnd: 280_000,
    workerStakeVnd: stakeOf(280_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3136",
  },
  {
    codeParam: "AM-8518",
    displayCode: "#AM-8518",
    title: "Tiểu luận Kinh tế vĩ mô 2.200 từ về chính sách tiền tệ",
    subjectNote: "Kinh tế vĩ mô · Trích dẫn chuẩn APA, số liệu Tổng cục Thống kê",
    category: "econ",
    categoryLabel: "Kinh tế & Quản trị",
    dueLabel: "Hạn giao: Còn 4 ngày",
    priceVnd: 550_000,
    workerStakeVnd: stakeOf(550_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3118",
  },
  {
    codeParam: "AM-8512",
    displayCode: "#AM-8512",
    title: "Chạy mô hình SPSS & Stata cho 240 mẫu khảo sát kèm nhận xét",
    subjectNote: "Phân tích dữ liệu · Kiểm định độ tin cậy, nhân tố và hồi quy",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 4 ngày",
    priceVnd: 1_200_000,
    workerStakeVnd: stakeOf(1_200_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3108",
  },
  {
    codeParam: "AM-8507",
    displayCode: "#AM-8507",
    title: "Bài luận tiếng Anh học thuật 1.800 từ chủ đề hành vi tiêu dùng số",
    subjectNote: "Tiếng Anh học thuật · Kèm danh mục 12 tài liệu tham khảo",
    category: "lang",
    categoryLabel: "Ngôn ngữ & Luận văn",
    dueLabel: "Hạn giao: Còn 5 ngày",
    priceVnd: 750_000,
    workerStakeVnd: stakeOf(750_000),
    status: "working",
    statusLabel: "Đang làm · 65%",
    progressPct: 65,
    buyerAlias: "#K-3084",
    workerAlias: "#M-0419",
  },
  {
    codeParam: "AM-8503",
    displayCode: "#AM-8503",
    title: "Đồ án Python phân tích dữ liệu bán lẻ kèm biểu đồ và báo cáo",
    subjectNote: "Khoa học dữ liệu · Sổ tay lệnh sạch, chạy mượt từ đầu tới cuối",
    category: "tech",
    categoryLabel: "CNTT & Dữ liệu",
    dueLabel: "Hạn giao: Còn 6 ngày",
    priceVnd: 2_400_000,
    workerStakeVnd: stakeOf(2_400_000),
    status: "open",
    statusLabel: "Đã giữ đủ tiền · Chờ nhận",
    progressPct: 0,
    buyerAlias: "#K-3052",
  },
  {
    codeParam: "AM-8496",
    displayCode: "#AM-8496",
    title: "Tổng quan tài liệu và khung lý thuyết khóa luận ngành Ngôn ngữ Anh",
    subjectNote: "Khóa luận tốt nghiệp · 3.500 từ, tổng hợp 20 nghiên cứu quốc tế",
    category: "lang",
    categoryLabel: "Ngôn ngữ & Luận văn",
    dueLabel: "Đang chờ khách đọc duyệt",
    priceVnd: 1_600_000,
    workerStakeVnd: stakeOf(1_600_000),
    status: "review",
    statusLabel: "Đang đọc bài · 90%",
    progressPct: 90,
    buyerAlias: "#K-2991",
    workerAlias: "#M-0812",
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
