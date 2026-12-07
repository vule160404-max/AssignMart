export type AppLanguage = "vi" | "en";

/**
 * Normalize internal whitespace for resilient dictionary lookup while
 * keeping original leading/trailing whitespace untouched in the caller.
 */
function normalizeKey(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/**
 * Curated exact Vietnamese -> English UI dictionary covering:
 * - Public & Logged-in MegaNavbar + Footer
 * - Homepage V4 (Hero, Interactive Pipeline, Category Tabs, Value Cards, Royal CTA)
 * - Demo Order Board (/sanh-don)
 * - Google Login & Single-Role Onboarding
 * - Account Settings & Wallet Modal (Profile, Preferences, PIN Withdraw, VietQR Top-up, Locked Banks, Save/Discard Guards)
 * - Client Portal, Post Order, Mentor Portal, Mentor Market, KYC, Order Tracking (/theo-doi-don), Workspace & Admin Center
 * - Shared Order Statuses, Academic Levels, Mentor Tiers & Ledger Entry Labels
 */
const RAW_EXACT_VI_EN: Record<string, string> = {
  // --- Navbar & Global Navigation ---
  "Tính năng": "Features",
  "Tính năng nền tảng": "Platform Features",
  "Giải pháp": "Solutions",
  "Giải pháp vấn đề": "Core Solutions",
  "Sảnh đơn": "Order Board",
  "Sảnh đơn mẫu": "Sample Orders",
  "Check Turnitin": "Turnitin Check",
  "Check Turnitin & AI": "Turnitin & AI Check",
  "Check Turnitin & AI miễn phí": "Free Turnitin & AI Check",
  "Về sàn": "About",
  "Về sàn & Chính sách": "About & Policies",
  "Hướng dẫn & Phí": "Guides & Pricing",
  "Đăng nhập": "Sign in",
  "Đăng bài ngay": "Post Order",
  "Đăng bài": "Post Order",
  "Đơn của tôi": "My Orders",
  "Đăng bài mới": "New Order",
  "Theo dõi đơn hàng": "Order Tracking",
  "Theo dõi đơn": "Order Tracking",
  "Đăng ký CTV": "Become Advisor",
  "Đăng ký Cộng tác viên": "Apply as Advisor",
  "Hồ sơ Cộng tác viên ✓": "Advisor Profile ✓",
  "Đơn tôi đăng": "Posted Orders",
  "Đơn nhận làm": "Claimed Orders",
  "Đơn tôi nhận làm": "Claimed Order",
  "Thành viên": "Member",
  "Thành viên Hợp nhất": "Unified Member",
  "CTV Đã duyệt": "Verified Advisor",
  "Thành viên · Cộng tác viên Đã duyệt": "Member · Verified Advisor",
  "Thành viên · Đang chờ duyệt CTV": "Member · Advisor Pending",
  "Rút tiền & Ngân hàng": "Withdraw & Banks",
  "Hoàn tất đặt Username →": "Complete Username Setup →",
  "Đặt Username định danh để bắt đầu trên AssignMart":
    "Set your permanent Username to get started on AssignMart",
  "Xác nhận & Tiếp tục kết nối Telegram":
    "Confirm & Continue to Telegram",
  "Kết nối Telegram Bot để nhận thông báo đơn hàng & ví":
    "Connect Telegram Bot for instant order & wallet alerts",
  "Để sau, vào khu làm việc": "Skip for now, enter Workspace",
  "Gửi trọn bộ hồ sơ đăng ký Cộng tác viên":
    "Submit Full Advisor Verification Package",
  "Bàn làm việc": "Workspace",
  "Sảnh nhận bài": "Find Orders",
  "Bằng cấp": "Credentials",
  "Điều hành sàn": "Admin Console",
  "Khách hàng": "Client",
  "Khách hàng đặt bài": "Client (Buyer)",
  "Cộng tác viên": "Advisor",
  "Cộng tác viên / Cố vấn": "Advisor / Contributor",
  "Cộng tác viên / Cố vấn học tập": "Academic Advisor / Contributor",
  "Quản trị viên": "Administrator",
  "Cài đặt tài khoản": "Account Settings",
  "Nạp & Rút tiền": "Deposit & Withdraw",
  "Đăng xuất": "Sign out",
  "Đang thoát...": "Signing out...",
  "Đang tải không gian làm việc": "Loading workspace",
  "Đồng bộ phiên bảo mật & dữ liệu đơn hàng...":
    "Syncing secure session & order data...",
  "Tranh chấp & Bảo vệ Sàn": "Disputes & Platform Shield",
  "Tranh chấp & Miễn trừ trách nhiệm": "Disputes & Liability Disclaimer",
  "Quy chế Trọng tài & Miễn trừ Trách nhiệm":
    "Arbitration Rules & Liability Disclaimer",
  "Quy chế Trọng tài 3 bên": "3-Party Arbitration Rules",
  "Báo sự cố / Nhờ sàn bảo vệ công sức CTV":
    "Report Issue / Request Advisor Protection",
  "Khách hàng cấp 1": "Client Tier 1",
  "Khách hàng cấp 2": "Client Tier 2",
  "Khách hàng cấp 3": "Client Tier 3",
  "Cộng tác viên cấp 1": "Advisor Tier 1",
  "Cộng tác viên cấp 2": "Advisor Tier 2",
  "Cộng tác viên cấp 3": "Advisor Tier 3",
  "Khám phá Sảnh đơn": "Explore Order Board",
  "Sảnh đơn cộng đồng": "Community Order Board",
  "Đăng yêu cầu tương tự": "Post Similar Order",
  "Seed Sảnh đơn": "Seed Order Board",
  "ĐƠN ẢO": "VIRTUAL ORDER",
  "Đơn ảo · Không khóa tiền thật": "Virtual order · No real escrow locked",
  "Gỡ đơn ảo": "Remove virtual order",
  "Hủy đơn ảo & Hoàn 100% cọc CTV": "Cancel virtual order & Refund 100% advisor bond",
  "Hủy nhận & Hoàn 100% cọc": "Cancel claim & Refund 100% bond",
  "Chờ Admin duyệt (Đơn ảo)": "Pending Admin Approval (Virtual)",
  "Đang tìm cố vấn — Mở cho CTV nhận": "Open for Advisors to Claim",
  "Đăng ký CTV để nhận đơn": "Register as Advisor to claim orders",
  "Khóa nhận đơn — Cần đăng ký CTV": "Claim Locked — Advisor Registration Required",
  "Yêu cầu đăng ký Cộng tác viên để nhận đơn": "Advisor Registration Required to Claim Orders",
  "Đăng ký CTV ngay": "Apply as Advisor Now",
  "Cấp quyền CTV": "Grant Advisor Role",
  "Hoàn tiền ưu đãi cấp bậc Khách hàng": "Client Tier Loyalty Cashback",
  "Hotline hỗ trợ:": "Support Hotline:",

  // --- Mega Menu Items & Footer ---
  "Thiết kế đơn giản, rõ ràng quyền lợi cho cả Khách hàng đặt bài và Cộng tác viên.":
    "Simple, transparent protection built for both Clients and Academic Advisors.",
  "Xem biểu phí rõ ràng": "View transparent pricing",
  "Giữ tiền trung gian 2 chiều": "Dual-Sided Escrow Protection",
  "Khách nạp ngân sách vào sàn trước, cộng tác viên đặt cọc 15% giữ cam kết đúng hẹn.":
    "Clients fund escrow upfront while advisors stake a 15% bond to guarantee on-time delivery.",
  "Xem trước bài đóng dấu mờ": "Watermarked Draft Preview",
  "Khách đọc kỹ nội dung, lập luận và số liệu trên trình duyệt rồi mới bấm duyệt trả tiền.":
    "Review full arguments, figures, and citations in your browser before releasing payment.",
  "Phòng làm việc ẩn danh": "Anonymous Workspace",
  "Trao đổi qua mã #K và #M, tự động chặn số điện thoại/Zalo và xóa tên tác giả ẩn trong file.":
    "Collaborate via #K and #M aliases with automatic contact-leak blocking and file metadata stripping.",
  "Nạp & rút tiền VietQR có PIN": "PIN-Protected VietQR Wallet",
  "Nạp & rút tiền VietQR": "VietQR Deposit & Payout",
  "Quét mã ngân hàng cộng ví trong vài giây, rút tiền về 42 ngân hàng xác thực mã PIN 6 số.":
    "Top up in seconds via VietQR and withdraw to 42 NAPAS banks secured by a 6-digit PIN.",
  "Đền bù +15% khi trễ hạn": "+15% Late-Delivery Compensation",
  "Cộng tác viên trễ hạn hoặc bỏ dở, hệ thống hoàn 100% tiền gốc kèm đền bù về ví khách.":
    "If an advisor misses the deadline or drops out, you receive a 100% refund plus compensation.",
  "Nhắc tiến độ qua Telegram": "Telegram Milestone Alerts",
  "Theo dõi mốc 50% – 80% bài làm và nhận thông báo tức thì trên Telegram ở từng bước.":
    "Track 50% – 80% progress checkpoints and receive instant Telegram alerts at every stage.",
  "Giải quyết dứt điểm rủi ro mất cọc, bài làm sơ sài và cảnh bị quỵt công ngoài nhóm chat.":
    "Eliminate deposit scams, low-effort AI copy-paste, and unpaid work common in informal chat groups.",
  "Đăng nhập bằng Google": "Sign in with Google",
  "Đăng nhập với Google": "Sign in with Google",
  "Cho Khách hàng đặt bài": "For Clients (Orderers)",
  "Hết lo chuyển khoản trước bị bùng, nhận bài chép AI hay lộ thông tin cá nhân — phí đặt bài 0đ.":
    "No more lost deposits, sloppy AI drafts, or leaked personal info — 0đ posting fee.",
  "Hết cảnh làm xong bị khách quỵt công: 100% đơn đã giữ sẵn tiền thật, tự giải ngân sau 72 giờ.":
    "Never get ghosted after finishing work: 100% of open orders are pre-funded, with 72h auto-release.",
  "Giải quyết mọi dạng bài học": "Covers Every Academic Format",
  "Các nhóm môn học hỗ trợ": "Supported Subject Tracks",
  "Từ slide thuyết trình, bài tập Excel 200.000đ, tiểu luận học phần đến SPSS, Stata, Python, luận văn.":
    "From 200,000đ slides and Excel sheets to essays, SPSS, Stata, Python projects, and theses.",
  "Toàn bộ quy tắc giữ tiền, điều khoản và chính sách bảo vệ người dùng gói gọn tại một nơi.":
    "All escrow rules, terms of service, and user protection policies unified in one place.",
  "Xem biểu phí & quy chế": "Pricing & Policies",
  "Về AssignMart": "About AssignMart",
  "Cách AssignMart xây dựng không gian hợp tác học thuật công bằng, kín đáo và đúng hẹn.":
    "How AssignMart builds a fair, private, and punctual academic collaboration marketplace.",
  "Quy tắc, Điều khoản & Chính sách": "Rules, Terms & Policies",
  "Quy tắc & Chính sách": "Rules & Policies",
  "Trọn bộ quy định giữ tiền, hoàn tiền, bảo mật dữ liệu, liêm chính học thuật và miễn trừ trách nhiệm.":
    "Complete escrow rules, refund policy, data privacy, academic integrity, and legal disclaimer.",
  "Cẩm nang & Câu hỏi thường gặp": "Handbook & FAQ",
  "Cẩm nang giao & nhận bài": "Client & Advisor Handbook",
  "Câu hỏi thường gặp": "Frequently Asked Questions",
  "Giải đáp dễ hiểu về cách đăng bài, đặt cọc nhận đơn, yêu cầu chỉnh sửa và rút tiền bằng mã PIN.":
    "Clear answers on posting orders, staking bonds, requesting revisions, and PIN withdrawals.",
  "Biểu phí": "Pricing",
  "Biểu phí (0đ phí đặt bài)": "Pricing (0đ Client Fee)",
  "Bảo mật & Dữ liệu cá nhân": "Privacy & Personal Data",
  "Hoàn tiền & Miễn trừ trách nhiệm": "Refunds & Legal Disclaimer",
  "Nền tảng bảo chứng giao dịch học thuật hai chiều minh bạch cho mọi đơn hàng từ 200.000đ.":
    "Transparent dual-escrow academic collaboration marketplace for orders starting from 200,000đ.",
  "2026 AssignMart · Hệ sinh thái học thuật minh bạch cùng AssignTrack.":
    "2026 AssignMart · Transparent academic ecosystem powered by AssignTrack.",

  // --- Homepage Hero ---
  "Không lo scam,": "Zero deposit scams,",
  "kiểm tra kỹ nội dung mới trả phí.": "inspect every detail before you pay.",
  "Không lo scam, kiểm tra kỹ nội dung mới trả phí.":
    "Zero deposit scams, inspect every detail before you pay.",
  "Hết cảnh chuyển cọc trên mạng bị chặn nick hay sát giờ nhận bài do AI viết. Tiền khóa an toàn tại sàn, đọc kiểm tra kỹ trên web đạt chuẩn mới thanh toán.":
    "No more getting blocked after sending deposits online or receiving last-minute AI-generated slop. Funds stay locked safely in escrow — review everything in your browser and pay only when it meets the standard.",
  "CỐ VẤN ĐÃ ĐƯỢC XÁC MINH ·": "VERIFIED ADVISORS ·",
  "CỐ VẤN ĐÃ ĐƯỢC XÁC MINH": "VERIFIED ADVISORS",
  "- CHỈ TỪ": "- FROM ONLY",
  "CHỈ TỪ": "FROM ONLY",
  "Tri thức đúng hẹn,": "On-time scholarship,",
  "giá trị trao tay.": "trusted value delivered.",
  "Tri thức đúng hẹn, giá trị trao tay.":
    "On-time scholarship, trusted value delivered.",
  "Cam kết thời gian bằng khoản bảo chứng thực tế, xem trước trọn vẹn bản thảo đạt chuẩn rồi mới mở khóa thanh toán.":
    "Backed by a real on-time performance bond — inspect the full watermarked draft before unlocking payment.",
  "BẢO VỆ HAI CHIỀU": "DUAL ESCROW PROTECTION",
  "TỪ": "FROM",
  "Tiểu luận": "Essays",
  "Slide 200k": "Slides 200k",
  "SPSS · Code": "SPSS · Code",
  "Điểm A+ · 9,6/10": "Grade A+ · 9.6/10",
  "Chuẩn học thuật": "Academic standard",
  "Giải ngân tức thì": "Instant payout",
  "Đánh giá bài xuất sắc": "5-star verified review",
  "+15% Hoàn cọc": "+15% Bond return",
  "Đúng hạn cam kết": "Delivered on time",
  "Điểm A · 98%": "Grade A · 98%",
  "Sạch nguyên bản": "Original & clean",

  // --- Homepage Interactive Pipeline ---
  "TÍNH NĂNG CỐT LÕI": "CORE MECHANISM",
  "Tiền bạc và tiến độ được kiểm soát chặt qua 4 bước rõ ràng.":
    "Funds and deadlines stay strictly protected across 4 transparent steps.",
  "Chọn thử một đơn mẫu bên cạnh để xem cách sàn giữ tiền hộ khách hàng, khóa cọc cam kết 15% của cộng tác viên và mở bản xem trước trước khi trả thù lao.":
    "Select a sample order beside this panel to see how AssignMart holds client escrow, locks the advisor's 15% bond, and unlocks watermarked previews before payout.",
  "Tính thử tiền giữ hộ & cọc": "Calculate escrow & bond",
  "Xem sảnh đơn mẫu": "Browse sample orders",
  "Luồng đối soát hai chiều trực tiếp": "Live Dual-Escrow Verification Flow",
  "Chọn đơn mẫu đầu vào": "Select a sample order",
  "Ngân sách đặt bài:": "Order budget:",
  "BƯỚC 01 · GIỮ NGÂN SÁCH (100%)": "STEP 01 · CLIENT ESCROW (100%)",
  "ĐÃ GIỮ AN TOÀN": "SAFELY ESCROWED",
  "BƯỚC 02 · BẢO CHỨNG TIẾN ĐỘ (15%)": "STEP 02 · DEADLINE BOND (15%)",
  "CAM KẾT ĐÚNG HẸN": "ON-TIME PLEDGE",
  "BƯỚC 03 · PHÒNG HỢP TÁC KÍN": "STEP 03 · PRIVATE WORKSPACE",
  "ẨN DANH HAI ĐẦU": "TWO-WAY ANONYMITY",
  "Làm việc qua bí danh #K-xxxx và #M-xxxx, tự ẩn liên hệ cá nhân":
    "Collaborate via #K-xxxx & #M-xxxx aliases with automatic contact-leak protection",
  "BƯỚC 04 · XEM TRƯỚC & MỞ KHÓA": "STEP 04 · PREVIEW & RELEASE",
  "GIẢI NGÂN TỰ ĐỘNG": "INSTANT SETTLEMENT",
  "Slide & Bài lẻ": "Slides & Short Tasks",
  "Căn chỉnh 14 trang Slide thuyết trình nhóm":
    "Format & polish 14-slide group presentation deck",
  "Căn chỉnh bố cục 14 trang Slide thuyết trình nhóm":
    "Layout & design polish for 14-slide group presentation",
  "Giải bài tập Excel dòng tiền NPV và IRR kèm công thức":
    "Excel cash-flow NPV & IRR model with clean formulas",
  "Tiểu luận học phần": "Coursework Essays",
  "Tiểu luận Kinh tế vĩ mô 2.200 từ chuẩn APA":
    "2,200-word Macroeconomics essay (APA 7th)",
  "Tiểu luận Kinh tế vĩ mô 2.200 từ về chính sách tiền tệ":
    "2,200-word Macroeconomics essay on monetary policy",
  "Báo cáo phân tích chiến lược Marketing chuỗi bán lẻ":
    "Retail chain Marketing strategy analysis report",
  "SPSS & Mã nguồn": "SPSS & Code",
  "Chạy mô hình SPSS 240 mẫu khảo sát":
    "Run SPSS regression model on 240 survey responses",
  "Chạy hồi quy SPSS và nhận xét 240 mẫu khảo sát":
    "SPSS regression & table interpretation for 240 surveys",
  "Xử lý dữ liệu bảng trên Stata 18 kèm tệp lệnh sạch":
    "Panel-data econometrics in Stata 18 with clean .do script",
  "Đồ án & Luận văn": "Capstones & Theses",
  "Đồ án Python phân tích dữ liệu bán lẻ kèm biểu đồ trực quan":
    "Python retail data analytics project with visual charts",
  "Hoàn thiện phân tích định lượng luận văn Thạc sĩ Tài chính":
    "Quantitative empirical chapter for Master's Finance thesis",

  // --- Homepage Academic Category Tabs ---
  "ĐÁP ỨNG MỌI HỌC PHẦN": "BUILT FOR EVERY COURSE",
  "Nhận từ bài lẻ 200.000đ tới đồ án và luận văn tốt nghiệp.":
    "From 200,000đ coursework tasks to full capstones and graduate theses.",
  "Từ 200.000đ": "From 200,000đ",
  "Từ 450.000đ": "From 450,000đ",
  "Từ 800.000đ": "From 800,000đ",
  "Chia mốc an toàn": "Safe milestones",
  "Chia mốc theo chương": "Chapter milestones",
  "Slide & Bài lẻ · Từ 200.000đ": "Slides & Short Tasks · From 200,000đ",
  "Hoàn thiện Slide thuyết trình và bài tập lẻ chỉn chu trong 24 giờ":
    "Polished presentation decks and coursework exercises within 24 hours",
  "Phù hợp cho bài thuyết trình nhóm, căn chỉnh bố cục PowerPoint, lập bảng tính dòng tiền Excel với ngân sách nhẹ nhàng chỉ từ 200.000đ và giữ tiền an toàn hai chiều.":
    "Ideal for group slides, PowerPoint visual cleanup, and Excel financial spreadsheets starting at 200,000đ with full dual-escrow safety.",
  "Xem đơn nhóm Slide & Bài lẻ": "Explore Slides & Short Tasks",
  "Tiểu luận học phần · Chuẩn trích dẫn APA / Harvard":
    "Coursework Essays · Proper APA / Harvard Citations",
  "Bài viết lập luận chặt chẽ, xem trước toàn văn bản thảo rồi mới duyệt":
    "Well-structured academic essays — read the full watermarked draft before approving",
  "Đọc kiểm tra toàn bộ lập luận, danh mục tài liệu tham khảo và số liệu thực tế trên bản xem trước phủ dấu mờ để chắc chắn bài làm bám sát đề cương yêu cầu.":
    "Verify arguments, reference lists, and empirical data directly in the watermarked browser preview to ensure full rubric compliance.",
  "Xem đơn nhóm Tiểu luận học phần": "Explore Coursework Essays",
  "SPSS & Mã nguồn · Kèm bộ dữ liệu và kịch bản chạy sạch":
    "SPSS & Code · Clean Datasets & Reproducible Scripts",
  "Chạy mô hình SPSS, Stata, R, Python có giải thích chi tiết từng bảng":
    "SPSS, Stata, R & Python modeling with clear table-by-table interpretation",
  "Đối chiếu trực tiếp bảng kiểm định độ tin cậy, hồi quy đa biến và kịch bản chạy chương trình trên trình duyệt trước khi bấm nghiệm thu nhận trọn bộ tệp gốc.":
    "Inspect reliability tests, multivariate regressions, and runnable scripts in-browser before accepting to unlock original source files.",
  "Xem đơn nhóm SPSS & Mã nguồn": "Explore SPSS & Code Orders",
  "Đồ án & Luận văn · Đồng hành dài hạn kín đáo":
    "Capstones & Theses · Confidential Long-Term Guidance",
  "Bảo mật tuyệt đối tên đề tài và thông tin trường lớp xuyên suốt kỳ học":
    "Strict confidentiality for thesis topics and university details all semester long",
  "Trao đổi riêng tư qua phòng hợp tác ẩn danh, làm sạch thông tin người soạn thảo ẩn bên trong tài liệu và đảm bảo tiến độ bàn giao từng chương đúng hẹn.":
    "Collaborate in an anonymous workspace with automatic document metadata sanitization and punctual chapter-by-chapter checkpoints.",
  "Xem đơn nhóm Đồ án & Luận văn": "Explore Capstones & Theses",
  "Nhận đơn": "Claim Order",

  // --- Homepage Minimal Value Cards & Royal CTA ---
  "GIẢI PHÁP CHO HAI CHIỀU": "SOLUTIONS FOR BOTH SIDES",
  "AssignMart giải quyết trọn vẹn rủi ro khi tìm định hướng phương pháp và hướng dẫn chi tiết ngoài nhóm chat.":
    "AssignMart eliminates every risk of seeking methodology guidance and detailed tutoring in unverified chat groups.",
  "Người học hết lo chuyển cọc xong bị chặn, nhận tài liệu hướng dẫn sơ sài. Cố vấn học thuật hết cảnh thức đêm soạn hướng dẫn chi tiết xong rồi bị im lặng quỵt thù lao.":
    "Learners never lose deposits or get sloppy guidance. Academic advisors never spend all night preparing detailed guides only to go unpaid.",
  "GIẢI QUYẾT NỖI LO CHUYỂN TIỀN BỊ BÙNG": "NO MORE LOST DEPOSITS",
  "Khách giữ quyền chủ động, xem kỹ mới trả tiền":
    "Clients stay in control — inspect first, pay when satisfied",
  "Đặt bài với phí dịch vụ 0đ từ 200.000đ. Tiền nằm an toàn tại sàn, khách đọc kiểm tra trọn vẹn bản thảo có dấu mờ trên trình duyệt rồi mới mở khóa thanh toán.":
    "Post orders from 200,000đ with 0đ buyer fee. Funds stay safely in escrow until you inspect the watermarked draft and release payment.",
  "GIẢI QUYẾT CẢNH TRỄ HẸN & QUỴT CÔNG": "NO MORE MISSED DEADLINES OR UNPAID WORK",
  "Cộng tác viên chắc chắn có tiền, khách đúng hạn":
    "Guaranteed payout for advisors, punctual delivery for clients",
  "100% đơn mở nhận đã nạp sẵn đủ tiền tại sàn nên cộng tác viên không lo bị bùng công. Đổi lại, cộng tác viên đặt cọc 15% cam kết: trễ hạn hoàn 100% gốc kèm đền bù cho khách.":
    "100% of open orders are fully pre-funded in escrow. In return, advisors lock a 15% deadline bond: late delivery refunds 100% plus compensation to the client.",
  "GIẢI QUYẾT NỖI LO LỘ DANH TÍNH & THÔNG TIN": "ZERO IDENTITY OR DATA LEAKS",
  "Ẩn danh hai chiều, tự làm sạch thông tin cá nhân":
    "Two-way anonymity & automatic metadata sanitization",
  "Trao đổi kín qua mã #K-xxxx và #M-xxxx, tự chặn SĐT/Zalo trong khung chat và tự xóa tên tác giả ẩn bên trong tệp Word, PowerPoint, PDF trước khi giao.":
    "Chat privately via #K-xxxx & #M-xxxx aliases, block phone/Zalo leaks automatically, and strip hidden author metadata from Word, PowerPoint, and PDF files.",
  "BẢO VỆ HAI CHIỀU · NHẬN BÀI TỪ 200.000đ":
    "DUAL ESCROW PROTECTION · ORDERS FROM 200,000đ",
  "Sẵn sàng hợp tác học thuật đúng hẹn, minh bạch và kín đáo?":
    "Ready for punctual, transparent, and private academic collaboration?",
  "Mở tài khoản ẩn danh miễn phí để gửi đề bài với phí dịch vụ 0đ hoặc nhận các đơn đã xác thực sẵn ngân sách phù hợp chuyên môn của bạn.":
    "Create your free anonymous account to post briefs with 0đ fee or claim pre-funded orders matching your expertise.",
  "Bắt đầu đăng bài miễn phí": "Post an Order for Free",
  "Trở thành Cố vấn hướng dẫn": "Become an Academic Advisor",

  // --- Showcase / Demo Board (/sanh-don) ---
  "Sảnh đơn tiêu biểu trên AssignMart": "Featured Orders on AssignMart",
  "Khám phá các yêu cầu bài làm": "Explore academic requests",
  "đã giữ đủ 100% ngân sách.": "with 100% pre-funded escrow.",
  "Tham khảo các dạng bài tập, tiểu luận, xử lý dữ liệu SPSS/Stata/Python và đồ án phổ biến trên sàn. Đăng nhập Google để đăng bài miễn phí hoặc nhận đơn thực tế trong khu làm việc.":
    "Browse realistic coursework, essays, SPSS/Stata/Python analytics, and capstone orders on the platform. Sign in with Google to post for free or claim live orders inside the workspace.",
  "Đăng bài ngay (Phí 0đ)": "Post Order Now (0đ Fee)",
  "Đăng nhập vào sàn": "Sign in to Platform",
  "Tất cả": "All",
  "Kinh tế & Quản trị": "Economics & Business",
  "CNTT & Dữ liệu": "IT & Data Science",
  "Ngôn ngữ & Luận văn": "Languages & Theses",
  "Tất cả trạng thái": "All statuses",
  "Đang mở nhận": "Open to claim",
  "Đang thực hiện": "In progress",
  "Chờ khách xem trước": "Awaiting client preview",
  "Đặt lại lọc": "Reset filters",
  "Đã giữ đủ tiền · Chờ nhận": "100% Escrowed · Open",

  // --- Login & Onboarding ---
  "ĐĂNG NHẬP AN TOÀN BẰNG GOOGLE": "SECURE GOOGLE SIGN-IN",
  "Tiếp tục với tài khoản Google": "Continue with Google",
  "Chức năng đăng nhập Google đang được bảo trì cấu hình":
    "Google Sign-In is currently undergoing configuration",
  "Quản trị viên đang hoàn tất kết nối đăng nhập Google cho hệ thống, vui lòng thử lại sau ít phút.":
    "The administrator is finalizing Google OAuth credentials. Please try again in a few minutes.",
  "Quy trình vào sàn chỉ mất 15 giây:": "Get started in 15 seconds:",
  "Bước 1:": "Step 1:",
  "Đăng nhập nhanh bằng tài khoản Google.": "Sign in instantly with your Google account.",
  "Bước 2:": "Step 2:",
  "Bước 3:": "Step 3:",
  "Điều khoản sử dụng": "Terms of Use",
  "Chính sách bảo mật & Thu thập dữ liệu": "Privacy & Data Collection Policy",
  "Chính sách hoàn tiền": "Refund Policy",
  "Tuyên bố miễn trừ trách nhiệm": "Legal Disclaimer",
  "Bảo vệ danh tính hai chiều": "Two-way identity protection",
  "Vào sàn bằng bí danh,": "Operate under an alias,",
  "không lộ tên thật.": "never expose your real name.",
  "Mọi đơn hàng và phòng trao đổi chỉ hiển thị mã bí danh cùng Username của bạn.":
    "Every order and chat room displays only your anonymous code and Username.",
  "Ẩn danh tuyệt đối hai chiều": "Strict Two-Way Anonymity",
  "Email, họ tên thật và số điện thoại không bao giờ hiển thị cho đối tác.":
    "Your email, real name, and phone number are never shown to the counterparty.",
  "Tự động chặn lộ số điện thoại & liên hệ riêng":
    "Automatic Contact-Leak Shield (DLP)",
  "Tin nhắn hoặc tệp chứa SĐT, Zalo, Facebook cá nhân bị chặn tự động trong phòng trao đổi.":
    "Messages or files containing phone numbers, Zalo, or personal social links are blocked automatically.",
  "Tạm giữ bảo vệ giao dịch minh bạch": "Transparent Escrow Protection",
  "Hạn mức dịch vụ được tạm giữ an toàn, xem trước tài liệu hướng dẫn đạt yêu cầu mới giải ngân.":
    "Order funds stay safely locked in escrow until you inspect and approve the watermarked preview.",
  "Tìm hiểu đầy đủ bộ quy chế pháp lý & bảo vệ người dùng?":
    "Want to read our full legal & user protection framework?",
  "Xem Trung tâm Chính sách & Pháp lý →": "Open Legal & Policy Center →",
  "Thiết lập tài khoản": "Account Setup",
  "Chọn vai trò cố định để": "Choose your permanent role to",
  "bắt đầu trên AssignMart.": "get started on AssignMart.",
  "Mỗi tài khoản Google chỉ chọn 1 vai trò duy nhất và 1 Username cố định để đồng bộ Web & Telegram.":
    "Each Google account selects 1 permanent role and 1 immutable Username to sync Web & Telegram.",
  "1. Chọn vai trò duy nhất cho tài khoản này":
    "1. Choose the permanent role for this account",
  "Khóa cố định sau khi xác nhận": "Permanently locked upon confirmation",
  "Khách hàng đặt bài (#K-xxxx)": "Client / Orderer (#K-xxxx)",
  "Đăng yêu cầu bài tập/đồ án, giữ tiền an toàn tại sàn, kiểm tra bản xem trước rồi mới trả tiền.":
    "Post coursework or project requests, hold funds safely in escrow, and inspect previews before paying.",
  "Cộng tác viên / Cố vấn học tập (#M-xxxx)":
    "Academic Advisor / Contributor (#M-xxxx)",
  "Nộp bằng cấp xác minh, nhận đơn đúng chuyên môn đã nạp sẵn tiền và rút thù lao về ngân hàng.":
    "Verify credentials, claim pre-funded orders in your field, and withdraw earnings to your bank.",
  "Lưu ý: Mỗi tài khoản Google chỉ đăng ký 1 vai trò cố định (Khách hàng hoặc Cộng tác viên) và không thể đổi vai trò về sau.":
    "Note: Each Google account registers a single permanent role (Client or Advisor) and cannot switch roles later.",
  "2. Số điện thoại liên hệ": "2. Private Contact Phone",
  "Dùng khi cần hỗ trợ gấp hoặc xác minh tài khoản, luôn được giữ kín.":
    "Used only for urgent support or account verification — strictly confidential.",
  "3. Username định danh (Đã khóa cố định)":
    "3. Unique Username (Permanently Locked)",
  "3. Username định danh (Khóa cố định, không thể sửa sau khi lưu)":
    "3. Unique Username (Permanently locked once saved)",
  "Bằng cấp cao nhất": "Highest Degree",
  "Cử nhân": "Bachelor's",
  "Thạc sĩ": "Master's",
  "Tiến sĩ": "Doctorate (PhD)",
  "Chuyên môn chính": "Primary Specialties",
  "Giới thiệu ngắn": "Short Bio",
  "Hoàn tất & Vào khu làm việc": "Complete Setup & Enter Workspace",

  // --- Account Settings & Wallet Modal ---
  "Cài đặt tài khoản & Ví tiền": "Account Settings & Wallet",
  "Hồ sơ & Liên hệ": "Profile & Contact",
  "Thông báo & Tùy chọn": "Alerts & Preferences",
  "Ví & Thanh toán": "Wallet & Payouts",
  "Rút tiền (Mã PIN)": "Withdraw (PIN)",
  "Nạp tiền VietQR": "VietQR Top-up",
  "Ngân hàng & Mã PIN": "Bank & 6-Digit PIN",
  "Cài đặt đã đồng bộ mới nhất.": "All settings are up to date.",
  "Đang nhập dở thông tin ngân hàng / PIN — bấm nút gửi ở khung trên hoặc bấm X để hủy.":
    "Unsaved bank / PIN draft — submit using the button above or press X to discard.",
  "Lưu cài đặt": "Save Settings",
  "Xác nhận lưu thay đổi cài đặt?": "Confirm saving setting changes?",
  "Các thay đổi sau sẽ được áp dụng và đóng cửa sổ cài đặt:":
    "The following changes will be saved and this window will close:",
  "Quay lại": "Go Back",
  "Đang lưu...": "Saving...",
  "Xác nhận lưu & Đóng": "Confirm Save & Close",
  "Cài đặt chưa được lưu!": "Unsaved Changes!",
  "Bạn đang có thay đổi chưa được lưu. Nếu hủy và đóng cửa sổ ngay bây giờ, mọi nội dung vừa chỉnh sửa sẽ bị mất.":
    "You have unsaved changes. If you discard and close now, all edits made in this session will be lost.",
  "Tiếp tục chỉnh sửa": "Keep Editing",
  "Xác nhận hủy": "Discard Changes",
  "Số điện thoại liên hệ kín": "Private contact phone number",
  "Bật nhận thông báo qua Telegram": "Enable Telegram notifications",
  "Tắt nhận thông báo qua Telegram": "Disable Telegram notifications",
  "Ẩn số dư ví trên thanh điều hướng": "Hide wallet balance in top bar",
  "Hiện số dư ví trên thanh điều hướng": "Show wallet balance in top bar",
  "Bật chế độ giảm chuyển động": "Enable reduced motion",
  "Bật hiệu ứng chuyển tab mượt mà": "Enable smooth tab animations",
  "Bật chế độ hiển thị đơn hàng gọn": "Enable compact order cards",
  "Chuyển sang hiển thị đơn hàng tiêu chuẩn": "Use standard order card layout",
  "Thiết lập Tài khoản nhận #1 & Mã PIN 6 số vĩnh viễn":
    "Set Up Locked Bank Account #1 & Permanent 6-Digit PIN",
  "Khóa cố định 1 lần": "Locked permanently",
  "Chọn ngân hàng nhận tiền (42 ngân hàng NAPAS)":
    "Select payout bank (42 NAPAS banks)",
  "Số tài khoản nhận tiền": "Bank Account Number",
  "Tên chủ tài khoản (Không dấu)": "Account Holder Name (Uppercase)",
  "Tạo Mã PIN rút tiền (6 số)": "Create 6-Digit Withdrawal PIN",
  "Nhập lại Mã PIN (6 số)": "Confirm 6-Digit PIN",
  "Khóa tài khoản #1 & Lưu PIN vĩnh viễn":
    "Lock Bank #1 & Save Permanent PIN",
  "Đang khóa ngân hàng & PIN...": "Locking bank & PIN...",
  "Thêm tài khoản nhận tiền thứ 2 (yêu cầu mã PIN)":
    "Add 2nd Payout Bank Account (Requires PIN)",
  "Thêm tài khoản nhận tiền #2 (Khóa cố định)":
    "Add Locked Payout Bank Account #2",
  "Hủy thêm": "Cancel",
  "Chọn ngân hàng thứ 2": "Select 2nd Bank",
  "Số tài khoản #2": "Account Number #2",
  "Tên chủ tài khoản #2": "Account Holder #2",
  "Nhập Mã PIN rút tiền 6 số đã thiết lập để xác minh":
    "Enter your 6-digit Withdrawal PIN to authorize",
  "Xác thực PIN & Khóa tài khoản #2": "Verify PIN & Lock Bank #2",
  "Đang xác thực PIN...": "Verifying PIN...",
  "Bạn đã đạt tối đa 2/2 tài khoản ngân hàng nhận tiền cố định.":
    "You have reached the maximum of 2/2 locked payout bank accounts.",
  "Rút tiền nhanh bằng mã PIN": "Quick PIN Withdrawal",
  "Rút tiền về ngân hàng (Bảo vệ mã PIN 6 số)":
    "Bank Withdrawal (6-Digit PIN Protected)",
  "Chưa thiết lập": "Not configured",
  "Thiết lập ngân hàng & Mã PIN 6 số": "Set up Bank & 6-Digit PIN",
  "Xem lịch sử rút & quản lý →": "Withdrawal history & settings →",
  "Số tiền rút (VNĐ)": "Withdrawal Amount (VND)",
  "Mã PIN rút tiền (6 số)": "Withdrawal PIN (6 digits)",
  "Gửi yêu cầu rút": "Submit Withdrawal",
  "Gửi yêu cầu rút tiền": "Submit Withdrawal Request",
  "Đang gửi...": "Submitting...",
  "Hồ sơ định danh & Liên hệ kín": "Identity Profile & Private Contact",
  "Thông tin thật của bạn luôn được giữ kín; đối tác chỉ thấy mã ẩn danh và Username.":
    "Your real identity stays strictly confidential; counterparties only see your anonymous code and Username.",
  "✓ Đã xác minh": "✓ Verified",
  "Vai trò tài khoản": "Account Role",
  "Username định danh": "Unique Username",
  "Không thể thay đổi": "Immutable",
  "Đặt Username cố định (không thể sửa sau khi lưu)":
    "Set permanent Username (cannot be changed once saved)",
  "Chỉ Quản trị viên dùng khi cần hỗ trợ khẩn cấp hoặc xác minh giao dịch.":
    "Used only by Administrators for urgent support or transaction verification.",
  "Trạng thái bảo mật tài khoản": "Account Security Status",
  "Đăng nhập Google": "Google Sign-In",
  "Đang bật": "Enabled",
  "Mã PIN rút tiền 6 số": "6-Digit Withdrawal PIN",
  "Đã khóa vĩnh viễn": "Permanently Locked",
  "Ngân hàng nhận tiền": "Payout Bank Accounts",
  "Telegram cá nhân": "Personal Telegram",
  "Đã liên kết": "Connected",
  "Chưa liên kết": "Not connected",
  "Thông báo Telegram & Tùy chọn trải nghiệm":
    "Telegram Alerts & Experience Preferences",
  "Tùy chỉnh quyền riêng tư hiển thị, nhắc hạn nộp và kết nối Bot Telegram cá nhân.":
    "Customize display privacy, deadline lead reminders, and personal Telegram Bot alerts.",
  "Tùy chọn giao diện & quyền riêng tư": "Display & Privacy Preferences",
  "Giảm hiệu ứng chuyển động": "Reduce Motion Effects",
  "Chuyển đổi tab bằng hiệu ứng mờ nhẹ nhanh gọn, giảm độ trượt khi thao tác liên tục.":
    "Switch tabs using a crisp fade instead of sliding motion during rapid work.",
  "Chế độ danh sách đơn hàng gọn": "Compact Order List Mode",
  "Tối ưu khoảng cách hiển thị khi bạn theo dõi nhiều đơn hàng cùng lúc.":
    "Tighter card spacing when monitoring multiple active orders simultaneously.",
  "Cảnh báo sớm hạn nộp bài": "Early Deadline Warning",
  "Đánh dấu ưu tiên đơn sắp đến hạn trước bao nhiêu giờ.":
    "Highlight upcoming order deadlines ahead of time.",
  "Trước 6 giờ": "6 hours before",
  "Trước 12 giờ": "12 hours before",
  "Trước 24 giờ": "24 hours before",
  "Thông báo Telegram Bot cá nhân": "Personal Telegram Bot Alerts",
  "Chưa kết nối": "Disconnected",
  "Gửi thử Telegram": "Send Test Alert",
  "Ngắt kết nối": "Disconnect",
  "Kiểm tra kết nối": "Verify Connection",
  "Bật gửi thông báo đơn hàng & ví qua Telegram":
    "Enable order & wallet notifications via Telegram",
  "Số dư khả dụng": "Available Balance",
  "Tối thiểu 50.000đ/lần": "Minimum 50,000đ / request",
  "Đang khóa trong đơn": "Locked in Orders",
  "Mở khóa khi hoàn tất đơn": "Released upon order completion",
  "Bảo mật rút tiền": "Payout Security",
  "Đã khóa ngân hàng & PIN": "Bank & PIN Locked",
  "Chờ thiết lập PIN 6 số": "6-Digit PIN Required",
  "Tạo lệnh rút tiền (Chỉ nhập Số tiền & Mã PIN)":
    "Create Withdrawal (Amount & PIN Only)",
  "Thêm tài khoản #2": "Add Bank #2",
  "Số tiền muốn rút (VNĐ)": "Withdrawal Amount (VND)",
  "Chưa có yêu cầu rút tiền nào.": "No withdrawal requests yet.",
  "Làm mới": "Refresh",
  "Đã chuyển": "Paid",
  "Đã hoàn ví": "Refunded",
  "Tạo mã VietQR nạp ví tự động": "Generate Instant VietQR Deposit",
  "Số tiền muốn nạp (VNĐ)": "Deposit Amount (VND)",
  "Tạo mã QR": "Generate QR",
  "Nội dung chuyển khoản BẮT BUỘC": "REQUIRED Transfer Memo",
  "Chép": "Copy",
  "Đã chép": "Copied",
  "Các tài khoản đã lưu được khóa cứng nhằm bảo vệ số dư khi rút tiền.":
    "Saved payout accounts are permanently locked to protect your wallet balance.",
  "Mã PIN 6 số: Lưu vĩnh viễn ✓": "6-Digit PIN: Permanently Saved ✓",

  // --- Post New Order Form ---
  "Khu của khách": "Client Portal",
  "Bước 1/2 · Nhập yêu cầu": "Step 1/2 · Order Brief",
  "Đăng bài nhờ hỗ trợ,": "Post your academic brief,",
  "mất 0đ phí đăng.": "with 0đ posting fee.",
  "Nhập yêu cầu và mức chi phí bạn muốn trả (từ 50.000đ). Ở bước 2, bạn gửi tiền để sàn giữ hộ — chỉ trả cho người làm khi bạn đã ưng ý bài làm.":
    "Enter your brief and budget. In Step 2, your funds are held safely in escrow and released only after you approve the preview.",
  "Thông tin bài cần hỗ trợ": "Assignment Brief Details",
  "Sàn giữ tiền hộ 100%": "100% Escrow Protected",
  "Chuyên ngành học thuật": "Academic Subject",
  "Cấp học": "Academic Level",
  "Tiến sĩ / Nghiên cứu sinh": "Doctorate / PhD",
  "Tiêu đề bài cần hỗ trợ": "Assignment Title",
  "Mô tả công khai trên bảng tin": "Public Summary (Shown on Order Board)",
  "Yêu cầu chi tiết riêng tư": "Private Instructions (Unlocked After Claim)",
  "Đính kèm tệp đề bài / bộ số liệu": "Attach Brief Files / Datasets",
  "Chọn tệp": "Choose Files",
  "Hỗ trợ .docx, .pdf, .xlsx, .zip, bộ dữ liệu hoặc ảnh đề bài (tối đa 5 tệp, 20MB/tệp).":
    "Supports .docx, .pdf, .xlsx, .zip, datasets, or prompt images (max 5 files, 20MB each).",
  "Không ghi SĐT, Email, Zalo hoặc link cá nhân vào đề bài. Khi trao đổi, file Word / PDF gửi lên sẽ được tự động xóa tên thật ẩn bên trong.":
    "Do not include phone numbers, emails, Zalo, or personal links. Uploaded Word/PDF files are automatically stripped of hidden author names.",
  "Số tiền bạn muốn trả trọn gói (VNĐ)": "Total Order Budget (VND)",
  "Thời hạn bạn cần nhận bài": "Delivery Deadline",
  "Tiếp tục sang bước giữ tiền →": "Continue to Escrow Deposit →",

  // --- Shared Statuses, Levels, Tiers & Ledger Entries ---
  "Chờ chuyển tiền gửi sàn giữ": "Awaiting Escrow Deposit",
  "Đã gửi đủ tiền • Chờ sàn duyệt đăng": "Escrow Funded • Pending Approval",
  "Đang tìm người nhận bài": "Open for Advisors",
  "Đang làm bài": "In Progress",
  "Đang tạo bản xem trước": "Generating Watermarked Preview",
  "Đã gửi bản xem trước • Chờ khách xem": "Preview Ready • Awaiting Client Review",
  "Khách nhờ chỉnh sửa thêm": "Revision Requested",
  "Đang chờ sàn phân xử": "Under Admin Dispute Review",
  "Khách đã đồng ý nhận bài": "Approved by Client (Warranty Hold)",
  "Đã hoàn tất & chuyển tiền": "Completed & Settled",
  "Đã hủy & hoàn đủ 100% tiền": "Cancelled & 100% Refunded",
  "Đại học": "Undergraduate",
  "Thạc sĩ / Cao học": "Master's / Graduate",
  "Tiến sĩ / Nghiên cứu": "Doctorate / Research",
  "Học thuật khác": "Other Academic",
  "Mới tham gia (Cọc 20%)": "Starter Tier (20% Bond)",
  "Thành viên chính thức (Cọc 15%)": "Verified Advisor (15% Bond)",
  "Người làm uy tín cao (Cọc 10%)": "Elite Advisor (10% Bond)",
  "Đội ngũ chuyên môn của Sàn": "AssignMart In-House Team",
  "Nạp tiền vào ví": "Wallet Top-up",
  "Gửi tiền sàn giữ hộ cho bài": "Order Escrow Lock",
  "Hoàn 100% tiền giữ hộ về ví": "100% Escrow Refund to Wallet",
  "Đặt cọc cam kết đúng hẹn": "Advisor On-Time Bond Lock",
  "Hoàn lại 100% tiền cọc cam kết": "100% Advisor Bond Release",
  "Thu cọc cam kết do vi phạm hẹn": "Bond Slashed (Deadline Breach)",
  "Nhận tiền công làm bài": "Order Payout Credited",
  "Phí trung gian của sàn": "Platform Service Fee",
  "Thu nhập bài đội ngũ sàn tự làm": "In-House Fulfillment Revenue",
  "Quỹ dự phòng bảo vệ giao dịch": "Escrow Protection Reserve",
  "Tiền đền bù trễ hẹn": "Late-Delivery Compensation",
  "Rút tiền về ngân hàng": "Bank Withdrawal",
  "Gửi yêu cầu rút tiền về ngân hàng": "Bank Withdrawal Request",
  "Hoàn lại tiền lệnh rút bị từ chối": "Rejected Withdrawal Refund",
  "Hoàn lại tiền yêu cầu rút bị từ chối": "Rejected Withdrawal Refund",

  // --- Portals, Order Tracking & Admin Tabs ---
  "Tất cả đơn": "All Orders",
  "Chờ thanh toán / Duyệt": "Unpaid / Pending",
  "Chờ nghiệm thu / Sửa": "Review / Revision",
  "Hoàn tất / Đã hủy": "Completed / Cancelled",
  "Đã kết thúc": "Closed",
  "Mở phòng →": "Workspace →",
  "Mở phòng làm việc": "Open Workspace",
  "Vào phòng làm việc": "Enter Workspace",
  "Khu người nhận bài": "Advisor Portal",
  "Khu khách hàng": "Client Portal",
  "Đã duyệt bằng cấp": "Credentials Verified",
  "Chưa đạt duyệt bằng cấp": "Verification Rejected",
  "Đang chờ duyệt bằng cấp": "Verification Pending",
  "Bàn làm việc &": "Your Workspace &",
  "ví tiền công của bạn.": "Earnings Wallet.",
  "Duyệt bài mới & Tự nhận làm": "Approve Orders & In-House",
  "Duyệt bằng cấp": "KYC Review",
  "Cảnh báo gửi SĐT / Zalo riêng": "Contact-Leak Alerts (DLP)",
  "Xử lý khiếu nại & Đền bù cọc": "Disputes & Bond Slash",
  "Duyệt Rút tiền & Khớp chuyển khoản": "Withdrawals & Bank Match",
  "Mùa Assignment": "Season Pricing",
  "Kết nối & Thông báo": "Integrations & Alerts",
  "Đang tải bảng điều khiển quản trị...": "Loading admin command center...",
  "Hiện không có bài nào chờ duyệt.": "No funded orders awaiting approval.",
  "Lưu cấu hình kết nối": "Save Integration Settings",
  "Đang lưu cấu hình...": "Saving settings...",
};

export const EXACT_VI_EN_MAP: Map<string, string> = new Map(
  Object.entries(RAW_EXACT_VI_EN).map(([k, v]) => [normalizeKey(k), v])
);

const EXACT_LOWER_VI_EN_MAP: Map<string, string> = new Map(
  Object.entries(RAW_EXACT_VI_EN).map(([k, v]) => [
    normalizeKey(k).toLowerCase(),
    v,
  ])
);

/**
 * Dynamic regex rules for runtime numbers, amounts, usernames, and codes.
 */
const DYNAMIC_PATTERNS: ReadonlyArray<{
  regex: RegExp;
  replace: (...args: string[]) => string;
}> = [
  {
    regex: /^Có (\d+) thay đổi cài đặt chưa được lưu$/i,
    replace: (_m, n) =>
      `${n} unsaved setting ${Number(n) === 1 ? "change" : "changes"}`,
  },
  {
    regex: /^Đặt Username cố định (@[a-z0-9_.-]+)$/i,
    replace: (_m, u) => `Lock permanent Username ${u}`,
  },
  {
    regex: /^Nhắc trước hạn nộp (\d+) giờ$/i,
    replace: (_m, h) => `Remind ${h}h before deadline`,
  },
  {
    regex: /^(\d+)\s*ĐƠN ĐANG HƯỚNG DẪN$/i,
    replace: (_m, n) => `${n} ACTIVE GUIDES`,
  },
  {
    regex: /^(\d+)\s*ĐƠN ĐANG THỰC HIỆN$/i,
    replace: (_m, n) => `${n} ACTIVE ORDERS`,
  },
  {
    regex: /^Khách hàng\s*·\s*(#[A-Z0-9-]+)$/i,
    replace: (_m, code) => `Client · ${code}`,
  },
  {
    regex: /^Cộng tác viên\s*·\s*(#[A-Z0-9-]+)$/i,
    replace: (_m, code) => `Advisor · ${code}`,
  },
  {
    regex: /^Quản trị viên\s*·\s*(#[A-Z0-9-]+)$/i,
    replace: (_m, code) => `Admin · ${code}`,
  },
  {
    regex: /^Khách hàng đặt bài\s*·\s*(.+)$/i,
    replace: (_m, rest) => `Client (Buyer) · ${rest}`,
  },
  {
    regex: /^Cộng tác viên \/ Cố vấn học tập\s*·\s*(.+)$/i,
    replace: (_m, rest) => `Academic Advisor · ${rest}`,
  },
  {
    regex: /^Xin chào\s+(.+)$/i,
    replace: (_m, who) => `Welcome ${who}`,
  },
  {
    regex: /^Hạn giao:\s*Còn\s+(\d+)\s*ngày$/i,
    replace: (_m, d) => `Due: ${d} days left`,
  },
  {
    regex: /^Hạn giao:\s*Còn\s+(\d+)\s*giờ$/i,
    replace: (_m, h) => `Due: ${h} hours left`,
  },
  {
    regex: /^Hạn giao còn\s+(\d+)\s*ngày$/i,
    replace: (_m, d) => `Due in ${d} days`,
  },
  {
    regex: /^Hạn giao còn\s+(\d+)\s*giờ$/i,
    replace: (_m, h) => `Due in ${h} hours`,
  },
  {
    regex: /^(\d+)\s*phút trước$/i,
    replace: (_m, m) => `${m} mins ago`,
  },
  {
    regex: /^(\d+)\s*giờ trước$/i,
    replace: (_m, h) => `${h} hours ago`,
  },
  {
    regex: /^(\d+)\s*ngày trước$/i,
    replace: (_m, d) => `${d} days ago`,
  },
  {
    regex: /^Còn\s+(\d+)\s*ngày\s+(\d+)\s*giờ$/i,
    replace: (_m, d, h) => `${d}d ${h}h left`,
  },
  {
    regex: /^Còn\s+(\d+)\s*giờ$/i,
    replace: (_m, h) => `${h}h left`,
  },
  {
    regex: /^Còn\s+(\d+)\s*phút$/i,
    replace: (_m, m) => `${m}m left`,
  },
  {
    regex: /^Quá hạn\s+(\d+)\s*giờ$/i,
    replace: (_m, h) => `Overdue by ${h}h`,
  },
  {
    regex: /^Đã nhận\s+([0-9.,]+đ)$/i,
    replace: (_m, amt) => `Escrowed ${amt}`,
  },
  {
    regex: /^Giữ nguyên vẹn\s+([0-9.,]+đ)\s+tại sàn\s*\(Phí đặt bài:\s*0đ\)$/i,
    replace: (_m, amt) => `${amt} held 100% in escrow (0đ buyer fee)`,
  },
  {
    regex: /^Người nhận khóa\s+([0-9.,]+đ)\s+cam kết bàn giao đúng giờ$/i,
    replace: (_m, amt) => `Advisor stakes ${amt} on-time delivery bond`,
  },
  {
    regex: /^Ưng bản thảo mở khóa\s*→\s*Người làm nhận về\s+([0-9.,]+đ)$/i,
    replace: (_m, amt) => `Approve preview → Advisor receives ${amt}`,
  },
  {
    regex: /^Tự mở khóa sau\s+(\d+)h\s+nếu quên bấm duyệt$/i,
    replace: (_m, h) => `Auto-releases after ${h}h if unreviewed`,
  },
  {
    regex: /^(#[A-Z0-9-]+)\s*·\s*Đã xác thực ngân sách$/i,
    replace: (_m, code) => `${code} · Pre-funded escrow`,
  },
  {
    regex: /^Bảo chứng 15%:\s*([0-9.,]+đ)\s*·\s*(.+)$/i,
    replace: (_m, stake, rest) =>
      `15% Bond: ${stake} · ${translateViToEn(rest)}`,
  },
  {
    regex: /^Lịch sử lệnh rút\s*\((\d+)\)$/i,
    replace: (_m, n) => `Withdrawal History (${n})`,
  },
  {
    regex: /^Tài khoản nhận tiền cố định\s*\((\d+)\/2\)$/i,
    replace: (_m, n) => `Locked Payout Bank Accounts (${n}/2)`,
  },
  {
    regex: /^(\d+)\/2\s*(?:tài khoản\s*)?cố định$/i,
    replace: (_m, n) => `${n}/2 locked`,
  },
  {
    regex: /^#(\d+)\s*·\s*Khóa$/i,
    replace: (_m, n) => `#${n} · Locked`,
  },
  {
    regex: /^Khóa cố định\s*·\s*Mã\s*(#[A-Z0-9-]+)$/i,
    replace: (_m, code) => `Locked · ID ${code}`,
  },
  {
    regex: /^✓\s*Đã kết nối(.*)$/i,
    replace: (_m, rest) => `✓ Connected${rest}`,
  },
  {
    regex: /^Đơn hàng\s*\((\d+)\)$/i,
    replace: (_m, n) => `Orders (${n})`,
  },
  {
    regex: /^Lệnh rút chờ duyệt\s*\((\d+)\)$/i,
    replace: (_m, n) => `Pending Withdrawals (${n})`,
  },
  {
    regex: /^Bài đã đóng tiền chờ duyệt\s*\((\d+)\)$/i,
    replace: (_m, n) => `Funded Orders Pending Approval (${n})`,
  },
];

/**
 * Multi-word domain phrase replacements sorted longest-first for subpages,
 * composite sentences, placeholders, and dynamic alerts.
 */
const RAW_PHRASE_PAIRS: ReadonlyArray< readonly [string, string] > = [
  ["Tài liệu khách đính kèm không hiển thị công khai", "Client brief attachments are private"],
  ["chỉ mở khóa khi Cộng tác viên đã được duyệt nhận đơn", "unlocked only after a verified Advisor claims the order"],
  ["Khách có đính kèm", "Client attached"],
  ["tệp tài liệu — bảo mật riêng tư, tự động mở khóa trong phòng làm việc ngay khi bạn đặt cọc nhận đơn.", "brief file(s) — strictly private, unlocked automatically inside the workspace once you stake & claim."],
  ["Tìm đề tài: SPSS, Stata, Python, Marketing, Excel, Slide, Essay...", "Search topics: SPSS, Stata, Python, Marketing, Excel, Slides, Essay..."],
  ["Tìm theo mã đơn, tiêu đề, môn học...", "Search by order code, title, subject..."],
  ["Số dư khả dụng", "Available Balance"],
  ["Đang giữ hộ đơn hàng", "Locked in Order Escrow"],
  ["Tiền đang giữ hộ", "Escrow Locked"],
  ["Tiền cọc cam kết", "Performance Bond"],
  ["Chờ giải ngân", "Pending Clearance"],
  ["Tổng tài sản ví", "Total Wallet Balance"],
  ["Lịch sử biến động số dư", "Wallet Ledger History"],
  ["Lịch sử rút tiền", "Withdrawal History"],
  ["Yêu cầu rút tiền", "Withdrawal Request"],
  ["Tạo mã QR nạp tiền", "Generate VietQR Deposit"],
  ["Tôi đã chuyển khoản — Kiểm tra giao dịch ngay", "I have transferred — Check transaction now"],
  ["Đang kiểm tra giao dịch ngân hàng...", "Checking bank transactions..."],
  ["Tự động kiểm tra tiền vào mỗi 4 giây", "Auto-checking incoming transfer every 4s"],
  ["Tự động kiểm tra trạng thái thanh toán liên tục", "Auto-checking payment status continuously"],
  ["Cộng ví tự động 24/7", "Instant 24/7 wallet credit"],
  ["Nạp tiền vào ví thành công!", "Wallet Top-up Successful!"],
  ["Giao dịch đã đối soát thành công", "Transaction Verified"],
  ["Số dư mới:", "New Balance:"],
  ["Nạp thêm tiền", "Top Up More"],
  ["Hoàn tất", "Done"],
  ["Kiểm tra giao dịch", "Check Transaction"],
  ["Kiểm tra GD", "Check Tx"],
  ["Khớp đơn / Ví", "Match Order / Wallet"],
  ["Bỏ qua", "Ignore"],
  ["Trạng thái sau khi đăng: Chờ cọc", "Post-submit status: Awaiting Deposit"],
  ["Ví đủ số dư — Khóa cọc ngay khi đăng bài", "Sufficient balance — Lock deposit on submit"],
  ["Đăng bài (Lưu ở trạng thái Chờ cọc)", "Post Order (Save as Awaiting Deposit)"],
  ["Đăng bài & Khóa cọc ngay từ ví", "Post Order & Lock Deposit from Wallet"],
  ["Chờ cọc tiền đăng bài", "Awaiting order deposit"],
  ["Chưa mở sảnh (Chờ cọc)", "Not listed yet (Awaiting Deposit)"],
  ["Khóa cọc từ ví ngay", "Lock Deposit from Wallet Now"],
  ["Khóa cọc ngay bằng Số dư Ví", "Lock Deposit Now via Wallet"],
  ["Nạp cọc ngay", "Deposit Now"],
  ["Nạp tiền vào ví ngay", "Top Up Wallet Now"],
  ["Để sau · Xem ở Đơn tôi đăng", "Later · View in My Orders"],
  ["Số dư ví không đủ — Vui lòng nạp thêm vào ví", "Insufficient wallet balance — Please top up your wallet"],
  ["Số dư ví không đủ — Bài sẽ lưu ở trạng thái Chờ cọc", "Insufficient balance — Order will be saved as Awaiting Deposit"],
  ["Số dư ví không đủ — Vui lòng nạp thêm", "Insufficient balance — Please top up"],
  ["Nạp ví để cọc", "Top Up Wallet to Deposit"],
  ["Khóa cọc từ ví & Nhận đơn", "Lock Bond from Wallet & Claim"],
  ["Mở mã VietQR nạp tiền vào ví", "Open VietQR Wallet Top-Up"],
  ["Tạo mã QR nạp ví", "Generate Wallet Top-Up QR"],
  ["Phiếu khóa cọc từ Ví AssignMart", "AssignMart Wallet Escrow Voucher"],
  ["Cơ chế Ví duy nhất trên AssignMart:", "Single-Wallet Policy on AssignMart:"],
  ["Tất cả ngành", "All Disciplines"],
  ["Thống kê & Kinh tế lượng", "Statistics & Econometrics"],
  ["Kinh tế & Quản trị", "Economics & Management"],
  ["Tài chính - Kế toán", "Finance & Accounting"],
  ["CNTT, AI & Dữ liệu", "CS, AI & Data Science"],
  ["Kỹ thuật & Mô phỏng", "Engineering & Simulation"],
  ["Ngôn ngữ & Bài báo ISI", "Languages & ISI Proofreading"],
  ["Đề cương & NCKH", "Proposals & Research Methods"],
  ["Chờ cọc", "Awaiting Deposit"],
  ["Nội dung chuyển khoản", "Transfer Memo (Exact)"],
  ["Số tiền nạp (VNĐ)", "Deposit Amount (VND)"],
  ["Chủ tài khoản", "Account Holder"],
  ["Số tài khoản", "Account Number"],
  ["Ngân hàng", "Bank"],
  ["Đã sao chép", "Copied"],
  ["Sao chép", "Copy"],
  ["Xem chi tiết", "View details"],
  ["Chỉnh sửa đề bài", "Edit Brief"],
  ["Hủy đơn & Hoàn tiền", "Cancel & Refund"],
  ["Báo cáo tiến độ 50%", "Report 50% Progress"],
  ["Báo cáo tiến độ 80%", "Report 80% Progress"],
  ["Nộp bài bàn giao", "Submit Deliverable"],
  ["Đồng ý nhận bài & Mở khóa tiền", "Approve & Release Payment"],
  ["Yêu cầu chỉnh sửa", "Request Revision"],
  ["Gửi khiếu nại", "Open Dispute"],
  ["Đặt cọc & Nhận đơn", "Stake Bond & Claim Order"],
  ["Phòng làm việc", "Workspace"],
  ["Khách hàng đặt bài", "Client (Buyer)"],
  ["Cộng tác viên", "Advisor"],
  ["Chuyên gia", "Advisor"],
  ["Quản trị viên", "Admin"],
  ["Điểm uy tín", "Reputation"],
  ["Giao đúng hẹn", "On-time rate"],
  ["Bảo mật danh tính hai chiều", "Two-way anonymous protection"],
  ["Đơn hàng từ 200.000đ", "Orders from 200,000đ"],
  ["Nếu trễ hạn cam kết: Hoàn ngay", "Late-delivery guarantee: Instant refund of"],
  ["(100% ngân sách + 15% đền bù) về ví người đặt bài.", "(100% budget + 15% compensation) to client wallet."],
  ["Đã khóa cố định", "Permanently Locked"],
  ["Khóa cố định", "Permanently Locked"],
  ["Chờ duyệt", "Pending Review"],
  ["Đã duyệt", "Approved"],
  ["Từ chối", "Rejected"],
  ["Thành công", "Completed"],
  ["Hạn nộp", "Deadline"],
  ["Hạn giao", "Deadline"],
  ["Ngân sách", "Budget"],
  ["Thù lao thực nhận", "Net Payout"],
];

const SORTED_PHRASES = [...RAW_PHRASE_PAIRS].sort(
  (a, b) => b[0].length - a[0].length
);

// Quick Vietnamese character detector so pure ASCII/English/codes skip unnecessary work
const HAS_VI_DIACRITIC_OR_WORD =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]|\b(?:Đơn|Đăng|Nạp|Rút|Cài|Khách|Sảnh|Về|Biểu|Chính|Bước|Tất|Mở|Lưu|Hủy)\b/;

/**
 * Translate a UI text fragment from Vietnamese to English while preserving
 * surrounding whitespace, numbers, currency values, usernames, and IDs.
 */
export function translateViToEn(raw: string): string {
  if (!raw || raw.length < 2) return raw;

  const match = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return raw;
  const [, leading, core, trailing] = match;
  if (!core) return raw;

  // Never alter standalone emails, @usernames, #codes, URLs, or pure numbers/currency
  if (
    /^(@[a-z0-9_.-]+|#[A-Z0-9-]+|https?:\/\/\S+|\S+@\S+\.\S+|[0-9.,+\-•·:/\s%đ₫VND]+)$/i.test(
      core
    )
  ) {
    return raw;
  }

  const norm = normalizeKey(core);

  // 1. Exact case-preserving match
  const exact = EXACT_VI_EN_MAP.get(norm);
  if (exact) {
    return `${leading}${exact}${trailing}`;
  }

  // 2. Case-insensitive exact match (preserve ALL-CAPS if source was ALL-CAPS)
  const lowerExact = EXACT_LOWER_VI_EN_MAP.get(norm.toLowerCase());
  if (lowerExact) {
    const isAllCaps =
      core.length > 2 &&
      core === core.toUpperCase() &&
      core !== core.toLowerCase();
    return `${leading}${isAllCaps ? lowerExact.toUpperCase() : lowerExact}${trailing}`;
  }

  if (!HAS_VI_DIACRITIC_OR_WORD.test(core)) {
    return raw;
  }

  // 3. Dynamic runtime regex patterns
  for (const rule of DYNAMIC_PATTERNS) {
    if (rule.regex.test(norm)) {
      const replaced = norm.replace(rule.regex, rule.replace);
      return `${leading}${replaced}${trailing}`;
    }
  }

  // 4. Composite phrase replacement (longest-first)
  let out = core;
  let changed = false;
  for (const [viPhrase, enPhrase] of SORTED_PHRASES) {
    if (out.includes(viPhrase)) {
      out = out.split(viPhrase).join(enPhrase);
      changed = true;
    }
  }

  return changed ? `${leading}${out}${trailing}` : raw;
}
