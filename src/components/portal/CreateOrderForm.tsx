"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AmIcon } from "@/components/icons/AmIcon";
import { BRAND_CONFIG } from "@/config/brand";
import { formatVndClient } from "./formatters";
import { PortalPage } from "./PortalHero";

const ORDER_DRAFT_STORAGE_KEY = "assignmart_create_order_draft_v1";

function toLocalDatetimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
}

export function CreateOrderForm({
  categories,
  initialAmount,
}: {
  categories: CategoryOption[];
  initialAmount?: number | null;
}) {
  const router = useRouter();
  const defaultDeadline = toLocalDatetimeInput(
    new Date(Date.now() + 4 * 24 * 60 * 60 * 1000)
  );
  const minDeadline = toLocalDatetimeInput(
    new Date(Date.now() + 30 * 60 * 1000)
  );

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [academicLevel, setAcademicLevel] = useState("MASTER");
  const [title, setTitle] = useState("");
  const [publicSummary, setPublicSummary] = useState("");
  const [privateInstructions, setPrivateInstructions] = useState("");
  const [orderAmount, setOrderAmount] = useState(String(initialAmount ?? 850000));
  const [deadlineAt, setDeadlineAt] = useState(defaultDeadline);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(ORDER_DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed.categoryId && categories.some((c) => c.id === parsed.categoryId)) {
          setCategoryId(parsed.categoryId);
        }
        if (parsed.academicLevel) setAcademicLevel(parsed.academicLevel);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.publicSummary) setPublicSummary(parsed.publicSummary);
        if (parsed.privateInstructions) setPrivateInstructions(parsed.privateInstructions);
        if (!initialAmount && parsed.orderAmount) setOrderAmount(parsed.orderAmount);
        if (parsed.deadlineAt && parsed.deadlineAt > minDeadline) {
          setDeadlineAt(parsed.deadlineAt);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setDraftHydrated(true);
    }
  }, [categories, initialAmount, minDeadline]);

  useEffect(() => {
    if (!draftHydrated) return;
    try {
      sessionStorage.setItem(
        ORDER_DRAFT_STORAGE_KEY,
        JSON.stringify({
          categoryId,
          academicLevel,
          title,
          publicSummary,
          privateInstructions,
          orderAmount,
          deadlineAt,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [
    draftHydrated,
    categoryId,
    academicLevel,
    title,
    publicSummary,
    privateInstructions,
    orderAmount,
    deadlineAt,
  ]);

  const numericAmount = Number(orderAmount) || 0;
  const estMentorBond = Math.max(50000, Math.floor((numericAmount * 1500) / 10000));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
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
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Không thể tạo bài đăng.");
        return;
      }
      try {
        sessionStorage.removeItem(ORDER_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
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
          "Nhập yêu cầu và mức chi phí bạn muốn trả. Ở bước 2, bạn gửi tiền để sàn giữ hộ - chỉ trả cho người làm khi bạn đã ưng bài.",
      }}
      className=""
    >
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(340px,0.88fr)]">
    <form
      onSubmit={handleSubmit}
      className="am-portal-bezel space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-extrabold tracking-tight text-[#0B1528]">
          Thông tin bài cần hỗ trợ
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <AmIcon name="shield-check" cushion="none" size={14} /> Sàn giữ tiền hộ 100%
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
            className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 bg-white px-3 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-xs"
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
            className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 bg-white px-3 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-xs"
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
          Tiêu đề bài cần hỗ trợ (hiển thị công khai)
        </label>
        <input
          type="text"
          required
          minLength={5}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="VD: Phân tích hồi quy dữ liệu bảng Stata cho 30 ngân hàng thương mại"
          className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 px-3.5 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700">
          Mô tả ngắn gọn (hiển thị công khai · không ghi tên, trường, SĐT hay Zalo)
        </label>
        <textarea
          required
          minLength={10}
          rows={3}
          value={publicSummary}
          onChange={(e) => setPublicSummary(e.target.value)}
          placeholder="Mô tả phạm vi phương pháp, phần mềm sử dụng (SPSS/Stata/R/Python) và kết quả bạn cần..."
          className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 px-3.5 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-xs"
        />
      </div>

      <div className="rounded-xl bg-[#F3F7FE] p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <AmIcon name="dual-lock" cushion="none" size={14} className="text-[#12489B]" />
          Yêu cầu chi tiết &amp; tài liệu (chỉ người nhận bài đã duyệt bằng mới xem được)
        </div>
        <textarea
          required
          minLength={10}
          rows={4}
          value={privateInstructions}
          onChange={(e) => setPrivateInstructions(e.target.value)}
          placeholder="Mô tả chi tiết biến nghiên cứu, giả thuyết, chuẩn trích dẫn (APA/IEEE), và các yêu cầu cụ thể..."
          className="mt-2 w-full rounded-xl border border-[#0B1528]/14 bg-white px-3.5 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-xs"
        />
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800">
          <AmIcon name="alert-triangle" cushion="none" size={14} className="shrink-0" />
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
            min={BRAND_CONFIG.minOrderAmountVnd}
            max={500000000}
            step={10000}
            value={orderAmount}
            onChange={(e) => setOrderAmount(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 px-3.5 py-2.5 font-mono text-base font-bold text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-sm"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[500000, 850000, 1200000, 2500000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setOrderAmount(String(preset))}
                className="cursor-pointer rounded-full border border-[#0B1528]/14 bg-[#F3F7FE] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0B2559] hover:border-[#12489B] hover:text-[#12489B]"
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
            min={minDeadline}
            value={deadlineAt}
            onChange={(e) => setDeadlineAt(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#0B1528]/14 px-3.5 py-2.5 text-base text-[#0B1528] focus:border-[#12489B] focus:outline-none sm:text-xs"
          />
          <div className="mt-2 text-[11px] text-slate-500">
            Tính theo giờ Việt Nam (GMT+7). Người làm bài sẽ phải báo tiến độ giữa giờ để bảo đảm đúng hẹn.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950">
        <AmIcon name="shield-check" cushion="none" size={16} className="shrink-0 text-emerald-700" />
        <span>
          Người nhận bài của bạn sẽ phải tự đặt cọc trước tối thiểu{" "}
          <strong className="font-mono tabular-nums">
            {formatVndClient(estMentorBond)}
          </strong>{" "}
          tiền cọc cam kết đúng hẹn. Nếu trễ hẹn hoặc làm ẩu, bạn được đền bù ngay.
        </span>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="am-btn-navy"
        >
          {loading && <AmIcon name="spinner" cushion="none" size={16} className="animate-spin" />}
          <span>{loading ? "Đang tạo mã thanh toán..." : "Tiếp tục: Gửi tiền nhờ sàn giữ hộ"}</span>
          <AmIcon name="arrow-right" cushion="none" size={16} />
        </button>
      </div>
    </form>

    {/* Live two-stub voucher preview */}
    <aside className="lg:sticky lg:top-24" aria-label="Phiếu giữ tiền xem trước">
      <div className="escrow-voucher">
        <div className="voucher-crest">
          <div className="vc-left">
            <AmIcon name="dual-lock" cushion="none" size={14} className="text-[#12489B]" />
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
