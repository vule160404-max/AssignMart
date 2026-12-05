"use client";

import { useEffect, useState } from "react";
import { AmIcon } from "@/components/icons/AmIcon";
import { formatVndClient } from "./formatters";

interface VietQrBoxProps {
  paymentCode: string;
  amount: number;
  orderCode?: string;
  title?: string;
}

interface LiveQrData {
  qrImageUrl: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  addInfo: string;
}

export function VietQrBox({
  paymentCode,
  amount,
  orderCode,
  title = "Chuyển khoản gửi sàn giữ hộ (VietQR 24/7)",
}: VietQrBoxProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [liveQr, setLiveQr] = useState<LiveQrData | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ mode: "deposit" });
    if (orderCode) {
      params.set("orderCode", orderCode);
    }
    if (amount > 0) {
      params.set("amount", String(Math.round(amount)));
    }
    fetch(`/api/payments/qr?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.ok && json.qrImageUrl) {
          setLiveQr({
            qrImageUrl: json.qrImageUrl,
            bankCode: json.bankCode,
            bankName: json.bankName,
            accountNumber: json.accountNumber,
            accountHolder: json.accountHolder,
            addInfo: json.addInfo || paymentCode,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [orderCode, amount, paymentCode]);

  function copyText(key: string, value: string) {
    navigator.clipboard?.writeText(value).catch(() => undefined);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  }

  const displayBank = liveQr
    ? `${liveQr.bankName} (${liveQr.bankCode}) · ${liveQr.accountHolder}`
    : "MBBank (MB) · ASSIGNMART ESCROW";
  const displayAcc = liveQr?.accountNumber ?? "0901234567";
  const displayMemo = liveQr?.addInfo ?? paymentCode;

  const rows: Array<{
    key: string;
    label: string;
    value: string;
    copy: string;
    copyLabel: string;
    tone: "plain" | "money" | "memo";
    sub?: string;
  }> = [
    {
      key: "acc",
      label: "Số tài khoản",
      value: displayAcc,
      copy: displayAcc,
      copyLabel: "Chép STK",
      tone: "plain",
      sub: displayBank,
    },
    {
      key: "amt",
      label: "Số tiền cần chuyển",
      value: formatVndClient(amount),
      copy: String(Math.trunc(amount)),
      copyLabel: "Chép tiền",
      tone: "money",
    },
    {
      key: "memo",
      label: "Nội dung chuyển khoản bắt buộc",
      value: displayMemo,
      copy: displayMemo,
      copyLabel: "Chép mã",
      tone: "memo",
      sub: "Ghi đúng mã này để sàn tự nhận tiền",
    },
  ];

  return (
    <div className="escrow-voucher">
      <div className="voucher-crest">
        <div className="vc-left">
          <AmIcon name="qr-code" cushion="none" size={14} className="text-[#12489B]" />
          <span>{title}</span>
        </div>
        <span className="vc-serial">{displayMemo}</span>
      </div>

      <div className="voucher-top">
        <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="v4-double-bezel-window mx-auto">
            <div className="flex flex-col items-center">
              {liveQr?.qrImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={liveQr.qrImageUrl}
                  alt={`Mã VietQR chuyển khoản ${displayMemo}`}
                  className="h-44 w-44 rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center rounded-lg bg-[#F3F7FE] text-xs font-semibold text-slate-500">
                  Đang tạo mã VietQR...
                </div>
              )}
              <div className="mt-2 text-center text-[11px] text-slate-500">
                Quét bằng app ngân hàng bất kỳ
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="amt-row">
              <span className="amt-caption">Số tiền cần chuyển</span>
              <span className="amt-big">{formatVndClient(amount)}</span>
            </div>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#059669]">
              <AmIcon name="shield-check" cushion="none" size={14} /> Chuyển nhanh 24/7 · sàn tự nhận tiền
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Quét mã hoặc chép 3 dòng bên dưới vào app ngân hàng. Tiền được sàn giữ hộ, chỉ trả cho người làm khi bạn đồng ý nhận bài.
            </p>
          </div>
        </div>
      </div>

      <div className="perforation" aria-hidden="true">
        <div className="perf-line" />
        <span className="perf-clasp">Chép đúng 3 dòng</span>
      </div>

      <div className="voucher-stubs">
        <div className="grid grid-cols-1 gap-2.5">
          {rows.map((row) => (
            <div
              key={row.key}
              className="stub-col flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <small>{row.label}</small>
                <strong
                  className={
                    row.tone === "money"
                      ? "tabular-nums"
                      : row.tone === "memo"
                        ? "mono tracking-wider"
                        : "mono tabular-nums tracking-wide"
                  }
                >
                  {row.value}
                </strong>
                {row.sub ? <span className="sub-hint">{row.sub}</span> : null}
              </div>
              <button
                type="button"
                onClick={() => copyText(row.key, row.copy)}
                className="stamp-btn"
              >
                {copiedField === row.key ? (
                  <span className="inline-flex items-center gap-1">
                    <AmIcon name="check-mark" cushion="none" size={14} /> Đã chép!
                  </span>
                ) : (
                  <>
                    <AmIcon name="copy-clip" cushion="none" size={14} /> {row.copyLabel}
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
