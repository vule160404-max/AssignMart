"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Loader2 } from "lucide-react";

export function RoleSwitchButton({
  targetRole,
  label,
  className = "v4-btn-solid v4-btn-sm",
  onSwitched,
}: {
  targetRole: "CLIENT" | "MENTOR";
  label?: string;
  className?: string;
  onSwitched?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultLabel =
    targetRole === "MENTOR"
      ? "Đổi sang Cộng tác viên nhận bài"
      : "Đổi sang Khách đặt bài";

  async function handleSwitch() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể chuyển đổi vai trò lúc này.");
        return;
      }

      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      onSwitched?.();
      router.push(data.redirectTo || (targetRole === "MENTOR" ? "/mentor" : "/client"));
      router.refresh();
    } catch {
      setError("Lỗi kết nối mạng khi đổi vai trò.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-stretch gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={handleSwitch}
        className={`${className} inline-flex cursor-pointer items-center justify-center gap-1.5 disabled:opacity-60`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ArrowLeftRight className="h-3.5 w-3.5" />
        )}
        <span>{busy ? "Đang chuyển vai trò..." : (label ?? defaultLabel)}</span>
      </button>
      {error && (
        <p className="text-[11px] font-semibold text-rose-700">{error}</p>
      )}
    </div>
  );
}
