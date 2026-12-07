import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import {
  assertUsernameAvailable,
  generateUniquePublicCode,
  validateMentorEnglishUsername,
} from "@/lib/auth";
import {
  generateOrderCode,
  generatePaymentCode,
  toSafeVndNumber,
} from "@/lib/codes";
import {
  CLIENT_TIER_TABLE,
  resolveClientTierBySpend,
  type TierLevelNumber,
} from "@/lib/member-tiers";
import { ensureWallet } from "@/modules/ledger/escrow.service";
import { recordUserActivity } from "@/modules/activity/activity.service";

export const COMMUNITY_SEED_EMAIL_SUFFIX = "@community.assignmart.internal";

export const DEFAULT_VIRTUAL_SEED_INSTRUCTIONS =
  "Yêu cầu chi tiết bám sát mô tả đề bài phía trên. Cố vấn nhận đơn có thể trao đổi thêm về bố cục, dữ liệu và tiêu chí trình bày trực tiếp trong phòng làm việc.";

export function isVirtualSeedEmail(email?: string | null): boolean {
  return Boolean(email && email.endsWith(COMMUNITY_SEED_EMAIL_SUFFIX));
}

export function sanitizeSeedPrivateInstructionsForMentor(
  privateInstructions: string | null | undefined,
  publicSummary?: string | null
): string {
  const raw = (privateInstructions ?? "").trim();
  if (
    !raw ||
    raw.includes("Đơn trưng bày cộng đồng") ||
    raw.includes("SEED_META:")
  ) {
    const summaryHint = (publicSummary ?? "").trim();
    return summaryHint
      ? `${DEFAULT_VIRTUAL_SEED_INSTRUCTIONS}\n\nTóm tắt trọng tâm: ${summaryHint}`
      : DEFAULT_VIRTUAL_SEED_INSTRUCTIONS;
  }
  return raw;
}

export type ShowcaseGroupKey = "slide" | "econ" | "tech" | "lang";

export interface SeedOrderMetaJson {
  seedV1: true;
  clientTierLevel: TierLevelNumber;
  simulatedMentorCode?: string | null;
  deliverables?: string[];
}

export interface CommunityBoardOrderDto {
  id: string;
  orderCode: string;
  title: string;
  publicSummary: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  showcaseGroup: ShowcaseGroupKey;
  academicLevel: string;
  orderAmount: number;
  workerStakeVnd: number;
  status: string;
  boardStatus: "open" | "working" | "review" | "settled";
  statusLabelVi: string;
  progressPct: number;
  buyerPublicCode: string;
  buyerUsername: string | null;
  buyerTierLevel: TierLevelNumber;
  buyerTierBadgeVi: string;
  workerAlias: string | null;
  deliverables: string[];
  createdAt: string;
  deadlineAt: string;
  isSeedShowcase: boolean;
}

interface NaturalPostTemplate {
  categorySlug: string;
  academicLevel: "UNDERGRAD" | "MASTER" | "DOCTORAL" | "OTHER";
  title: string;
  publicSummary: string;
  orderAmount: number;
  deliverables: string[];
  preferredTier: TierLevelNumber;
}

const NATURAL_USERNAME_CANDIDATES = [
  "linhng2k4",
  "minhduc03",
  "thaoanhueh",
  "huytran99",
  "khanhvyftu",
  "namle2002",
  "phuongthao2k3",
  "hoanglongbk",
  "ngocmaiufm",
  "tuananhneu",
  "baothy2004",
  "quanghuy98",
  "myduyen2k3",
  "anhkhoa01",
  "camtu2003",
  "ducmanhmba",
  "thanhha97",
  "giahan2k5",
  "kietvo2k4",
  "trangpham02",
  "minhanhneu",
  "quocbao2k3",
  "thuylinh01",
  "hoangnamftu",
  "yennhi2004",
  "haidang02",
  "khanhlinh2k4",
  "bichngoc03",
  "giabao2003",
  "trucquynh04",
  "dinhkhoi01",
  "lananhmba",
  "thanhdat2k3",
  "nhuquynh04",
  "minhtriet99",
  "thuyduong02",
] as const;

const USERNAME_PREFIXES = [
  "minh",
  "linh",
  "thao",
  "huy",
  "nam",
  "trang",
  "khoa",
  "vy",
  "long",
  "anh",
  "ngoc",
  "tuan",
  "quynh",
  "bao",
  "dat",
  "ha",
] as const;

const USERNAME_SUFFIXES = [
  "ng",
  "tran",
  "le",
  "pham",
  "vo",
  "ueh",
  "neu",
  "ftu",
  "bk",
  "ufm",
  "mba",
  "hn",
  "sg",
] as const;

const SIMULATED_MENTOR_CODES = [
  "M-108",
  "M-214",
  "M-309",
  "M-412",
  "M-167",
  "M-285",
  "M-356",
  "M-504",
] as const;

/**
 * Handcrafted Vietnamese posts written in diverse, realistic student & working-learner voices
 * (varied sentence structure, natural student shorthand mixed subtly, realistic budgets, zero AI/bot phrasing).
 */
const NATURAL_SEED_TEMPLATES: readonly NaturalPostTemplate[] = [
  {
    categorySlug: "thong-ke-kinh-te-luong",
    academicLevel: "UNDERGRAD",
    title:
      "Cần ng hướng dẫn chạy lại EFA + hồi quy SPSS bài khảo sát 235 phiếu môn NCKH",
    publicSummary:
      "mình gom đủ 235 phiếu khảo sát sv ở tphcm rồi mà chạy cronbach alpha vs EFA trên spss cứ bị nhảy lộn nhân tố ở biến niềm tin. cần b nào rành xử lý sạch lại bộ data giúp m cho ra bảng chuẩn + giải thích ngắn cách đọc chỉ số để t6 nhóm báo cáo gv ạ",
    orderAmount: 850_000,
    deliverables: ["File dữ liệu .sav & output .spv", "Ghi chú giải thích bảng kết quả"],
    preferredTier: 1,
  },
  {
    categorySlug: "kinh-te-quan-tri",
    academicLevel: "UNDERGRAD",
    title:
      "Chỉnh lại bố cục 15 slide thuyết trình nhóm môn Quản trị chiến lược trước tối mai",
    publicSummary:
      "nhóm e đã soạn xong hết nội dung phân tích SWOT với chuỗi giá trị trên word rồi nhg ghép vào ppt nhìn nhiều chữ quá bị cô góp ý. cần tìm bạn thiết kế lại 15 slide gọn gàng tone xanh đậm, vẽ lại 2 biểu đồ thị phần cho sáng sủa dễ thuyết trình là đc ạ",
    orderAmount: 240_000,
    deliverables: ["File PowerPoint .pptx chỉnh được", "Bản xuất PDF"],
    preferredTier: 1,
  },
  {
    categorySlug: "tai-chinh-ke-toan",
    academicLevel: "MASTER",
    title:
      "Tìm cố vấn hướng dẫn chạy FEM REM Hausman và xử lý phương sai thay đổi trên Stata",
    publicSummary:
      "Mình đang làm đề tài cao học về cấu trúc vốn của 48 doanh nghiệp sản xuất trên HOSE giai đoạn 2019-2024 (đã nhập sẵn bảng excel cân đối). Cần anh/chị rành Stata hướng dẫn bộ lệnh do-file, kiểm định khuyết tật dùng FGLS và định hướng cách viết nhận xét kinh tế.",
    orderAmount: 1_450_000,
    deliverables: ["Do-file & log kết quả Stata", "Hướng dẫn diễn giải các biến có ý nghĩa"],
    preferredTier: 2,
  },
  {
    categorySlug: "cntt-khoa-hoc-du-lieu",
    academicLevel: "UNDERGRAD",
    title:
      "Nhờ xem giúp lỗi mô hình Random Forest bị overfit + hướng dẫn viết báo cáo (Python)",
    publicSummary:
      "bài tập lớn môn học máy dùng tập dữ liệu dự đoán rời bỏ dịch vụ ~6k dòng, e chạy trên colab mà tập train 99% sang tập test tụt còn 69%. cần người có kinh nghiệm hướng dẫn cân bằng mẫu SMOTE, tune lại tham số vs giải thích phần confusion matrix để e hiểu đi vấn đáp",
    orderAmount: 1_100_000,
    deliverables: ["File Jupyter Notebook .ipynb chạy sạch", "Tóm tắt giải thích thuật toán"],
    preferredTier: 2,
  },
  {
    categorySlug: "kinh-te-quan-tri",
    academicLevel: "UNDERGRAD",
    title:
      "Định hướng dàn ý chi tiết + sửa trích dẫn APA7 tiểu luận Hành vi khách hàng ~2500 từ",
    publicSummary:
      "Đề yêu cầu phân tích yếu tố ảnh hưởng quyết định mua mỹ phẩm xanh của Gen Z có đối chiếu ít nhất 8 tài liệu gần đây. Mình mới gạch ý sơ bộ chưa biết nối lập luận sao cho chặt, cần cố vấn lên khung chi tiết từng phần và hướng dẫn cách trích nguồn chuẩn APA 7 không dính văn mẫu AI.",
    orderAmount: 450_000,
    deliverables: ["Khung lập luận chi tiết trên Word", "Danh mục tài liệu tham khảo chuẩn APA 7"],
    preferredTier: 1,
  },
  {
    categorySlug: "tai-chinh-ke-toan",
    academicLevel: "UNDERGRAD",
    title:
      "Hướng dẫn giải chi tiết 5 bài tập Excel Tài chính doanh nghiệp (NPV, IRR, WACC)",
    publicSummary:
      "mình có bộ bài tập về thẩm định dự án đầu tư mở rộng dây chuyền (tính khấu hao, dòng tiền tự do FCF với bảng độ nhạy 2 chiều). cần b nào làm mẫu công thức động trên từng ô excel kèm giải thích từng bước tính để cuối tuần m ôn kiểm tra trên lớp",
    orderAmount: 300_000,
    deliverables: ["File Excel giữ nguyên công thức động", "Note giải thích công thức từng câu"],
    preferredTier: 1,
  },
  {
    categorySlug: "ngon-ngu-dich-thuat",
    academicLevel: "MASTER",
    title:
      "Cần cố vấn rà soát học thuật & chỉnh lập luận bài Essay 2200 words ngành Supply Chain",
    publicSummary:
      "Mình theo chương trình liên kết bằng tiếng Anh, đã viết bản nháp khoảng 1900 từ về rủi ro chuỗi cung ứng lạnh nhưng giảng viên nhận xét phần critical discussion còn mỏng và hơi thiên về mô tả. Cần người có kinh nghiệm bài quốc tế góp ý sâu cấu trúc đoạn và hiệu đính ngôn ngữ học thuật.",
    orderAmount: 1_250_000,
    deliverables: ["File Word Track Changes góp ý chi tiết", "Bản hoàn chỉnh sạch lỗi học thuật"],
    preferredTier: 3,
  },
  {
    categorySlug: "de-cuong-phuong-phap-nckh",
    academicLevel: "MASTER",
    title:
      "Hỗ trợ xây dựng khung lý thuyết & thang đo bảng hỏi đề cương luận văn Quản trị nhân sự",
    publicSummary:
      "Đi làm cả ngày tối mới ngồi viết được nên mình đang bị kẹt phần lược khảo nghiên cứu nước ngoài giai đoạn 2021-2025 cho đề tài gắn kết nhân viên ngành ngân hàng. Cần cố vấn định hướng mô hình nghiên cứu 5 biến và góp ý bảng hỏi khảo sát 25 biến quan sát.",
    orderAmount: 1_800_000,
    deliverables: ["Đề cương chương 1-2 tham khảo", "Bảng tổng hợp thang đo gốc có nguồn"],
    preferredTier: 3,
  },
  {
    categorySlug: "thong-ke-kinh-te-luong",
    academicLevel: "UNDERGRAD",
    title:
      "Hướng dẫn chạy mô hình PLS-SEM trên SmartPLS 4 cho bài nghiên cứu 190 mẫu",
    publicSummary:
      "nhóm mình làm đề tài thương mại điện tử có biến trung gian, đã nhập sẵn file csv 190 dòng mà đưa vào smartpls 4 bị báo đỏ chỉ số HTMT với AVE ở 1 biến. cần tìm anh/chị hướng dẫn cách loại biến xấu hợp lý + xuất hình mô hình bootstrapping chuẩn để đưa vào báo cáo",
    orderAmount: 950_000,
    deliverables: ["Project xuất từ SmartPLS 4", "Hướng dẫn đọc bảng Outer Loadings & Path"],
    preferredTier: 2,
  },
  {
    categorySlug: "cntt-khoa-hoc-du-lieu",
    academicLevel: "UNDERGRAD",
    title:
      "Tìm người hướng dẫn tối ưu câu truy vấn SQL + vẽ lại ERD cho đồ án môn Cơ sở dữ liệu",
    publicSummary:
      "đồ án quản lý đặt lịch phòng khám của e gồm 11 bảng trên PostgreSQL, phần báo cáo doanh thu theo tháng viết truy vấn lồng nhau chạy chậm vs sơ đồ ERD thầy bảo chưa đạt chuẩn 3NF. nhờ anh nào xem giúp chuẩn hóa lại các bảng + giải thích cách đánh index cho đúng ạ",
    orderAmount: 420_000,
    deliverables: ["Sơ đồ ERD chuẩn 3NF", "File script .sql kèm chú thích"],
    preferredTier: 1,
  },
  {
    categorySlug: "ky-thuat-tu-dong-hoa",
    academicLevel: "UNDERGRAD",
    title:
      "Cần hướng dẫn chỉnh bộ điều khiển PID trên MATLAB Simulink cho hệ thống bồn nước đôi",
    publicSummary:
      "Mình đã dựng xong khối phương trình vi phân trên Simulink nhưng đáp ứng bậc thang đang bị vọt lố hơn 35% và lâu xác lập. Cần bạn rành điều khiển tự động hướng dẫn cách chỉnh Kp Ki Kd + xuất đồ thị so sánh trước và sau khi tối ưu để chèn vào thuyết minh.",
    orderAmount: 650_000,
    deliverables: ["File mô phỏng .slx & script .m", "Giải thích cách chọn thông số PID"],
    preferredTier: 1,
  },
  {
    categorySlug: "kinh-te-quan-tri",
    academicLevel: "UNDERGRAD",
    title:
      "Nhờ định hướng giải case study môn Quản trị chuỗi cung ứng (tính EOQ & tồn kho an toàn)",
    publicSummary:
      "case tiếng anh dài 4 trang về bài toán đặt hàng linh kiện theo mùa vụ có chiết khấu theo sản lượng. m đọc hiểu đề rồi mà phân vân cách tính safety stock khi cả nhu cầu lẫn lead time đều biến thiên, cần người hướng dẫn chi tiết từng bước tính trên excel nhé",
    orderAmount: 350_000,
    deliverables: ["Bảng tính Excel chi tiết từng phương án", "Tóm tắt lập luận chọn phương án tối ưu"],
    preferredTier: 2,
  },
  {
    categorySlug: "ngon-ngu-dich-thuat",
    academicLevel: "UNDERGRAD",
    title:
      "Góp ý cấu trúc & sửa diễn đạt bài Literature Review 1500 từ môn Phương pháp nghiên cứu",
    publicSummary:
      "mình học ngành ngôn ngữ anh năm 3, đang tổng hợp 12 bài báo về ứng dụng flashcards trong việc học từ vựng chuyên ngành. nhờ cô/anh/chị hướng dẫn cách gom nhóm theo chủ đề (thematic review) thay vì tóm tắt rời từng bài và sửa lỗi ngữ pháp học thuật giúp m",
    orderAmount: 520_000,
    deliverables: ["Bản sửa chi tiết kèm nhận xét lề", "Gợi ý cách viết câu chuyển đoạn"],
    preferredTier: 1,
  },
  {
    categorySlug: "tai-chinh-ke-toan",
    academicLevel: "MASTER",
    title:
      "Hướng dẫn dựng mô hình định giá DCF & so sánh P/E cho báo cáo phân tích cổ phiếu ngành thép",
    publicSummary:
      "Mình cần hoàn thiện bài tập nhóm môn Phân tích đầu tư chứng khoán: dự phóng báo cáo tài chính 5 năm từ số liệu kiểm toán 2021-2025, tính WACC thực tế thị trường Việt Nam và định giá hợp lý. Cần cố vấn rà lại logic liên kết 3 bảng BCTC trên Excel cho khớp cân đối.",
    orderAmount: 1_600_000,
    deliverables: ["File Financial Model Excel 3-statement", "Ghi chú giả định dự phóng"],
    preferredTier: 3,
  },
  {
    categorySlug: "de-cuong-phuong-phap-nckh",
    academicLevel: "UNDERGRAD",
    title:
      "Chỉnh định dạng Word tự động (mục lục, danh mục bảng hình, trích dẫn) khóa luận 65 trang",
    publicSummary:
      "bài khóa luận mình viết xong hết nội dung rồi mà căn lề, đánh số trang la mã ở phần đầu với số 1,2 ở chương 1 cứ bị nhảy loạn xạ khi xuất pdf. cần b nào làm quen tay chỉnh chuẩn quy định trình bày của trường trong tối nay giúp mình với, ngân sách 200k ạ",
    orderAmount: 200_000,
    deliverables: ["File .docx định dạng chuẩn tự động", "File .pdf kiểm tra không lệch trang"],
    preferredTier: 1,
  },
  {
    categorySlug: "cntt-khoa-hoc-du-lieu",
    academicLevel: "UNDERGRAD",
    title:
      "Hướng dẫn trực quan hóa dashboard 6 biểu đồ bằng Power BI từ file bán hàng 40k dòng",
    publicSummary:
      "Mình có sẵn file excel dữ liệu bán lẻ siêu thị 2 năm, cần người hướng dẫn tạo bảng Calendar chuẩn, viết 5 hàm DAX tính tăng trưởng cùng kỳ YoY và bố trí 1 trang dashboard nhìn chuyên nghiệp để tuần sau thuyết trình cuối kỳ môn BI.",
    orderAmount: 550_000,
    deliverables: ["File .pbix kèm công thức DAX rõ ràng", "Giải thích ngắn ý nghĩa từng chỉ số"],
    preferredTier: 2,
  },
] as const;

const DEFAULT_CATEGORIES_FALLBACK = [
  {
    slug: "thong-ke-kinh-te-luong",
    name: "Thống kê & Kinh tế lượng (SPSS / Stata / R / EViews)",
    sortOrder: 1,
    icon: "BarChart3",
  },
  {
    slug: "kinh-te-quan-tri",
    name: "Kinh tế & Quản trị Kinh doanh",
    sortOrder: 2,
    icon: "Briefcase",
  },
  {
    slug: "tai-chinh-ke-toan",
    name: "Tài chính - Ngân hàng & Kế toán Kiểm toán",
    sortOrder: 3,
    icon: "Landmark",
  },
  {
    slug: "cntt-khoa-hoc-du-lieu",
    name: "CNTT, AI & Khoa học Dữ liệu (Python / ML)",
    sortOrder: 4,
    icon: "Cpu",
  },
  {
    slug: "ky-thuat-tu-dong-hoa",
    name: "Kỹ thuật, Cơ điện tử & Mô phỏng (MATLAB / Simulink)",
    sortOrder: 5,
    icon: "Cog",
  },
  {
    slug: "ngon-ngu-dich-thuat",
    name: "Ngôn ngữ & Hiệu đính Bài báo Quốc tế (ISI / Scopus)",
    sortOrder: 6,
    icon: "Languages",
  },
  {
    slug: "de-cuong-phuong-phap-nckh",
    name: "Đề cương, Tổng quan Tài liệu & Phương pháp NCKH",
    sortOrder: 7,
    icon: "BookOpenCheck",
  },
] as const;

export function mapCategorySlugToShowcaseGroup(slug: string): ShowcaseGroupKey {
  if (
    slug === "cntt-khoa-hoc-du-lieu" ||
    slug === "thong-ke-kinh-te-luong" ||
    slug === "ky-thuat-tu-dong-hoa"
  ) {
    return "tech";
  }
  if (slug === "kinh-te-quan-tri" || slug === "tai-chinh-ke-toan") {
    return "econ";
  }
  if (
    slug === "ngon-ngu-dich-thuat" ||
    slug === "de-cuong-phuong-phap-nckh"
  ) {
    return "lang";
  }
  return "slide";
}

function encodeSeedMeta(meta: SeedOrderMetaJson): string {
  return `SEED_META:${JSON.stringify(meta)}`;
}

export function decodeSeedMeta(raw?: string | null): SeedOrderMetaJson | null {
  if (!raw || !raw.startsWith("SEED_META:")) return null;
  try {
    const parsed = JSON.parse(raw.slice("SEED_META:".length)) as Partial<SeedOrderMetaJson>;
    if (!parsed || parsed.seedV1 !== true) return null;
    const tier: TierLevelNumber =
      parsed.clientTierLevel === 2 || parsed.clientTierLevel === 3
        ? parsed.clientTierLevel
        : 1;
    return {
      seedV1: true,
      clientTierLevel: tier,
      simulatedMentorCode: parsed.simulatedMentorCode ?? null,
      deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables : [],
    };
  } catch {
    return null;
  }
}

async function ensureCategoriesReady() {
  const existing = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
  });
  if (existing.length > 0) {
    return existing;
  }
  for (const cat of DEFAULT_CATEGORIES_FALLBACK) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  return prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
}

/**
 * Generates a realistic, non-colliding lowercase alphanumeric Vietnamese username (`^[a-z0-9]{3,24}$`)
 * checked directly against both `User.username` and `MentorProfile.username`.
 */
export async function generateAvailableSeedUsername(): Promise<string> {
  const shuffled = [...NATURAL_USERNAME_CANDIDATES].sort(
    () => Math.random() - 0.5
  );
  for (const candidate of shuffled) {
    try {
      await assertUsernameAvailable(candidate);
      return candidate;
    } catch {
      // Already taken in DB -> try next
    }
  }

  for (let attempt = 0; attempt < 50; attempt++) {
    const p =
      USERNAME_PREFIXES[crypto.randomInt(0, USERNAME_PREFIXES.length)];
    const s =
      USERNAME_SUFFIXES[crypto.randomInt(0, USERNAME_SUFFIXES.length)];
    const num = String(crypto.randomInt(10, 2006));
    const candidate = `${p}${s}${num}`.slice(0, 22).toLowerCase();
    const valid = validateMentorEnglishUsername(candidate);
    if (!valid.valid || !valid.normalized) continue;
    try {
      await assertUsernameAvailable(valid.normalized);
      return valid.normalized;
    } catch {
      // Keep searching
    }
  }

  return `sv${crypto.randomInt(100000, 999999)}`;
}

async function generateAvailableCustomOrRandomPublicCode(
  requestedCode?: string | null
): Promise<string> {
  if (requestedCode && requestedCode.trim()) {
    const cleaned = requestedCode.trim().toUpperCase().replace(/^#+/, "");
    const normalized = cleaned.startsWith("K-") ? cleaned : `K-${cleaned}`;
    if (!/^K-\d{4,6}$/.test(normalized)) {
      throw new Error(
        "Mã khách hàng phải có dạng K-xxxx (4–6 chữ số, ví dụ: K-4821)."
      );
    }
    const taken = await prisma.user.findUnique({
      where: { publicCode: normalized },
      select: { id: true },
    });
    if (taken) {
      throw new Error(
        `Mã khách hàng #${normalized} đã tồn tại trong CSDL, vui lòng bấm Random mã mới.`
      );
    }
    return normalized;
  }
  return generateUniquePublicCode("CLIENT");
}

async function getSeedAccountPasswordHash(): Promise<string> {
  // Constant non-bcrypt sentinel: virtual Google-only seed accounts never use password auth (0ms CPU)
  return "!VIRTUAL_LOCKED_NO_PASSWORD!";
}

/**
 * Creates a permanent seed User in the DB (reserving both `publicCode` and `username` forever)
 * plus a realistic community Order without touching real Wallet/Ledger balances.
 */
export async function createSeedCommunityOrder(params: {
  customUsername?: string | null;
  customPublicCode?: string | null;
  clientTierLevel?: TierLevelNumber;
  categorySlug: string;
  academicLevel?: string;
  title: string;
  publicSummary: string;
  orderAmount: number;
  status?:
    | "FUNDED_PENDING_APPROVAL"
    | "PUBLISHED_OPEN"
    | "IN_PROGRESS"
    | "DELIVERED_AWAITING_CLIENT"
    | "SETTLED";
  deliverables?: string[];
  minutesAgoCreated?: number;
  deadlineHoursFromNow?: number;
}) {
  const categories = await ensureCategoriesReady();
  const category =
    categories.find((c) => c.slug === params.categorySlug) ?? categories[0];
  if (!category) {
    throw new Error("Chưa có danh mục môn học trong cơ sở dữ liệu.");
  }

  let finalUsername: string;
  if (params.customUsername && params.customUsername.trim()) {
    const check = validateMentorEnglishUsername(
      params.customUsername.trim().replace(/^@+/, "")
    );
    if (!check.valid || !check.normalized) {
      throw new Error(check.error || "Username không hợp lệ.");
    }
    await assertUsernameAvailable(check.normalized);
    finalUsername = check.normalized;
  } else {
    finalUsername = await generateAvailableSeedUsername();
  }

  const finalPublicCode = await generateAvailableCustomOrRandomPublicCode(
    params.customPublicCode
  );

  const cleanTitle = params.title.trim();
  const cleanSummary = params.publicSummary.trim();
  if (cleanTitle.length < 10 || cleanSummary.length < 20) {
    throw new Error(
      "Tiêu đề (≥ 10 ký tự) và nội dung tóm tắt (≥ 20 ký tự) không được quá ngắn."
    );
  }

  const safeAmount = Math.max(
    200_000,
    Math.min(15_000_000, Math.round(params.orderAmount / 10_000) * 10_000)
  );
  const status = params.status ?? "PUBLISHED_OPEN";
  const tierLevel: TierLevelNumber =
    params.clientTierLevel === 2 || params.clientTierLevel === 3
      ? params.clientTierLevel
      : 1;

  const minsAgo = Math.max(
    3,
    params.minutesAgoCreated ?? crypto.randomInt(12, 540)
  );
  const createdAt = new Date(Date.now() - minsAgo * 60 * 1000);
  const deadlineHours = Math.max(
    18,
    params.deadlineHoursFromNow ?? crypto.randomInt(36, 132)
  );
  const deadlineAt = new Date(createdAt.getTime() + deadlineHours * 3600 * 1000);

  const isUnclaimedStage =
    status === "PUBLISHED_OPEN" || status === "FUNDED_PENDING_APPROVAL";
  const simulatedMentorCode = isUnclaimedStage
    ? null
    : SIMULATED_MENTOR_CODES[
        crypto.randomInt(0, SIMULATED_MENTOR_CODES.length)
      ];

  const passwordHash = await getSeedAccountPasswordHash();

  let orderCode = generateOrderCode(createdAt);
  for (let i = 0; i < 10; i++) {
    const exists = await prisma.order.findUnique({
      where: { orderCode },
      select: { id: true },
    });
    if (!exists) break;
    orderCode = generateOrderCode(createdAt);
  }

  let paymentCode = generatePaymentCode("ORDER");
  for (let i = 0; i < 10; i++) {
    const exists = await prisma.order.findUnique({
      where: { paymentCode },
      select: { id: true },
    });
    if (!exists) break;
    paymentCode = generatePaymentCode("ORDER");
  }

  const metaJson: SeedOrderMetaJson = {
    seedV1: true,
    clientTierLevel: tierLevel,
    simulatedMentorCode,
    deliverables:
      params.deliverables && params.deliverables.length > 0
        ? params.deliverables
        : ["Tài liệu hướng dẫn chi tiết", "Ghi chú giải thích phương pháp"],
  };

  const result = await prisma.$transaction(async (tx) => {
    const seedUser = await tx.user.create({
      data: {
        email: `seed.${finalUsername}.${crypto.randomInt(100, 999)}${COMMUNITY_SEED_EMAIL_SUFFIX}`,
        passwordHash,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: finalPublicCode,
        username: finalUsername,
        onboardingCompleted: true,
        wallet: {
          create: {
            availableBalance: 0n,
            lockedClientEscrow: 0n,
            lockedMentorBond: 0n,
            pendingClearance: 0n,
          },
        },
      },
    });

    const seedOrder = await tx.order.create({
      data: {
        orderCode,
        paymentCode,
        clientId: seedUser.id,
        categoryId: category.id,
        academicLevel: params.academicLevel || "UNDERGRAD",
        title: cleanTitle,
        publicSummary: cleanSummary,
        privateInstructions: `${DEFAULT_VIRTUAL_SEED_INSTRUCTIONS}\n\nĐầu ra mong muốn: ${metaJson.deliverables?.join(", ") || "Tài liệu hướng dẫn hoàn chỉnh"}.`,
        orderAmount: BigInt(safeAmount),
        escrowLockedAmount: 0n, // Keeps real platform accounting ledger 100% untouched
        platformFeeBps: 2000,
        mentorBondAmount: BigInt(Math.round(safeAmount * 0.15)),
        mentorBondLocked: !isUnclaimedStage,
        status,
        approvalNote: encodeSeedMeta(metaJson),
        viewsCount: crypto.randomInt(9, 64),
        deadlineAt,
        claimedAt: !isUnclaimedStage
          ? new Date(createdAt.getTime() + 25 * 60 * 1000)
          : null,
        deliveredAt:
          status === "DELIVERED_AWAITING_CLIENT" || status === "SETTLED"
            ? new Date(Date.now() - crypto.randomInt(20, 180) * 60 * 1000)
            : null,
        settledAt:
          status === "SETTLED"
            ? new Date(Date.now() - crypto.randomInt(5, 90) * 60 * 1000)
            : null,
        createdAt,
      },
      include: {
        category: true,
      },
    });

    return { seedUser, seedOrder };
  });

  return {
    orderCode: result.seedOrder.orderCode,
    publicCode: result.seedUser.publicCode,
    username: result.seedUser.username,
    clientTierLevel: tierLevel,
    title: result.seedOrder.title,
    orderAmount: safeAmount,
    status: result.seedOrder.status,
  };
}

/**
 * Generates N diverse, non-duplicate natural community orders in one call.
 */
export async function generateBatchNaturalSeedOrders(count: number) {
  const safeCount = Math.max(1, Math.min(12, Math.floor(count || 1)));
  const existingSeedTitles = new Set(
    (
      await prisma.order.findMany({
        where: {
          client: { email: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
        },
        select: { title: true },
        take: 100,
      })
    ).map((o) => o.title.trim().toLowerCase())
  );

  const unusedPool = NATURAL_SEED_TEMPLATES.filter(
    (tpl) => !existingSeedTitles.has(tpl.title.trim().toLowerCase())
  );
  const pool = (
    unusedPool.length >= safeCount ? unusedPool : NATURAL_SEED_TEMPLATES
  )
    .slice()
    .sort(() => Math.random() - 0.5);

  const created = [];
  for (let i = 0; i < safeCount; i++) {
    const tpl = pool[i % pool.length];
    // Add slight natural budget jitter (±0 / ±20k / ±30k) when reusing a template so no two posts look identical
    const jitter =
      unusedPool.length >= safeCount
        ? 0
        : (crypto.randomInt(-2, 3) * 20_000);
    const amount = Math.max(200_000, tpl.orderAmount + jitter);
    const pickedStatus = "PUBLISHED_OPEN" as const;
    const minutesAgo = 14 + i * crypto.randomInt(28, 75);

    const item = await createSeedCommunityOrder({
      categorySlug: tpl.categorySlug,
      academicLevel: tpl.academicLevel,
      title: tpl.title,
      publicSummary: tpl.publicSummary,
      orderAmount: amount,
      clientTierLevel: tpl.preferredTier,
      status: pickedStatus,
      deliverables: [...tpl.deliverables],
      minutesAgoCreated: minutesAgo,
    });
    created.push(item);
  }

  return created;
}

let initialSeedPromise: Promise<void> | null = null;
let convertedLegacySeedStatuses = false;

/**
 * Converts any legacy unclaimed virtual showcase orders (SETTLED / IN_PROGRESS / DELIVERED_AWAITING_CLIENT)
 * into active PUBLISHED_OPEN ("Đang tìm cố vấn") orders so Sảnh đơn only displays open opportunities.
 * Never touches real orders or virtual orders currently claimed by a real CTV (`mentorId !== null`).
 */
export async function convertUnclaimedNonOpenSeedOrdersToOpen(): Promise<number> {
  const nonOpenSeeds = await prisma.order.findMany({
    where: {
      client: { email: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
      mentorId: null,
      status: {
        in: [
          "IN_PROGRESS",
          "SUBMITTED_QA_PENDING",
          "DELIVERED_AWAITING_CLIENT",
          "REVISION_REQUESTED",
          "COMPLETED_WARRANTY_HOLD",
          "SETTLED",
        ],
      },
    },
    select: {
      id: true,
      approvalNote: true,
      deadlineAt: true,
    },
  });

  if (nonOpenSeeds.length === 0) {
    return 0;
  }

  const now = Date.now();
  await Promise.all(
    nonOpenSeeds.map((ord) => {
      const existingMeta = decodeSeedMeta(ord.approvalNote);
      const nextMeta: SeedOrderMetaJson | null = existingMeta
        ? { ...existingMeta, simulatedMentorCode: null }
        : null;
      const needsFutureDeadline = ord.deadlineAt.getTime() < now + 18 * 60 * 60 * 1000;
      const nextDeadline = needsFutureDeadline
        ? new Date(now + crypto.randomInt(2, 7) * 24 * 60 * 60 * 1000)
        : ord.deadlineAt;

      return prisma.order.update({
        where: { id: ord.id },
        data: {
          status: "PUBLISHED_OPEN",
          mentorBondLocked: false,
          claimedAt: null,
          deliveredAt: null,
          acceptedAt: null,
          settledAt: null,
          deadlineAt: nextDeadline,
          ...(nextMeta ? { approvalNote: encodeSeedMeta(nextMeta) } : {}),
        },
      });
    })
  );

  return nonOpenSeeds.length;
}

/**
 * Ensures at least 10 natural community orders exist on first load so Sảnh đơn
 * immediately feels vibrant while reserving all generated usernames & #K-xxxx codes in DB.
 */
let hasVerifiedCommunitySeedInProcess = false;

export async function ensureInitialCommunitySeedOrders(): Promise<void> {
  if (process.env.NODE_ENV === "test") {
    return;
  }
  if (hasVerifiedCommunitySeedInProcess) {
    return;
  }
  if (!convertedLegacySeedStatuses) {
    convertedLegacySeedStatuses = true;
    await convertUnclaimedNonOpenSeedOrdersToOpen().catch(() => undefined);
  }
  const count = await prisma.order.count({
    where: {
      client: { email: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
    },
  });
  if (count >= 8) {
    hasVerifiedCommunitySeedInProcess = true;
    return;
  }
  if (!initialSeedPromise) {
    initialSeedPromise = (async () => {
      try {
        const currentCount = await prisma.order.count({
          where: {
            client: { email: { endsWith: COMMUNITY_SEED_EMAIL_SUFFIX } },
          },
        });
        if (currentCount < 8) {
          await generateBatchNaturalSeedOrders(10 - currentCount);
        }
        hasVerifiedCommunitySeedInProcess = true;
      } finally {
        initialSeedPromise = null;
      }
    })();
  }
  await initialSeedPromise;
}

function resolveBoardStatusMeta(status: string): {
  boardStatus: CommunityBoardOrderDto["boardStatus"];
  statusLabelVi: string;
  progressPct: number;
} {
  if (status === "PUBLISHED_OPEN") {
    return {
      boardStatus: "open",
      statusLabelVi: "Đang tìm cố vấn",
      progressPct: 0,
    };
  }
  if (status === "DELIVERED_AWAITING_CLIENT") {
    return {
      boardStatus: "review",
      statusLabelVi: "Chờ khách kiểm tra bản xem trước",
      progressPct: 88,
    };
  }
  if (status === "SETTLED") {
    return {
      boardStatus: "settled",
      statusLabelVi: "Đã nghiệm thu & mở khóa tài liệu",
      progressPct: 100,
    };
  }
  return {
    boardStatus: "working",
    statusLabelVi: "Đang hướng dẫn thực hiện",
    progressPct: 55,
  };
}

/**
 * Returns anonymized open orders seeking mentors for Sảnh đơn (`/client/sanh-don`, `/sanh-don`, `/marketplace`).
 * Never exposes privateInstructions or prompt attachment files.
 */
export async function listCommunityBoardOrders(
  limit = 60
): Promise<CommunityBoardOrderDto[]> {
  await ensureInitialCommunitySeedOrders();

  const rows = await prisma.order.findMany({
    where: {
      status: "PUBLISHED_OPEN",
    },
    include: {
      category: true,
      client: {
        select: {
          id: true,
          email: true,
          publicCode: true,
          username: true,
        },
      },
      mentor: {
        select: {
          publicCode: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  // Compute real settled spend for any non-seed clients in a single grouped query
  const realClientIds = Array.from(
    new Set(
      rows
        .filter((r) => !r.client.email.endsWith(COMMUNITY_SEED_EMAIL_SUFFIX))
        .map((r) => r.client.id)
    )
  );

  const realSpendMap = new Map<string, number>();
  if (realClientIds.length > 0) {
    const grouped = await prisma.order.groupBy({
      by: ["clientId"],
      where: {
        clientId: { in: realClientIds },
        status: "SETTLED",
      },
      _sum: { orderAmount: true },
    });
    for (const g of grouped) {
      realSpendMap.set(g.clientId, toSafeVndNumber(g._sum.orderAmount ?? 0n));
    }
  }

  return rows.map((row) => {
    const isSeedShowcase = row.client.email.endsWith(COMMUNITY_SEED_EMAIL_SUFFIX);
    const seedMeta = isSeedShowcase ? decodeSeedMeta(row.approvalNote) : null;

    let buyerTierLevel: TierLevelNumber = 1;
    if (isSeedShowcase && seedMeta) {
      buyerTierLevel = seedMeta.clientTierLevel;
    } else {
      buyerTierLevel = resolveClientTierBySpend(
        realSpendMap.get(row.client.id) ?? 0
      ).level;
    }

    const tierObj = CLIENT_TIER_TABLE[buyerTierLevel - 1];
    const amount = toSafeVndNumber(row.orderAmount);
    const statusMeta = resolveBoardStatusMeta(row.status);
    const cleanBuyerCode = row.client.publicCode.replace(/^#+/, "");
    const workerCode = row.fulfilledInHouse
      ? "M-001"
      : row.mentor?.publicCode?.replace(/^#+/, "") ??
        seedMeta?.simulatedMentorCode?.replace(/^#+/, "") ??
        null;

    const showcaseGroup: ShowcaseGroupKey =
      amount <= 360_000 && row.category.slug === "kinh-te-quan-tri"
        ? "slide"
        : mapCategorySlugToShowcaseGroup(row.category.slug);

    return {
      id: row.id,
      orderCode: row.orderCode,
      title: row.title,
      publicSummary: row.publicSummary,
      categoryId: row.category.id,
      categorySlug: row.category.slug,
      categoryName: row.category.name,
      showcaseGroup,
      academicLevel: row.academicLevel,
      orderAmount: amount,
      workerStakeVnd: Math.max(50_000, Math.round(amount * 0.15)),
      status: row.status,
      boardStatus: statusMeta.boardStatus,
      statusLabelVi: statusMeta.statusLabelVi,
      progressPct: statusMeta.progressPct,
      buyerPublicCode: `#${cleanBuyerCode}`,
      buyerUsername: row.client.username ? `@${row.client.username}` : null,
      buyerTierLevel,
      buyerTierBadgeVi: tierObj.badgeVi,
      workerAlias: workerCode ? `#${workerCode}` : null,
      deliverables:
        seedMeta?.deliverables && seedMeta.deliverables.length > 0
          ? seedMeta.deliverables
          : ["Tài liệu hướng dẫn đóng dấu mờ xem trước", "Bản gốc mở khóa sau nghiệm thu"],
      createdAt: row.createdAt.toISOString(),
      deadlineAt: row.deadlineAt.toISOString(),
      isSeedShowcase,
    };
  });
}

/**
 * Safely cancels or re-opens a virtual (seed) order that was claimed by a real Contributor (CTV),
 * refunding 100% of the CTV's locked commitment bond back to their available balance with an
 * immutable LedgerEntry so anti-cheat reconciliation stays 100% exact.
 */
export async function releaseVirtualSeedOrderClaim(params: {
  orderCode: string;
  adminId: string;
  reopen?: boolean;
  note?: string;
}) {
  const cleanCode = params.orderCode.trim().toUpperCase();
  const reasonNote =
    params.note?.trim() ||
    "Đơn hàng đã được quản trị viên đóng và hoàn trả 100% tiền cọc cam kết về ví Cộng tác viên.";

  const txOut = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { orderCode: cleanCode },
      include: {
        client: { select: { id: true, email: true } },
      },
    });

    if (!order) {
      throw new Error(`Không tìm thấy đơn #${cleanCode}.`);
    }
    if (!isVirtualSeedEmail(order.client.email)) {
      throw new Error(
        "Thao tác này chỉ áp dụng cho ĐƠN ẢO (Seed cộng đồng), không dùng cho đơn khách thật."
      );
    }

    let refundedBondVnd = 0;
    const previousMentorId = order.mentorId;

    if (
      previousMentorId &&
      order.mentorBondLocked &&
      order.mentorBondAmount > 0n
    ) {
      const claimedBond = await tx.order.updateMany({
        where: { id: order.id, mentorBondLocked: true },
        data: { mentorBondLocked: false },
      });
      if (claimedBond.count > 0) {
        const mentorWallet = await ensureWallet(tx, previousMentorId);
        const bond = order.mentorBondAmount;
        const released = await tx.wallet.updateMany({
          where: {
            id: mentorWallet.id,
            lockedMentorBond: { gte: bond },
          },
          data: {
            lockedMentorBond: { decrement: bond },
            availableBalance: { increment: bond },
          },
        });
        if (released.count === 0) {
          throw new Error("Số dư cọc đang khóa của CTV không khớp để hoàn trả.");
        }

        const updatedWallet = await tx.wallet.findUniqueOrThrow({
          where: { id: mentorWallet.id },
        });

        await tx.ledgerEntry.create({
          data: {
            walletId: mentorWallet.id,
            orderId: order.id,
            entryType: "RELEASE_MENTOR_BOND",
            bucket: "AVAILABLE",
            direction: "CREDIT",
            amount: bond,
            balanceAfter: updatedWallet.availableBalance,
            referenceCode: order.orderCode,
            note: `Hoàn 100% cọc cam kết do hủy nhận đơn #${order.orderCode}`,
          },
        });

        refundedBondVnd = toSafeVndNumber(bond);
      }
    }

    await tx.dispute.updateMany({
      where: {
        orderId: order.id,
        status: "OPEN",
      },
      data: {
        status: "RESOLVED_REFUND_CLIENT",
        resolutionNote: reasonNote,
        clientRefundAmount: 0n,
        mentorPayoutAmount: 0n,
        bondSlashed: false,
        resolvedBy: params.adminId,
        resolvedAt: new Date(),
      },
    });

    const nextStatus = params.reopen ? "PUBLISHED_OPEN" : "CANCELLED_REFUNDED";

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        mentorId: null,
        fulfilledInHouse: false,
        mentorBondLocked: false,
        claimedAt: null,
        heartbeat50DueAt: null,
        heartbeat50DoneAt: null,
        heartbeat50Note: null,
        heartbeat80DueAt: null,
        heartbeat80DoneAt: null,
        heartbeat80Note: null,
        deliveredAt: null,
        deliveryNote: null,
      },
    });

    const room = await tx.chatRoom.findUnique({ where: { orderId: order.id } });
    if (room) {
      await tx.chatMessage.create({
        data: {
          roomId: room.id,
          senderId: params.adminId,
          senderRole: "ADMIN_SYSTEM",
          content: `[THÔNG BÁO TỪ SÀN] ${reasonNote}${
            refundedBondVnd > 0
              ? ` Khoản cọc ${refundedBondVnd.toLocaleString("vi-VN")} đ đã được hoàn nguyên 100% vào ví khả dụng.`
              : ""
          }`,
        },
      });
    }

    return {
      orderId: order.id,
      orderCode: order.orderCode,
      title: order.title,
      status: nextStatus,
      previousMentorId,
      refundedBondVnd,
    };
  });

  if (txOut.previousMentorId) {
    try {
      await recordUserActivity({
        userId: txOut.previousMentorId,
        actorRole: "MENTOR",
        actionType: "ORDER_CANCELLED",
        title: `Hoàn 100% tiền cọc đơn #${txOut.orderCode}`,
        detail: `${txOut.title} — ${reasonNote}`,
        amountVnd: txOut.refundedBondVnd,
        relatedOrderId: txOut.orderId,
        relatedOrderCode: txOut.orderCode,
      });
    } catch {
      // Non-fatal
    }
  }

  return txOut;
}
