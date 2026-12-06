"use client";

import { useState } from "react";
import {
  Banknote,
  KeyRound,
  Lock,
  Loader2,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { UserBankAccountDto } from "@/lib/auth";
import { formatVndClient } from "./formatters";
import { IconCushion } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";

export function QuickPinWithdrawCard({
  availableBalance,
  bankAccounts,
  hasWithdrawalPin,
  onSuccess,
}: {
  availableBalance: number;
  bankAccounts: UserBankAccountDto[];
  hasWithdrawalPin: boolean;
  onSuccess?: () => Promise<void> | void;
}) {
  const [selectedBankId, setSelectedBankId] = useState(
    bankAccounts[0]?.id ?? ""
  );
  const [amount, setAmount] = useState("100000");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isReady = hasWithdrawalPin && bankAccounts.length > 0;
  const activeBankId =
    bankAccounts.some((b) => b.id === selectedBankId)
      ? selectedBankId
      : (bankAccounts[0]?.id ?? "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!/^\d{6}$/.test(pin.trim())) {
      setFeedback({
        type: "err",
        text: "Vui lòng nhập đúng mã PIN rút tiền gồm 6 chữ số.",
      });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          pin: pin.trim(),
          bankAccountId: activeBankId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể gửi yêu cầu rút tiền.",
        });
        return;
      }
      setPin("");
      setFeedback({
        type: "ok",
        text: `Đã gửi lệnh rút ${formatVndClient(data.withdrawal.amount)} về ${data.withdrawal.bankName} (${data.withdrawal.bankAccountNo}).`,
      });
      await onSuccess?.();
    } finally {
      setBusy(false);
    }
  }

  if (!isReady) {
    return (
      <div className="v4-double-bezel-window space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
            <IconCushion tone="emerald" size="xs">
              <Banknote className="h-3.5 w-3.5" />
            </IconCushion>
            <span>Rút tiền về ngân hàng (Bảo vệ mã PIN 6 số)</span>
          </div>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            Chưa thiết lập
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          Để đảm bảo an toàn, bạn cần lưu cố định tài khoản ngân hàng nhận tiền đầu tiên và tạo{" "}
          <strong>mã PIN rút tiền 6 số vĩnh viễn</strong> trước khi rút số dư{" "}
          <strong className="font-mono text-emerald-700">
            {formatVndClient(availableBalance)}
          </strong>
          .
        </p>
        <div>
          <button
            type="button"
            onClick={() => openSettingsModal("bank")}
            className="v4-btn-solid v4-btn-sm cursor-pointer"
          >
            <span>Thiết lập ngân hàng &amp; Mã PIN 6 số</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="v4-double-bezel-window space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
          <IconCushion tone="emerald" size="xs">
            <Banknote className="h-3.5 w-3.5" />
          </IconCushion>
          <span>Rút tiền nhanh bằng mã PIN</span>
        </div>
        <button
          type="button"
          onClick={() => openSettingsModal("withdraw")}
          className="cursor-pointer text-xs font-semibold text-[#1D4ED8] hover:underline"
        >
          Xem lịch sử rút &amp; quản lý →
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Locked Bank Selector */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {bankAccounts.map((acc, idx) => {
          const selected = acc.id === activeBankId;
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => setSelectedBankId(acc.id)}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                selected
                  ? "border-[#1D4ED8] bg-[#F3F7FE]"
                  : "border-[#DCE5FA] bg-white hover:bg-slate-50"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-bold text-[#06162D]">
                  <Lock className="h-3 w-3 shrink-0 text-[#1D4ED8]" />
                  <span className="truncate">
                    {acc.bankName} ({acc.bankCode})
                  </span>
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-slate-600">
                  {acc.accountNumber} · {acc.accountHolder}
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                #{idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* ONLY Amount + 6-Digit PIN */}
      <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">
            Số tiền rút (VNĐ)
          </label>
          <input
            type="number"
            min={50000}
            step={10000}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
          />
        </div>

        <div>
          <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <KeyRound className="h-3 w-3 text-[#1D4ED8]" />
            <span>Mã PIN rút tiền (6 số)</span>
          </label>
          <input
            type="password"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            required
            autoComplete="one-time-code"
            value={pin}
            onChange={(e) =>
              setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="••••••"
            className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={busy}
            className="v4-btn-solid v4-btn-sm w-full disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            <span>{busy ? "Đang gửi..." : "Gửi yêu cầu rút"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
