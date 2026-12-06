"use client";

import { Globe } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

/**
 * Floating VI / EN Language Switcher pinned at the bottom-right screen corner.
 * Uses composite-only transform (`translate3d`) for the active pill indicator
 * and opts out of DOM auto-translation via `data-no-translate="true"`.
 */
export function CornerLanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  const isEn = lang === "en";

  return (
    <div
      data-no-translate="true"
      style={{
        bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
      }}
      className="fixed right-4 z-[120] select-none sm:right-5 print:hidden"
    >
      <div
        role="group"
        aria-label="Chuyển đổi ngôn ngữ Tiếng Việt hoặc Tiếng Anh / Switch language"
        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-white/95 p-1 pl-2.5 shadow-[0_10px_28px_-8px_rgba(6,22,45,0.24)] ring-1 ring-[#06162D]/[0.04] backdrop-blur-md transition-shadow duration-200 hover:shadow-[0_14px_32px_-8px_rgba(29,78,216,0.26)]"
      >
        <Globe
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
        />

        <div className="relative grid w-[72px] grid-cols-2 rounded-full bg-[#F3F7FE] p-0.5">
          {/* Hardware-accelerated sliding active pill */}
          <span
            aria-hidden="true"
            className="am-tab-slider pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-full bg-[#1D4ED8] shadow-[0_2px_6px_rgba(29,78,216,0.34)]"
            style={{
              transform: isEn
                ? "translate3d(100%, 0, 0)"
                : "translate3d(0%, 0, 0)",
            }}
          />

          <button
            type="button"
            onClick={() => setLang("vi")}
            aria-pressed={!isEn}
            title="Tiếng Việt"
            className={`relative z-10 flex h-6 cursor-pointer items-center justify-center rounded-full text-[11px] font-extrabold tracking-wide transition-colors duration-150 ${
              !isEn ? "text-white" : "text-slate-600 hover:text-[#06162D]"
            }`}
          >
            VI
          </button>

          <button
            type="button"
            onClick={() => setLang("en")}
            aria-pressed={isEn}
            title="English"
            className={`relative z-10 flex h-6 cursor-pointer items-center justify-center rounded-full text-[11px] font-extrabold tracking-wide transition-colors duration-150 ${
              isEn ? "text-white" : "text-slate-600 hover:text-[#06162D]"
            }`}
          >
            EN
          </button>
        </div>
      </div>
    </div>
  );
}
