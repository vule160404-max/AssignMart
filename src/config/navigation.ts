/**
 * AssignMart V4 navigation map:
 * - Public (logged-out) bar: Tính năng, Giải pháp, Sảnh đơn (demo showcase), Về sàn.
 * - Logged-in bar: Dedicated work-focused workspace bar tailored per role.
 * - Unified policies/rules/terms hub lives at `/policies`.
 */

export type NavIconName =
  | "dual-lock"
  | "eye-scan"
  | "shield-seal"
  | "bolt-qr"
  | "order-board"
  | "anon-vault"
  | "clock-guard"
  | "buyer-scholar"
  | "worker-pro"
  | "slide-200k"
  | "essay-apa"
  | "data-code"
  | "thesis-cap"
  | "zero-fee"
  | "banknote"
  | "star-solid"
  | "guide-book"
  | "doc-clean"
  | "auto-release"
  | "faq-help"
  | "chevron-down"
  | "arrow-right"
  | "menu-bars"
  | "close-x";

export type AmIconName = NavIconName;

export type MegaMenuKey = "tinh-nang" | "giai-phap" | "ve-san";

export interface MegaMenuItem {
  href: string;
  title: string;
  description: string;
  icon: NavIconName;
}

export interface MegaMenuGroup {
  key: MegaMenuKey;
  label: string;
  mobileSummaryLabel: string;
  items: readonly MegaMenuItem[];
  footerNote: string;
  footerCta: {
    label: string;
    href: string;
  };
}

export interface DirectNavLink {
  href: string;
  label: string;
  icon: NavIconName;
}

export interface WorkspaceNavItem {
  href: string;
  label: string;
  matchExact?: boolean;
}

export type NavBarItem =
  | { kind: "mega"; key: MegaMenuKey; label: string }
  | { kind: "link"; href: string; label: string; icon: NavIconName };

export interface FooterLinkItem {
  href: string;
  label: string;
}

export interface FooterLinkColumn {
  id: string;
  title: string;
  links: readonly FooterLinkItem[];
}

export const HOME_ROUTE = "/" as const;

export const LIVE_ROUTES = {
  board: "/sanh-don",
  boardAlias: "/marketplace",
  turnitinPublic: "/check-turnitin",
  turnitinPortal: "/client/check-turnitin",
  orderTracking: "/theo-doi-don",
  library: "/library",
  policies: "/policies",
  rules: "/policies",
  login: "/login",
  postOrder: "/client/orders/new",
  clientPortal: "/client",
  mentorPortal: "/mentor",
  mentorMarket: "/mentor/market",
  mentorKyc: "/mentor/kyc",
  adminPortal: "/admin",
  settings: "/settings",
} as const;

export const MEGA_MENU_GROUPS: Record<MegaMenuKey, MegaMenuGroup> = {
  "tinh-nang": {
    key: "tinh-nang",
    label: "Tính năng",
    mobileSummaryLabel: "Tính năng nền tảng",
    footerNote:
      "Thiết kế đơn giản, rõ ràng quyền lợi cho cả Khách hàng đặt bài và Cộng tác viên.",
    footerCta: {
      label: "Xem biểu phí rõ ràng",
      href: "/bieu-phi",
    },
    items: [
      {
        href: "/khoa-coc-hai-dau",
        title: "Giữ tiền trung gian 2 chiều",
        description:
          "Khách nạp ngân sách vào sàn trước, cộng tác viên đặt cọc 15% giữ cam kết đúng hẹn.",
        icon: "dual-lock",
      },
      {
        href: "/soi-bai-dau-mo",
        title: "Xem trước bài đóng dấu mờ",
        description:
          "Khách đọc kỹ nội dung, lập luận và số liệu trên trình duyệt rồi mới bấm duyệt trả tiền.",
        icon: "eye-scan",
      },
      {
        href: "/phong-an-danh",
        title: "Phòng làm việc ẩn danh",
        description:
          "Trao đổi qua mã #K và #M, tự động chặn số điện thoại/Zalo và xóa tên tác giả ẩn trong file.",
        icon: "anon-vault",
      },
      {
        href: "/thanh-toan-vietqr",
        title: "Nạp & rút tiền VietQR có PIN",
        description:
          "Quét mã ngân hàng cộng ví trong vài giây, rút tiền về 42 ngân hàng xác thực mã PIN 6 số.",
        icon: "bolt-qr",
      },
      {
        href: "/bao-ve-dung-hen",
        title: "Đền bù +15% khi trễ hạn",
        description:
          "Cộng tác viên trễ hạn hoặc bỏ dở, hệ thống hoàn 100% tiền gốc kèm đền bù về ví khách.",
        icon: "clock-guard",
      },
      {
        href: "/sanh-don",
        title: "Nhắc tiến độ qua Telegram",
        description:
          "Theo dõi mốc 50% – 80% bài làm và nhận thông báo tức thì trên Telegram ở từng bước.",
        icon: "order-board",
      },
    ],
  },
  "giai-phap": {
    key: "giai-phap",
    label: "Giải pháp",
    mobileSummaryLabel: "Giải pháp vấn đề",
    footerNote:
      "Giải quyết dứt điểm rủi ro mất cọc, bài làm sơ sài và cảnh bị quỵt công ngoài nhóm chat.",
    footerCta: {
      label: "Đăng nhập bằng Google",
      href: "/login",
    },
    items: [
      {
        href: "/nguoi-thue-bai",
        title: "Cho Khách hàng đặt bài",
        description:
          "Hết lo chuyển khoản trước bị bùng, nhận bài chép AI hay lộ thông tin cá nhân — phí đặt bài 0đ.",
        icon: "buyer-scholar",
      },
      {
        href: "/nguoi-nhan-bai",
        title: "Cho Cộng tác viên / Cố vấn",
        description:
          "Hết cảnh làm xong bị khách quỵt công: 100% đơn đã giữ sẵn tiền thật, tự giải ngân sau 72 giờ.",
        icon: "worker-pro",
      },
      {
        href: "/nhom-mon-hoc",
        title: "Giải quyết mọi dạng bài học",
        description:
          "Từ slide thuyết trình, bài tập Excel 200.000đ, tiểu luận học phần đến SPSS, Stata, Python, luận văn.",
        icon: "slide-200k",
      },
    ],
  },
  "ve-san": {
    key: "ve-san",
    label: "Về sàn",
    mobileSummaryLabel: "Về sàn & Chính sách",
    footerNote:
      "Toàn bộ quy tắc giữ tiền, điều khoản và chính sách bảo vệ người dùng gói gọn tại một nơi.",
    footerCta: {
      label: "Xem biểu phí & quy chế",
      href: "/bieu-phi",
    },
    items: [
      {
        href: "/ve-assignmart",
        title: "Về AssignMart",
        description:
          "Cách AssignMart xây dựng không gian hợp tác học thuật công bằng, kín đáo và đúng hẹn.",
        icon: "shield-seal",
      },
      {
        href: "/policies",
        title: "Quy tắc, Điều khoản & Chính sách",
        description:
          "Trọn bộ quy định giữ tiền, hoàn tiền, bảo mật dữ liệu, liêm chính học thuật và miễn trừ trách nhiệm.",
        icon: "doc-clean",
      },
      {
        href: "/hoi-dap",
        title: "Cẩm nang & Câu hỏi thường gặp",
        description:
          "Giải đáp dễ hiểu về cách đăng bài, đặt cọc nhận đơn, yêu cầu chỉnh sửa và rút tiền bằng mã PIN.",
        icon: "faq-help",
      },
    ],
  },
};

export const MEGA_MENU_ORDER: readonly MegaMenuKey[] = [
  "tinh-nang",
  "giai-phap",
  "ve-san",
] as const;

export const NAV_DIRECT_LINKS: readonly DirectNavLink[] = [
  {
    href: "/bieu-phi",
    label: "Biểu phí",
    icon: "zero-fee",
  },
  {
    href: "/policies",
    label: "Quy tắc & Chính sách",
    icon: "doc-clean",
  },
] as const;

/**
 * Public (logged-out) direct link: ONLY `Sảnh đơn` (realistic demo assignment showcase).
 * `Chuyên gia` and public `Kiểm tra đơn` are intentionally removed from the public navbar.
 */
export const NAV_LIVE_LINKS: readonly DirectNavLink[] = [
  {
    href: LIVE_ROUTES.board,
    label: "Sảnh đơn",
    icon: "order-board",
  },
] as const;

/**
 * Dedicated unified workspace navigation rendered once the user is signed in
 * and has completed mandatory onboarding.
 * Every Member can post orders AND apply to become a Verified Contributor;
 * once KYC-approved (`VERIFIED`), Sảnh nhận bài & Đơn nhận làm unlock automatically!
 */
export const WORKSPACE_NAV_BY_ROLE: Record<
  "CLIENT" | "MENTOR" | "ADMIN",
  readonly WorkspaceNavItem[]
> = {
  CLIENT: [
    { href: "/client", label: "Đơn của tôi", matchExact: true },
    { href: "/client/sanh-don", label: "Sảnh đơn", matchExact: true },
    { href: "/client/orders/new", label: "Đăng bài mới", matchExact: true },
    { href: "/theo-doi-don", label: "Theo dõi đơn" },
    { href: "/client/check-turnitin", label: "Check Turnitin", matchExact: true },
    { href: "/mentor/kyc", label: "Đăng ký CTV", matchExact: true },
  ],
  MENTOR: [
    { href: "/client", label: "Đơn tôi đăng", matchExact: true },
    { href: "/client/orders/new", label: "Đăng bài mới", matchExact: true },
    { href: "/mentor/market", label: "Sảnh nhận bài", matchExact: true },
    { href: "/mentor", label: "Đơn nhận làm", matchExact: true },
    { href: "/theo-doi-don", label: "Theo dõi đơn" },
    { href: "/client/check-turnitin", label: "Check Turnitin", matchExact: true },
    { href: "/mentor/kyc", label: "CTV", matchExact: true },
  ],
  ADMIN: [
    { href: "/admin", label: "Điều hành sàn", matchExact: true },
    { href: "/mentor/market", label: "Sảnh nhận bài", matchExact: true },
    { href: "/theo-doi-don", label: "Theo dõi đơn" },
    { href: "/client", label: "Đơn tôi đăng", matchExact: true },
    { href: "/client/check-turnitin", label: "Check Turnitin", matchExact: true },
  ],
};

export function getUnifiedWorkspaceNav(user: {
  role: "CLIENT" | "MENTOR" | "ADMIN";
  mentorProfile?: { verificationStatus?: string | null } | null;
}): readonly WorkspaceNavItem[] {
  if (user.role === "ADMIN") {
    return WORKSPACE_NAV_BY_ROLE.ADMIN;
  }
  if (user.mentorProfile?.verificationStatus === "VERIFIED") {
    return WORKSPACE_NAV_BY_ROLE.MENTOR;
  }
  if (user.mentorProfile?.verificationStatus === "PENDING") {
    return WORKSPACE_NAV_BY_ROLE.CLIENT.map((item) =>
      item.href === "/mentor/kyc" ? { ...item, label: "CTV · Chờ duyệt" } : item
    );
  }
  return WORKSPACE_NAV_BY_ROLE.CLIENT;
}

export const NAV_BAR_ITEMS: readonly NavBarItem[] = [
  { kind: "mega", key: "tinh-nang", label: "Tính năng" },
  { kind: "mega", key: "giai-phap", label: "Giải pháp" },
  { kind: "link", href: "/sanh-don", label: "Sảnh đơn", icon: "order-board" },
  { kind: "mega", key: "ve-san", label: "Về sàn" },
] as const;

export const NAV_CTA_LINKS = {
  login: {
    href: "/login",
    label: "Đăng nhập",
  },
  postOrder: {
    href: "/client/orders/new",
    label: "Đăng bài ngay",
    mobileLabel: "Đăng bài",
  },
} as const;

export const PORTAL_LINKS = {
  CLIENT: { href: LIVE_ROUTES.clientPortal, label: "Đơn của tôi" },
  MENTOR: { href: LIVE_ROUTES.mentorPortal, label: "Bàn làm việc" },
  ADMIN: { href: LIVE_ROUTES.adminPortal, label: "Điều hành sàn" },
} as const;

export const FOOTER_LINK_COLUMNS: readonly FooterLinkColumn[] = [
  {
    id: "tinh-nang",
    title: "Tính năng",
    links: [
      { href: "/check-turnitin", label: "Check Turnitin & AI miễn phí" },
      { href: "/khoa-coc-hai-dau", label: "Giữ tiền trung gian 2 chiều" },
      { href: "/soi-bai-dau-mo", label: "Xem trước bài đóng dấu mờ" },
      { href: "/phong-an-danh", label: "Phòng làm việc ẩn danh" },
      { href: "/thanh-toan-vietqr", label: "Nạp & rút tiền VietQR" },
      { href: "/bao-ve-dung-hen", label: "Đền bù +15% khi trễ hạn" },
    ],
  },
  {
    id: "giai-phap",
    title: "Giải pháp",
    links: [
      { href: "/nguoi-thue-bai", label: "Cho Khách hàng đặt bài" },
      { href: "/nguoi-nhan-bai", label: "Cho Cộng tác viên / Cố vấn" },
      { href: "/nhom-mon-hoc", label: "Các nhóm môn học hỗ trợ" },
      { href: "/sanh-don", label: "Sảnh đơn mẫu" },
    ],
  },
  {
    id: "tai-nguyen",
    title: "Hướng dẫn & Phí",
    links: [
      { href: "/bieu-phi", label: "Biểu phí (0đ phí đặt bài)" },
      { href: "/cam-nang", label: "Cẩm nang giao & nhận bài" },
      { href: "/hoi-dap", label: "Câu hỏi thường gặp" },
      { href: "/login", label: "Đăng nhập với Google" },
    ],
  },
  {
    id: "ve-san",
    title: "Về sàn & Chính sách",
    links: [
      { href: "/ve-assignmart", label: "Về AssignMart" },
      { href: "/policies", label: "Quy tắc, Điều khoản & Chính sách" },
      { href: "/policies?tab=privacy", label: "Bảo mật & Dữ liệu cá nhân" },
      { href: "/policies?tab=dispute", label: "Tranh chấp & Miễn trừ trách nhiệm" },
    ],
  },
] as const;

export const ALL_CANONICAL_ROUTES = [
  "/check-turnitin",
  "/khoa-coc-hai-dau",
  "/sanh-don",
  "/soi-bai-dau-mo",
  "/phong-an-danh",
  "/thanh-toan-vietqr",
  "/bao-ve-dung-hen",
  "/nguoi-thue-bai",
  "/nguoi-nhan-bai",
  "/nhom-mon-hoc",
  "/ve-assignmart",
  "/policies",
  "/hoi-dap",
  "/cam-nang",
  "/bieu-phi",
  "/dang-nhap",
] as const;

export type CanonicalRoute = (typeof ALL_CANONICAL_ROUTES)[number];
