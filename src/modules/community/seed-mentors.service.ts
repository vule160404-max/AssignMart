import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { generateUniquePublicCode } from "@/lib/auth";
import { COMMUNITY_SEED_EMAIL_SUFFIX } from "./seed-orders.service";

export const SHOWCASE_EXPERT_EMAIL_SUFFIX = "@expert.assignmart.internal";

export function isShowcaseExpertEmail(email?: string | null): boolean {
  return Boolean(email && email.endsWith(SHOWCASE_EXPERT_EMAIL_SUFFIX));
}

interface ShowcaseReviewSeed {
  orderCode: string;
  orderTitle: string;
  orderAmount: number;
  stars: number;
  qualityScore: number;
  timelinessScore: number;
  comment: string;
  daysAgo: number;
}

interface ShowcaseExpertSeed {
  publicCode: string;
  username: string;
  categorySlug: string;
  tier: "TIER_1_NOVICE" | "TIER_2_VERIFIED" | "TIER_3_ELITE";
  degreeLevel: string;
  verifiedBadgeLabel: string;
  bio: string;
  specialties: string[];
  completedOrdersCount: number;
  onTimeRate: number;
  avgRating: number;
  reputationScore: number;
  joinedDaysAgo: number;
  reviews: ShowcaseReviewSeed[];
}

export const SHOWCASE_EXPERTS: ReadonlyArray<ShowcaseExpertSeed> = [
  {
    publicCode: "M-108",
    username: "minhtriet_econ",
    categorySlug: "thong-ke-kinh-te-luong",
    tier: "TIER_3_ELITE",
    degreeLevel: "Tiến sĩ",
    verifiedBadgeLabel: "TS. Kinh tế lượng · 8 năm nghiên cứu định lượng",
    bio: "Chuyên xử lý dữ liệu bảng (FEM/REM, System GMM, VAR/VECM) trên Stata và R. Mình luôn gửi kèm file do-file có chú thích từng lệnh để bạn nắm rõ cách đọc bảng khi bảo vệ trước hội đồng.",
    specialties: [
      "Stata 18",
      "System GMM",
      "Dữ liệu bảng",
      "R Studio",
      "EViews",
      "Kinh tế lượng",
    ],
    completedOrdersCount: 54,
    onTimeRate: 99.4,
    avgRating: 4.97,
    reputationScore: 196,
    joinedDaysAgo: 382,
    reviews: [
      {
        orderCode: "UE-261014-4108",
        orderTitle: "Hồi quy dữ liệu bảng System GMM tác động chuyển đổi số tới ROE 28 ngân hàng",
        orderAmount: 1_450_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Anh giải thích cực kỹ phần kiểm định Hansen với AR(2), gửi đủ file do-file và bảng Word chuẩn APA nên mình đi bảo vệ thầy hỏi tới đâu trả lời gọn tới đó.",
        daysAgo: 11,
      },
      {
        orderCode: "UE-260922-3108",
        orderTitle: "Kiểm định mô hình FEM/REM và khắc phục phương sai sai số thay đổi trên Stata",
        orderAmount: 950_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Đúng hẹn, bảng kết quả trình bày sạch sẽ, nhận góp ý của giảng viên hướng dẫn rồi chỉnh lại rất nhanh trong ngày.",
        daysAgo: 34,
      },
    ],
  },
  {
    publicCode: "M-114",
    username: "hanhnguyen_spss",
    categorySlug: "thong-ke-kinh-te-luong",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Thống kê Ứng dụng · Khối Kinh tế TP.HCM",
    bio: "Chuyên chạy mô hình cấu trúc SEM-PLS bằng SmartPLS 4 và SPSS 27 (Cronbach's Alpha, EFA, CFA, biến trung gian & điều tiết). Tập trung diễn giải ý nghĩa quản trị dễ hiểu thay vì chỉ xuất output thô.",
    specialties: [
      "SPSS 27",
      "SmartPLS 4",
      "AMOS",
      "SEM-PLS",
      "Khảo sát định lượng",
      "Cronbach Alpha",
    ],
    completedOrdersCount: 29,
    onTimeRate: 98.6,
    avgRating: 4.92,
    reputationScore: 162,
    joinedDaysAgo: 265,
    reviews: [
      {
        orderCode: "UE-261102-4114",
        orderTitle: "Phân tích SmartPLS 4 các nhân tố ảnh hưởng ý định mua hàng livestream Gen Z",
        orderAmount: 850_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Chị hướng dẫn lọc lại phiếu khảo sát bị nhiễu rất có tâm, biểu đồ mô hình sắc nét và diễn giải hàm ý quản trị sát thực tế.",
        daysAgo: 18,
      },
      {
        orderCode: "UE-260918-3114",
        orderTitle: "Chạy EFA, CFA và kiểm định biến điều tiết bằng SPSS & AMOS",
        orderAmount: 780_000,
        stars: 4.8,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Số liệu chạy chuẩn, có ghi chú rõ từng bước bấm trên SPSS để mình tự chạy lại được khi cần.",
        daysAgo: 49,
      },
    ],
  },
  {
    publicCode: "M-121",
    username: "hoangnam_rstat",
    categorySlug: "thong-ke-kinh-te-luong",
    tier: "TIER_1_NOVICE",
    degreeLevel: "Cử nhân Xuất sắc",
    verifiedBadgeLabel: "Cử nhân Toán Kinh tế (Xuất sắc) · Định lượng R",
    bio: "Mạnh về trực quan hóa dữ liệu trên R (ggplot2), phân tích chuỗi thời gian ARIMA/GARCH và làm sạch bộ khảo sát lỗi thang đo Likert. Online đều buổi tối và cuối tuần, trao đổi ngắn gọn đúng trọng tâm.",
    specialties: [
      "R / ggplot2",
      "ARIMA / GARCH",
      "Excel Solver",
      "Làm sạch dữ liệu",
      "Thống kê mô tả",
    ],
    completedOrdersCount: 7,
    onTimeRate: 100.0,
    avgRating: 4.89,
    reputationScore: 118,
    joinedDaysAgo: 88,
    reviews: [
      {
        orderCode: "UE-261115-4121",
        orderTitle: "Dự báo lạm phát theo chuỗi thời gian ARIMA trên R Studio",
        orderAmount: 520_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Code R gọn gàng, biểu đồ đẹp hơn hẳn mặc định, giao bài trước hạn gần nửa ngày.",
        daysAgo: 9,
      },
    ],
  },
  {
    publicCode: "M-205",
    username: "quanghuy_mkt",
    categorySlug: "kinh-te-quan-tri",
    tier: "TIER_3_ELITE",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Quản trị Marketing · 6 năm thực chiến Brand",
    bio: "Từng phụ trách hoạch định chiến dịch tại agency và hướng dẫn bài tập lớn Marketing, IMC Plan, phân tích hành vi người tiêu dùng. Slide trình bày sạch sẽ, kèm speaker notes chi tiết cho buổi thuyết trình.",
    specialties: [
      "Marketing chiến lược",
      "IMC Plan",
      "Nghiên cứu thị trường",
      "Case Study FMCG",
      "Slide thuyết trình",
    ],
    completedOrdersCount: 43,
    onTimeRate: 99.1,
    avgRating: 4.95,
    reputationScore: 184,
    joinedDaysAgo: 340,
    reviews: [
      {
        orderCode: "UE-261028-4205",
        orderTitle: "Kế hoạch truyền thông tích hợp IMC cho sản phẩm đồ uống không đường",
        orderAmount: 900_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Kế hoạch chia phase rõ ràng, KPI có cơ sở tính toán chứ không bịa đại, bộ slide thuyết trình đẹp và có luôn kịch bản nói từng trang.",
        daysAgo: 14,
      },
      {
        orderCode: "UE-260904-3205",
        orderTitle: "Phân tích chiến lược định vị thương hiệu và ma trận SWOT/BCG",
        orderAmount: 650_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Ý tưởng sắc bén, bám đúng rubric chấm điểm của môn học, nhóm mình được 9.2 điểm.",
        daysAgo: 56,
      },
    ],
  },
  {
    publicCode: "M-219",
    username: "khanhlinh_scm",
    categorySlug: "kinh-te-quan-tri",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Chuỗi cung ứng & Logistics · Kinh tế Vận tải",
    bio: "Tập trung mảng Logistics, xuất nhập khẩu, tối ưu tồn kho EOQ và phân tích quy trình kho vận. Có kinh nghiệm làm việc tại doanh nghiệp forwarding nên ví dụ và số liệu minh họa rất thực tế.",
    specialties: [
      "Chuỗi cung ứng",
      "Logistics & XNK",
      "Quản trị vận hành",
      "SWOT / PESTEL",
      "Tối ưu tồn kho EOQ",
    ],
    completedOrdersCount: 21,
    onTimeRate: 97.9,
    avgRating: 4.88,
    reputationScore: 147,
    joinedDaysAgo: 215,
    reviews: [
      {
        orderCode: "UE-261019-4219",
        orderTitle: "Đánh giá nút thắt chuỗi cung ứng lạnh ngành thủy sản xuất khẩu EU",
        orderAmount: 1_100_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Dẫn chứng số liệu hải quan và chi phí container sát thực tế 2025–2026, lập luận chặt chẽ.",
        daysAgo: 23,
      },
      {
        orderCode: "UE-260829-3219",
        orderTitle: "Bài tập lớn tối ưu hóa lịch trình giao hàng và mô hình EOQ",
        orderAmount: 600_000,
        stars: 4.8,
        qualityScore: 5,
        timelinessScore: 4,
        comment:
          "File Excel lập công thức rõ ràng, có sơ đồ quy trình minh họa rất dễ hiểu.",
        daysAgo: 62,
      },
    ],
  },
  {
    publicCode: "M-227",
    username: "baotram_hrm",
    categorySlug: "kinh-te-quan-tri",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Quản trị Nhân sự & Hành vi Tổ chức",
    bio: "Nhận hướng dẫn tiểu luận, chuyên đề Quản trị nguồn nhân lực, văn hóa doanh nghiệp và gắn kết nhân viên. Kỹ tính về cấu trúc lập luận, diễn đạt mạch lạc và trích dẫn chuẩn APA 7th.",
    specialties: [
      "Quản trị Nhân sự",
      "Hành vi tổ chức",
      "Văn hóa doanh nghiệp",
      "Case Study QTKD",
      "Chuẩn APA 7th",
    ],
    completedOrdersCount: 16,
    onTimeRate: 98.4,
    avgRating: 4.91,
    reputationScore: 138,
    joinedDaysAgo: 174,
    reviews: [
      {
        orderCode: "UE-261108-4227",
        orderTitle: "Phân tích tác động mô hình làm việc Hybrid tới mức độ gắn kết nhân sự công nghệ",
        orderAmount: 750_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Văn phong học thuật tự nhiên, tài liệu tham khảo toàn bài báo mới 2022–2025 trích đúng chuẩn APA.",
        daysAgo: 16,
      },
    ],
  },
  {
    publicCode: "M-304",
    username: "linhchi_cfa",
    categorySlug: "tai-chinh-ke-toan",
    tier: "TIER_3_ELITE",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Tài chính Doanh nghiệp · CFA Level II",
    bio: "Chuyên định giá doanh nghiệp (DCF, P/E, EV/EBITDA), phân tích báo cáo tài chính công ty niêm yết HOSE/HNX và lập mô hình Excel liên kết động 3 báo cáo — không bao giờ nhập cứng con số.",
    specialties: [
      "Định giá DCF",
      "Phân tích BCTC",
      "Excel Financial Modeling",
      "Tài chính Doanh nghiệp",
      "Quản trị rủi ro",
    ],
    completedOrdersCount: 47,
    onTimeRate: 99.6,
    avgRating: 4.98,
    reputationScore: 192,
    joinedDaysAgo: 358,
    reviews: [
      {
        orderCode: "UE-261105-4304",
        orderTitle: "Định giá cổ phiếu FPT giai đoạn 2026–2030 theo phương pháp FCFF & P/E",
        orderAmount: 1_600_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "File Excel định giá cực kỳ chuyên nghiệp, đổi giả định tăng trưởng là toàn bộ bảng tự nhảy, kèm phân tích độ nhạy WACC chi tiết.",
        daysAgo: 12,
      },
      {
        orderCode: "UE-260919-3304",
        orderTitle: "Phân tích cấu trúc vốn và hiệu quả sinh lời DuPont của nhóm doanh nghiệp bán lẻ",
        orderAmount: 980_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Rất đúng hẹn, phản hồi câu hỏi giải thích công thức nhanh và dễ hiểu.",
        daysAgo: 44,
      },
    ],
  },
  {
    publicCode: "M-316",
    username: "phuongvy_audit",
    categorySlug: "tai-chinh-ke-toan",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Kế toán Kiểm toán · Cựu kiểm toán viên Big4",
    bio: "4 năm kinh nghiệm kiểm toán báo cáo tài chính. Mạnh về chuẩn mực VAS/IFRS, kiểm toán chu trình bán hàng – thu tiền, thuế TNDN/GTGT và nhận diện rủi ro sai sót trọng yếu trên BCTC.",
    specialties: [
      "Kiểm toán BCTC",
      "IFRS / VAS",
      "Kế toán Quản trị",
      "Thuế doanh nghiệp",
      "Chu trình kiểm soát",
    ],
    completedOrdersCount: 24,
    onTimeRate: 98.8,
    avgRating: 4.93,
    reputationScore: 156,
    joinedDaysAgo: 240,
    reviews: [
      {
        orderCode: "UE-261025-4316",
        orderTitle: "Hoàn thiện quy trình kiểm toán khoản mục Hàng tồn kho tại doanh nghiệp sản xuất",
        orderAmount: 1_050_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Giấy tờ làm việc mẫu và thủ tục kiểm toán bám đúng chuẩn VSA, cô hướng dẫn khen sát thực tế doanh nghiệp.",
        daysAgo: 20,
      },
    ],
  },
  {
    publicCode: "M-329",
    username: "anhduong_bank",
    categorySlug: "tai-chinh-ke-toan",
    tier: "TIER_1_NOVICE",
    degreeLevel: "Cử nhân",
    verifiedBadgeLabel: "Cử nhân Tài chính Ngân hàng · Đo lường rủi ro",
    bio: "Hỗ trợ chuyên sâu đề tài ngân hàng thương mại: rủi ro tín dụng, nợ xấu NPL, Basel II/III, khung đánh giá CAMELS và đo lường Value-at-Risk (VaR) danh mục đầu tư trên Excel/Stata.",
    specialties: [
      "Ngân hàng thương mại",
      "Basel II / III",
      "CAMELS",
      "Đo lường VaR",
      "Rủi ro tín dụng",
    ],
    completedOrdersCount: 9,
    onTimeRate: 97.5,
    avgRating: 4.86,
    reputationScore: 121,
    joinedDaysAgo: 102,
    reviews: [
      {
        orderCode: "UE-261112-4329",
        orderTitle: "Đo lường rủi ro danh mục cổ phiếu VN30 bằng mô hình VaR lịch sử & Monte Carlo",
        orderAmount: 720_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "File mô phỏng chạy mượt, giải thích kết quả backtesting ngắn gọn mà đủ ý.",
        daysAgo: 13,
      },
    ],
  },
  {
    publicCode: "M-402",
    username: "khoabk_ml",
    categorySlug: "cntt-khoa-hoc-du-lieu",
    tier: "TIER_3_ELITE",
    degreeLevel: "Tiến sĩ",
    verifiedBadgeLabel: "TS. Khoa học Máy tính · AI & Machine Learning",
    bio: "Chuyên Machine Learning, Deep Learning (PyTorch/TensorFlow), NLP tiếng Việt và đánh giá thực nghiệm mô hình. Luôn bàn giao notebook chạy tái lập 100% trên Google Colab kèm báo cáo phân tích lỗi rõ ràng.",
    specialties: [
      "Python / PyTorch",
      "Machine Learning",
      "NLP tiếng Việt",
      "Computer Vision",
      "Google Colab",
      "LaTeX IEEE",
    ],
    completedOrdersCount: 51,
    onTimeRate: 99.2,
    avgRating: 4.96,
    reputationScore: 190,
    joinedDaysAgo: 370,
    reviews: [
      {
        orderCode: "UE-261109-4402",
        orderTitle: "Xây dựng mô hình phân loại cảm xúc đánh giá thương mại điện tử bằng PhoBERT",
        orderAmount: 1_850_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Notebook chạy một phát ăn ngay trên Colab, có đủ bảng so sánh baseline TF-IDF, LSTM và PhoBERT kèm confusion matrix.",
        daysAgo: 8,
      },
      {
        orderCode: "UE-260927-3402",
        orderTitle: "Tối ưu mô hình XGBoost dự báo khách hàng rời bỏ (Churn Prediction)",
        orderAmount: 1_200_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Giải thích SHAP values siêu dễ hiểu, báo cáo viết đúng bố cục nghiên cứu khoa học.",
        daysAgo: 38,
      },
    ],
  },
  {
    publicCode: "M-418",
    username: "duykhang_data",
    categorySlug: "cntt-khoa-hoc-du-lieu",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Kỹ sư",
    verifiedBadgeLabel: "KS. Kỹ thuật Dữ liệu · Python, SQL & Power BI",
    bio: "Chuyên phân tích dữ liệu Python (Pandas, Scikit-learn), thiết kế cơ sở dữ liệu quan hệ SQL, xây dựng dashboard Power BI tương tác và bài tập lớn thuật toán (C++/Java).",
    specialties: [
      "Python Pandas",
      "SQL / PostgreSQL",
      "Power BI",
      "Scikit-learn",
      "C++ / Java DSA",
    ],
    completedOrdersCount: 27,
    onTimeRate: 98.1,
    avgRating: 4.90,
    reputationScore: 158,
    joinedDaysAgo: 230,
    reviews: [
      {
        orderCode: "UE-261030-4418",
        orderTitle: "Thiết kế kho dữ liệu bán lẻ trên PostgreSQL và xây dựng Dashboard Power BI",
        orderAmount: 950_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Sơ đồ Star Schema gọn, công thức DAX rõ ràng, giao bài kèm video hướng dẫn ngắn để mình tự thuyết trình.",
        daysAgo: 17,
      },
    ],
  },
  {
    publicCode: "M-507",
    username: "tuankiet_auto",
    categorySlug: "ky-thuat-tu-dong-hoa",
    tier: "TIER_3_ELITE",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Điều khiển & Tự động hóa · MATLAB/Simulink",
    bio: "Chuyên mô phỏng hệ thống điều khiển PID, Fuzzy, MPC trên MATLAB/Simulink, lập trình PLC Siemens S7-1200 và thiết kế mạch điện tử công suất. Luôn kèm giải thích đồ thị đáp ứng thời gian từng thông số.",
    specialties: [
      "MATLAB / Simulink",
      "Điều khiển PID / Fuzzy",
      "PLC Siemens",
      "Điện tử công suất",
      "Cơ điện tử",
    ],
    completedOrdersCount: 33,
    onTimeRate: 98.9,
    avgRating: 4.94,
    reputationScore: 174,
    joinedDaysAgo: 302,
    reviews: [
      {
        orderCode: "UE-261021-4507",
        orderTitle: "Thiết kế bộ điều khiển Fuzzy-PID ổn định tốc độ động cơ DC trên Simulink",
        orderAmount: 1_250_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "File mô phỏng chạy chuẩn trên MATLAB 2023b, so sánh độ vọt lố và thời gian xác lập giữa PID thường với Fuzzy-PID quá rõ ràng.",
        daysAgo: 21,
      },
    ],
  },
  {
    publicCode: "M-523",
    username: "trunghieu_cad",
    categorySlug: "ky-thuat-tu-dong-hoa",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Kỹ sư",
    verifiedBadgeLabel: "KS. Cơ khí Chế tạo máy · CAD/SolidWorks & ANSYS",
    bio: "Hướng dẫn đồ án chi tiết máy, thiết kế bản vẽ lắp 2D/3D trên AutoCAD & SolidWorks, phân tích ứng suất cơ bản bằng ANSYS và trình bày thuyết minh kỹ thuật đúng tiêu chuẩn TCVN.",
    specialties: [
      "AutoCAD 2D/3D",
      "SolidWorks",
      "ANSYS cơ bản",
      "Đồ án chi tiết máy",
      "Thuyết minh TCVN",
    ],
    completedOrdersCount: 15,
    onTimeRate: 97.2,
    avgRating: 4.85,
    reputationScore: 132,
    joinedDaysAgo: 158,
    reviews: [
      {
        orderCode: "UE-261011-4523",
        orderTitle: "Tính toán thiết kế hộp giảm tốc bánh răng trụ hai cấp và bản vẽ lắp A0",
        orderAmount: 1_150_000,
        stars: 4.8,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Bản vẽ xuất layer chuẩn, bảng dung sai lắp ghép đầy đủ, hỗ trợ sửa lại đường nét sau khi mình đi thông qua lần 1.",
        daysAgo: 28,
      },
    ],
  },
  {
    publicCode: "M-603",
    username: "thaoanh_ielts",
    categorySlug: "ngon-ngu-dich-thuat",
    tier: "TIER_3_ELITE",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Ngôn ngữ học Ứng dụng · IELTS 8.5 · Scopus/ISI",
    bio: "Chuyên hiệu đính bài luận tiếng Anh học thuật, bản thảo hướng nộp tạp chí quốc tế, paraphrase hạ trùng lặp Turnitin tự nhiên (viết tay 100%, không dùng tool dịch thô) và chuẩn hóa APA 7th / Harvard.",
    specialties: [
      "Academic Proofreading",
      "Bài báo ISI / Scopus",
      "Hạ trùng lặp Turnitin",
      "APA 7th / Harvard",
      "IELTS Writing",
    ],
    completedOrdersCount: 61,
    onTimeRate: 99.7,
    avgRating: 4.99,
    reputationScore: 204,
    joinedDaysAgo: 410,
    reviews: [
      {
        orderCode: "UE-261116-4603",
        orderTitle: "Hiệu đính tiếng Anh học thuật và chuẩn hóa APA 7th cho bản thảo 6.500 từ",
        orderAmount: 1_350_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Chị dùng Track Changes ghi rõ lý do từng chỗ sửa câu chữ, giữ nguyên ý chuyên môn mà đọc mượt hơn rất nhiều, Turnitin giảm xuống còn 6%.",
        daysAgo: 6,
      },
      {
        orderCode: "UE-260930-3603",
        orderTitle: "Biên tập Critical Literature Review tiếng Anh chương trình liên kết",
        orderAmount: 820_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Giao trước deadline 8 tiếng, trích dẫn nguồn đồng nhất từ đầu đến cuối.",
        daysAgo: 35,
      },
    ],
  },
  {
    publicCode: "M-615",
    username: "baochau_trans",
    categorySlug: "ngon-ngu-dich-thuat",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Thạc sĩ",
    verifiedBadgeLabel: "ThS. Biên phiên dịch Chuyên ngành · Essay quốc tế",
    bio: "Dịch thuật tài liệu nghiên cứu Anh – Việt các khối Kinh tế, Luật và Giáo dục; hỗ trợ rà soát cấu trúc Essay, Critical Review cho sinh viên chương trình giảng dạy bằng tiếng Anh.",
    specialties: [
      "Dịch thuật học thuật",
      "Essay chương trình QT",
      "Critical Review",
      "Biên tập Anh - Việt",
      "IEEE Citation",
    ],
    completedOrdersCount: 22,
    onTimeRate: 99.0,
    avgRating: 4.91,
    reputationScore: 151,
    joinedDaysAgo: 205,
    reviews: [
      {
        orderCode: "UE-261029-4615",
        orderTitle: "Dịch và chú giải thuật ngữ 2 bài báo nghiên cứu Luật Thương mại Quốc tế",
        orderAmount: 680_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Thuật ngữ pháp lý dịch chính xác, có bảng đối chiếu Anh–Việt ở cuối bài rất tiện tra cứu.",
        daysAgo: 19,
      },
    ],
  },
  {
    publicCode: "M-709",
    username: "ducanh_nckh",
    categorySlug: "de-cuong-phuong-phap-nckh",
    tier: "TIER_2_VERIFIED",
    degreeLevel: "Nghiên cứu sinh",
    verifiedBadgeLabel: "NCS. Tiến sĩ · Thiết kế Đề cương & Phương pháp NCKH",
    bio: "Chuyên xây dựng đề cương nghiên cứu, lược khảo tài liệu (Literature Review) từ Google Scholar/Scopus, thiết kế thang đo – bảng hỏi định lượng và trình bày khóa luận chuẩn LaTeX/Word.",
    specialties: [
      "Đề cương NCKH",
      "Literature Review",
      "Thiết kế bảng hỏi",
      "Định tính NVivo",
      "Trình bày LaTeX",
    ],
    completedOrdersCount: 36,
    onTimeRate: 98.7,
    avgRating: 4.94,
    reputationScore: 171,
    joinedDaysAgo: 290,
    reviews: [
      {
        orderCode: "UE-261104-4709",
        orderTitle: "Xây dựng đề cương chi tiết, khung lý thuyết và bảng hỏi khảo sát 5 nhân tố",
        orderAmount: 880_000,
        stars: 5.0,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Thầy hướng dẫn duyệt đề cương ngay lần nộp đầu tiên, bảng hỏi trích nguồn gốc rõ ràng từng biến quan sát.",
        daysAgo: 15,
      },
      {
        orderCode: "UE-260912-3709",
        orderTitle: "Tổng quan tài liệu (Literature Review) 25 bài báo quốc tế về ESG doanh nghiệp",
        orderAmount: 1_100_000,
        stars: 4.9,
        qualityScore: 5,
        timelinessScore: 5,
        comment:
          "Có bảng tổng hợp khoảng trống nghiên cứu cực kỳ mạch lạc, trích dẫn đầy đủ DOI từng bài.",
        daysAgo: 51,
      },
    ],
  },
];

let ensurePromise: Promise<{ seeded: number; total: number }> | null = null;
let hasVerifiedSeededInProcess = false;

export async function seedShowcaseExpertProfiles(): Promise<{
  seeded: number;
  total: number;
}> {
  const categories = await prisma.category.findMany({
    select: { id: true, slug: true },
  });
  if (categories.length === 0) {
    return { seeded: 0, total: 0 };
  }

  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const fallbackCategoryId = categories[0].id;
  const dummyHash = await bcrypt.hash("assignmart-showcase-locked-account", 6);

  // Ensure a single community reviewer account exists for order-linked showcase reviews
  const reviewerEmail = `reviewer.pool${COMMUNITY_SEED_EMAIL_SUFFIX}`;
  let reviewer = await prisma.user.findUnique({
    where: { email: reviewerEmail },
    select: { id: true },
  });
  if (!reviewer) {
    const reviewerCodeTaken = await prisma.user.findUnique({
      where: { publicCode: "K-9012" },
      select: { id: true },
    });
    const reviewerPublicCode = reviewerCodeTaken
      ? await generateUniquePublicCode("CLIENT")
      : "K-9012";
    const reviewerNameTaken = await prisma.user.findFirst({
      where: { username: "sinhvien_review" },
      select: { id: true },
    });
    reviewer = await prisma.user.create({
      data: {
        email: reviewerEmail,
        passwordHash: dummyHash,
        role: "CLIENT",
        status: "ACTIVE",
        publicCode: reviewerPublicCode,
        username: reviewerNameTaken ? null : "sinhvien_review",
        wallet: { create: {} },
      },
      select: { id: true },
    });
  }

  let seededCount = 0;

  for (const spec of SHOWCASE_EXPERTS) {
    const email = `${spec.username}${SHOWCASE_EXPERT_EMAIL_SUFFIX}`;
    const joinedAt = new Date(Date.now() - spec.joinedDaysAgo * 86_400_000);

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, publicCode: true, username: true },
    });

    let user: { id: string; publicCode: string; username: string | null };
    if (existing) {
      user = await prisma.user.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          role: "MENTOR",
        },
        select: { id: true, publicCode: true, username: true },
      });
    } else {
      const codeTaken = await prisma.user.findUnique({
        where: { publicCode: spec.publicCode },
        select: { id: true },
      });
      const safePublicCode = codeTaken
        ? await generateUniquePublicCode("MENTOR")
        : spec.publicCode;

      const handleTaken = await prisma.user.findFirst({
        where: {
          OR: [
            { username: spec.username },
            { mentorProfile: { username: spec.username } },
          ],
        },
        select: { id: true },
      });
      const safeUsername = handleTaken
        ? `${spec.username}_${safePublicCode.replace(/[^0-9]/g, "").slice(-3) || "vn"}`
        : spec.username;

      user = await prisma.user.create({
        data: {
          email,
          passwordHash: dummyHash,
          role: "MENTOR",
          status: "ACTIVE",
          publicCode: safePublicCode,
          username: safeUsername,
          createdAt: joinedAt,
          wallet: { create: {} },
        },
        select: { id: true, publicCode: true, username: true },
      });
    }

    const profileUsername = user.username ?? spec.username;

    await prisma.mentorProfile.upsert({
      where: { userId: user.id },
      update: {
        username: profileUsername,
        verificationStatus: "VERIFIED",
        tier: spec.tier,
        degreeLevel: spec.degreeLevel,
        verifiedBadgeLabel: spec.verifiedBadgeLabel,
        bio: spec.bio,
        specialties: JSON.stringify(spec.specialties),
        completedOrdersCount: spec.completedOrdersCount,
        onTimeRate: spec.onTimeRate,
        avgRating: spec.avgRating,
        reputationScore: spec.reputationScore,
        isInHouse: false,
      },
      create: {
        userId: user.id,
        username: profileUsername,
        verificationStatus: "VERIFIED",
        tier: spec.tier,
        degreeLevel: spec.degreeLevel,
        verifiedBadgeLabel: spec.verifiedBadgeLabel,
        bio: spec.bio,
        specialties: JSON.stringify(spec.specialties),
        completedOrdersCount: spec.completedOrdersCount,
        onTimeRate: spec.onTimeRate,
        avgRating: spec.avgRating,
        reputationScore: spec.reputationScore,
        isInHouse: false,
        createdAt: joinedAt,
      },
    });

    const categoryId =
      categoryBySlug.get(spec.categorySlug) ?? fallbackCategoryId;

    for (const rev of spec.reviews) {
      const createdAt = new Date(Date.now() - rev.daysAgo * 86_400_000);
      const paymentCode = `UESHOW${rev.orderCode.replace(/[^A-Z0-9]/g, "").slice(-8)}`;
      const order = await prisma.order.upsert({
        where: { orderCode: rev.orderCode },
        update: {
          mentorId: user.id,
          status: "SETTLED",
        },
        create: {
          orderCode: rev.orderCode,
          paymentCode,
          clientId: reviewer.id,
          mentorId: user.id,
          categoryId,
          academicLevel: spec.degreeLevel.includes("Tiến sĩ")
            ? "MASTER"
            : "UNDERGRAD",
          title: rev.orderTitle,
          publicSummary:
            "Đơn hoàn tất và đã nghiệm thu mở khóa thanh toán qua cơ chế giữ hộ hai chiều.",
          privateInstructions:
            "Nội dung chi tiết đã hoàn tất bàn giao trong phòng hợp tác ẩn danh.",
          orderAmount: BigInt(rev.orderAmount),
          escrowLockedAmount: 0n,
          mentorBondAmount: BigInt(Math.round(rev.orderAmount * 0.15)),
          mentorBondLocked: false,
          status: "SETTLED",
          deadlineAt: new Date(createdAt.getTime() + 72 * 3600 * 1000),
          deliveredAt: new Date(createdAt.getTime() + 48 * 3600 * 1000),
          acceptedAt: new Date(createdAt.getTime() + 52 * 3600 * 1000),
          settledAt: new Date(createdAt.getTime() + 52 * 3600 * 1000),
          createdAt,
        },
        select: { id: true },
      });

      await prisma.orderReview.upsert({
        where: { orderId: order.id },
        update: {
          stars: rev.stars,
          qualityScore: rev.qualityScore,
          timelinessScore: rev.timelinessScore,
          publicComment: rev.comment,
        },
        create: {
          orderId: order.id,
          reviewerId: reviewer.id,
          mentorId: user.id,
          stars: rev.stars,
          qualityScore: rev.qualityScore,
          timelinessScore: rev.timelinessScore,
          publicComment: rev.comment,
          createdAt: new Date(createdAt.getTime() + 54 * 3600 * 1000),
        },
      });
    }

    if (!existing) {
      seededCount += 1;
    }
  }

  hasVerifiedSeededInProcess = true;
  return { seeded: seededCount, total: SHOWCASE_EXPERTS.length };
}

/**
 * Ensures the 16 realistic multi-field expert profiles exist in the database.
 * Safe and idempotent: runs at most once per server process when missing,
 * and skipped automatically under Vitest unless called explicitly.
 */
export async function ensureShowcaseExpertsSeeded(): Promise<void> {
  if (hasVerifiedSeededInProcess) return;
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") return;

  if (!ensurePromise) {
    ensurePromise = (async () => {
      const existingCount = await prisma.user.count({
        where: { email: { endsWith: SHOWCASE_EXPERT_EMAIL_SUFFIX } },
      });
      if (existingCount >= SHOWCASE_EXPERTS.length) {
        hasVerifiedSeededInProcess = true;
        return { seeded: 0, total: existingCount };
      }
      return seedShowcaseExpertProfiles();
    })().finally(() => {
      ensurePromise = null;
    });
  }

  await ensurePromise;
}
