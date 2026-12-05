"use client";

import { useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";

export interface CopyCodeButtonProps {
  value: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function CopyCodeButton({
  value,
  label = "Sao chép",
  compact = false,
  className = "",
}: CopyCodeButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Sao chép mã ${value}`}
      className={`inline-flex cursor-pointer select-none shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border font-semibold transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${
        compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
      } ${
        copied
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-[#E4E7F1] bg-white text-slate-700 hover:border-slate-300 hover:bg-[#F7F8FC] hover:text-slate-950"
      } ${className}`}
    >
      {copied ? (
        <>
          <AmIcon name="check-mark" cushion="none" size={14} className="shrink-0 text-emerald-600" />
          <span>Đã sao chép</span>
        </>
      ) : (
        <>
          <AmIcon name="copy-clip" cushion="none" size={14} className="shrink-0 text-slate-400" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export default CopyCodeButton;
