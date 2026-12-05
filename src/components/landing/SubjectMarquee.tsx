import Link from "next/link";
import { BookOpen, CheckCircle2, Lock, Sparkles } from "lucide-react";
import type { LiveActivityEventDto } from "@/modules/orders/dto-mapper";

export interface SubjectMarqueeProps {
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    publicOrdersCount: number;
  }>;
  events: LiveActivityEventDto[];
}

export function SubjectMarquee({ categories, events }: SubjectMarqueeProps) {
  const subjectItems = categories.length > 0 ? categories : [];
  const activityItems = events.slice(0, 8);

  return (
    <section
      aria-label="Chuyên ngành học thuật và hoạt động mới"
      className="border-y border-[#E4E7F1] bg-white py-5"
    >
      <div className="space-y-3 overflow-hidden">
        {/* Track 1: Clickable Academic Subject Pills linking to /marketplace?category=... */}
        {subjectItems.length > 0 && (
          <div className="marquee-group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
            <div className="marquee-track flex w-max items-center gap-2.5">
              {[...subjectItems, ...subjectItems].map((cat, idx) => (
                <Link
                  key={`${cat.id}-${idx}`}
                  href={`/marketplace?category=${encodeURIComponent(cat.slug)}`}
                  aria-hidden={idx >= subjectItems.length ? true : undefined}
                  tabIndex={idx >= subjectItems.length ? -1 : 0}
                  className="inline-flex shrink-0 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-full border border-[#E4E7F1] bg-[#F7F8FC] px-4 py-2 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-[#3B49DF]/40 hover:bg-[#EEF0FF] hover:text-[#3B49DF]"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#3B49DF]" />
                  <span>{cat.name}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-slate-500">
                    {cat.publicOrdersCount}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Track 2: Live Plain-Vietnamese Activity Strip (slightly slower feel via gentle spacing) */}
        {activityItems.length > 0 && (
          <div className="marquee-group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
            <div
              className="marquee-track flex w-max items-center gap-3"
              style={{ animationDuration: "48s" }}
            >
              {[...activityItems, ...activityItems].map((ev, idx) => {
                const isDup = idx >= activityItems.length;
                const inner = (
                  <>
                    {ev.eventType === "ORDER_COMPLETED" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : ev.eventType === "MENTOR_VERIFIED" ? (
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#3B49DF]" />
                    )}
                    <span>{ev.maskedMessage}</span>
                  </>
                );

                return ev.orderCode ? (
                  <Link
                    key={`${ev.id}-${idx}`}
                    href={`/orders/${ev.orderCode}`}
                    aria-hidden={isDup ? true : undefined}
                    tabIndex={isDup ? -1 : 0}
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:border-emerald-300 hover:bg-emerald-50 hover:text-slate-950"
                  >
                    {inner}
                  </Link>
                ) : (
                  <span
                    key={`${ev.id}-${idx}`}
                    aria-hidden={isDup ? true : undefined}
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200/80 bg-[#F7F8FC] px-3.5 py-1.5 text-xs font-medium text-slate-600"
                  >
                    {inner}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default SubjectMarquee;
