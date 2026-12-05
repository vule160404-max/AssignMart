"use client";

import { AmIcon } from "@/components/icons/AmIcon";

const RESERVED = new Set([
  "admin",
  "root",
  "support",
  "assignmart",
  "system",
  "official",
  "moderator",
  "mod",
  "uniescrow",
]);

export function checkMentorUsernameRules(value: string) {
  const hasContent = value.length > 0;
  const asciiOnly = !/[^\x00-\x7F]/.test(value);
  const noSpaces = !/\s/.test(value);
  const alnumOnly = hasContent && /^[a-zA-Z0-9]+$/.test(value);
  const lengthOk = value.length >= 3 && value.length <= 24;
  const notReserved = !RESERVED.has(value.trim().toLowerCase());

  return {
    hasContent,
    asciiOnly,
    noSpaces,
    alnumOnly,
    lengthOk,
    notReserved,
    isValid:
      hasContent && asciiOnly && noSpaces && alnumOnly && lengthOk && notReserved,
  };
}

export function MentorUsernameField({
  id = "mentor-username",
  value,
  onChange,
  required = true,
  label = "Username / Nickname tiếng Anh (bắt buộc cho Người làm bài)",
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  label?: string;
}) {
  const rules = checkMentorUsernameRules(value);

  const checklist: Array<{ ok: boolean; text: string }> = [
    {
      ok: rules.hasContent && rules.asciiOnly && rules.alnumOnly,
      text: "Chỉ dùng chữ cái tiếng Anh không dấu (a-z, A-Z) và chữ số (0-9)",
    },
    {
      ok: rules.hasContent && rules.noSpaces,
      text: "Không dấu cách, không dấu tiếng Việt, không ký tự đặc biệt (_, -, ., @)",
    },
    {
      ok: rules.lengthOk && rules.notReserved,
      text: "Độ dài 3-24 ký tự (không trùng từ khóa hệ thống như admin/support)",
    },
  ];

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-bold text-[#0B1528]">
        {label}
      </label>
      <input
        id={id}
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="VD: minhkhoa98 hoặc statapro24"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 font-mono text-base text-[#0B1528] focus:outline-none sm:text-sm ${
          value.length === 0
            ? "border-[#0B1528]/14 focus:border-[#12489B]"
            : rules.isValid
              ? "border-emerald-400 focus:border-emerald-600"
              : "border-rose-400 focus:border-rose-600"
        }`}
      />

      <div className="rounded-xl border border-[#0B1528]/10 bg-[#F3F7FE] p-3 text-[11.5px]">
        <div className="space-y-1.5">
          {checklist.map((item) => {
            const showStatus = value.length > 0;
            return (
              <div
                key={item.text}
                className={`flex items-start gap-2 ${
                  !showStatus
                    ? "text-slate-600"
                    : item.ok
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-rose-700"
                }`}
              >
                {showStatus && item.ok ? (
                  <AmIcon name="check-circle" cushion="none" size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                ) : (
                  <AmIcon
                    name="x-circle"
                    cushion="none"
                    size={14}
                    className={`mt-0.5 shrink-0 ${
                      showStatus ? "text-rose-500" : "text-slate-400"
                    }`}
                  />
                )}
                <span>{item.text}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
          <span className="font-semibold text-emerald-700">Hợp lệ:</span>{" "}
          <code className="font-mono">minhkhoa98</code>,{" "}
          <code className="font-mono">statapro24</code>{" "}
          <span className="mx-1 text-slate-300">|</span>{" "}
          <span className="font-semibold text-rose-700">Không hợp lệ:</span>{" "}
          <code className="font-mono">minh khoa</code>,{" "}
          <code className="font-mono">minh_khoa</code>,{" "}
          <code className="font-mono">minhkhóa</code>
        </div>
      </div>
    </div>
  );
}
