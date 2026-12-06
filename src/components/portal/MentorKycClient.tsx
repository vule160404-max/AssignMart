"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileBadge2,
  Clock,
  Upload,
  Loader2,
  Shield,
  ShieldCheck,
  Camera,
  CreditCard,
  GraduationCap,
  AlertTriangle,
  ArrowRight,
  Lock,
} from "lucide-react";
import { formatDateTimeVi } from "./formatters";
import { IconCushion, PortalPage } from "./PortalHero";
import { BlueVerifiedTick, VerifiedCtvPill } from "./VerifiedCtvBadge";

interface KycDocRow {
  id: string;
  docType: string;
  note: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  KYC_DOSSIER: "Phiếu thông tin định danh & học vấn",
  ID_CARD_FRONT: "CCCD gắn chip — Mặt trước",
  ID_CARD_BACK: "CCCD gắn chip — Mặt sau",
  SELFIE_HOLDING_ID: "Ảnh chân dung cầm CCCD + mã viết tay",
  DEGREE: "Bằng tốt nghiệp / Thẻ sinh viên",
  TRANSCRIPT: "Bảng điểm / Chứng chỉ chuyên môn",
  SAMPLE_WORK: "Bài mẫu phân tích / Mã nguồn",
  ID_CARD: "Giấy tờ tùy thân",
};

function formatTodayVn(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function summarizeDocNote(doc: KycDocRow): string {
  if (doc.docType === "KYC_DOSSIER") {
    try {
      const p = JSON.parse(doc.note) as Record<string, string | undefined>;
      const parts = [
        p.fullName ? `Họ tên: ${p.fullName}` : null,
        p.maskedIdNumber ? `CCCD: ${p.maskedIdNumber}` : null,
        p.university ? `Trường: ${p.university}` : null,
        p.degreeSerialNo ? `Số hiệu bằng: ${p.degreeSerialNo}` : null,
      ].filter(Boolean);
      return parts.join(" · ") || "Đã gửi phiếu định danh chống giả mạo";
    } catch {
      return "Đã gửi phiếu định danh";
    }
  }
  return doc.note;
}

export function MentorKycClient({
  publicCode,
  username,
  initialStatus,
  initialDegree,
  initialSpecialties,
  initialBio,
  initialDocs,
}: {
  publicCode: string;
  username: string;
  initialStatus: string;
  initialDegree: string;
  initialSpecialties: string[];
  initialBio: string;
  initialDocs: KycDocRow[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);

  // Identity & Anti-forgery fields
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [university, setUniversity] = useState("");
  const [degreeLevel, setDegreeLevel] = useState(initialDegree || "Cử nhân");
  const [degreeSerialNo, setDegreeSerialNo] = useState("");
  const [eduEmail, setEduEmail] = useState("");
  const [specialties, setSpecialties] = useState(
    initialSpecialties.join(", ") || ""
  );
  const [bio, setBio] = useState(initialBio);
  const [note, setNote] = useState("");
  const [consentDecree13, setConsentDecree13] = useState(false);

  // Multi-layer uploaded files
  const [idCardFront, setIdCardFront] = useState<File | null>(null);
  const [selfieWithId, setSelfieWithId] = useState<File | null>(null);
  const [degreeFile, setDegreeFile] = useState<File | null>(null);
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [sampleWorkFile, setSampleWorkFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const livenessCode = useMemo(
    () => `AM-VERIFY · @${username.replace(/^@/, "")} · ${formatTodayVn()}`,
    [username]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!fullName.trim()) {
      setFeedback({
        type: "err",
        text: "Vui lòng nhập đầy đủ Họ và tên thật (khớp CCCD và tài khoản ngân hàng rút tiền).",
      });
      return;
    }
    const cleanId = idNumber.replace(/\D/g, "");
    if (!/^\d{12}$/.test(cleanId)) {
      setFeedback({
        type: "err",
        text: "Số CCCD gắn chip phải gồm đúng 12 chữ số.",
      });
      return;
    }
    if (!idCardFront || !selfieWithId || !degreeFile) {
      setFeedback({
        type: "err",
        text: "Vui lòng tải đủ 3 ảnh bắt buộc: CCCD mặt trước, Ảnh chân dung cầm CCCD + giấy viết tay, và Ảnh bằng cấp / thẻ sinh viên.",
      });
      return;
    }
    if (!consentDecree13) {
      setFeedback({
        type: "err",
        text: "Vui lòng tích xác nhận cam kết chính chủ và đồng ý xử lý dữ liệu xác minh theo Nghị định 13/2023/NĐ-CP.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName.trim());
      fd.append("idNumber", cleanId);
      fd.append("university", university.trim());
      fd.append("degreeLevel", degreeLevel);
      fd.append("degreeSerialNo", degreeSerialNo.trim());
      fd.append("eduEmail", eduEmail.trim());
      fd.append("livenessCode", livenessCode);
      fd.append("specialties", specialties.trim());
      fd.append("bio", bio.trim());
      fd.append("note", note.trim());
      fd.append("consentDecree13", "true");

      fd.append("idCardFront", idCardFront);
      fd.append("selfieWithId", selfieWithId);
      fd.append("degreeFile", degreeFile);
      if (transcriptFile) fd.append("transcriptFile", transcriptFile);
      if (sampleWorkFile) fd.append("sampleWorkFile", sampleWorkFile);

      const res = await fetch("/api/mentor/kyc", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Không thể gửi hồ sơ đăng ký Cộng tác viên.",
        });
        return;
      }

      setStatus(data.verificationStatus);
      setIdCardFront(null);
      setSelfieWithId(null);
      setDegreeFile(null);
      setTranscriptFile(null);
      setSampleWorkFile(null);
      setNote("");
      setFeedback({
        type: "ok",
        text: `Đã tiếp nhận trọn bộ hồ sơ xác minh (${data.uploadedCount || 3} tệp minh chứng)! Quản trị viên sẽ đối chiếu và duyệt trong 2–24 giờ; khi được duyệt, tab Sảnh nhận bài sẽ tự động mở trên tài khoản của bạn.`,
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const showRegistrationForm = status !== "VERIFIED" && status !== "PENDING";

  const statusText =
    status === "VERIFIED"
      ? "CTV đã xác thực"
      : status === "REJECTED"
        ? "Chưa đạt — vui lòng bổ sung"
        : status === "PENDING"
          ? "Đang chờ duyệt"
          : "Chưa đăng ký Cộng tác viên";

  return (
    <PortalPage
      className="mx-auto max-w-4xl space-y-6"
      hero={{
        crumbs: [
          { label: "Đơn của tôi", href: "/client" },
          {
            label:
              status === "VERIFIED"
                ? "CTV đã xác thực"
                : status === "PENDING"
                  ? "Đang chờ duyệt CTV"
                  : "Đăng ký Cộng tác viên",
          },
        ],
        eyebrow: `#${publicCode} · @${username.replace(/^@/, "")} · ${statusText}`,
        title:
          status === "VERIFIED"
            ? "Hồ sơ Cộng tác viên"
            : status === "PENDING"
              ? "Hồ sơ Cộng tác viên"
              : "Đăng ký xét duyệt",
        accent:
          status === "VERIFIED"
            ? "đã xác thực chính thức."
            : status === "PENDING"
              ? "đang chờ xét duyệt."
              : "Cộng tác viên / Cố vấn học thuật.",
        description:
          status === "VERIFIED"
            ? "Tài khoản của bạn đã được xác thực Cộng tác viên và có thể nhận đơn ngay trên Sảnh nhận bài."
            : status === "PENDING"
              ? "Hồ sơ đăng ký Cộng tác viên của bạn đã được ghi nhận và đang chờ Quản trị viên xét duyệt."
              : "Vẫn giữ nguyên quyền đăng bài trên tài khoản này — sau khi Ban Quản Trị đối chiếu xong hồ sơ định danh & năng lực, bạn sẽ mở khóa thêm Sảnh nhận bài.",
        actions: (
          <div className="flex flex-wrap items-center gap-2">
            {status === "VERIFIED" ? (
              <VerifiedCtvPill label="CTV đã xác thực" />
            ) : (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold ${
                  status === "REJECTED"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : status === "PENDING"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-[#DCE5FA] bg-white text-[#1D4ED8]"
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{statusText}</span>
              </div>
            )}

            {status === "VERIFIED" && (
              <Link href="/mentor/market" className="v4-btn-solid v4-btn-sm">
                <span>Vào Sảnh nhận bài</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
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

      {/* Official Verified CTV Hero Certificate with Animated Blue Tick */}
      {status === "VERIFIED" && (
        <div className="relative overflow-hidden rounded-3xl border border-[#BAE6FD] bg-gradient-to-br from-[#F0F8FF] via-white to-[#EEF4FF] p-6 shadow-[0_18px_44px_-24px_rgba(29,155,240,0.35)] sm:p-8">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#BAE6FD]/80 bg-white shadow-[0_12px_28px_-14px_rgba(29,155,240,0.45)]">
              <BlueVerifiedTick size="lg" />
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="text-xl font-extrabold tracking-tight text-[#06162D]">
                  CTV đã xác thực
                </h2>
                <VerifiedCtvPill label="Tích xanh chính thức" />
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Tài khoản <strong className="font-mono text-[#06162D]">#{publicCode}</strong>{" "}
                (<strong className="text-[#1D4ED8]">@{username.replace(/^@/, "")}</strong>) đã vượt qua kiểm duyệt định danh &amp; năng lực chuyên môn. Bạn có toàn quyền xem yêu cầu chi tiết và nhận đơn ngay trên Sảnh nhận bài.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] sm:justify-start">
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5FA] bg-white px-2.5 py-1 font-bold text-[#0B2559]">
                  <GraduationCap className="h-3.5 w-3.5 text-[#1D9BF0]" />
                  {initialDegree || "Cử nhân"}
                </span>
                {initialSpecialties.slice(0, 4).map((sp) => (
                  <span
                    key={sp}
                    className="rounded-lg border border-[#DCE5FA] bg-[#F7FAFF] px-2.5 py-1 font-semibold text-slate-700"
                  >
                    {sp}
                  </span>
                ))}
              </div>

              {initialBio && (
                <p className="rounded-xl border border-[#DCE5FA]/80 bg-white/80 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                  {initialBio}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 sm:justify-start">
                <Link href="/mentor/market" className="v4-btn-solid v4-btn-sm">
                  <span>Vào Sảnh nhận bài ngay</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link href="/mentor" className="v4-btn-outline v4-btn-sm">
                  <span>Đơn đang nhận làm</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pending Review Card (hides all empty registration inputs while awaiting approval) */}
      {status === "PENDING" && (
        <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-amber-50/40 p-6 shadow-[0_14px_36px_-22px_rgba(180,83,9,0.28)] sm:p-8">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-100/80 text-amber-700">
              <Clock className="h-8 w-8" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                <Clock className="h-3.5 w-3.5" />
                <span>Đang chờ duyệt</span>
              </div>
              <h2 className="text-lg font-extrabold text-[#06162D]">
                Hồ sơ Cộng tác viên của bạn đang chờ xét duyệt
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Quản trị viên đang đối chiếu hồ sơ bạn đã nộp. Khi được duyệt, tài khoản sẽ tự động hiển thị{" "}
                <strong className="text-[#0B3B8C]">CTV đã xác thực</strong> kèm tích xanh và mở khóa Sảnh nhận bài.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 sm:justify-start">
                <Link href="/client/sanh-don" className="v4-btn-outline v4-btn-sm">
                  <span>Xem Sảnh đơn cộng đồng</span>
                </Link>
                <Link href="/client" className="v4-btn-outline v4-btn-sm">
                  <span>Về Đơn tôi đăng</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Anti-Forgery Assurance Banner */}
      {showRegistrationForm && (
      <div className="rounded-2xl border border-[#1D4ED8]/20 bg-[#F3F7FE]/80 p-4 text-xs text-slate-700">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
          <div className="space-y-1">
            <div className="font-bold text-[#06162D]">
              Quy trình xác minh chống giả mạo 5 lớp (Chỉ Quản trị viên xem kín)
            </div>
            <p className="leading-relaxed">
              Nhằm ngăn chặn hồ sơ ảo, ảnh CCCD/bằng cấp mua trên mạng và bảo vệ
              uy tín cộng đồng cố vấn, AssignMart đối chiếu đồng thời:{" "}
              <strong>(1) CCCD gắn chip mặt trước</strong>,{" "}
              <strong>(2) Ảnh chân dung cầm CCCD + giấy viết tay mã ngày hôm nay</strong>,{" "}
              <strong>(3) Bằng cấp / Số hiệu văn bằng</strong>,{" "}
              <strong>(4) Khớp tên chủ tài khoản ngân hàng rút tiền</strong> và{" "}
              <strong>(5) Kiểm tra mã băm CCCD chống lập nhiều tài khoản</strong>.
            </p>
          </div>
        </div>
      </div>
      )}

      {showRegistrationForm && (
      <form
        onSubmit={handleSubmit}
        className="v4-double-bezel-window space-y-6"
      >
        {/* SECTION 1: REAL IDENTITY */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
            <IconCushion tone="sapphire" size="xs">
              <CreditCard className="h-3.5 w-3.5" />
            </IconCushion>
            <span>1. Thông tin định danh pháp lý (Chống mượn danh tính)</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Họ và tên thật trên CCCD <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: NGUYỄN MINH KHOA"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Phải trùng khớp tên chủ tài khoản ngân hàng khi rút tiền.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Số CCCD gắn chip (12 số) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{12}"
                maxLength={12}
                required
                value={idNumber}
                onChange={(e) =>
                  setIdNumber(e.target.value.replace(/\D/g, "").slice(0, 12))
                }
                placeholder="VD: 079200012345"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 font-mono text-sm font-bold text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Hệ thống băm bảo mật SHA-256 chống lập tài khoản ảo trùng CCCD.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Trường Đại học / Đơn vị tốt nghiệp{" "}
                <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="VD: ĐH Kinh tế TP.HCM (UEH) / ĐH Bách Khoa"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Email trường (.edu.vn / .edu) hoặc cơ quan (nếu có)
              </label>
              <input
                type="email"
                value={eduEmail}
                onChange={(e) => setEduEmail(e.target.value)}
                placeholder="VD: khoanm@ueh.edu.vn"
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-sm text-[#06162D] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: LIVENESS & HARD-TO-FORGE IDENTITY PHOTOS */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
            <IconCushion tone="emerald" size="xs">
              <Camera className="h-3.5 w-3.5" />
            </IconCushion>
            <span>2. Ảnh xác thực thực thể (Bắt buộc — Chống ảnh ghép &amp; ảnh mạng)</span>
          </div>

          {/* Dynamic Handwritten Liveness Challenge Box */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Yêu cầu chụp ảnh chân dung xác thực sống (Liveness Proof):</span>
            </div>
            <p className="leading-relaxed">
              Viết rõ dòng mã bên dưới ra một tờ giấy trắng, sau đó{" "}
              <strong>
                chụp 1 ảnh chân dung rõ mặt, một tay cầm CCCD mặt trước và một
                tay cầm tờ giấy viết tay
              </strong>{" "}
              (không đeo kính râm, không chỉnh sửa app):
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2 font-mono text-sm font-extrabold text-[#06162D] shadow-2xs">
              <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>{livenessCode}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5">
              <label className="block text-xs font-bold text-[#06162D]">
                CCCD gắn chip — Mặt trước{" "}
                <span className="text-rose-600">*</span>
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Rõ 4 góc, không lóa mã QR.
              </p>
              <input
                type="file"
                required
                accept="image/*,.pdf"
                onChange={(e) => setIdCardFront(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-lg border border-[#DCE5FA] bg-white p-1.5 text-[11px]"
              />
              {idCardFront && (
                <div className="mt-1 truncate text-[10.5px] font-semibold text-emerald-700">
                  ✓ {idCardFront.name}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#1D4ED8]/30 bg-[#F3F7FE] p-3.5">
              <label className="block text-xs font-bold text-[#06162D]">
                Ảnh chân dung cầm CCCD + Giấy mã{" "}
                <span className="text-rose-600">*</span>
              </label>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Rõ khuôn mặt, CCCD &amp; chữ viết tay.
              </p>
              <input
                type="file"
                required
                accept="image/*"
                onChange={(e) => setSelfieWithId(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-lg border border-[#DCE5FA] bg-white p-1.5 text-[11px]"
              />
              {selfieWithId && (
                <div className="mt-1 truncate text-[10.5px] font-semibold text-emerald-700">
                  ✓ {selfieWithId.name}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: ACADEMIC CREDENTIALS & VERIFIABLE PROOF */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 text-sm font-bold text-[#06162D]">
            <IconCushion tone="sapphire" size="xs">
              <GraduationCap className="h-3.5 w-3.5" />
            </IconCushion>
            <span>3. Chứng minh học lực, Số hiệu văn bằng &amp; Chuyên môn</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Học vị / Trình độ hiện tại{" "}
                <span className="text-rose-600">*</span>
              </label>
              <select
                value={degreeLevel}
                onChange={(e) => setDegreeLevel(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-sm text-[#06162D] sm:text-xs"
              >
                <option value="Sinh viên Giỏi/Xuất sắc">
                  Sinh viên năm 3–4 (GPA Giỏi / Xuất sắc)
                </option>
                <option value="Cử nhân">Cử nhân / Kỹ sư đã tốt nghiệp</option>
                <option value="Thạc sĩ">Thạc sĩ / Học viên Cao học</option>
                <option value="Tiến sĩ">Tiến sĩ / Giảng viên / Nghiên cứu sinh</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Số hiệu văn bằng / Số vào sổ / Mã sinh viên{" "}
                <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={degreeSerialNo}
                onChange={(e) => setDegreeSerialNo(e.target.value)}
                placeholder="VD: Số hiệu QH-2023-018492 hoặc MSV 3121102..."
                className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 font-mono text-sm text-[#06162D] sm:text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Chuyên ngành &amp; Công cụ thành thạo{" "}
              <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={specialties}
              onChange={(e) => setSpecialties(e.target.value)}
              placeholder="VD: Kinh tế lượng, SPSS, Stata 18, Python, Marketing, Tài chính doanh nghiệp, APA 7th"
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-sm text-[#06162D] sm:text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Kinh nghiệm tư vấn học thuật &amp; điểm mạnh chuyên môn{" "}
              <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="VD: Thạc sĩ Tài chính (GPA 3.85/4.0), 4 năm hướng dẫn phân tích định lượng SPSS/Stata và phản biện đề cương nghiên cứu..."
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white p-3 text-sm text-[#06162D] sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5">
              <label className="block text-xs font-bold text-[#06162D]">
                Ảnh Bằng tốt nghiệp / Thẻ SV{" "}
                <span className="text-rose-600">*</span>
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Bản gốc có dấu đỏ hoặc ảnh cổng trường.
              </p>
              <input
                type="file"
                required
                accept="image/*,.pdf"
                onChange={(e) => setDegreeFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-lg border border-[#DCE5FA] bg-white p-1.5 text-[11px]"
              />
              {degreeFile && (
                <div className="mt-1 truncate text-[10.5px] font-semibold text-emerald-700">
                  ✓ {degreeFile.name}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5">
              <label className="block text-xs font-bold text-[#06162D]">
                Bảng điểm / Chứng chỉ IELTS (tùy chọn)
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Giúp xét hạng CTV Chính thức nhanh hơn.
              </p>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setTranscriptFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-lg border border-[#DCE5FA] bg-white p-1.5 text-[11px]"
              />
              {transcriptFile && (
                <div className="mt-1 truncate text-[10.5px] font-semibold text-emerald-700">
                  ✓ {transcriptFile.name}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-3.5">
              <label className="block text-xs font-bold text-[#06162D]">
                Bài mẫu / File phân tích tự làm (tùy chọn)
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500">
                .pdf, .docx, .zip tối đa 10MB.
              </p>
              <input
                type="file"
                accept=".pdf,.docx,.zip,.xlsx,.pptx,image/*"
                onChange={(e) => setSampleWorkFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full rounded-lg border border-[#DCE5FA] bg-white p-1.5 text-[11px]"
              />
              {sampleWorkFile && (
                <div className="mt-1 truncate text-[10.5px] font-semibold text-emerald-700">
                  ✓ {sampleWorkFile.name}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Ghi chú bổ sung gửi Quản trị viên (tùy chọn)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Có thể nhận khung giờ tối và cuối tuần, thế mạnh bài định lượng..."
              className="mt-1.5 w-full rounded-xl border border-[#DCE5FA] bg-white px-3.5 py-2 text-sm text-[#06162D] sm:text-xs"
            />
          </div>
        </div>

        {/* SECTION 4: LEGAL CONSENT (DECREE 13/2023/ND-CP) */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#DCE5FA] bg-[#F7FAFF] p-4 text-xs leading-relaxed text-slate-700">
          <input
            type="checkbox"
            required
            checked={consentDecree13}
            onChange={(e) => setConsentDecree13(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#1D4ED8]"
          />
          <span>
            Tôi cam đoan toàn bộ giấy tờ, bằng cấp và ảnh chân dung trên là{" "}
            <strong>chính chủ, không chỉnh sửa/giả mạo</strong>; tên chủ tài
            khoản ngân hàng rút tiền trùng khớp CCCD; đồng thời tôi tự nguyện{" "}
            <strong>
              đồng ý cho AssignMart lưu giữ kín dữ liệu định danh này theo Nghị
              định 13/2023/NĐ-CP
            </strong>{" "}
            chỉ để xét duyệt Cộng tác viên &amp; chống gian lận (tôi có quyền yêu
            cầu xóa ảnh CCCD sau khi đối soát hoặc chấm dứt hợp tác theo{" "}
            <Link
              href="/policies?tab=privacy"
              className="font-bold text-[#1D4ED8] hover:underline"
            >
              Chính sách Bảo mật
            </Link>
            ), cũng như chấp thuận toàn bộ{" "}
            <Link
              href="/policies?tab=dispute#dispute-matrix"
              className="font-bold text-[#1D4ED8] hover:underline"
            >
              Quy chế Trọng tài Tranh chấp, Khấu trừ Cọc &amp; Miễn trừ Trách nhiệm Sàn
            </Link>
            .
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <FileBadge2 className="h-4 w-4 text-[#1D4ED8]" />
            <span>Tối đa 10MB/tệp · Mã hóa lưu kín phía máy chủ</span>
          </span>

          <button
            type="submit"
            disabled={submitting}
            className="v4-btn-solid disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>
              {submitting
                ? "Đang tải hồ sơ & gửi duyệt..."
                : "Gửi trọn bộ hồ sơ đăng ký Cộng tác viên"}
            </span>
          </button>
        </div>
      </form>
      )}

      {/* Submitted Documents List (only shown when form is active or documents exist) */}
      {(showRegistrationForm || initialDocs.length > 0) && (
      <div className="board-frame">
        <div className="board-toolbar text-sm font-bold text-[#06162D]">
          <span>Lịch sử hồ sơ &amp; minh chứng đã gửi ({initialDocs.length})</span>
        </div>
        {initialDocs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Bạn chưa gửi hồ sơ đăng ký Cộng tác viên nào.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {initialDocs.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[#06162D]">
                    {DOC_TYPE_LABELS[d.docType] ?? d.docType}
                  </div>
                  <div className="mt-0.5 break-words text-slate-600">
                    {summarizeDocNote(d)}
                  </div>
                  {d.reviewNote && (
                    <div className="mt-1 text-[11px] font-semibold text-[#1D4ED8]">
                      Phản hồi Quản trị viên: {d.reviewNote}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      d.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : d.status === "REJECTED"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {d.status === "APPROVED"
                      ? "Đã duyệt"
                      : d.status === "REJECTED"
                        ? "Chưa đạt"
                        : "Đang chờ"}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTimeVi(d.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Shield className="h-4 w-4 text-emerald-600" />
        <span>
          Ảnh CCCD, chân dung và bằng cấp tuyệt đối không hiển thị công khai hay
          cho khách hàng đặt bài xem.
        </span>
      </div>
    </PortalPage>
  );
}
