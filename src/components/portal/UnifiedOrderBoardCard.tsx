"use client";

import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Lock,
  Paperclip,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatVndClient } from "./formatters";

export type UnifiedBoardStatus = "open" | "working" | "review" | "settled";

export interface UnifiedOrderCardData {
  id: string;
  orderCode: string;
  categoryLabel: string;
  levelLabel: string;
  boardStatus: UnifiedBoardStatus;
  statusLabel: string;
  title: string;
  summary: string;
  authorLabel: string;
  authorTierLevel?: 1 | 2 | 3;
  authorTierLabel?: string;
  timeMeta?: string;
  dueLabel: string;
  workerAlias?: string | null;
  deliverables?: readonly string[];
  promptFilesCount?: number;
  privateInstructions?: string | null;
  showPrivateSection?: boolean;
  orderAmount: number;
  mentorBondAmount: number;
  estimatedNetPayout?: number;
  feeBps?: number;
}

function CompactTierPill({
  level,
  label,
}: {
  level: 1 | 2 | 3;
  label: string;
}) {
  if (level === 3) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
        ★ {label}
      </span>
    );
  }
  if (level === 2) {
    return (
      <span className="inline-flex items-center rounded-full border border-[#BFD0FA] bg-[#EEF3FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
      {label}
    </span>
  );
}

function CompactStatusPill({
  status,
  label,
}: {
  status: UnifiedBoardStatus;
  label: string;
}) {
  if (status === "open") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === "review") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === "settled") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
        <CheckCircle2 className="h-3 w-3 text-slate-500" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#BFD0FA] bg-[#EEF2FC] px-2 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
      <span>{label}</span>
    </span>
  );
}

export function UnifiedOrderBoardCard({
  item,
  financialMode = "board",
  highlighted = false,
  footer,
  footnote,
}: {
  item: UnifiedOrderCardData;
  financialMode?: "board" | "mentor";
  highlighted?: boolean;
  footer: ReactNode;
  footnote?: ReactNode;
}) {
  const [briefOpen, setBriefOpen] = useState(false);
  const cleanCode = item.orderCode.replace(/^#+/, "");
  const deliverables = item.deliverables ?? [];
  const visibleDeliverables = deliverables.slice(0, 3);
  const extraDeliverables = Math.max(
    0,
    deliverables.length - visibleDeliverables.length
  );

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-[0_6px_20px_-14px_rgba(6,22,45,0.11)] transition-[border-color,box-shadow] duration-150 hover:border-[#BFD0FA] hover:shadow-[0_12px_28px_-14px_rgba(36,71,229,0.17)] ${
        highlighted
          ? "border-[#2447E5] ring-2 ring-[#2447E5]/15"
          : "border-[#DCE5FA]"
      }`}
    >
      {/* Top & Body */}
      <div className="space-y-2.5">
        {/* Row 1: Order Code + Category + Level + Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-extrabold text-[#1D4ED8]">
              #{cleanCode}
            </span>
            <span
              className="max-w-[165px] truncate rounded-md bg-[#F3F7FE] px-2 py-0.5 text-[10.5px] font-semibold text-[#0B2559]"
              title={item.categoryLabel}
            >
              {item.categoryLabel}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600">
              {item.levelLabel}
            </span>
          </div>
          <CompactStatusPill
            status={item.boardStatus}
            label={item.statusLabel}
          />
        </div>

        {/* Row 2: Title & Concise Summary */}
        <div>
          <h3 className="line-clamp-2 text-[14px] font-extrabold leading-snug text-[#06162D] break-words [overflow-wrap:anywhere]">
            {item.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600 break-words [overflow-wrap:anywhere]">
            {item.summary}
          </p>
        </div>

        {/* Row 3: Compact Metadata Line (Author, Deadline, Attachments, Worker) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-[#06162D]">
            {item.authorLabel}
          </span>
          {item.authorTierLevel && item.authorTierLabel && (
            <CompactTierPill
              level={item.authorTierLevel}
              label={item.authorTierLabel}
            />
          )}
          <span className="inline-flex items-center gap-1 font-semibold text-[#0B2559]">
            <Clock className="h-3 w-3 text-[#1D4ED8]" />
            {item.dueLabel}
          </span>
          {(item.promptFilesCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF4FF] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
              <Paperclip className="h-3 w-3" />
              {item.promptFilesCount} tệp
            </span>
          )}
          {item.timeMeta && (
            <span className="text-[10.5px] text-slate-400">· {item.timeMeta}</span>
          )}
          {item.workerAlias && (
            <span className="text-[10.5px] font-medium text-slate-600">
              · Cố vấn {item.workerAlias}
            </span>
          )}
        </div>

        {/* Row 4A: Compact Deliverables Chips (Community / Public Board) */}
        {visibleDeliverables.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {visibleDeliverables.map((d) => (
              <span
                key={d}
                className="inline-flex max-w-[165px] items-center gap-1 truncate rounded-md border border-slate-200/90 bg-[#FAFBFD] px-2 py-0.5 text-[10.5px] font-medium text-slate-700"
                title={d}
              >
                <FileText className="h-2.5 w-2.5 shrink-0 text-[#1D4ED8]" />
                <span className="truncate">{d}</span>
              </span>
            ))}
            {extraDeliverables > 0 && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                +{extraDeliverables}
              </span>
            )}
          </div>
        )}

        {/* Row 4B: Compact Expandable Private Instructions (CTV Market) */}
        {item.showPrivateSection && (
          <div className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] px-3 py-2 text-[11px]">
            {item.privateInstructions ? (
              <>
                <button
                  type="button"
                  onClick={() => setBriefOpen((v) => !v)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 text-left font-bold text-[#0B2559]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3 w-3 text-[#1D4ED8]" />
                    <span>Yêu cầu chi tiết (CTV đã xét duyệt)</span>
                  </span>
                  {briefOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  )}
                </button>
                {briefOpen && (
                  <div className="mt-2 space-y-1.5 border-t border-[#DCE5FA] pt-2 text-[11.5px] leading-relaxed text-slate-700">
                    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                      {item.privateInstructions}
                    </p>
                    {(item.promptFilesCount ?? 0) > 0 && (
                      <div className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                        <Paperclip className="h-3 w-3 shrink-0" />
                        <span>
                          Khách đính kèm {item.promptFilesCount} tệp — mở khóa ngay khi nhận đơn.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500">
                <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                <span>Đề bài chi tiết &amp; tệp chỉ mở cho CTV đã xét duyệt.</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Financial Ribbon + Action Footer */}
      <div className="mt-3 space-y-2.5">
        {financialMode === "mentor" ? (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E4ECFD] bg-[#F5F8FF] px-3 py-2 tabular-nums">
            <div>
              <div className="text-[10px] font-medium text-slate-500">
                Khách trả
              </div>
              <div className="font-mono text-xs font-bold text-[#06162D]">
                {formatVndClient(item.orderAmount)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-medium text-slate-500">
                Thực nhận{typeof item.feeBps === "number" ? ` (-${item.feeBps / 100}%)` : ""}
              </div>
              <div className="font-mono text-xs font-extrabold text-emerald-700">
                {formatVndClient(item.estimatedNetPayout ?? item.orderAmount)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-medium text-slate-500">
                Cọc từ ví
              </div>
              <div className="font-mono text-xs font-extrabold text-amber-800">
                {formatVndClient(item.mentorBondAmount)}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E4ECFD] bg-[#F5F8FF] px-3 py-2 tabular-nums">
            <div>
              <div className="text-[10px] font-medium text-slate-500">
                Ngân sách giữ hộ
              </div>
              <div className="font-mono text-sm font-extrabold text-[#06162D]">
                {formatVndClient(item.orderAmount)}
              </div>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                <span>Cọc CTV 15%</span>
              </div>
              <div className="font-mono text-xs font-bold text-emerald-800">
                {formatVndClient(item.mentorBondAmount)}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          {footer}
        </div>
        {footnote}
      </div>
    </article>
  );
}

export function UnifiedBoardFilterBar<TGroup extends string, TStatus extends string>({
  query,
  onQueryChange,
  searchPlaceholder = "Tìm theo mã đơn, môn học (SPSS, Stata, Python, Marketing, Slide...)",
  groups,
  activeGroup,
  onGroupChange,
  statuses,
  activeStatus,
  onStatusChange,
  shownCount,
  totalCount,
  summaryExtra,
  onReset,
  hasActiveFilters,
}: {
  query: string;
  onQueryChange: (val: string) => void;
  searchPlaceholder?: string;
  groups: ReadonlyArray<{ id: TGroup; label: string; count: number }>;
  activeGroup: TGroup;
  onGroupChange: (id: TGroup) => void;
  statuses?: ReadonlyArray<{ key: TStatus; label: string }>;
  activeStatus?: TStatus;
  onStatusChange?: (key: TStatus) => void;
  shownCount: number;
  totalCount: number;
  summaryExtra?: string;
  onReset: () => void;
  hasActiveFilters: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-3.5 shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] py-2 pl-9 pr-8 text-xs text-[#06162D] placeholder:text-slate-400 focus:border-[#2447E5] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="v4-btn-outline v4-btn-sm cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Đặt lại</span>
          </button>
        )}
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {groups.map((g) => {
          const active = activeGroup === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onGroupChange(g.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                active
                  ? "bg-[#2447E5] text-white shadow-[0_2px_0_#1532B5]"
                  : "border border-[#DCE5FA] bg-[#FAFBFD] text-slate-700 hover:bg-[#EEF4FF]"
              }`}
            >
              <span>{g.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                }`}
              >
                {g.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {statuses && statuses.length > 0 && onStatusChange ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {statuses.map((st) => {
              const active = activeStatus === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => onStatusChange(st.key)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-[#06162D] text-white"
                      : "bg-[#F3F7FE] text-slate-600 hover:bg-[#E6EFFD] hover:text-[#1D4ED8]"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-emerald-700">
            100% đơn đã khóa đủ ngân sách an toàn tại sàn
          </span>
        )}
        <span className="text-[11.5px] text-slate-500">
          Hiển thị <strong>{shownCount}</strong> / {totalCount} đơn
          {summaryExtra ? ` · ${summaryExtra}` : ""}
        </span>
      </div>
    </div>
  );
}
