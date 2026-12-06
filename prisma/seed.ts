import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { BRAND_CONFIG } from "../src/config/brand";

const prisma = new PrismaClient();

function hoursAgo(h: number): Date {
  return new Date(Date.now() - h * 3600 * 1000);
}

async function main() {
  console.log("🌱 Initializing clean AssignMart production database...");

  const PRIMARY_ADMIN_EMAIL = (
    process.env.ADMIN_EMAILS?.split(",")[0] || "vule160404@gmail.com"
  )
    .trim()
    .toLowerCase();

  const LEGACY_DEMO_ORDER_CODES = [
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

  // 1. Purge ALL legacy @uniescrow.local demo/test accounts & fake demo data
  const demoUsers = await prisma.user.findMany({
    where: { email: { endsWith: "@uniescrow.local" } },
    select: { id: true, email: true },
  });
  const demoUserIds = demoUsers.map((u) => u.id);
  const demoEmails = demoUsers.map((u) => u.email);

  if (demoUserIds.length > 0 || LEGACY_DEMO_ORDER_CODES.length > 0) {
    await prisma.notificationLog.deleteMany({
      where: {
        OR: [
          ...(demoEmails.length > 0 ? [{ recipient: { in: demoEmails } }] : []),
          { provider: "CONSOLE_DEV" },
        ],
      },
    });
    await prisma.chatMessage.deleteMany({
      where: {
        OR: [
          ...(demoUserIds.length > 0 ? [{ senderId: { in: demoUserIds } }] : []),
          { room: { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } } },
        ],
      },
    });
    await prisma.dlpIncident.deleteMany({
      where: {
        OR: [
          ...(demoUserIds.length > 0
            ? [{ offenderUserId: { in: demoUserIds } }]
            : []),
          { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } },
        ],
      },
    });
    await prisma.chatRoom.deleteMany({
      where: {
        order: {
          OR: [
            { orderCode: { in: LEGACY_DEMO_ORDER_CODES } },
            ...(demoUserIds.length > 0
              ? [
                  { clientId: { in: demoUserIds } },
                  { mentorId: { in: demoUserIds } },
                ]
              : []),
          ],
        },
      },
    });
    await prisma.orderReview.deleteMany({
      where: {
        OR: [
          { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } },
          ...(demoUserIds.length > 0
            ? [
                { reviewerId: { in: demoUserIds } },
                { mentorId: { in: demoUserIds } },
              ]
            : []),
        ],
      },
    });
    await prisma.dispute.deleteMany({
      where: {
        OR: [
          { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } },
          ...(demoUserIds.length > 0
            ? [{ openedById: { in: demoUserIds } }]
            : []),
        ],
      },
    });
    await prisma.orderFile.deleteMany({
      where: {
        OR: [
          { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } },
          ...(demoUserIds.length > 0
            ? [{ uploadedById: { in: demoUserIds } }]
            : []),
        ],
      },
    });
    await prisma.paymentTransaction.deleteMany({
      where: { externalTxId: "VCB-20261204-UNMATCHED-99102" },
    });
    if (demoUserIds.length > 0) {
      await prisma.paymentIntent.deleteMany({
        where: { userId: { in: demoUserIds } },
      });
      await prisma.withdrawalRequest.deleteMany({
        where: { userId: { in: demoUserIds } },
      });
    }
    await prisma.ledgerEntry.deleteMany({
      where: {
        OR: [
          { order: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } } },
          ...(demoUserIds.length > 0
            ? [{ wallet: { userId: { in: demoUserIds } } }]
            : []),
        ],
      },
    });
    await prisma.publicActivityEvent.deleteMany({
      where: { orderCode: { in: LEGACY_DEMO_ORDER_CODES } },
    });
    await prisma.order.deleteMany({
      where: {
        OR: [
          { orderCode: { in: LEGACY_DEMO_ORDER_CODES } },
          ...(demoUserIds.length > 0
            ? [
                { clientId: { in: demoUserIds } },
                { mentorId: { in: demoUserIds } },
              ]
            : []),
        ],
      },
    });
    if (demoUserIds.length > 0) {
      await prisma.mentorKycDocument.deleteMany({
        where: { mentorId: { in: demoUserIds } },
      });
      await prisma.mentorProfile.deleteMany({
        where: { userId: { in: demoUserIds } },
      });
      await prisma.wallet.deleteMany({
        where: { userId: { in: demoUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: demoUserIds } },
      });
    }
  }

  // 2. Non-destructive default System Settings (preserves Admin's saved configs)
  const defaultSettings = [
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
      description: "Tỷ lệ tiền phạt cọc đền bù cho Khách hàng (50%)",
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 3. 7 Vietnamese Academic Categories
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
        "Phân tích chiến lược, quản trị chuỗi cung ứng, thương mại quốc tế, marketing định lượng.",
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

  const categories: Record<string, { id: string; slug: string; name: string }> =
    {};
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

  // 4. Bootstrap Google-OAuth-Only Primary Admin (`vule160404@gmail.com`)
  const randomUnguessableHash = await bcrypt.hash(
    crypto.randomBytes(48).toString("hex"),
    10
  );

  const adminUser = await prisma.user.upsert({
    where: { email: PRIMARY_ADMIN_EMAIL },
    update: {
      role: "ADMIN",
      status: "ACTIVE",
      emailVerified: true,
      onboardingCompleted: true,
    },
    create: {
      email: PRIMARY_ADMIN_EMAIL,
      passwordHash: randomUnguessableHash,
      role: "ADMIN",
      status: "ACTIVE",
      publicCode: "M-001",
      emailVerified: true,
      onboardingCompleted: true,
    },
  });

  await prisma.wallet.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: {
      userId: adminUser.id,
      availableBalance: 0n,
      lockedClientEscrow: 0n,
      lockedMentorBond: 0n,
      pendingClearance: 0n,
    },
  });

  await prisma.mentorProfile.upsert({
    where: { userId: adminUser.id },
    update: {
      tier: "IN_HOUSE_ADMIN",
      verificationStatus: "VERIFIED",
      isInHouse: true,
    },
    create: {
      userId: adminUser.id,
      username: "assignmartadmin",
      verificationStatus: "VERIFIED",
      tier: "IN_HOUSE_ADMIN",
      degreeLevel: "Ban Chuyên Môn",
      verifiedBadgeLabel: "Ban Chuyên Môn Sàn",
      bio: "Đội ngũ chuyên môn trực tiếp kiểm định và thực hiện đơn trên AssignMart.",
      specialties: JSON.stringify([
        "Kinh tế lượng",
        "Luận văn",
        "Khoa học dữ liệu",
      ]),
      isInHouse: true,
    },
  });

  // 4b. Bootstrap Pre-Authorized Verified Contributor Email(s) (e.g. leevu160404@gmail.com)
  const VERIFIED_MENTOR_EMAILS = (
    process.env.VERIFIED_MENTOR_EMAILS || "leevu160404@gmail.com"
  )
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => Boolean(e) && e !== PRIMARY_ADMIN_EMAIL);

  for (const mentorEmail of VERIFIED_MENTOR_EMAILS) {
    const existingMentor = await prisma.user.findUnique({
      where: { email: mentorEmail },
      include: { mentorProfile: true },
    });

    if (existingMentor) {
      const nextCode = existingMentor.publicCode.startsWith("M-")
        ? existingMentor.publicCode
        : `M-${crypto.randomInt(200, 899)}`;
      const existingUname =
        existingMentor.username ?? existingMentor.mentorProfile?.username ?? null;

      await prisma.user.update({
        where: { id: existingMentor.id },
        data: {
          role: "MENTOR",
          status: "ACTIVE",
          publicCode: nextCode,
        },
      });
      await prisma.wallet.upsert({
        where: { userId: existingMentor.id },
        update: {},
        create: {
          userId: existingMentor.id,
          availableBalance: 0n,
          lockedClientEscrow: 0n,
          lockedMentorBond: 0n,
          pendingClearance: 0n,
        },
      });
      await prisma.mentorProfile.upsert({
        where: { userId: existingMentor.id },
        update: {
          verificationStatus: "VERIFIED",
          tier:
            existingMentor.mentorProfile?.tier &&
            existingMentor.mentorProfile.tier !== "TIER_1_NOVICE"
              ? existingMentor.mentorProfile.tier
              : "TIER_2_VERIFIED",
          verifiedBadgeLabel:
            existingMentor.mentorProfile?.verifiedBadgeLabel &&
            !existingMentor.mentorProfile.verifiedBadgeLabel.includes("Chờ")
              ? existingMentor.mentorProfile.verifiedBadgeLabel
              : "Cộng tác viên Chính thức",
          ...(existingUname ? { username: existingUname } : {}),
        },
        create: {
          userId: existingMentor.id,
          ...(existingUname ? { username: existingUname } : {}),
          verificationStatus: "VERIFIED",
          tier: "TIER_2_VERIFIED",
          degreeLevel: "Cử nhân",
          verifiedBadgeLabel: "Cộng tác viên Chính thức",
          bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
          specialties: JSON.stringify([
            "Kinh tế & Quản trị",
            "Phân tích dữ liệu",
            "Tư vấn học thuật",
          ]),
        },
      });
    } else {
      const code = `M-${crypto.randomInt(200, 899)}`;
      await prisma.user.create({
        data: {
          email: mentorEmail,
          passwordHash: randomUnguessableHash,
          role: "MENTOR",
          status: "ACTIVE",
          publicCode: code,
          emailVerified: true,
          onboardingCompleted: false,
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
              verificationStatus: "VERIFIED",
              tier: "TIER_2_VERIFIED",
              degreeLevel: "Cử nhân",
              verifiedBadgeLabel: "Cộng tác viên Chính thức",
              bio: "Cộng tác viên xác thực trên hệ thống AssignMart.",
              specialties: JSON.stringify([
                "Kinh tế & Quản trị",
                "Phân tích dữ liệu",
                "Tư vấn học thuật",
              ]),
            },
          },
        },
      });
    }
  }

  // 5. 5 Academic Library Handbook Articles
  const articles = [
    {
      slug: "quy-trinh-kiem-dinh-system-gmm-stata-chuan-quoc-te",
      title:
        "Quy trình 7 bước kiểm định mô hình dữ liệu bảng System-GMM trên Stata không bị bác bỏ Hansen Test",
      categoryId: categories["thong-ke-kinh-te-luong"].id,
      categoryName: categories["thong-ke-kinh-te-luong"].name,
      academicLevel: "MASTER",
      summary:
        "Hướng dẫn chuẩn mực xử lý hiện tượng nội sinh (Endogeneity), cách chọn độ trễ biến công cụ hợp lệ (Roodman, 2009) và đọc chỉ số AR(1), AR(2), Hansen J-statistic.",
      contentMarkdown:
        `## 1. Khi nào bắt buộc dùng System-GMM?\nKhi dữ liệu bảng có chiều thời gian ngắn ($T < N$), biến phụ thuộc có tính trễ động ($Y_{i,t-1}$) và các biến giải thích không ngoại sinh chặt.\n\n## 2. Quy tắc vàng tránh lạm dụng biến công cụ (Instrument Proliferation)\n- Số lượng biến công cụ (` +
        "`j`" +
        `) **bắt buộc nhỏ hơn** số nhóm quan sát (` +
        "`N`" +
        `).\n- Luôn thêm tùy chọn ` +
        "`collapse`" +
        ` và giới hạn độ trễ ` +
        "`lag(2 4)`" +
        ` trong lệnh ` +
        "`xtabond2`" +
        `.\n\n## 3. Ngưỡng kiểm định chuẩn mực\n- **AR(1):** $p$-value < 0.05 (chấp nhận tự tương quan bậc 1 ở sai phân).\n- **AR(2):** $p$-value > 0.10 (không có tự tương quan bậc 2).\n- **Hansen test:** $0.10 \\le p\\text{-value} \\le 0.80$ (tránh $p = 1.000$ cảnh báo quá khớp biến công cụ).`,
      toolTags: JSON.stringify([
        "Stata 18",
        "xtabond2",
        "Panel Data",
        "ISI/Scopus",
      ]),
      readingMinutes: 11,
      viewsCount: 1420,
      publishedAt: hoursAgo(240),
    },
    {
      slug: "huong-dan-sem-pls-smartpls-4-va-amos-26",
      title:
        "So sánh CB-SEM (AMOS) và PLS-SEM (SmartPLS 4): Tiêu chuẩn chọn mô hình cho Luận văn Thạc sĩ",
      categoryId: categories["kinh-te-quan-tri"].id,
      categoryName: categories["kinh-te-quan-tri"].name,
      academicLevel: "MASTER",
      summary:
        "Phân biệt rõ mục tiêu kiểm định lý thuyết (CB-SEM) với khám phá dự báo (PLS-SEM), bộ ngưỡng Hair et al. (2022) cho Cronbach's Alpha, CR, AVE và HTMT.",
      contentMarkdown: `## 1. Ma trận lựa chọn phương pháp\n- **CB-SEM (AMOS / Lavaan):** Cỡ mẫu lớn ($n \\ge 200$), phân phối chuẩn đa biến, mục tiêu xác nhận khung lý thuyết cổ điển.\n- **PLS-SEM (SmartPLS 4):** Mô hình phức tạp nhiều biến trung gian/điều tiết, thang đo kết quả (Formative) hoặc cỡ mẫu vừa.\n\n## 2. Bộ ngưỡng đánh giá mô hình đo lường (Hair et al., 2022)\n- Hệ số tải ngoài (*Outer Loadings*) $\\ge 0.708$.\n- Độ tin cậy tổng hợp (*Composite Reliability*) $0.70 \\le CR \\le 0.95$.\n- Phương sai trích trung bình $AVE \\ge 0.50$.\n- Giá trị phân biệt **HTMT < 0.85** (nghiêm ngặt) hoặc **< 0.90**.`,
      toolTags: JSON.stringify([
        "SmartPLS 4",
        "AMOS 26",
        "SPSS",
        "Hair et al.",
      ]),
      readingMinutes: 9,
      viewsCount: 1985,
      publishedAt: hoursAgo(320),
    },
    {
      slug: "chuan-hoa-ban-thao-latex-ieee-va-apa-7th",
      title:
        "Chuẩn hóa bản thảo LaTeX (IEEEtran / Elsevier) và quản lý trích dẫn tự động bằng BibTeX & Zotero",
      categoryId: categories["de-cuong-phuong-phap-nckh"].id,
      categoryName: categories["de-cuong-phuong-phap-nckh"].name,
      academicLevel: "DOCTORAL",
      summary:
        "Cách tổ chức cấu trúc thư mục Overleaf sạch, chèn đồ thị vector PDF/EPS sắc nét không vỡ hạt và đồng bộ tài liệu tham khảo DOI chuẩn quốc tế.",
      contentMarkdown:
        `## 1. Nguyên tắc trình bày bảng số liệu học thuật\nTuyệt đối dùng gói ` +
        "`booktabs`" +
        ` (` +
        "`\\toprule`, `\\midrule`, `\\bottomrule`" +
        `), **không kẻ đường dọc** trong bảng số liệu khoa học.\n\n## 2. Xuất hình ảnh Vector từ Python / R / MATLAB\nLuôn xuất định dạng ` +
        "`.pdf`" +
        ` hoặc ` +
        "`.eps`" +
        ` thay vì ảnh chụp màn hình ` +
        "`.png`" +
        ` độ phân giải thấp để đảm bảo tiêu chuẩn xuất bản in ấn 600 DPI.`,
      toolTags: JSON.stringify(["LaTeX", "IEEEtran", "APA 7th", "Zotero"]),
      readingMinutes: 8,
      viewsCount: 910,
      publishedAt: hoursAgo(410),
    },
    {
      slug: "thiet-ke-thuc-nghiem-machine-learning-tai-lap-ket-qua",
      title:
        "Thiết kế thực nghiệm Machine Learning có tính tái lập (Reproducible ML) cho Khóa luận & Bài báo",
      categoryId: categories["cntt-khoa-hoc-du-lieu"].id,
      categoryName: categories["cntt-khoa-hoc-du-lieu"].name,
      academicLevel: "UNDERGRAD",
      summary:
        "Quy chuẩn cố định Random Seed, chống rò rỉ dữ liệu tập kiểm thử (Data Leakage), thiết kế Ablation Study và kiểm định ý nghĩa thống kê Wilcoxon.",
      contentMarkdown:
        `## 1. Ba lỗi Data Leakage khiến hội đồng phản biện đánh trượt\n1. Chuẩn hóa ` +
        "`StandardScaler.fit_transform()`" +
        ` trên toàn bộ tập dữ liệu trước khi chia ` +
        "`train/val/test`" +
        `.\n2. Oversampling (SMOTE) trước bước tách tập kiểm thử.\n3. Chia ngẫu nhiên dữ liệu chuỗi thời gian thay vì chia theo mốc thời gian (*Temporal Split*).\n\n## 2. Bảng Ablation Study tiêu chuẩn\nLuôn bóc tách đóng góp của từng module đề xuất so với mô hình cơ sở (*Baseline*) trên cùng tập dữ liệu và cùng điều kiện phần cứng.`,
      toolTags: JSON.stringify([
        "Python",
        "PyTorch",
        "Scikit-learn",
        "Ablation Study",
      ]),
      readingMinutes: 10,
      viewsCount: 1275,
      publishedAt: hoursAgo(500),
    },
    {
      slug: "quy-tac-bao-mat-an-danh-va-tay-metadata-tai-lieu",
      title:
        "Cẩm nang Giấu tên Học thuật: Vì sao file Word & PDF thường lộ tên thật nếu không xóa thuộc tính ẩn?",
      categoryId: categories["ngon-ngu-dich-thuat"].id,
      categoryName: categories["ngon-ngu-dich-thuat"].name,
      academicLevel: "ALL",
      summary:
        "Giải thích cách Microsoft Word và PDF tự động lưu tên tài khoản máy tính của người soạn bên trong file, và cơ chế tự động xóa sạch tên ẩn trên AssignMart.",
      contentMarkdown:
        `## 1. Vì sao gửi file Word trực tiếp dễ lộ tên thật?\nMọi tệp ` +
        "`.docx`, `.xlsx`, `.pptx`" +
        ` đều tự động lưu ngầm tên tài khoản máy tính của người tạo, tên người sửa cuối cùng và tên trường hoặc cơ quan bên trong phần thuộc tính tệp.\n\n## 2. Cơ chế tự động bảo vệ hai chiều trên AssignMart\n100% tệp đề bài của Khách gửi lên và tệp bài làm của Chuyên gia gửi về đều được hệ thống tự động xóa trắng toàn bộ thông tin cá nhân ẩn bên trong và đổi sang mã tên tệp trung lập ` +
        "`UE-ORD-XXXX_File.ext`" +
        ` trước khi người bên kia tải xuống.`,
      toolTags: JSON.stringify([
        "Giấu tên 2 chiều",
        "Bảo vệ file Word/PDF",
        "An toàn thông tin",
      ]),
      readingMinutes: 6,
      viewsCount: 2340,
      publishedAt: hoursAgo(600),
    },
  ];

  for (const art of articles) {
    await prisma.libraryArticle.upsert({
      where: { slug: art.slug },
      update: {
        title: art.title,
        categoryId: art.categoryId,
        categoryName: art.categoryName,
        academicLevel: art.academicLevel,
        summary: art.summary,
        contentMarkdown: art.contentMarkdown,
        toolTags: art.toolTags,
        readingMinutes: art.readingMinutes,
      },
      create: art,
    });
  }

  console.log(
    `✅ Clean AssignMart seed ready: ${demoUserIds.length} demo accounts purged, 7 categories, 5 guides, and primary Google Admin (${PRIMARY_ADMIN_EMAIL}) configured.`
  );
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
