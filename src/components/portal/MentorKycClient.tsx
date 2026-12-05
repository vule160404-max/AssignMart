"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileBadge2, CheckCircle2, Clock, Upload, Loader2, Shield } from "lucide-react";
import { formatDateTimeVi } from "./formatters";
import { IconCushion, PortalPage } from "./PortalHero";

interface KycDocRow {
  id: string;
  docType: string;
  note: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  DEGREE: "Bằng tốt nghiệp",
  TRANSCRIPT: "Bảng điểm / Xác nhận nghiên cứu",
  SAMPLE_WORK: "Bài mẫu đã thực hiện",
  ID_CARD: "Giấy tờ tùy thân (mã hóa bảo mật)",
};

export function MentorKycClient({
  publicCode,
  initialStatus,
  initialDegree,
  initialSpecialties,
  initialBio,
  initialDocs,
}: {
  publicCode: string;
  initialStatus: string;
  initialDegree: string;
  initialSpecialties: string[];
  initialBio: string;
  initialDocs: KycDocRow[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [degreeLevel, setDegreeLevel] = useState(initialDegree || "Thạc sĩ");
  const [specialties, setSpecialties] = useState(
    initialSpecialties.join(", ") || "Kinh tế lượng, Stata, SPSS"
  );
  const [bio, setBio] = useState(initialBio);
  const [docType, setDocType] = useState("DEGREE");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("degreeLevel", degreeLevel);
      fd.append("specialties", specialties);
      fd.append("bio", bio);
      fd.append("docType", docType);
      fd.append("note", note);
      if (file) fd.append("file", file);

      const res = await fetch("/api/mentor/kyc", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể gửi hồ sơ bằng cấp.",
        });
        return;
      }
      setStatus(data.verificationStatus);
      setNote("");
      setFile(null);
      setFeedback({
        type: "ok",
        text: "Đã gửi hồ sơ bằng cấp tới Quản trị viên kiểm tra! Sau khi được duyệt, bạn có thể nhận làm bài ngay.",
      });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const statusText =
    status === "VERIFIED"
      ? "Đã duyệt bằng cấp"
      : status === "REJECTED"
        ? "Chưa đạt — vui lòng bổ sung"
        : "Đang chờ duyệt";

  return (
    <PortalPage
      className="mx-auto max-w-4xl space-y-6"
      hero={{
        crumbs: [
          { label: "Khu người nhận bài", href: "/mentor" },
          { label: "Hồ sơ bằng cấp" },
        ],
        eyebrow: `#${publicCode} · ${statusText}`,
        title: "Nộp bằng cấp để",
        accent: "bắt đầu nhận bài.",
        description:
          "Ảnh bằng cấp và bảng điểm chỉ Quản trị viên kiểm tra kín, tuyệt đối không công khai cho khách hay trên sảnh.",
        actions: (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold ${
              status === "VERIFIED"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : status === "REJECTED"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {status === "VERIFIED" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
            <span>{statusText}</span>
          </div>
        ),
      }}
    >

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="v4-double-bezel-window space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
          <IconCushion tone="sapphire" size="xs">
            <FileBadge2 className="h-3.5 w-3.5" />
          </IconCushion>
          <span>Thông tin học vấn &amp; Chứng từ đính kèm</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Bằng cấp cao nhất
            </label>
            <select
              value={degreeLevel}
              onChange={(e) => setDegreeLevel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm sm:text-xs"
            >
              <option value="Cử nhân">Cử nhân</option>
              <option value="Thạc sĩ">Thạc sĩ</option>
              <option value="Tiến sĩ">Tiến sĩ</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Loại giấy tờ tải lên
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm sm:text-xs"
            >
              <option value="DEGREE">Bằng tốt nghiệp Đại học / Sau Đại học</option>
              <option value="TRANSCRIPT">Bảng điểm / Xác nhận nghiên cứu</option>
              <option value="SAMPLE_WORK">Bài mẫu nghiên cứu đã làm</option>
              <option value="ID_CARD">Giấy tờ tùy thân (chống tạo nick ảo)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">
            Chuyên ngành &amp; Công cụ thành thạo (cách nhau bởi dấu phẩy)
          </label>
          <input
            type="text"
            required
            value={specialties}
            onChange={(e) => setSpecialties(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2 text-sm sm:text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700">
            Giới thiệu kinh nghiệm (giấu tên — không ghi tên thật hay SĐT)
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="VD: 6 năm kinh nghiệm xử lý số liệu Stata/EViews và hướng dẫn đề cương Thạc sĩ Tài chính..."
            className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] p-3 text-sm sm:text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Ghi chú gửi Quản trị viên
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Đã đính kèm ảnh chụp bằng Thạc sĩ Kinh tế..."
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] px-3.5 py-2 text-sm sm:text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Chọn ảnh / file bằng cấp (tùy chọn khi dùng thử)
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] p-2 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-5 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {submitting ? "Đang gửi hồ sơ..." : "Gửi hồ sơ duyệt bằng cấp"}
        </button>
      </form>

      {/* Submitted Docs */}
      <div className="board-frame">
        <div className="board-toolbar text-sm font-bold text-[#06162D]">
          Giấy tờ đã nộp ({initialDocs.length})
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {initialDocs.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              Chưa có giấy tờ nào được nộp.
            </div>
          ) : (
            initialDocs.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5">
                <div>
                  <div className="font-bold text-[#06162D]">
                    {DOC_TYPE_LABELS[d.docType] ?? d.docType} • {d.note}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Nộp lúc {formatDateTimeVi(d.createdAt)}
                    {d.reviewNote ? ` • Phản hồi: ${d.reviewNote}` : ""}
                  </div>
                </div>
                <span className="rounded-full bg-[#F3F7FE] px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {d.status === "APPROVED"
                    ? "Đã duyệt"
                    : d.status === "REJECTED"
                      ? "Từ chối"
                      : "Chờ duyệt"}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </PortalPage>
  );
}
