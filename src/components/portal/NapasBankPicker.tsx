"use client";

import { useMemo, useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";
import { VIETQR_BANKS, type VietQRBank } from "@/modules/payments/banks";

export function NapasBankPicker({
  value,
  onChange,
  label = "Chọn ngân hàng nhận tiền (42 ngân hàng NAPAS)",
  id = "napas-bank-select",
}: {
  value: string;
  onChange: (bankCode: string) => void;
  label?: string;
  id?: string;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return VIETQR_BANKS;
    return VIETQR_BANKS.filter(
      (b) =>
        b.code.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.bin.includes(q) ||
        b.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [query]);

  const selected: VietQRBank | undefined =
    VIETQR_BANKS.find((b) => b.code === value) ?? VIETQR_BANKS[0];

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-bold text-[#06162D]">
        {label}
      </label>

      <div className="relative">
        <AmIcon name="search-lens" cushion="none" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm nhanh: VCB, MBBank, Techcombank, 970436..."
          className="w-full rounded-xl border border-[#0B1528]/14 bg-[#F3F7FE] py-2 pl-9 pr-3 text-base text-[#0B1528] focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-xs"
        />
      </div>

      <div className="flex items-center gap-2.5">
        {selected && (
          <div className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DCE5FA] bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selected.logo}
              alt={selected.shortName}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        )}
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-[#DCE5FA] bg-white px-3 py-2.5 text-sm font-semibold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
        >
          {filtered.length === 0 ? (
            <option value={value}>Không tìm thấy - giữ {selected?.shortName ?? value}</option>
          ) : (
            filtered.map((b) => (
              <option key={b.code} value={b.code}>
                {b.shortName} ({b.code} · BIN {b.bin}) - {b.name}
              </option>
            ))
          )}
        </select>
      </div>
    </div>
  );
}
