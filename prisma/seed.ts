import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { BRAND_CONFIG } from "../src/config/brand";
import { computeReconciledAvailableBalance } from "../src/modules/ledger/wallet.service";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding An Tâm Học Thuật database...");

  const SEEDED_EMAILS = [
    "admin@uniescrow.local",
    "client1@uniescrow.local",
    "client2@uniescrow.local",
    "mentor1@uniescrow.local",
    "mentor2@uniescrow.local",
    "mentor3@uniescrow.local",
  ];

  const SEEDED_ORDER_CODES = [
    "UE-261204-1084",
    "UE-261204-2109",
    "UE-261204-3052",
    "UE-261203-4410",
    "UE-261202-5190",
    "UE-261204-6820",
    "UE-261129-7012",
    "UE-261127-8805",
    "UE-261125-9314",
  ];

  const SEEDED_CATEGORY_SLUGS = [
    "thong-ke-kinh-te-luong",
    "kinh-te-quan-tri",
    "tai-chinh-ke-toan",
    "cntt-khoa-hoc-du-lieu",
    "ky-thuat-tu-dong-hoa",
    "ngon-ngu-dich-thuat",
    "de-cuong-phuong-phap-nckh",
  ];

  // Scoped cleanup of seeded records in child-to-parent FK order for safe concurrent idempotency
  await prisma.notificationLog.deleteMany({
    where: {
      recipient: { in: SEEDED_EMAILS },
    },
  });
  await prisma.chatMessage.deleteMany({
    where: { room: { order: { orderCode: { in: SEEDED_ORDER_CODES } } } },
  });
  await prisma.dlpIncident.deleteMany({
    where: {
      OR: [
        { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
        { offender: { email: { in: SEEDED_EMAILS } } },
      ],
    },
  });
  await prisma.chatRoom.deleteMany({
    where: { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
  });
  await prisma.orderReview.deleteMany({
    where: { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
  });
  await prisma.dispute.deleteMany({
    where: { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
  });
  await prisma.orderFile.deleteMany({
    where: { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
  });
  await prisma.paymentTransaction.deleteMany({
    where: { externalTxId: "VCB-20261204-UNMATCHED-99102" },
  });
  await prisma.paymentIntent.deleteMany({
    where: { user: { email: { in: SEEDED_EMAILS } } },
  });
  await prisma.ledgerEntry.deleteMany({
    where: {
      OR: [
        { order: { orderCode: { in: SEEDED_ORDER_CODES } } },
        { wallet: { user: { email: { in: SEEDED_EMAILS } } } },
      ],
    },
  });
  await prisma.withdrawalRequest.deleteMany({
    where: { user: { email: { in: SEEDED_EMAILS } } },
  });
  await prisma.publicActivityEvent.deleteMany({
    where: {
      OR: [
        { orderCode: { in: SEEDED_ORDER_CODES } },
        { eventType: "MENTOR_VERIFIED" },
        { maskedMessage: { contains: "ký quỹ" } },
        { maskedMessage: { contains: "Ký quỹ" } },
        { maskedMessage: { contains: "nghiệm thu" } },
        { maskedMessage: { contains: "cọc trách nhiệm" } },
      ],
    },
  });
  await prisma.order.deleteMany({
    where: {
      OR: [
        { orderCode: { in: SEEDED_ORDER_CODES } },
        { client: { email: { in: SEEDED_EMAILS } } },
      ],
    },
  });
  await prisma.libraryArticle.deleteMany({
    where: {
      slug: {
        in: [
          "quy-trinh-kiem-dinh-system-gmm-stata-chuan-quoc-te",
          "huong-dan-sem-pls-smartpls-4-va-amos-26",
          "chuan-hoa-ban-thao-latex-ieee-va-apa-7th",
          "thiet-ke-thuc-nghiem-machine-learning-tai-lap-ket-qua",
          "quy-tac-bao-mat-an-danh-va-tay-metadata-tai-lieu",
        ],
      },
    },
  });
  await prisma.mentorKycDocument.deleteMany({
    where: { mentor: { email: { in: SEEDED_EMAILS } } },
  });
  await prisma.mentorProfile.deleteMany({
    where: { user: { email: { in: SEEDED_EMAILS } } },
  });
  await prisma.wallet.deleteMany({
    where: { user: { email: { in: SEEDED_EMAILS } } },
  });
  await prisma.user.deleteMany({
    where: { email: { in: SEEDED_EMAILS } },
  });
  await prisma.systemSetting.deleteMany({
    where: {
      key: {
        in: [
          "BRAND_NAME",
          "DEFAULT_PLATFORM_FEE_BPS",
          "BOND_SLASH_CLIENT_COMPENSATION_BPS",
        ],
      },
    },
  });

  // 1. System Settings
  await prisma.systemSetting.createMany({
    data: [
      {
        key: "BRAND_NAME",
        value: BRAND_CONFIG.appName,
        description: "Tên hiển thị chính thức của sàn giao dịch học thuật",
      },
      {
        key: "DEFAULT_PLATFORM_FEE_BPS",
        value: String(BRAND_CONFIG.defaultPlatformFeeBps),
        description: "Tỷ lệ phí sàn mặc định (2000 bps = 20%)",
      },
      {
        key: "BOND_SLASH_CLIENT_COMPENSATION_BPS",
        value: "5000",
        description: "Tỷ lệ tiền phạt cọc CTV đền bù cho Khách hàng (50%)",
      },
    ],
  });

  // 2. 7 Vietnamese Academic Categories (matching SPEC Section 5.2)
  const categoriesData = [
    {
      slug: "thong-ke-kinh-te-luong",
      name: "Thống kê & Kinh tế lượng (SPSS / Stata / R / EViews)",
      description:
        "Xử lý dữ liệu khảo sát, hồi quy dữ liệu bảng GMM/FEM/REM, SEM-PLS, kiểm định mô hình định lượng.",
      sortOrder: 1,
      icon: "BarChart3",
    },
    {
      slug: "kinh-te-quan-tri",
      name: "Kinh tế & Quản trị Kinh doanh",
      description:
        "Phân tích chiến lược, quản trị chuỗi cung ứng, thương mại quốc tế, marketing định량.",
      sortOrder: 2,
      icon: "Briefcase",
    },
    {
      slug: "tai-chinh-ke-toan",
      name: "Tài chính - Ngân hàng & Kế toán Kiểm toán",
      description:
        "Định giá doanh nghiệp, quản trị rủi ro Basel, phân tích báo cáo tài chính, mô hình VaR.",
      sortOrder: 3,
      icon: "Landmark",
    },
    {
      slug: "cntt-khoa-hoc-du-lieu",
      name: "CNTT, AI & Khoa học Dữ liệu (Python / ML)",
      description:
        "Thuật toán, học máy, xử lý ngôn ngữ tự nhiên, tối ưu CSDL và kiểm thử thực nghiệm.",
      sortOrder: 4,
      icon: "Cpu",
    },
    {
      slug: "ky-thuat-tu-dong-hoa",
      name: "Kỹ thuật, Cơ điện tử & Mô phỏng (MATLAB / Simulink)",
      description:
        "Mô phỏng hệ thống điều khiển tự động, PLC, vi điều khiển, CAD/CAE và tối ưu kỹ thuật.",
      sortOrder: 5,
      icon: "Cog",
    },
    {
      slug: "ngon-ngu-dich-thuat",
      name: "Ngôn ngữ & Hiệu đính Bài báo Quốc tế (ISI / Scopus)",
      description:
        "Academic proofreading, dịch thuật chuyên ngành Anh - Việt, chuẩn hóa trích dẫn APA 7th / IEEE.",
      sortOrder: 6,
      icon: "Languages",
    },
    {
      slug: "de-cuong-phuong-phap-nckh",
      name: "Đề cương, Tổng quan Tài liệu & Phương pháp NCKH",
      description:
        "Thiết kế khung lý thuyết, lược khảo nghiên cứu (Literature Review), thiết kế bảng hỏi & LaTeX.",
      sortOrder: 7,
      icon: "BookOpenCheck",
    },
  ];

  const categories: Record<string, { id: string; slug: string; name: string }> = {};
  for (const c of categoriesData) {
    const created = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        description: c.description,
        sortOrder: c.sortOrder,
        icon: c.icon,
      },
      create: c,
    });
    categories[c.slug] = created;
  }

  // 3. Demo Accounts (password123 for all)
  const passwordHash = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.create({
    data: {
      email: "admin@uniescrow.local",
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      publicCode: "M-001",
      phone: "0901000001",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "VCB",
      savedBankBin: "970436",
      savedBankName: "Vietcombank",
      savedBankAccountNo: "1029384756",
      savedBankAccountHolder: "BAN QUAN TRI ASSIGNMART",
      wallet: {
        create: {
          availableBalance: 0n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      },
      mentorProfile: {
        create: {
          username: "assignadmin1",
          verificationStatus: "VERIFIED",
          tier: "IN_HOUSE_ADMIN",
          degreeLevel: "Ban Chuyên Môn",
          verifiedBadgeLabel: "Ban Chuyên Môn Nội Bộ",
          bio: "Đội ngũ chuyên gia kiểm định học thuật & thực hiện chuyên sâu thuộc Hội Đồng Chuyên Môn Nội Bộ. Đảm nhận các đề tài yêu cầu bảo mật cao và giải cứu đơn khẩn cấp.",
          specialties: JSON.stringify([
            "Kinh tế lượng nâng cao",
            "Khoa học dữ liệu",
            "Thẩm định phương pháp NCKH",
            "Chuẩn hóa Scopus/ISI",
          ]),
          completedOrdersCount: 38,
          onTimeRate: 100,
          avgRating: 5.0,
          reputationScore: 195,
          isInHouse: true,
        },
      },
    },
    include: { wallet: true },
  });

  // Client 1 (#K-1024): 5,000,000đ available + locked escrows for active orders
  const client1 = await prisma.user.create({
    data: {
      email: "client1@uniescrow.local",
      passwordHash,
      role: "CLIENT",
      status: "ACTIVE",
      publicCode: "K-1024",
      phone: "0912345678",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "TCB",
      savedBankBin: "970407",
      savedBankName: "Techcombank",
      savedBankAccountNo: "190388899901",
      savedBankAccountHolder: "NGUYEN HOANG NAM",
      wallet: {
        create: {
          availableBalance: 5_000_000n,
          lockedClientEscrow: 4_850_000n, // Sum of client1's active non-settled escrows below (1.2M + 1.8M + 950k + 900k)
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      },
    },
    include: { wallet: true },
  });

  // Client 2 (#K-2048): 2,500,000đ available + locked escrows for active orders
  const client2 = await prisma.user.create({
    data: {
      email: "client2@uniescrow.local",
      passwordHash,
      role: "CLIENT",
      status: "ACTIVE",
      publicCode: "K-2048",
      phone: "0987654321",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "MB",
      savedBankBin: "970422",
      savedBankName: "MBBank",
      savedBankAccountNo: "098765432199",
      savedBankAccountHolder: "TRAN MINH THU",
      wallet: {
        create: {
          availableBalance: 2_500_000n,
          lockedClientEscrow: 3_750_000n, // Sum of client2's active non-settled escrows below (1.45M + 2.3M)
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      },
    },
    include: { wallet: true },
  });

  // Mentor 1 (#M-018): TS. Kinh tế lượng, TIER_3_ELITE, 4.96★, 3,000,000đ available
  const mentor1 = await prisma.user.create({
    data: {
      email: "mentor1@uniescrow.local",
      passwordHash,
      role: "MENTOR",
      status: "ACTIVE",
      publicCode: "M-018",
      phone: "0903112233",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "VCB",
      savedBankBin: "970436",
      savedBankName: "Vietcombank",
      savedBankAccountNo: "0071001234567",
      savedBankAccountHolder: "LE MINH KHOA",
      wallet: {
        create: {
          availableBalance: 3_000_000n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 180_000n, // 10% Elite bond on Order #4 (1,800,000đ)
          pendingClearance: 0n,
        },
      },
      mentorProfile: {
        create: {
          username: "minhkhoa98",
          verificationStatus: "VERIFIED",
          tier: "TIER_3_ELITE",
          degreeLevel: "Tiến sĩ",
          verifiedBadgeLabel: "TS. Kinh tế lượng",
          bio: "Tiến sĩ Kinh tế lượng ứng dụng, 8 năm kinh nghiệm xử lý dữ liệu bảng (SGMM, Diff-GMM, Fem/Rem, Threshold Regression) trên Stata 18 & RStudio. Cam kết bàn giao do-file sạch, tái lập kết quả 100%.",
          specialties: JSON.stringify([
            "Stata 18",
            "RStudio",
            "Mô hình SGMM / dữ liệu bảng",
            "EViews",
            "Tài chính định lượng",
          ]),
          completedOrdersCount: 47,
          onTimeRate: 98.9,
          avgRating: 4.96,
          reputationScore: 188,
          isInHouse: false,
        },
      },
    },
    include: { wallet: true },
  });

  // Mentor 2 (#M-024): ThS. Khoa học Máy tính, TIER_2_VERIFIED, 4.88★, 1,500,000đ available
  const mentor2 = await prisma.user.create({
    data: {
      email: "mentor2@uniescrow.local",
      passwordHash,
      role: "MENTOR",
      status: "ACTIVE",
      publicCode: "M-024",
      phone: "0938445566",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "ACB",
      savedBankBin: "970416",
      savedBankName: "ACB",
      savedBankAccountNo: "88997766",
      savedBankAccountHolder: "PHAM KHANH LINH",
      wallet: {
        create: {
          availableBalance: 1_500_000n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 345_000n, // 15% Tier-2 bond on Order #5 (2,300,000đ)
          pendingClearance: 0n,
        },
      },
      mentorProfile: {
        create: {
          username: "linhdata24",
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Thạc sĩ",
          verifiedBadgeLabel: "ThS. Khoa học Máy tính",
          bio: "Thạc sĩ KHMT chuyên hướng Machine Learning, NLP tiếng Việt & tối ưu thuật toán Python/PyTorch. Bàn giao Jupyter Notebook chú thích rõ ràng kèm hướng dẫn chạy thực nghiệm.",
          specialties: JSON.stringify([
            "Python / PyTorch",
            "Machine Learning",
            "Xử lý ngôn ngữ tự nhiên",
            "LaTeX / IEEE",
            "Phân tích dữ liệu lớn",
          ]),
          completedOrdersCount: 19,
          onTimeRate: 96.5,
          avgRating: 4.88,
          reputationScore: 156,
          isInHouse: false,
        },
      },
    },
    include: { wallet: true },
  });

  // Mentor 3 (#M-099): PENDING KYC
  const mentor3 = await prisma.user.create({
    data: {
      email: "mentor3@uniescrow.local",
      passwordHash,
      role: "MENTOR",
      status: "ACTIVE",
      publicCode: "M-099",
      phone: "0977223344",
      emailVerified: true,
      onboardingCompleted: true,
      savedBankCode: "BIDV",
      savedBankBin: "970418",
      savedBankName: "BIDV",
      savedBankAccountNo: "31410009988776",
      savedBankAccountHolder: "VO ANH TUAN",
      wallet: {
        create: {
          availableBalance: 500_000n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      },
      mentorProfile: {
        create: {
          username: "tuancode99",
          verificationStatus: "PENDING",
          tier: "TIER_1_NOVICE",
          degreeLevel: "Thạc sĩ",
          verifiedBadgeLabel: "Chờ xác thực bằng ThS. Tài chính",
          bio: "Thạc sĩ Tài chính doanh nghiệp, chuyên phân tích định giá DCF, kiểm định SPSS/AMOS và chuẩn hóa báo cáo học thuật.",
          specialties: JSON.stringify([
            "SPSS / AMOS",
            "Định giá tài chính",
            "Phân tích CFA",
          ]),
          completedOrdersCount: 0,
          onTimeRate: 100,
          avgRating: 5.0,
          reputationScore: 100,
          isInHouse: false,
        },
      },
      kycDocuments: {
        create: [
          {
            docType: "DEGREE",
            privateStorageKey: "kyc/M-099/bang-thac-si-tai-chinh-2024.pdf",
            note: "Bằng Thạc sĩ Tài chính - Ngân hàng (ĐH Kinh tế TP.HCM), tốt nghiệp loại Giỏi.",
            status: "PENDING",
          },
          {
            docType: "SAMPLE_WORK",
            privateStorageKey: "kyc/M-099/mau-phan-tich-sem-amos.pdf",
            note: "Bài mẫu phân tích mô hình cấu trúc tuyến tính SEM trên 420 mẫu khảo sát.",
            status: "PENDING",
          },
        ],
      },
    },
    include: { wallet: true },
  });

  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000);
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000);

  // 4. 8 Realistic Academic Orders across statuses
  // Order 1: PUBLISHED_OPEN (Urgent < 24h, Econometrics Stata, Client 1, 1,200,000đ)
  const order1 = await prisma.order.create({
    data: {
      orderCode: "UE-261204-1084",
      paymentCode: "UEORD26121084",
      clientId: client1.id,
      categoryId: categories["thong-ke-kinh-te-luong"].id,
      academicLevel: "MASTER",
      title: "Chạy hồi quy dữ liệu bảng System-GMM trên Stata 18 (120 doanh nghiệp niêm yết HOSE)",
      publicSummary:
        "Cần kiểm định đa cộng tuyến, tự tương quan Arellano-Bond AR(1)/AR(2), kiểm định Hansen test và xuất bảng kết quả chuẩn bài báo học thuật từ bộ dữ liệu bảng cân bằng giai đoạn 2016–2025.",
      privateInstructions:
        "File dữ liệu Excel đã làm sạch sơ bộ gồm 1.200 quan sát (120 mã phi tài chính x 10 năm). Yêu cầu viết do-file rõ ràng chạy đầy đủ POLS, FEM, REM, FGLS và System-GMM hai bước, giải thích ý nghĩa kinh tế từng biến kiểm soát.",
      orderAmount: 1_200_000n,
      escrowLockedAmount: 1_200_000n,
      platformFeeBps: 2000,
      mentorBondAmount: 180_000n,
      mentorBondLocked: false,
      status: "PUBLISHED_OPEN",
      approvalNote: "Đã xác nhận sàn giữ đủ 100% tiền và kiểm tra đề bài không lộ thông tin cá nhân.",
      viewsCount: 64,
      deadlineAt: hoursFromNow(18),
      createdAt: hoursAgo(3),
    },
  });

  // Order 2: PUBLISHED_OPEN (CS / Python ML, Client 2, 1,450,000đ)
  const order2 = await prisma.order.create({
    data: {
      orderCode: "UE-261204-2109",
      paymentCode: "UEORD26122109",
      clientId: client2.id,
      categoryId: categories["cntt-khoa-hoc-du-lieu"].id,
      academicLevel: "UNDERGRAD",
      title: "Huấn luyện & so sánh PhoBERT với BiLSTM cho bài toán phân loại cảm xúc phản hồi sinh viên",
      publicSummary:
        "Xây dựng pipeline tiền xử lý tiếng Việt, huấn luyện mô hình phân loại 3 nhãn cảm xúc, vẽ confusion matrix, F1-macro và viết báo cáo giải thích thực nghiệm.",
      privateInstructions:
        "Tập dữ liệu UIT-VSFC mở rộng 16.000 câu đã gán nhãn sạch. Cần Notebook chạy tốt trên Google Colab T4, xuất biểu đồ so sánh Precision/Recall/F1 và phân tích lỗi sai tiêu biểu.",
      orderAmount: 1_450_000n,
      escrowLockedAmount: 1_450_000n,
      platformFeeBps: 2000,
      mentorBondAmount: 217_500n,
      mentorBondLocked: false,
      status: "PUBLISHED_OPEN",
      approvalNote: "Đã xác nhận sàn giữ đủ 100% tiền.",
      viewsCount: 49,
      deadlineAt: hoursFromNow(72),
      createdAt: hoursAgo(6),
    },
  });

  // Order 3: PUBLISHED_OPEN (Academic Proofreading Scopus, Client 1, 950,000đ)
  const order3 = await prisma.order.create({
    data: {
      orderCode: "UE-261204-3052",
      paymentCode: "UEORD26123052",
      clientId: client1.id,
      categoryId: categories["ngon-ngu-dich-thuat"].id,
      academicLevel: "DOCTORAL",
      title: "Hiệu đính học thuật tiếng Anh (Track Changes) bản thảo 6.500 từ gửi tạp chí Q2 Springer",
      publicSummary:
        "Chuẩn hóa văn phong học thuật ngành Kinh tế phát triển, kiểm tra thuật ngữ kinh tế lượng và định dạng tài liệu tham khảo chuẩn APA 7th.",
      privateInstructions:
        "Bản thảo Word đã ẩn hoàn toàn thông tin tác giả. Yêu cầu bật Track Changes chi tiết và kèm 1 trang nhận xét cải thiện mạch lập luận phần Discussion.",
      orderAmount: 950_000n,
      escrowLockedAmount: 950_000n,
      platformFeeBps: 2000,
      mentorBondAmount: 142_500n,
      mentorBondLocked: false,
      status: "PUBLISHED_OPEN",
      approvalNote: "Đã kiểm duyệt an toàn ẩn danh.",
      viewsCount: 37,
      deadlineAt: hoursFromNow(96),
      createdAt: hoursAgo(9),
    },
  });

  // Order 4: IN_PROGRESS (Claimed by Mentor 1 #M-018, Client 1, 1,800,000đ, 50% heartbeat done)
  const order4 = await prisma.order.create({
    data: {
      orderCode: "UE-261203-4410",
      paymentCode: "UEORD26124410",
      clientId: client1.id,
      mentorId: mentor1.id,
      fulfilledInHouse: false,
      categoryId: categories["tai-chinh-ke-toan"].id,
      academicLevel: "MASTER",
      title: "Kiểm định tác động ESG đến chi phí vốn cổ phần các ngân hàng thương mại Đông Nam Á",
      publicSummary:
        "Xử lý bộ dữ liệu Refinitiv ESG 65 ngân hàng ASEAN giai đoạn 2018–2025, kiểm định biến điều tiết quy mô vốn và kiểm tra tính vững (Robustness check).",
      privateInstructions:
        "Chạy mô hình hồi quy hai giai đoạn kiểm soát nội sinh bằng biến công cụ IV-2SLS, trình bày bảng thống kê mô tả, ma trận tương quan Pearson và phân tích kết quả tiếng Việt học thuật.",
      orderAmount: 1_800_000n,
      escrowLockedAmount: 1_800_000n,
      platformFeeBps: 1500, // Tier 3 Elite 15%
      mentorBondAmount: 180_000n, // 10% bond
      mentorBondLocked: true,
      status: "IN_PROGRESS",
      viewsCount: 82,
      claimedAt: hoursAgo(20),
      deadlineAt: hoursFromNow(28),
      heartbeat50DueAt: hoursFromNow(4),
      heartbeat50DoneAt: hoursAgo(2),
      heartbeat50Note:
        "Đã hoàn tất làm sạch dữ liệu bảng 65 ngân hàng, xử lý ngoại lai Winsorize 1%-99% và chạy xong thống kê mô tả + ma trận tương quan.",
      heartbeat80DueAt: hoursFromNow(18),
      createdAt: hoursAgo(24),
    },
  });

  await prisma.chatRoom.create({
    data: {
      orderId: order4.id,
      clientAlias: "Khách hàng #K-1024",
      mentorAlias: "Chuyên gia #M-018 • TS. Kinh tế lượng",
      isLocked: false,
      messages: {
        create: [
          {
            senderId: mentor1.id,
            senderRole: "ADMIN_SYSTEM",
            content:
              "Phòng trao đổi kín đã mở: Khách hàng #K-1024 (sàn đang giữ đủ 1.800.000đ) & Chuyên gia #M-018 • TS. Kinh tế lượng (đã đặt cọc cam kết đúng hẹn 180.000đ).",
            createdAt: hoursAgo(20),
          },
          {
            senderId: client1.id,
            senderRole: "CLIENT",
            content:
              "Chào chuyên gia, mình cần chú trọng phần kiểm định nội sinh IV-2SLS và giải thích kỹ dấu của biến ESG*Size nhé.",
            createdAt: hoursAgo(19),
          },
          {
            senderId: mentor1.id,
            senderRole: "MENTOR",
            content:
              "Chào bạn, mình đã kiểm tra cấu trúc panel data. Biến công cụ trễ 1 kỳ đạt kiểm định Kleibergen-Paap F-stat > 16 rất tốt. Tối nay mình cập nhật bảng kết quả 80%.",
            createdAt: hoursAgo(18),
          },
          {
            senderId: mentor1.id,
            senderRole: "ADMIN_SYSTEM",
            content:
              "[BÁO TIẾN ĐỘ 50%] Đã hoàn tất làm sạch dữ liệu bảng 65 ngân hàng, xử lý ngoại lai Winsorize 1%-99% và chạy xong thống kê mô tả + ma trận tương quan.",
            createdAt: hoursAgo(2),
          },
        ],
      },
    },
  });

  // Order 5: DELIVERED_AWAITING_CLIENT (Mentor 2 #M-024 -> Client 2 #K-2048, 2,300,000đ)
  const order5 = await prisma.order.create({
    data: {
      orderCode: "UE-261202-5190",
      paymentCode: "UEORD26125190",
      clientId: client2.id,
      mentorId: mentor2.id,
      fulfilledInHouse: false,
      categoryId: categories["cntt-khoa-hoc-du-lieu"].id,
      academicLevel: "MASTER",
      title: "Tối ưu mô hình dự báo chuỗi thời gian phụ tải điện bằng kiến trúc PatchTST & LSTM",
      publicSummary:
        "Xây dựng thực nghiệm so sánh MSE/MAE cho dự báo ngắn hạn 24h/96h, xuất biểu đồ hội tụ loss và hướng dẫn tái lập thực nghiệm đầy đủ.",
      privateInstructions:
        "Sử dụng bộ dữ liệu phụ tải theo giờ trong 3 năm. Bàn giao mã nguồn Python sạch, file kết quả đánh giá trên tập test và bản thuyết minh phương pháp 12 trang.",
      orderAmount: 2_300_000n,
      escrowLockedAmount: 2_300_000n,
      platformFeeBps: 2000,
      mentorBondAmount: 345_000n,
      mentorBondLocked: true,
      status: "DELIVERED_AWAITING_CLIENT",
      viewsCount: 95,
      claimedAt: hoursAgo(46),
      deadlineAt: hoursFromNow(14),
      heartbeat50DueAt: hoursAgo(20),
      heartbeat50DoneAt: hoursAgo(22),
      heartbeat50Note: "Đã huấn luyện xong baseline LSTM và chuẩn hóa cửa sổ trượt 96h.",
      heartbeat80DueAt: hoursAgo(8),
      heartbeat80DoneAt: hoursAgo(9),
      heartbeat80Note: "Hoàn thành thực nghiệm PatchTST đạt giảm 14.2% MSE so với LSTM.",
      deliveredAt: hoursAgo(3),
      deliveryNote:
        "Đã gửi trọn bộ mã nguồn Python + Báo cáo phân tích thực nghiệm (đã tự động xóa tên thật ẩn bên trong file). Bạn vui lòng xem trước bản có chữ mờ bảo vệ và bấm Đồng ý nhận bài để mở khóa gói file gốc.",
      createdAt: hoursAgo(50),
    },
  });

  await prisma.chatRoom.create({
    data: {
      orderId: order5.id,
      clientAlias: "Khách hàng #K-2048",
      mentorAlias: "Chuyên gia #M-024 • ThS. Khoa học Máy tính",
      isLocked: false,
      messages: {
        create: [
          {
            senderId: mentor2.id,
            senderRole: "ADMIN_SYSTEM",
            content:
              "[ĐÃ GỬI BÀI XEM TRƯỚC] Chuyên gia #M-024 đã tải lên gói bài làm kèm Bản xem trước (có chữ mờ bảo vệ). Khách hàng vui lòng kiểm tra trước khi bấm Đồng ý nhận bài.",
            createdAt: hoursAgo(3),
          },
        ],
      },
    },
  });

  // Order 6: FUNDED_PENDING_APPROVAL (Waiting in Admin Queue! Client 1, 900,000đ)
  const order6 = await prisma.order.create({
    data: {
      orderCode: "UE-261204-6820",
      paymentCode: "UEORD26126820",
      clientId: client1.id,
      categoryId: categories["de-cuong-phuong-phap-nckh"].id,
      academicLevel: "MASTER",
      title: "Xây dựng đề cương chi tiết & thang đo khảo sát SEM-PLS về chuyển đổi số doanh nghiệp vừa và nhỏ",
      publicSummary:
        "Thiết kế mô hình nghiên cứu 6 nhân tố dựa trên khung TOE + RBV, tổng hợp 35 tài liệu quốc tế giai đoạn 2021–2026 và thiết kế bảng hỏi Likert 5 mức.",
      privateInstructions:
        "Yêu cầu lập bảng tổng hợp khe hở nghiên cứu (Research Gap) rõ ràng, trích dẫn nguồn từ ScienceDirect/Emerald kèm file Zotero `.ris`.",
      orderAmount: 900_000n,
      escrowLockedAmount: 900_000n,
      platformFeeBps: 2000,
      mentorBondAmount: 135_000n,
      mentorBondLocked: false,
      status: "FUNDED_PENDING_APPROVAL",
      viewsCount: 4,
      deadlineAt: hoursFromNow(60),
      createdAt: hoursAgo(1),
    },
  });

  // Order 7: SETTLED (Completed by Mentor 1 #M-018 with 5★ review! 1,500,000đ)
  const order7 = await prisma.order.create({
    data: {
      orderCode: "UE-261129-7012",
      paymentCode: "UEORD26117012",
      clientId: client2.id,
      mentorId: mentor1.id,
      fulfilledInHouse: false,
      categoryId: categories["thong-ke-kinh-te-luong"].id,
      academicLevel: "MASTER",
      title: "Phân tích mô hình ngưỡng dữ liệu bảng (Panel Threshold Regression - Hansen) trên Stata",
      publicSummary:
        "Ước lượng ngưỡng nợ tối ưu đối với hiệu quả sinh lời ROA/ROE của 95 doanh nghiệp sản xuất niêm yết kèm bootstrap 500 lần.",
      privateInstructions:
        "Chạy lệnh xthreg trên Stata, xuất đồ thị LR statistic xác định khoảng tin cậy ngưỡng và viết diễn giải học thuật chi tiết.",
      orderAmount: 1_500_000n,
      escrowLockedAmount: 0n,
      platformFeeBps: 1500, // 225,000đ platform fee
      mentorBondAmount: 150_000n,
      mentorBondLocked: false,
      status: "SETTLED",
      viewsCount: 148,
      claimedAt: hoursAgo(130),
      deadlineAt: hoursAgo(72),
      heartbeat50DueAt: hoursAgo(100),
      heartbeat50DoneAt: hoursAgo(102),
      heartbeat80DueAt: hoursAgo(84),
      heartbeat80DoneAt: hoursAgo(86),
      deliveredAt: hoursAgo(80),
      acceptedAt: hoursAgo(76),
      warrantyEndsAt: hoursAgo(28),
      settledAt: hoursAgo(76),
      createdAt: hoursAgo(135),
      review: {
        create: {
          reviewerId: client2.id,
          mentorId: mentor1.id,
          stars: 5,
          qualityScore: 5,
          timelinessScore: 5,
          publicComment:
            "Chuyên gia #M-018 xử lý rất chắc tay, do-file sạch chạy lại ra đúng 100% bảng số liệu và đồ thị ngưỡng LR. Nộp trước hạn 8 tiếng, giải thích kiểm định cực kỳ dễ hiểu!",
          createdAt: hoursAgo(75),
        },
      },
    },
  });

  // Order 8: SETTLED In-House by Admin Ban Chuyên Môn (#M-001) with 5★ review! (2,000,000đ -> 100% In-House Revenue)
  const order8 = await prisma.order.create({
    data: {
      orderCode: "UE-261127-8805",
      paymentCode: "UEORD26118805",
      clientId: client1.id,
      mentorId: admin.id,
      fulfilledInHouse: true,
      categoryId: categories["ky-thuat-tu-dong-hoa"].id,
      academicLevel: "UNDERGRAD",
      title: "Mô phỏng bộ điều khiển trượt thích nghi (Adaptive Sliding Mode Control) trên MATLAB/Simulink",
      publicSummary:
        "Thiết kế mô hình Simulink điều khiển quỹ đạo cánh tay robot 2 bậc tự do dưới nhiễu tải thay đổi, so sánh sai số xác lập với PID kinh điển.",
      privateInstructions:
        "Cung cấp sơ đồ khối `.slx` tương thích MATLAB R2023b+, script vẽ đáp ứng quá độ và thuyết minh chứng minh ổn định Lyapunov.",
      orderAmount: 2_000_000n,
      escrowLockedAmount: 0n,
      platformFeeBps: 0,
      mentorBondAmount: 0n,
      mentorBondLocked: false,
      status: "SETTLED",
      viewsCount: 119,
      claimedAt: hoursAgo(168),
      deadlineAt: hoursAgo(110),
      heartbeat50DueAt: hoursAgo(140),
      heartbeat50DoneAt: hoursAgo(142),
      heartbeat80DueAt: hoursAgo(122),
      heartbeat80DoneAt: hoursAgo(125),
      deliveredAt: hoursAgo(118),
      acceptedAt: hoursAgo(115),
      warrantyEndsAt: hoursAgo(67),
      settledAt: hoursAgo(115),
      createdAt: hoursAgo(172),
      review: {
        create: {
          reviewerId: client1.id,
          mentorId: admin.id,
          stars: 5,
          qualityScore: 5,
          timelinessScore: 5,
          publicComment:
            "Ban Chuyên Môn làm việc quá chuyên nghiệp! Mô hình Simulink chạy mượt không một cảnh báo, phần chứng minh hàm Lyapunov trình bày chuẩn mực sách giáo khoa.",
          createdAt: hoursAgo(114),
        },
      },
    },
  });

  // Order 9 (Bonus settled review for Mentor 2 #M-024 so both verified mentors have real order-linked reviews!)
  const order9 = await prisma.order.create({
    data: {
      orderCode: "UE-261125-9314",
      paymentCode: "UEORD26119314",
      clientId: client1.id,
      mentorId: mentor2.id,
      fulfilledInHouse: false,
      categoryId: categories["kinh-te-quan-tri"].id,
      academicLevel: "UNDERGRAD",
      title: "Phân tích nhân tố khám phá EFA, CFA và mô hình cấu trúc SEM trên AMOS 26 (380 phiếu khảo sát)",
      publicSummary:
        "Kiểm định độ tin cậy Cronbach's Alpha, giá trị hội tụ AVE, giá trị phân biệt Fornell-Larcker và kiểm định giả thuyết trực tiếp/gián tiếp.",
      privateInstructions:
        "Xuất đầy đủ sơ đồ chuẩn hóa AMOS độ phân giải cao và bảng tổng hợp chỉ số Model Fit (CMIN/df, CFI, TLI, RMSEA).",
      orderAmount: 1_100_000n,
      escrowLockedAmount: 0n,
      platformFeeBps: 2000, // 220,000đ platform fee
      mentorBondAmount: 165_000n,
      mentorBondLocked: false,
      status: "SETTLED",
      viewsCount: 163,
      claimedAt: hoursAgo(210),
      deadlineAt: hoursAgo(160),
      deliveredAt: hoursAgo(166),
      acceptedAt: hoursAgo(162),
      warrantyEndsAt: hoursAgo(114),
      settledAt: hoursAgo(162),
      createdAt: hoursAgo(215),
      review: {
        create: {
          reviewerId: client1.id,
          mentorId: mentor2.id,
          stars: 5,
          qualityScore: 5,
          timelinessScore: 5,
          publicComment:
            "Các chỉ số Model Fit đẹp và trung thực với dữ liệu gốc, hướng dẫn đọc kết quả AMOS rất tận tâm. Rất yên tâm khi nhờ sàn giữ tiền hộ đến lúc xong bài.",
          createdAt: hoursAgo(161),
        },
      },
    },
  });

  // 5. Consistent Ledger Entries & Payment Intents for Audit Trail, Anti-Cheat Reconciliation & Receipt Verifier
  await prisma.ledgerEntry.createMany({
    data: [
      // Client 1: 9,850,000đ deposited - (1.8M + 950k + 1.2M + 900k = 4,850,000đ locked) = 5,000,000đ reconciled available
      {
        walletId: client1.wallet!.id,
        idempotencyKey: `seed-opening:${client1.id}`,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 9_850_000n,
        balanceAfter: 9_850_000n,
        referenceCode: "UEWAL9001122",
        note: "Nạp tiền vào Ví qua chuyển khoản ngân hàng tự động (VietQR)",
        createdAt: hoursAgo(180),
      },
      {
        walletId: client1.wallet!.id,
        orderId: order4.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 1_800_000n,
        balanceAfter: 8_050_000n,
        referenceCode: order4.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order4.orderCode}`,
        createdAt: hoursAgo(24),
      },
      {
        walletId: client1.wallet!.id,
        orderId: order3.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 950_000n,
        balanceAfter: 7_100_000n,
        referenceCode: order3.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order3.orderCode}`,
        createdAt: hoursAgo(9),
      },
      {
        walletId: client1.wallet!.id,
        orderId: order1.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 1_200_000n,
        balanceAfter: 5_900_000n,
        referenceCode: order1.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order1.orderCode}`,
        createdAt: hoursAgo(3),
      },
      {
        walletId: client1.wallet!.id,
        orderId: order6.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 900_000n,
        balanceAfter: 5_000_000n,
        referenceCode: order6.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order6.orderCode}`,
        createdAt: hoursAgo(1),
      },

      // Client 2: 6,250,000đ deposited - (2.3M + 1.45M = 3,750,000đ locked) = 2,500,000đ reconciled available
      {
        walletId: client2.wallet!.id,
        idempotencyKey: `seed-opening:${client2.id}`,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 6_250_000n,
        balanceAfter: 6_250_000n,
        referenceCode: "UEWAL9002048",
        note: "Nạp tiền vào Ví qua chuyển khoản ngân hàng tự động (VietQR)",
        createdAt: hoursAgo(160),
      },
      {
        walletId: client2.wallet!.id,
        orderId: order5.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 2_300_000n,
        balanceAfter: 3_950_000n,
        referenceCode: order5.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order5.orderCode}`,
        createdAt: hoursAgo(50),
      },
      {
        walletId: client2.wallet!.id,
        orderId: order2.id,
        entryType: "LOCK_ORDER_ESCROW",
        bucket: "CLIENT_ESCROW",
        direction: "DEBIT",
        amount: 1_450_000n,
        balanceAfter: 2_500_000n,
        referenceCode: order2.orderCode,
        note: `Sàn giữ hộ đủ 100% tiền cho đơn #${order2.orderCode}`,
        createdAt: hoursAgo(6),
      },

      // Mentor 1: 3,180,000đ credited - 180,000đ active bond = 3,000,000đ reconciled available
      {
        walletId: mentor1.wallet!.id,
        idempotencyKey: `seed-opening:${mentor1.id}`,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 3_180_000n,
        balanceAfter: 3_180_000n,
        referenceCode: "UEWAL9000018",
        note: "Thù lao tích lũy & quỹ cọc khả dụng đã đối soát",
        createdAt: hoursAgo(120),
      },
      {
        walletId: mentor1.wallet!.id,
        orderId: order4.id,
        entryType: "LOCK_MENTOR_BOND",
        bucket: "MENTOR_BOND",
        direction: "DEBIT",
        amount: 180_000n,
        balanceAfter: 3_000_000n,
        referenceCode: order4.orderCode,
        note: `Đặt cọc cam kết đúng hẹn 10% cho đơn #${order4.orderCode}`,
        createdAt: hoursAgo(20),
      },

      // Mentor 2: 1,845,000đ credited - 345,000đ active bond = 1,500,000đ reconciled available
      {
        walletId: mentor2.wallet!.id,
        idempotencyKey: `seed-opening:${mentor2.id}`,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 1_845_000n,
        balanceAfter: 1_845_000n,
        referenceCode: "UEWAL9000024",
        note: "Thù lao tích lũy & quỹ cọc khả dụng đã đối soát",
        createdAt: hoursAgo(120),
      },
      {
        walletId: mentor2.wallet!.id,
        orderId: order5.id,
        entryType: "LOCK_MENTOR_BOND",
        bucket: "MENTOR_BOND",
        direction: "DEBIT",
        amount: 345_000n,
        balanceAfter: 1_500_000n,
        referenceCode: order5.orderCode,
        note: `Đặt cọc cam kết đúng hẹn 15% cho đơn #${order5.orderCode}`,
        createdAt: hoursAgo(46),
      },

      // Mentor 3: 500,000đ credited = 500,000đ reconciled available
      {
        walletId: mentor3.wallet!.id,
        idempotencyKey: `seed-opening:${mentor3.id}`,
        entryType: "DEPOSIT_WEBHOOK",
        bucket: "AVAILABLE",
        direction: "CREDIT",
        amount: 500_000n,
        balanceAfter: 500_000n,
        referenceCode: "UEWAL9000099",
        note: "Nạp quỹ đặt cọc khởi tạo tài khoản Chuyên gia",
        createdAt: hoursAgo(90),
      },

      {
        walletId: null,
        orderId: order7.id,
        entryType: "PLATFORM_FEE",
        bucket: "PLATFORM_FEE",
        direction: "CREDIT",
        amount: 225_000n,
        balanceAfter: 0n,
        referenceCode: order7.orderCode,
        note: `Phí dịch vụ trung gian (15%) đơn #${order7.orderCode}`,
        createdAt: hoursAgo(76),
      },
      {
        walletId: null,
        orderId: order9.id,
        entryType: "PLATFORM_FEE",
        bucket: "PLATFORM_FEE",
        direction: "CREDIT",
        amount: 220_000n,
        balanceAfter: 0n,
        referenceCode: order9.orderCode,
        note: `Phí dịch vụ trung gian (20%) đơn #${order9.orderCode}`,
        createdAt: hoursAgo(162),
      },
      {
        walletId: null,
        orderId: order8.id,
        entryType: "IN_HOUSE_REVENUE",
        bucket: "IN_HOUSE_REVENUE",
        direction: "CREDIT",
        amount: 2_000_000n,
        balanceAfter: 0n,
        referenceCode: order8.orderCode,
        note: `Thu nhập trọn gói 100% từ đơn Ban Chuyên Môn #${order8.orderCode}`,
        createdAt: hoursAgo(115),
      },
    ],
  });

  // Sample Unmatched Bank Webhook Transaction for Admin Reconciliation Queue
  await prisma.paymentTransaction.create({
    data: {
      externalTxId: "VCB-20261204-UNMATCHED-99102",
      amount: 950_000n,
      rawDescription: "MBVCB.8829102.NGUYEN MINH KHOI chuyen tien coc bai luan",
      extractedCode: null,
      bankCode: "VCB",
      matchStatus: "UNMATCHED",
      rawPayload: JSON.stringify({
        gateway: "Vietcombank-AutoWebhook",
        txRef: "VCB-20261204-UNMATCHED-99102",
        amount: 950000,
        memo: "MBVCB.8829102.NGUYEN MINH KHOI chuyen tien coc bai luan",
      }),
      paidAt: hoursAgo(2),
      processedAt: hoursAgo(2),
    },
  });

  // Sample DLP Incident for Admin Anti-Bypass Monitoring Console
  await prisma.dlpIncident.create({
    data: {
      orderId: order5.id,
      offenderUserId: mentor2.id,
      rawBlockedContent: "Bạn kết bạn zalo không chín tám 765 bốn ba hai một để mình gửi nhanh nhé",
      normalizedSample: "ban ket ban zalo 0987654321 de minh gui nhanh nhe",
      matchedRule: "PHONE",
      strikeNumber: 1,
      reviewedByAdmin: false,
      createdAt: hoursAgo(12),
    },
  });

  // 6. 5 Vietnamese Academic Sample Library Articles
  await prisma.libraryArticle.createMany({
    data: [
      {
        slug: "quy-trinh-kiem-dinh-system-gmm-stata-chuan-quoc-te",
        title: "Quy trình 7 bước kiểm định mô hình dữ liệu bảng System-GMM trên Stata không bị bác bỏ Hansen Test",
        categoryId: categories["thong-ke-kinh-te-luong"].id,
        categoryName: categories["thong-ke-kinh-te-luong"].name,
        academicLevel: "MASTER",
        summary:
          "Hướng dẫn chuẩn mực xử lý hiện tượng nội sinh (Endogeneity), cách chọn độ trễ biến công cụ hợp lệ (Roodman, 2009) và đọc chỉ số AR(1), AR(2), Hansen J-statistic.",
        contentMarkdown: `## 1. Khi nào bắt buộc dùng System-GMM?\nKhi dữ liệu bảng có chiều thời gian ngắn ($T < N$), biến phụ thuộc có tính trễ động ($Y_{i,t-1}$) và các biến giải thích không ngoại sinh chặt.\n\n## 2. Quy tắc vàng tránh lạm dụng biến công cụ (Instrument Proliferation)\n- Số lượng biến công cụ (` + "`j`" + `) **bắt buộc nhỏ hơn** số nhóm quan sát (` + "`N`" + `).\n- Luôn thêm tùy chọn ` + "`collapse`" + ` và giới hạn độ trễ ` + "`lag(2 4)`" + ` trong lệnh ` + "`xtabond2`" + `.\n\n## 3. Ngưỡng kiểm định chuẩn mực\n- **AR(1):** $p$-value < 0.05 (chấp nhận tự tương quan bậc 1 ở sai phân).\n- **AR(2):** $p$-value > 0.10 (không có tự tương quan bậc 2).\n- **Hansen test:** $0.10 \\le p\\text{-value} \\le 0.80$ (tránh $p = 1.000$ cảnh báo quá khớp biến công cụ).`,
        toolTags: JSON.stringify(["Stata 18", "xtabond2", "Panel Data", "ISI/Scopus"]),
        readingMinutes: 11,
        viewsCount: 1420,
        publishedAt: hoursAgo(240),
      },
      {
        slug: "huong-dan-sem-pls-smartpls-4-va-amos-26",
        title: "So sánh CB-SEM (AMOS) và PLS-SEM (SmartPLS 4): Tiêu chuẩn chọn mô hình cho Luận văn Thạc sĩ",
        categoryId: categories["kinh-te-quan-tri"].id,
        categoryName: categories["kinh-te-quan-tri"].name,
        academicLevel: "MASTER",
        summary:
          "Phân biệt rõ mục tiêu kiểm định lý thuyết (CB-SEM) với khám phá dự báo (PLS-SEM), bộ ngưỡng Hair et al. (2022) cho Cronbach's Alpha, CR, AVE và HTMT.",
        contentMarkdown: `## 1. Ma trận lựa chọn phương pháp\n- **CB-SEM (AMOS / Lavaan):** Cỡ mẫu lớn ($n \\ge 200$), phân phối chuẩn đa biến, mục tiêu xác nhận khung lý thuyết cổ điển.\n- **PLS-SEM (SmartPLS 4):** Mô hình phức tạp nhiều biến trung gian/điều tiết, thang đo kết quả (Formative) hoặc cỡ mẫu vừa.\n\n## 2. Bộ ngưỡng đánh giá mô hình đo lường (Hair et al., 2022)\n- Hệ số tải ngoài (*Outer Loadings*) $\\ge 0.708$.\n- Độ tin cậy tổng hợp (*Composite Reliability*) $0.70 \\le CR \\le 0.95$.\n- Phương sai trích trung bình $AVE \\ge 0.50$.\n- Giá trị phân biệt **HTMT < 0.85** (nghiêm ngặt) hoặc **< 0.90**.`,
        toolTags: JSON.stringify(["SmartPLS 4", "AMOS 26", "SPSS", "Hair et al."]),
        readingMinutes: 9,
        viewsCount: 1985,
        publishedAt: hoursAgo(320),
      },
      {
        slug: "chuan-hoa-ban-thao-latex-ieee-va-apa-7th",
        title: "Chuẩn hóa bản thảo LaTeX (IEEEtran / Elsevier) và quản lý trích dẫn tự động bằng BibTeX & Zotero",
        categoryId: categories["de-cuong-phuong-phap-nckh"].id,
        categoryName: categories["de-cuong-phuong-phap-nckh"].name,
        academicLevel: "DOCTORAL",
        summary:
          "Cách tổ chức cấu trúc thư mục Overleaf sạch, chèn đồ thị vector PDF/EPS sắc nét không vỡ hạt và đồng bộ tài liệu tham khảo DOI chuẩn quốc tế.",
        contentMarkdown: `## 1. Nguyên tắc trình bày bảng số liệu học thuật\nTuyệt đối dùng gói ` + "`booktabs`" + ` (` + "`\\toprule`, `\\midrule`, `\\bottomrule`" + `), **không kẻ đường dọc** trong bảng số liệu khoa học.\n\n## 2. Xuất hình ảnh Vector từ Python / R / MATLAB\nLuôn xuất định dạng ` + "`.pdf`" + ` hoặc ` + "`.eps`" + ` thay vì ảnh chụp màn hình ` + "`.png`" + ` độ phân giải thấp để đảm bảo tiêu chuẩn xuất bản in ấn 600 DPI.`,
        toolTags: JSON.stringify(["LaTeX", "IEEEtran", "APA 7th", "Zotero"]),
        readingMinutes: 8,
        viewsCount: 910,
        publishedAt: hoursAgo(410),
      },
      {
        slug: "thiet-ke-thuc-nghiem-machine-learning-tai-lap-ket-qua",
        title: "Thiết kế thực nghiệm Machine Learning có tính tái lập (Reproducible ML) cho Khóa luận & Bài báo",
        categoryId: categories["cntt-khoa-hoc-du-lieu"].id,
        categoryName: categories["cntt-khoa-hoc-du-lieu"].name,
        academicLevel: "UNDERGRAD",
        summary:
          "Quy chuẩn cố định Random Seed, chống rò rỉ dữ liệu tập kiểm thử (Data Leakage), thiết kế Ablation Study và kiểm định ý nghĩa thống kê Wilcoxon.",
        contentMarkdown: `## 1. Ba lỗi Data Leakage khiến hội đồng phản biện đánh trượt\n1. Chuẩn hóa ` + "`StandardScaler.fit_transform()`" + ` trên toàn bộ tập dữ liệu trước khi chia ` + "`train/val/test`" + `.\n2. Oversampling (SMOTE) trước bước tách tập kiểm thử.\n3. Chia ngẫu nhiên dữ liệu chuỗi thời gian thay vì chia theo mốc thời gian (*Temporal Split*).\n\n## 2. Bảng Ablation Study tiêu chuẩn\nLuôn bóc tách đóng góp của từng module đề xuất so với mô hình cơ sở (*Baseline*) trên cùng tập dữ liệu và cùng điều kiện phần cứng.`,
        toolTags: JSON.stringify(["Python", "PyTorch", "Scikit-learn", "Ablation Study"]),
        readingMinutes: 10,
        viewsCount: 1275,
        publishedAt: hoursAgo(500),
      },
      {
        slug: "quy-tac-bao-mat-an-danh-va-tay-metadata-tai-lieu",
        title: "Cẩm nang Giấu tên Học thuật: Vì sao file Word & PDF thường lộ tên thật nếu không xóa thuộc tính ẩn?",
        categoryId: categories["ngon-ngu-dich-thuat"].id,
        categoryName: categories["ngon-ngu-dich-thuat"].name,
        academicLevel: "ALL",
        summary:
          "Giải thích cách Microsoft Word và PDF tự động lưu tên tài khoản máy tính của người soạn bên trong file, và cơ chế tự động xóa sạch tên ẩn trên An Tâm Học Thuật.",
        contentMarkdown: `## 1. Vì sao gửi file Word trực tiếp dễ lộ tên thật?\nMọi tệp ` + "`.docx`, `.xlsx`, `.pptx`" + ` đều tự động lưu ngầm tên tài khoản máy tính của người tạo, tên người sửa cuối cùng và tên trường hoặc cơ quan bên trong phần thuộc tính tệp.\n\n## 2. Cơ chế tự động bảo vệ hai chiều trên An Tâm Học Thuật\n100% tệp đề bài của Khách gửi lên và tệp bài làm của Chuyên gia gửi về đều được hệ thống tự động xóa trắng toàn bộ thông tin cá nhân ẩn bên trong và đổi sang mã tên tệp trung lập ` + "`UE-ORD-XXXX_File.ext`" + ` trước khi người bên kia tải xuống.`,
        toolTags: JSON.stringify(["Giấu tên 2 chiều", "Bảo vệ file Word/PDF", "An toàn thông tin"]),
        readingMinutes: 6,
        viewsCount: 2340,
        publishedAt: hoursAgo(600),
      },
    ],
  });

  // 7. Realistic Masked PublicActivityEvent Ticker Items (100% Plain Everyday Vietnamese)
  await prisma.publicActivityEvent.createMany({
    data: [
      {
        eventType: "ORDER_FUNDED",
        orderCode: order6.orderCode,
        amountVnd: 900_000n,
        maskedMessage: `Khách vừa gửi đủ 900.000đ nhờ sàn giữ hộ cho đơn #${order6.orderCode} (Đề cương & mô hình SEM-PLS)`,
        createdAt: hoursAgo(1),
      },
      {
        eventType: "ORDER_PUBLISHED",
        orderCode: order1.orderCode,
        amountVnd: 1_200_000n,
        maskedMessage: `Đơn #${order1.orderCode} (Hồi quy dữ liệu bảng System-GMM Stata 18) đang tìm người nhận bài — Sàn đã giữ đủ 1.200.000đ`,
        createdAt: hoursAgo(3),
      },
      {
        eventType: "ORDER_PUBLISHED",
        orderCode: order2.orderCode,
        amountVnd: 1_450_000n,
        maskedMessage: `Đơn #${order2.orderCode} (Huấn luyện PhoBERT & BiLSTM phân loại cảm xúc) vừa mở nhận bài — Sàn đã giữ đủ 1.450.000đ`,
        createdAt: hoursAgo(6),
      },
      {
        eventType: "BOND_LOCKED",
        orderCode: order4.orderCode,
        amountVnd: 180_000n,
        maskedMessage: `Đơn #${order4.orderCode} đã có Chuyên gia #M-018 nhận làm và đặt cọc 180.000đ cam kết đúng hẹn`,
        createdAt: hoursAgo(20),
      },
      {
        eventType: "ORDER_COMPLETED",
        orderCode: order7.orderCode,
        amountVnd: 1_500_000n,
        maskedMessage: `Chuyên gia #M-018 vừa hoàn thành bài đúng hẹn (#${order7.orderCode}) — Khách đánh giá 5.0★`,
        createdAt: hoursAgo(75),
      },
      {
        eventType: "ORDER_COMPLETED",
        orderCode: order8.orderCode,
        amountVnd: 2_000_000n,
        maskedMessage: `Chuyên gia #M-001 • Ban Chuyên Môn vừa hoàn thành bài đúng hẹn (#${order8.orderCode}) — Khách đánh giá 5.0★`,
        createdAt: hoursAgo(114),
      },
      {
        eventType: "MENTOR_VERIFIED",
        orderCode: null,
        amountVnd: null,
        maskedMessage: `Chuyên gia #M-024 vừa được duyệt bằng Thạc sĩ Khoa học Máy tính và sẵn sàng nhận bài`,
        createdAt: hoursAgo(150),
      },
    ],
  });

  // Verify 100% anti-cheat ledger reconciliation across all seeded wallets
  for (const acc of [admin, client1, client2, mentor1, mentor2, mentor3]) {
    if (!acc.wallet) continue;
    const reconciled = await computeReconciledAvailableBalance(prisma as never, acc.wallet.id);
    if (reconciled !== Number(acc.wallet.availableBalance)) {
      throw new Error(
        `Seed wallet reconciliation mismatch for ${acc.email}: ledger=${reconciled} vs wallet=${acc.wallet.availableBalance}`
      );
    }
  }

  console.log("✅ Seed completed cleanly: 7 categories, 6 accounts, 9 orders, 5 library guides, ledger & ticker synced.");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
