import type { ReactNode } from "react";
import Link from "next/link";
import { AmIcon } from "@/components/icons/AmIcon";
import { listLibraryArticlesDto } from "@/modules/orders/dto-mapper";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";

export const dynamic = "force-dynamic";

interface LibraryPageProps {
  searchParams: Promise<{
    q?: string;
    tag?: string;
  }>;
}

function formatDateVi(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

function getAcademicLevelLabel(level: string): string {
  switch (level) {
    case "UNDERGRAD":
      return "Đại học";
    case "MASTER":
      return "Thạc sĩ";
    case "DOCTORAL":
      return "Tiến sĩ";
    default:
      return "Tổng hợp";
  }
}

function renderAcademicMath(rawExpr: string, keyPrefix: string): ReactNode {
  const normalized = rawExpr
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\leq|\\le/g, "≤")
    .replace(/\\geq|\\ge/g, "≥")
    .replace(/\\neq|\\ne/g, "≠")
    .replace(/\\approx/g, "≈")
    .replace(/\\times/g, "×")
    .replace(/\\pm/g, "±")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\sigma/g, "σ")
    .replace(/\\sum/g, "∑");

  const nodes: ReactNode[] = [];
  const tokenRegex = /_\{([^}]+)\}|\^\{([^}]+)\}|_([A-Za-z0-9])|\^([A-Za-z0-9])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const subVal = match[1] ?? match[3];
    const supVal = match[2] ?? match[4];
    if (subVal !== undefined) {
      nodes.push(
        <sub key={`${keyPrefix}-sub-${idx++}`} className="text-[0.72em] not-italic">
          {subVal}
        </sub>
      );
    } else if (supVal !== undefined) {
      nodes.push(
        <sup key={`${keyPrefix}-sup-${idx++}`} className="text-[0.72em] not-italic">
          {supVal}
        </sup>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  return (
    <span className="inline-block rounded-md bg-[#F3F7FE] px-1.5 py-0.2 font-serif text-[14px] italic text-[#0B2559]">
      {nodes}
    </span>
  );
}

function renderInlineAcademicText(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const inlineRegex = /`([^`]+)`|\*\*([^*]+)\*\*|\$([^$]+)\$|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={`${keyPrefix}-code-${idx++}`}
          className="rounded-md bg-[#F3F7FE] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#12489B] break-words"
        >
          {match[1]}
        </code>
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={`${keyPrefix}-bold-${idx++}`} className="font-bold text-[#0B1528]">
          {renderInlineAcademicText(match[2], `${keyPrefix}-b-${idx}`)}
        </strong>
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <span key={`${keyPrefix}-math-${idx++}`}>
          {renderAcademicMath(match[3], `${keyPrefix}-m-${idx}`)}
        </span>
      );
    } else if (match[4] !== undefined) {
      nodes.push(
        <em key={`${keyPrefix}-em-${idx++}`} className="italic text-slate-700">
          {match[4]}
        </em>
      );
    }

    lastIndex = inlineRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function AcademicMarkdownContent({
  markdown,
  articleId,
}: {
  markdown: string;
  articleId: string;
}) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={`${articleId}-h4-${blockIdx++}`} className="pt-1.5 text-sm font-bold text-[#0B2559]">
          {renderInlineAcademicText(trimmed.slice(4), `${articleId}-h4t-${blockIdx}`)}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3
          key={`${articleId}-h3-${blockIdx++}`}
          className="pt-2 text-sm font-extrabold text-[#0B1528] first:pt-0"
        >
          {renderInlineAcademicText(trimmed.slice(3), `${articleId}-h3t-${blockIdx}`)}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i].trim().startsWith("- ") || lines[i].trim().startsWith("* "))
      ) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <ul
          key={`${articleId}-ul-${blockIdx++}`}
          className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700"
        >
          {items.map((item, liIdx) => (
            <li key={`${articleId}-li-${blockIdx}-${liIdx}`} className="break-words">
              {renderInlineAcademicText(item, `${articleId}-lit-${blockIdx}-${liIdx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`${articleId}-ol-${blockIdx++}`}
          className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700"
        >
          {items.map((item, liIdx) => (
            <li key={`${articleId}-oli-${blockIdx}-${liIdx}`} className="break-words">
              {renderInlineAcademicText(item, `${articleId}-olit-${blockIdx}-${liIdx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("## ") &&
      !lines[i].trim().startsWith("### ") &&
      !lines[i].trim().startsWith("- ") &&
      !lines[i].trim().startsWith("* ") &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    blocks.push(
      <p
        key={`${articleId}-p-${blockIdx++}`}
        className="text-sm leading-relaxed text-slate-700 break-words"
      >
        {renderInlineAcademicText(paraLines.join(" "), `${articleId}-pt-${blockIdx}`)}
      </p>
    );
  }

  return <div className="max-w-4xl space-y-3">{blocks}</div>;
}

export default async function AcademicLibraryPage({
  searchParams,
}: LibraryPageProps) {
  const sp = await searchParams;
  const query = sp.q?.trim().toLowerCase() || "";
  const activeTag = sp.tag?.trim() || "";

  const allArticles = await listLibraryArticlesDto();
  const allTags = Array.from(new Set(allArticles.flatMap((a) => a.toolTags))).sort();

  const filtered = allArticles.filter((article) => {
    const matchesTag =
      !activeTag ||
      article.toolTags.some((t) => t.toLowerCase() === activeTag.toLowerCase());
    const matchesQuery =
      !query ||
      article.title.toLowerCase().includes(query) ||
      article.summary.toLowerCase().includes(query) ||
      article.categoryName.toLowerCase().includes(query) ||
      article.toolTags.some((t) => t.toLowerCase().includes(query));
    return matchesTag && matchesQuery;
  });

  return (
    <SharedSubpageShell
      eyebrow="Thư viện học liệu mẫu"
      title="Bài mẫu & hướng dẫn"
      accentTitle="chuẩn phương pháp."
      description="Tổng hợp các quy trình thực hành dễ hiểu về SPSS, Stata, Python, LaTeX và khung đề cương luận văn để bạn tham khảo miễn phí trước khi bắt tay làm bài."
      ctaLabel="Cần hỗ trợ chuyên sâu? Đăng bài"
      ctaHref="/client/orders/new"
      secondaryCtaLabel="Xem cẩm nang giao bài"
      secondaryCtaHref="/cam-nang"
    >
      <section className="subpage-filter-strip">
        <div className="wrap flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="subpage-filter-pills">
            <Link
              href="/library"
              className={`subpage-pill${!activeTag ? " is-active" : ""}`}
            >
              Tất cả ({allArticles.length})
            </Link>
            {allTags.map((tag) => (
              <Link
                key={tag}
                href={`/library?tag=${encodeURIComponent(tag)}`}
                className={`subpage-pill${
                  activeTag.toLowerCase() === tag.toLowerCase() ? " is-active" : ""
                }`}
              >
                #{tag}
              </Link>
            ))}
          </div>

          <form action="/library" method="get" className="flex items-center gap-2">
            {activeTag && <input type="hidden" name="tag" value={activeTag} />}
            <div className="relative flex-1 sm:w-64">
              <AmIcon name="search-lens" cushion="none" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                name="q"
                defaultValue={sp.q ?? ""}
                enterKeyHint="search"
                placeholder="Tìm SPSS, Stata, LaTeX, SEM..."
                className="w-full rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] py-2 pl-9 pr-3 text-base text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>
            <button type="submit" className="v4-btn-solid v4-btn-sm shrink-0 cursor-pointer">
              Tìm
            </button>
          </form>
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-5">
          {filtered.length === 0 ? (
            <div className="subpage-card items-center py-12 text-center">
              <h3>Không tìm thấy bài mẫu khớp từ khóa</h3>
              <Link href="/library" className="v4-btn-outline v4-btn-sm">
                Xem toàn bộ thư viện
              </Link>
            </div>
          ) : (
            filtered.map((article) => (
              <article key={article.id} className="subpage-card">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="subpage-step-badge mb-0">{article.categoryName}</span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                        {getAcademicLevelLabel(article.academicLevel)}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <AmIcon name="clock-guard" cushion="none" size={14} />
                        {article.readingMinutes} phút đọc
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <AmIcon name="eye-open" cushion="none" size={14} />
                        {article.viewsCount} lượt xem
                      </span>
                    </div>
                    <span className="mono">{formatDateVi(article.publishedAt)}</span>
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold text-[#0B1528] break-words">
                    {article.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 break-words">
                    {renderInlineAcademicText(article.summary, `${article.id}-sum`)}
                  </p>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <AcademicMarkdownContent
                      markdown={article.contentMarkdown}
                      articleId={article.id}
                    />
                  </div>
                </div>

                <div className="subpage-meta-row">
                  <div className="flex flex-wrap gap-1.5">
                    {article.toolTags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/library?tag=${encodeURIComponent(tag)}`}
                        className="mono rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[11px] font-semibold text-[#12489B] hover:underline"
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>
                  <Link href="/client/orders/new" className="subpage-inline-link">
                    Đăng bài cần hỗ trợ &rarr;
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </SharedSubpageShell>
  );
}
