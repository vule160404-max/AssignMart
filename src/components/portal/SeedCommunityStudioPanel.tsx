"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Dices,
  Loader2,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { ACADEMIC_LEVEL_LABELS, formatDateTimeVi, formatVndClient } from "./formatters";

interface SeedOrderItem {
  id: string;
  orderCode: string;
  title: string;
  publicSummary: string;
  categoryName: string;
  academicLevel: string;
  orderAmount: number;
  status: string;
  publicCode: string;
  username: string | null;
  clientTierLevel: 1 | 2 | 3;
  claimedByRealMentor?: boolean;
  claimedMentorAlias?: string | null;
  mentorBondAmount?: number;
  mentorBondLocked?: boolean;
  createdAt: string;
}

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
}

export function SeedCommunityStudioPanel() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [seedOrders, setSeedOrders] = useState<SeedOrderItem[]>([]);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Custom creator state
  const [username, setUsername] = useState("");
  const [publicCode, setPublicCode] = useState("");
  const [clientTierLevel, setClientTierLevel] = useState<1 | 2 | 3>(1);
  const [categorySlug, setCategorySlug] = useState("kinh-te-quan-tri");
  const [academicLevel, setAcademicLevel] = useState("UNDERGRAD");
  const [orderAmount, setOrderAmount] = useState("450000");
  const [status, setStatus] = useState<
    | "FUNDED_PENDING_APPROVAL"
    | "PUBLISHED_OPEN"
    | "IN_PROGRESS"
    | "DELIVERED_AWAITING_CLIENT"
    | "SETTLED"
  >("PUBLISHED_OPEN");
  const [title, setTitle] = useState("");
  const [publicSummary, setPublicSummary] = useState("");

  const loadStudio = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seed-orders", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
        setCategorySlug((prev) => prev || data.categories[0].slug);
      }
      if (Array.isArray(data.seedOrders)) {
        setSeedOrders(data.seedOrders);
      }
      if (data.suggestedUsername) setUsername(data.suggestedUsername);
      if (data.suggestedPublicCode) setPublicCode(data.suggestedPublicCode);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudio();
  }, [loadStudio]);

  async function handleRandomizeIdentity() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/seed-orders?suggest=1", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.suggestedUsername) setUsername(data.suggestedUsername);
      if (data.suggestedPublicCode) setPublicCode(data.suggestedPublicCode);
    } finally {
      setBusy(false);
    }
  }

  async function handleBatchGenerate(count: number) {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/seed-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "batch", count }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể tạo loạt bài đăng tự động.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Đã khởi tạo thành công ${data.createdCount} tài khoản khách hàng (khóa chống trùng #K-xxxx & @username trong CSDL) và đăng bài tự nhiên lên Sảnh đơn!`,
      });
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCustom(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/seed-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "custom",
          username,
          publicCode,
          clientTierLevel,
          categorySlug,
          academicLevel,
          orderAmount: Number(orderAmount),
          status,
          title,
          publicSummary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể tạo bài đăng cộng đồng.",
        });
        return;
      }
      setTitle("");
      setPublicSummary("");
      setFeedback({
        type: "ok",
        text: `Đã tạo tài khoản @${data.created?.username} (#${data.created?.publicCode} · Khách hàng cấp ${data.created?.clientTierLevel}) và đăng đơn #${data.created?.orderCode} lên Sảnh đơn!`,
      });
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  async function handleReleaseClaim(orderCode: string) {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/seed-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "release_claim", orderCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể hủy nhận đơn ảo.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Đã hủy nhận đơn ảo #${orderCode} và hoàn 100% cọc cam kết về ví CTV.`,
      });
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSeed(orderCode: string) {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/seed-orders?orderCode=${encodeURIComponent(orderCode)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể xóa bài đăng.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Đã gỡ đơn #${orderCode} khỏi Sảnh đơn (mã khách hàng & username vẫn được giữ khóa chống trùng).`,
      });
      await loadStudio();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Quick Batch Natural Generator */}
      <div className="rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
              <Sparkles className="h-4 w-4" />
              <span>Studio Tạo Tài khoản &amp; Bài đăng Cộng đồng Tự nhiên</span>
            </div>
            <h2 className="mt-1 text-base font-extrabold text-[#06162D]">
              Làm ấm Sảnh đơn (Không ảnh hưởng Sổ cái tiền thật &amp; Không trùng ID)
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">
              Mỗi bài tạo ra sẽ tự sinh 1 hàng <code>User</code> thật trong cơ sở
              dữ liệu với <strong>Mã khách hàng (#K-xxxx)</strong> và{" "}
              <strong>@username</strong> riêng biệt để khóa vĩnh viễn không cho
              người dùng thật đăng ký trùng về sau. Các đơn ảo ở trạng thái mở sẽ
              hiển thị trên <strong>Sảnh nhận bài</strong> để Cộng tác viên nhận
              như đơn bình thường — trên Bảng điều khiển Admin luôn gắn nhãn{" "}
              <strong>ĐƠN ẢO</strong> để Admin dễ nhận biết, không tự giải ngân
              tiền thật và có thể bấm hoàn 100% cọc CTV bất kỳ lúc nào.
            </p>
          </div>

          <button
            type="button"
            disabled={loading || busy}
            onClick={() => loadStudio()}
            className="v4-btn-outline v4-btn-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới ({seedOrders.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E3ECFA] bg-[#F5F8FF] p-3.5">
          <span className="text-xs font-bold text-[#06162D]">
            Tạo tự động bằng bộ mẫu giọng người thật:
          </span>
          {[1, 3, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={busy}
              onClick={() => handleBatchGenerate(n)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2447E5] px-3.5 py-2 text-xs font-bold text-white shadow-[0_2px_0_#1532B5] hover:bg-[#1D3ED4] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>+ Tạo {n} bài tự nhiên</span>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Clone & Post Editor */}
      <form
        onSubmit={handleCreateCustom}
        className="rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#06162D]">
            <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
            <span>Tự soạn bài đăng với Tài khoản Clone tùy chỉnh</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleRandomizeIdentity}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCE5FA] bg-[#F5F8FF] px-3 py-1.5 text-xs font-bold text-[#1D4ED8] hover:bg-[#EAF1FF]"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>Random #K-xxxx &amp; @username mới</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Username khách (a-z, 0-9, lưu khóa cứng)
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))
              }
              placeholder="VD: linhng2k4"
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-xs font-bold text-[#06162D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Mã Khách hàng (#K-xxxx, lưu khóa cứng)
            </label>
            <input
              type="text"
              required
              value={publicCode}
              onChange={(e) => setPublicCode(e.target.value.toUpperCase())}
              placeholder="VD: K-4821"
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-xs font-bold text-[#06162D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Hạng Khách hàng hiển thị
            </label>
            <select
              value={clientTierLevel}
              onChange={(e) =>
                setClientTierLevel(
                  Number(e.target.value) === 2
                    ? 2
                    : Number(e.target.value) === 3
                      ? 3
                      : 1
                )
              }
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs font-bold text-[#06162D]"
            >
              <option value={1}>Khách hàng cấp 1</option>
              <option value={2}>Khách hàng cấp 2</option>
              <option value={3}>Khách hàng cấp 3 (VIP)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#06162D]">
              Nhóm môn học
            </label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Ngân sách (VNĐ)
            </label>
            <input
              type="number"
              min={200000}
              step={10000}
              required
              value={orderAmount}
              onChange={(e) => setOrderAmount(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 font-mono text-xs font-bold text-[#06162D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Trạng thái trên Sảnh đơn
            </label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as typeof status)
              }
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs font-semibold text-[#06162D]"
            >
              <option value="PUBLISHED_OPEN">Đang tìm cố vấn — Mở cho CTV nhận</option>
              <option value="FUNDED_PENDING_APPROVAL">Chờ Admin duyệt (Đơn ảo)</option>
              <option value="IN_PROGRESS">Đang hướng dẫn</option>
              <option value="DELIVERED_AWAITING_CLIENT">Chờ khách kiểm tra</option>
              <option value="SETTLED">Đã hoàn tất nghiệm thu</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <label className="block text-xs font-bold text-[#06162D]">
              Tiêu đề bài đăng (nên viết tự nhiên như sinh viên/học viên thật)
            </label>
            <input
              type="text"
              required
              minLength={10}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Cần b rành spss hướng dẫn chạy lại EFA + hồi quy bài 220 mẫu môn nckh..."
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-xs text-[#06162D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#06162D]">
              Bậc học
            </label>
            <select
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
            >
              {Object.entries(ACADEMIC_LEVEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#06162D]">
            Mô tả công khai trên Sảnh đơn (có thể xen viết tắt nhẹ nhàng m, b, gv, vs, đc...)
          </label>
          <textarea
            rows={3}
            required
            minLength={20}
            value={publicSummary}
            onChange={(e) => setPublicSummary(e.target.value)}
            placeholder="VD: mình gom đủ phiếu khảo sát rồi mà chạy cronbach alpha vs EFA bị gộp biến, cần người hướng dẫn xử lý lại bộ data + giải thích cách đọc bảng để t5 nhóm báo cáo gv ạ..."
            className="mt-1 w-full rounded-xl border border-[#DCE5FA] p-3 text-xs text-[#06162D]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="v4-btn-solid v4-btn-sm disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlusCircle className="h-3.5 w-3.5" />
            )}
            <span>Tạo Tài khoản &amp; Đăng lên Sảnh đơn</span>
          </button>
        </div>
      </form>

      {/* Existing Seeded Posts Table */}
      <div className="board-frame">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-sm font-extrabold text-[#06162D]">
            Danh sách bài đăng Cộng đồng đang hiển thị trên Sảnh đơn ({seedOrders.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Đang tải danh sách bài đăng Seed...
          </div>
        ) : seedOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Chưa có bài đăng Seed nào. Bấm &ldquo;+ Tạo 5 bài tự nhiên&rdquo; ở trên để khởi tạo ngay.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {seedOrders.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 px-6 py-4 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#1D4ED8]">
                      #{item.orderCode}
                    </span>
                    <span className="rounded-full border border-fuchsia-300 bg-fuchsia-100 px-2 py-0.5 text-[10px] font-extrabold text-fuchsia-800">
                      ĐƠN ẢO
                    </span>
                    <span className="rounded-full bg-[#EEF2FC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#06162D]">
                      {item.username ? `@${item.username}` : ""} · #{item.publicCode}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
                      Khách hàng cấp {item.clientTierLevel}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                      {item.status}
                    </span>
                    {item.claimedByRealMentor && item.claimedMentorAlias && (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
                        CTV thật đã nhận: {item.claimedMentorAlias}
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-[#06162D]">{item.title}</div>
                  <p className="line-clamp-2 text-[11.5px] text-slate-600">
                    {item.publicSummary}
                  </p>
                  <div className="text-[11px] text-slate-400">
                    {item.categoryName} · Đăng lúc {formatDateTimeVi(item.createdAt)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-[#06162D]">
                    {formatVndClient(item.orderAmount)}
                  </span>
                  {item.claimedByRealMentor && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReleaseClaim(item.orderCode)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-fuchsia-300 bg-fuchsia-100 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-900 hover:bg-fuchsia-200 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Hủy nhận &amp; Hoàn 100% cọc</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteSeed(item.orderCode)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Gỡ bài</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
