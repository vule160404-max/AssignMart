import type { ReactNode } from "react";
import Link from "next/link";
import "@/styles/v4-subpages.css";

export interface SharedSubpageShellProps {
  eyebrow: string;
  title: string;
  accentTitle?: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  headerSlot?: ReactNode;
  footerSlot?: ReactNode;
  children: ReactNode;
}

export interface SubjectGroupGuide {
  slug: "slide-bai-le" | "tieu-luan" | "spss-stata-code" | "do-an-luan-van";
  title: string;
  budgetRange: string;
  stakeNote: string;
  summary: string;
}

export const SUBJECT_GROUP_GUIDES: readonly SubjectGroupGuide[] = [
  {
    slug: "slide-bai-le",
    title: "Slide & Bài lẻ từ 200.000đ",
    budgetRange: "200.000đ - 450.000đ",
    stakeNote: "Cọc trách nhiệm 15% từ 30.000đ · Giao nhanh 12 - 48 giờ",
    summary:
      "Phù hợp căn chỉnh bố cục PowerPoint thuyết trình nhóm, bài tập Excel tài chính giữ nguyên công thức ô và bài tập cá nhân hàng tuần.",
  },
  {
    slug: "tieu-luan",
    title: "Tiểu luận học phần",
    budgetRange: "450.000đ - 1.200.000đ",
    stakeNote: "Chuẩn trích dẫn APA, Harvard, IEEE · Đọc duyệt 72 giờ",
    summary:
      "Tập trung lập luận mạch lạc, số liệu nguồn chính thống cho khối Kinh tế, Quản trị, Tài chính, Luật và Tiếng Anh học thuật.",
  },
  {
    slug: "spss-stata-code",
    title: "SPSS, Stata & Mã nguồn",
    budgetRange: "800.000đ - 2.800.000đ",
    stakeNote: "Bàn giao tệp lệnh sạch kèm giải thích ý nghĩa thống kê",
    summary:
      "Làm sạch dữ liệu khảo sát, kiểm định độ tin cậy, phân tích nhân tố, chạy hồi quy trên SPSS, Stata, R hoặc đồ án lập trình Python, SQL.",
  },
  {
    slug: "do-an-luan-van",
    title: "Đồ án & Luận văn",
    budgetRange: "1.500.000đ - 6.000.000đ",
    stakeNote: "Bảo mật trường lớp #K-xxxx · Theo sát từng chương mục",
    summary:
      "Tổng quan tài liệu nghiên cứu trong và ngoài nước, xây dựng khung lý thuyết, xử lý mô hình định lượng và hoàn thiện khóa luận tốt nghiệp.",
  },
] as const;

const SUBJECT_GROUP_ALIAS_MAP: Readonly<Record<string, SubjectGroupGuide["slug"]>> = {
  "slide-bai-le": "slide-bai-le",
  slide: "slide-bai-le",
  "bai-le": "slide-bai-le",
  "tieu-luan": "tieu-luan",
  econ: "tieu-luan",
  "spss-stata-code": "spss-stata-code",
  "spss-code": "spss-stata-code",
  "du-lieu": "spss-stata-code",
  tech: "spss-stata-code",
  "do-an-luan-van": "do-an-luan-van",
  "luan-van": "do-an-luan-van",
  lang: "do-an-luan-van",
};

export function resolveSafeSubjectGroup(rawParam: unknown): SubjectGroupGuide | null {
  if (typeof rawParam !== "string") {
    return null;
  }
  const trimmed = rawParam.trim().toLowerCase();
  if (!/^[a-z0-9-]{2,32}$/.test(trimmed)) {
    return null;
  }
  if (!Object.prototype.hasOwnProperty.call(SUBJECT_GROUP_ALIAS_MAP, trimmed)) {
    return null;
  }
  const canonicalSlug = SUBJECT_GROUP_ALIAS_MAP[trimmed];
  return SUBJECT_GROUP_GUIDES.find((item) => item.slug === canonicalSlug) ?? null;
}

/**
 * Shared subpage wrapper.
 * Header (MegaNavbar) and Footer (SiteFooter) are provided by `(public)/layout.tsx`
 * so this shell renders ONLY the hero band + content sections (no double chrome).
 */
export function SharedSubpageShell({
  eyebrow,
  title,
  accentTitle,
  description,
  ctaLabel = "Bắt đầu ngay",
  ctaHref = "/login",
  secondaryCtaLabel,
  secondaryCtaHref,
  headerSlot,
  footerSlot,
  children,
}: SharedSubpageShellProps) {
  return (
    <div className="subpage-main">
      {headerSlot ?? null}

      <section className="subpage-hero">
        <div className="wrap">
          <nav className="subpage-breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <span>{eyebrow}</span>
          </nav>

          <div className="subpage-hero-inner">
            <div className="subpage-eyebrow">
              <span className="subpage-eyebrow-dot" aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>

            <h1>
              {title}{" "}
              {accentTitle ? (
                <span className="serif-voice">{accentTitle}</span>
              ) : null}
            </h1>

            <p className="subpage-lead">{description}</p>

            {(ctaLabel && ctaHref) || (secondaryCtaLabel && secondaryCtaHref) ? (
              <div className="subpage-hero-actions">
                {ctaLabel && ctaHref ? (
                  <Link className="v4-btn-solid" href={ctaHref}>
                    <span>{ctaLabel}</span>
                    <span className="v4-btn-arrow" aria-hidden="true">&rarr;</span>
                  </Link>
                ) : null}

                {secondaryCtaLabel && secondaryCtaHref ? (
                  <Link className="v4-btn-outline" href={secondaryCtaHref}>
                    {secondaryCtaLabel}
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {children}

      {footerSlot ?? null}
    </div>
  );
}
