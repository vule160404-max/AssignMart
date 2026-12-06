"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Paperclip,
  X,
  Wallet,
  Clock,
  QrCode,
} from "lucide-react";
import { formatVndClient } from "./formatters";
import { PortalPage } from "./PortalHero";
import { openSettingsModal } from "./PageTransitionShell";

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
}

export function CreateOrderForm({
  categories,
  initialAmount,
  initialWalletBalance = 0,
}: {
  categories: CategoryOption[];
  initialAmount?: number | null;
  initialWalletBalance?: number;
}) {
  const router = useRouter();
  const defaultDeadline = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [academicLevel, setAcademicLevel] = useState("MASTER");
  const [title, setTitle] = useState("");
  const [publicSummary, setPublicSummary] = useState("");
  const [privateInstructions, setPrivateInstructions] = useState("");
  const [orderAmount, setOrderAmount] = useState(String(initialAmount ?? 850000));
  const [deadlineAt, setDeadlineAt] = useState(defaultDeadline);
  const [promptFiles, setPromptFiles] = useState<File[]>([]);
  const [walletBalance, setWalletBalance] = useState(initialWalletBalance);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const syncBalance = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (typeof d?.user?.availableBalance === "number") {
            setWalletBalance(d.user.availableBalance);
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener("uniescrow:wallet-sync", syncBalance);
    return () => window.removeEventListener("uniescrow:wallet-sync", syncBalance);
  }, []);

  function handleSelectFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const incoming = Array.from(fileList);
    const merged = [...promptFiles];
    for (const f of incoming) {
      if (f.size > 20 * 1024 * 1024) {
        setError(`Tệp "${f.name}" vượt quá giới hạn 20MB.`);
        continue;
      }
      if (merged.length >= 5) {
        setError("Tối đa 5 tệp đính kèm cho mỗi đề bài.");
        break;
      }
      if (!merged.some((x) => x.name === f.name && x.size === f.size)) {
        merged.push(f);
      }
    }
    setPromptFiles(merged);
  }

  function handleRemoveFile(idx: number) {
    setPromptFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  const numericAmount = Number(orderAmount) || 0;
  const estMentorBond = Math.max(50000, Math.floor((numericAmount * 1500) / 10000));
  const hasEnoughWalletBalance =
    numericAmount >= 50000 && walletBalance >= numericAmount;
  const walletShortfall = Math.max(0, numericAmount - walletBalance);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let res: Response;
      if (promptFiles.length > 0) {
        const fd = new FormData();
        fd.append("categoryId", categoryId);
        fd.append("academicLevel", academicLevel);
        fd.append("title", title);
        fd.append("publicSummary", publicSummary);
        fd.append("privateInstructions", privateInstructions);
        fd.append("orderAmount", String(Number(orderAmount)));
        fd.append("deadlineAt", new Date(deadlineAt).toISOString());
        fd.append("autoFundFromWallet", hasEnoughWalletBalance ? "true" : "false");
        for (const f of promptFiles) {
          fd.append("files", f);
        }
        res = await fetch("/api/orders", {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryId,
            academicLevel,
            title,
            publicSummary,
            privateInstructions,
            orderAmount: Number(orderAmount),
            deadlineAt: new Date(deadlineAt).toISOString(),
            autoFundFromWallet: hasEnoughWalletBalance,
          }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể tạo bài đăng.");
        return;
      }
      if (data.fundedFromWallet) {
        window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      }
      router.push(`/client/orders/${data.order.orderCode}/pay`);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PortalPage
      hero={{
        crumbs: [
          { label: "Khu của khách", href: "/client" },
          { label: "Đăng bài mới" },
        ],
        eyebrow: "Bước 1/2 · Nhập yêu cầu",
        title: "Đăng bài nhờ hỗ trợ,",
        accent: "mất 0đ phí đăng.",
        description:
          "Nhập yêu cầu và mức chi phí bạn muốn trả (từ 50.000đ). Hệ thống sử dụng trực tiếp số dư Ví để khóa cọc giữ hộ — nếu ví chưa đủ tiền, bài sẽ lưu ở trạng thái Chờ cọc cho tới khi bạn nạp ví.",
      }}
      className=""
    >
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(340px,0.88fr)]">
    <form
      onSubmit={handleSubmit}
      className="v4-double-bezel-window space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-extrabold tracking-tight text-[#06162D]">
          Thông tin bài cần hỗ trợ
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Sàn giữ tiền hộ 100%
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-slate-700">
            Chuyên ngành học thuật
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2.5 text-sm text-[#06162D] sm:text-xs"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">
            Cấp học
          </label>
          <select
            value={academicLevel}
            onChange={(e) => setAcademicLevel(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2.5 text-sm text-[#06162D] sm:text-xs"
          >
            <option value="UNDERGRAD">Đại học</option>
            <option value="MASTER">Thạc sĩ / Cao học</option>
            <option value="DOCTORAL">Tiến sĩ / Nghiên cứu sinh</option>
            <option value="OTHER">Học thuật khác</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700">
          Tiêu đề bài cần hỗ trợ
        </label>
        <input
          type="text"
          required
          minLength={5}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="VD: Phân tích hồi quy dữ liệu bảng Stata cho 30 ngân hàng thương mại"
          className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700">
          Mô tả công khai trên bảng tin
        </label>
        <textarea
          required
          minLength={10}
          rows={3}
          value={publicSummary}
          onChange={(e) => setPublicSummary(e.target.value)}
          placeholder="Mô tả phạm vi phương pháp, phần mềm sử dụng (SPSS/Stata/R/Python) và kết quả bạn cần..."
          className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
        />
      </div>

      <div className="rounded-xl bg-[#F3F7FE] p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <Lock className="h-3.5 w-3.5 text-[#2447E5]" />
          Yêu cầu chi tiết riêng tư
        </div>
        <textarea
          required
          minLength={10}
          rows={4}
          value={privateInstructions}
          onChange={(e) => setPrivateInstructions(e.target.value)}
          placeholder="Mô tả chi tiết biến nghiên cứu, giả thuyết, chuẩn trích dẫn (APA/IEEE), và các yêu cầu cụ thể..."
          className="mt-2 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none sm:text-xs"
        />
        <div className="mt-3 rounded-xl border border-dashed border-[#BFD0FA] bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#06162D]">
              <Paperclip className="h-3.5 w-3.5 text-[#2447E5]" />
              <span>Đính kèm tệp đề bài / bộ số liệu</span>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1D4ED8]/30 bg-[#F3F7FE] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#E5EEFD]">
              <span>Chọn tệp</span>
              <input
                type="file"
                multiple
                accept=".docx,.pdf,.xlsx,.pptx,.zip,.csv,.txt,.md,.sav,.do,.r,.py,image/*"
                onChange={(e) => {
                  handleSelectFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Hỗ trợ .docx, .pdf, .xlsx, .zip, bộ dữ liệu hoặc ảnh đề bài (tối đa 5 tệp, 20MB/tệp).
          </p>
          {promptFiles.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {promptFiles.map((f, idx) => (
                <span
                  key={`${f.name}-${f.size}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF2FC] px-2.5 py-1 text-[11px] font-semibold text-[#06162D]"
                >
                  <span className="max-w-[180px] truncate">{f.name}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {Math.max(1, Math.round(f.size / 1024))} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(idx)}
                    aria-label={`Bỏ tệp ${f.name}`}
                    className="cursor-pointer text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Không ghi SĐT, Email, Zalo hoặc link cá nhân vào đề bài. Khi trao đổi, file Word / PDF gửi lên sẽ được tự động xóa tên thật ẩn bên trong.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-slate-700">
            Số tiền bạn muốn trả trọn gói (VNĐ)
          </label>
          <input
            type="number"
            required
            min={50000}
            step={10000}
            value={orderAmount}
            onChange={(e) => setOrderAmount(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 font-mono text-sm font-bold text-[#06162D]"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[500000, 850000, 1200000, 2500000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setOrderAmount(String(preset))}
                className="cursor-pointer rounded-full border border-[#DCE5FA] bg-[#F3F7FE] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#2447E5] hover:text-[#2447E5]"
              >
                {formatVndClient(preset)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">
            Thời hạn bạn cần nhận bài
          </label>
          <input
            type="datetime-local"
            required
            value={deadlineAt}
            onChange={(e) => setDeadlineAt(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 text-sm text-[#06162D] sm:text-xs"
          />
          <div className="mt-2 text-[11px] text-slate-500">
            Người làm bài sẽ phải báo tiến độ giữa giờ để bảo đảm đúng hẹn.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
        <span>
          Người nhận bài của bạn sẽ phải tự đặt cọc trước tối thiểu{" "}
          <strong className="font-mono tabular-nums">
            {formatVndClient(estMentorBond)}
          </strong>{" "}
          tiền cọc cam kết đúng hẹn. Nếu trễ hẹn hoặc làm ẩu, bạn được đền bù ngay.
        </span>
      </div>

      <div className="rounded-xl border border-[#DCE5FA] bg-[#F6F9FF] px-4 py-3 text-xs leading-relaxed text-slate-600 space-y-1.5">
        <div className="font-bold text-[#06162D]">
          Lưu ý nhanh trước khi gửi đơn:
        </div>
        <ul className="list-disc space-y-1 pl-4">
          <li>
            Sàn đối chiếu bài làm theo đúng{" "}
            <strong className="text-[#06162D]">
              đề bài &amp; tệp bạn gửi lúc tạo đơn
            </strong>
            .
          </li>
          <li>
            Nếu có tranh chấp,{" "}
            <strong className="text-[#06162D]">
              Sàn sẽ phân xử công bằng
            </strong>{" "}
            dựa trên trao đổi và tệp trong phòng làm việc.
          </li>
          <li>
            Sau khi bạn{" "}
            <strong className="text-[#06162D]">
              bấm đồng ý mở khóa file gốc
            </strong>{" "}
            (hoặc quá <strong className="text-[#06162D]">72 giờ</strong> không
            phản hồi kể từ khi nhận bản xem trước), đơn sẽ tự hoàn tất và không
            hoàn tiền.
          </li>
        </ul>
        <p className="pt-0.5 text-[11.5px] text-slate-500">
          Bằng việc bấm tiếp tục, bạn đồng ý với{" "}
          <Link
            href="/policies?tab=dispute#dispute-matrix"
            target="_blank"
            className="font-bold text-[#1D4ED8] hover:underline"
          >
            Điều khoản &amp; Quy chế xử lý tranh chấp
          </Link>
          .
        </p>
      </div>

      {/* Live Wallet Balance vs Deposit Status Banner */}
      {hasEnoughWalletBalance ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs text-emerald-950 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-900">
              <Wallet className="h-4 w-4 text-emerald-700" />
              Ví đủ số dư — Khóa cọc ngay khi đăng bài
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
              Số dư ví: {formatVndClient(walletBalance)}
            </span>
          </div>
          <p className="leading-relaxed text-emerald-900">
            Ví của bạn đủ 100% tiền cọc đăng bài (
            <strong className="font-mono tabular-nums">
              {formatVndClient(numericAmount)}
            </strong>
            ). Bấm nút bên dưới để hệ thống khóa cọc ngay và gửi bài cho Sàn duyệt đăng.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
              <Clock className="h-4 w-4 text-amber-700" />
              Số dư ví không đủ — Bài sẽ lưu ở trạng thái Chờ cọc
            </span>
            <span className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
              Ví: {formatVndClient(walletBalance)} · Thiếu{" "}
              {formatVndClient(walletShortfall)}
            </span>
          </div>
          <p className="leading-relaxed text-amber-900">
            <strong>Số dư ví hiện tại không đủ, vui lòng nạp thêm vào ví</strong> để cọc tiền đăng bài (
            <strong className="font-mono tabular-nums">
              {formatVndClient(numericAmount)}
            </strong>
            ). AssignMart chỉ dùng tiền từ <strong>Ví cá nhân</strong> — bạn vẫn có thể bấm đăng bài ngay để lưu ở trạng thái{" "}
            <strong>Chờ cọc</strong> (chưa hiển thị cho CTV), sau khi nạp ví xong chỉ cần bấm khóa cọc 1 chạm.
          </p>
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => openSettingsModal("topup")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-950 transition-colors hover:bg-amber-100"
            >
              <QrCode className="h-3.5 w-3.5 text-amber-700" />
              Nạp tiền vào ví ngay
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-white transition-transform duration-150 hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px ${
            hasEnoughWalletBalance
              ? "bg-emerald-600 border border-emerald-600 shadow-[0_3px_0_#047857] hover:bg-emerald-700"
              : "bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] hover:bg-[#1D3ED4]"
          }`}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading
            ? hasEnoughWalletBalance
              ? "Đang đăng bài & khóa cọc..."
              : "Đang tạo đơn Chờ cọc..."
            : hasEnoughWalletBalance
              ? "Đăng bài & Khóa cọc ngay từ ví"
              : "Đăng bài (Lưu ở trạng thái Chờ cọc)"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>

    {/* Live two-stub voucher preview */}
    <aside className="lg:sticky lg:top-24" aria-label="Phiếu giữ tiền xem trước">
      <div className="escrow-voucher">
        <div className="voucher-crest">
          <div className="vc-left">
            <Lock className="h-3.5 w-3.5 text-[#12489B]" />
            <span>Phiếu giữ tiền 2 cuống</span>
          </div>
          <span className="vc-serial">Bản xem trước</span>
        </div>

        <div className="voucher-top">
          <div className="amt-row">
            <span className="amt-caption">Tiền bạn gửi sàn giữ hộ</span>
            <span className="amt-big">{formatVndClient(numericAmount)}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Hoàn 100% vào ví nếu bạn hủy khi chưa ai nhận làm.
          </p>
        </div>

        <div className="perforation" aria-hidden="true">
          <div className="perf-line" />
          <span className="perf-clasp">Ghép khóa 2 chiều</span>
        </div>

        <div className="voucher-stubs">
          <div className="stubs-two">
            <div className="stub-col">
              <small>Cuống của bạn (100%)</small>
              <strong>{formatVndClient(numericAmount)}</strong>
              <span className="sub-hint">Phí đăng bài: 0đ</span>
            </div>
            <div className="stub-col">
              <small>Cuống người làm (15%)</small>
              <strong>{formatVndClient(estMentorBond)}</strong>
              <span className="sub-hint">Cọc cam kết đúng hẹn</span>
            </div>
          </div>
          <div className="voucher-foot">
            <div className="vf-outcome">
              <span>Nếu trễ hẹn, bạn được hoàn</span>
              <strong>{formatVndClient(numericAmount + estMentorBond)}</strong>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 px-1 text-xs leading-relaxed text-slate-500">
        Con số trên cập nhật theo mức tiền bạn nhập. Mức cọc thực tế của người làm có thể khác một chút tùy mức uy tín.
      </p>
    </aside>
    </div>
    </PortalPage>
  );
}
