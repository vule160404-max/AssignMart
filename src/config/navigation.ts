/**
 * AssignMart V4 navigation map, wired to the live app:
 *  - Login CTAs point to `/login` (query preserved, e.g. `/login?vai-tro=khach-thue`).
 *  - "Đăng bài ngay" points straight to the client order composer `/client/orders/new`.
 *  - `/sanh-don` stays (rendered as the live DB board by the public route group).
 *  - All marketing subpage hrefs are kept as-is.
 */

/**
 * Mirrors `AM_ICON_NAMES` in `@/components/icons/AmIcon` exactly, so a nav item's `icon`
 * is assignable to `AmIconName` (and vice versa) without importing a UI component
 * into this config module.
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

/** Alias kept for AssignMart V4 icon components. */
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

/** Live application routes (DB-backed). */
export const LIVE_ROUTES = {
  board: "/marketplace",
  boardAlias: "/sanh-don",
  mentors: "/mentors",
  escrowVerify: "/escrow-verify",
  library: "/library",
  rules: "/rules",
  login: "/login",
  postOrder: "/client/orders/new",
  clientPortal: "/client",
  mentorPortal: "/mentor",
  mentorMarket: "/mentor/market",
  mentorKyc: "/mentor/kyc",
  adminPortal: "/admin",
} as const;

export const MEGA_MENU_GROUPS: Record<MegaMenuKey, MegaMenuGroup> = {
  "tinh-nang": {
    key: "tinh-nang",
    label: "Tính năng",
    mobileSummaryLabel: "Tính năng cốt lõi",
    footerNote:
      "Vận hành tự động 24/7 cho mọi đơn hàng học thuật từ 200.000đ.",
    footerCta: {
      label: "Xem biểu phí minh bạch",
      href: "/bieu-phi",
    },
    items: [
      {
        href: "/khoa-coc-hai-dau",
        title: "Bảo vệ hai chiều",
        description:
          "Giữ ngân sách tại sàn từ 200.000đ, người nhận việc cam kết tiến độ 15%.",
        icon: "dual-lock",
      },
      {
        href: "/sanh-don",
        title: "Sảnh đơn sẵn ngân sách",
        description:
          "Mọi bài đăng đều đã xác thực tài chính từ 200.000đ, lọc nhanh theo môn học.",
        icon: "order-board",
      },
      {
        href: "/soi-bai-dau-mo",
        title: "Soi bài đóng dấu mờ",
        description:
          "Xem trước trọn vẹn các trang bản thảo đạt chuẩn rồi mới mở khóa thanh toán.",
        icon: "eye-scan",
      },
      {
        href: "/phong-an-danh",
        title: "Phòng hợp tác ẩn danh",
        description:
          "Giao tiếp qua bí danh #K-xxxx và #M-xxxx, tự động ẩn thông tin cá nhân.",
        icon: "anon-vault",
      },
      {
        href: "/thanh-toan-vietqr",
        title: "Khớp VietQR 1 giây",
        description:
          "Quét mã ngân hàng tự động xác nhận đơn tức thì, cộng tiền dư vào ví.",
        icon: "bolt-qr",
      },
      {
        href: "/bao-ve-dung-hen",
        title: "Bảo chứng đúng giờ +15%",
        description:
          "Trễ hạn nộp bài tự động hoàn 100% gốc và đền bù 15% cho người đặt bài.",
        icon: "clock-guard",
      },
    ],
  },
  "giai-phap": {
    key: "giai-phap",
    label: "Giải pháp",
    mobileSummaryLabel: "Giải pháp theo vai trò",
    footerNote:
      "Tách biệt rõ quyền lợi cho người đặt bài và chuyên gia thực hiện.",
    footerCta: {
      label: "Mở tài khoản ẩn danh",
      href: "/login",
    },
    items: [
      {
        href: "/nguoi-thue-bai",
        title: "Người đặt bài (#K-xxxx)",
        description:
          "Phí dịch vụ 0đ, bảo mật trường lớp, xem kỹ bản thảo đạt chuẩn mới mở khóa.",
        icon: "buyer-scholar",
      },
      {
        href: "/nguoi-nhan-bai",
        title: "Chuyên gia thực hiện (#M-xxxx)",
        description:
          "Ngân sách đã nằm sẵn tại sàn, nhận 80% thù lao và tự giải ngân sau 72 giờ.",
        icon: "worker-pro",
      },
      {
        href: "/nhom-mon-hoc",
        title: "Nhóm môn học phần",
        description:
          "Từ căn chỉnh Slide 200.000đ, tiểu luận học thuật tới chạy mô hình SPSS, Code.",
        icon: "slide-200k",
      },
    ],
  },
  "ve-san": {
    key: "ve-san",
    label: "Về sàn",
    mobileSummaryLabel: "Chuẩn mực & Hỗ trợ",
    footerNote:
      "Đồng bộ tiêu chuẩn thẩm định học thuật cùng hệ sinh thái AssignTrack.",
    footerCta: {
      label: "Đọc cẩm nang giao bài",
      href: "/cam-nang",
    },
    items: [
      {
        href: "/ve-assignmart",
        title: "Chuẩn mực AssignMart",
        description:
          "Hạ tầng bảo chứng công bằng cho cộng đồng hợp tác tri thức học thuật.",
        icon: "shield-seal",
      },
      {
        href: "/dieu-khoan",
        title: "Quy tắc & Điều khoản",
        description:
          "Đối soát minh bạch theo yêu cầu đề bài, thời hạn chốt và bảo mật hai chiều.",
        icon: "doc-clean",
      },
      {
        href: "/hoi-dap",
        title: "Câu hỏi thường gặp",
        description:
          "Giải đáp ngắn gọn về thanh toán, yêu cầu sửa bài và tự giải ngân 72 giờ.",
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
    href: "/cam-nang",
    label: "Cẩm nang",
    icon: "guide-book",
  },
  {
    href: "/bieu-phi",
    label: "Biểu phí",
    icon: "zero-fee",
  },
] as const;

/**
 * Direct links into the live, DB-backed app (board, verified helpers, order lookup).
 * MegaNavbar can render these next to (or inside) NAV_BAR_ITEMS.
 */
export const NAV_LIVE_LINKS: readonly DirectNavLink[] = [
  {
    href: LIVE_ROUTES.board,
    label: "Sảnh đơn",
    icon: "order-board",
  },
  {
    href: LIVE_ROUTES.mentors,
    label: "Chuyên gia",
    icon: "worker-pro",
  },
  {
    href: LIVE_ROUTES.escrowVerify,
    label: "Kiểm tra đơn",
    icon: "shield-seal",
  },
] as const;

export const NAV_BAR_ITEMS: readonly NavBarItem[] = [
  { kind: "mega", key: "tinh-nang", label: "Tính năng" },
  { kind: "mega", key: "giai-phap", label: "Giải pháp" },
  { kind: "link", href: "/cam-nang", label: "Cẩm nang", icon: "guide-book" },
  { kind: "link", href: "/bieu-phi", label: "Biểu phí", icon: "zero-fee" },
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

/** Role-specific portal entry points for the signed-in session pill / mobile drawer. */
export const PORTAL_LINKS = {
  CLIENT: { href: LIVE_ROUTES.clientPortal, label: "Trang khách đặt bài" },
  MENTOR: { href: LIVE_ROUTES.mentorPortal, label: "Trang chuyên gia" },
  ADMIN: { href: LIVE_ROUTES.adminPortal, label: "Trang quản trị" },
} as const;

export const FOOTER_LINK_COLUMNS: readonly FooterLinkColumn[] = [
  {
    id: "tinh-nang",
    title: "Tính năng",
    links: [
      { href: "/khoa-coc-hai-dau", label: "Bảo vệ hai chiều" },
      { href: "/sanh-don", label: "Sảnh đơn sẵn ngân sách" },
      { href: "/soi-bai-dau-mo", label: "Soi bài đóng dấu mờ" },
      { href: "/phong-an-danh", label: "Phòng hợp tác ẩn danh" },
      { href: "/thanh-toan-vietqr", label: "Khớp VietQR 1 giây" },
      { href: "/bao-ve-dung-hen", label: "Bảo chứng đúng giờ +15%" },
    ],
  },
  {
    id: "giai-phap",
    title: "Giải pháp",
    links: [
      { href: "/nguoi-thue-bai", label: "Người đặt bài (#K-xxxx)" },
      { href: "/nguoi-nhan-bai", label: "Chuyên gia thực hiện (#M-xxxx)" },
      { href: "/nhom-mon-hoc", label: "Nhóm môn học phần" },
    ],
  },
  {
    id: "tai-nguyen",
    title: "Tài nguyên",
    links: [
      { href: "/cam-nang", label: "Cẩm nang giao bài" },
      { href: "/bieu-phi", label: "Biểu phí 0đ phí đặt bài" },
      { href: "/login", label: "Cổng đăng nhập ẩn danh" },
    ],
  },
  {
    id: "ve-san",
    title: "Pháp lý & Chính sách",
    links: [
      { href: "/policies", label: "Trung tâm Chính sách" },
      { href: "/privacy", label: "Bảo mật & Thu thập dữ liệu" },
      { href: "/terms", label: "Điều khoản & Liêm chính" },
      { href: "/policies#refund", label: "Chính sách hoàn tiền" },
      { href: "/policies#disclaimer", label: "Miễn trừ trách nhiệm" },
      { href: "/hoi-dap", label: "Câu hỏi thường gặp" },
    ],
  },
] as const;

export const ALL_CANONICAL_ROUTES = [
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
  "/dieu-khoan",
  "/hoi-dap",
  "/cam-nang",
  "/bieu-phi",
  "/dang-nhap",
] as const;

export type CanonicalRoute = (typeof ALL_CANONICAL_ROUTES)[number];
