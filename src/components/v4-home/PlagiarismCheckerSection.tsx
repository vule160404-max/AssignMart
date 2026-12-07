"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  Lock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { PlagiarismCheckPublicDto } from "@/modules/plagiarism/turnitin-sim.service";

interface QuotaLastReportDto {
  reportId: string;
  originalFilename: string;
  submissionId: string;
  submissionDate: string;
  overallSimilarityPct: number;
  aiDetectedPct: number;
  totalWords: number;
  createdAt: string;
  similarityPdfViewUrl: string;
  similarityPdfDownloadUrl: string;
  aiPdfViewUrl: string;
  aiPdfDownloadUrl: string;
}

interface QuotaApiResponse {
  ok: boolean;
  authenticated: boolean;
  serviceOnline: boolean;
  guestWordLimit: number;
  freeChecksLimit: number;
  freeChecksUsed: number;
  remainingFreeFullChecks: number;
  isUnlimitedAdmin: boolean;
  user: {
    publicCode: string;
    username: string | null;
    displayAlias: string;
    role: string;
  } | null;
  lastReport: QuotaLastReportDto | null;
}

const ALLOWED_EXT_LIST = [".docx", ".pdf", ".txt", ".md"];
const MAX_CLIENT_BYTES = 15 * 1024 * 1024;

const SAMPLE_620_WORDS_ESSAY = `Strategic Management and Competitive Advantage in Modern Business Administration

In contemporary business administration, achieving sustainable competitive advantage requires organizations to align internal resource capabilities with rapidly shifting external market forces. According to classical strategic management frameworks, firms cannot rely solely on short-term operational efficiency; instead, they must cultivate distinctive competencies that are valuable, rare, inimitable, and organizationally embedded. Porter argued that strategic positioning involves performing different activities from rivals or performing similar activities in fundamentally different ways. Consequently, corporate executives face persistent tension between cost leadership discipline and differentiation investments across global supply chains.

Furthermore, digital transformation has reshaped organizational structure, consumer decision journeys, and data-driven managerial decision-making. Modern enterprises deploy predictive analytics, enterprise resource planning systems, and automated customer relationship pipelines to reduce information asymmetry across functional departments. However, empirical studies in organizational behavior demonstrate that technological adoption frequently fails when leadership neglects change management, psychological safety, and employee upskilling. Transformational leaders communicate a coherent strategic vision while empowering cross-functional teams to experiment iteratively without fear of punitive blame.

From a financial management perspective, capital allocation decisions directly determine long-term shareholder value and corporate resilience during macroeconomic downturns. Chief financial officers evaluate investment proposals using discounted cash flow modeling, net present value criteria, internal rate of return thresholds, and scenario-based sensitivity analysis. Nevertheless, quantitative valuation models remain vulnerable to managerial overconfidence bias and overly optimistic revenue growth assumptions. Sound corporate governance mechanisms—including independent board oversight, transparent internal auditing, and balanced executive compensation incentives—mitigate agency conflicts between principals and managerial agents.

In marketing management, brand equity functions as an intangible strategic asset that buffers firms against aggressive price competition. By integrating omnichannel customer touchpoints with authentic corporate social responsibility initiatives, firms strengthen customer lifetime value and organic advocacy. Recent consumer research in emerging Southeast Asian markets indicates that younger demographics increasingly scrutinize environmental sustainability claims, ethical labor practices, and supply chain transparency before committing to repeat purchases. Greenwashing scandals rapidly erode institutional trust and trigger severe reputational penalties across digital communities.

Supply chain resilience has similarly emerged as a boardroom priority following recent geopolitical disruptions, semiconductor shortages, and maritime logistics bottlenecks. Forward-looking operations managers are transitioning from rigid just-in-time inventory minimization toward diversified multi-sourcing strategies, regional nearshoring, and collaborative vendor risk monitoring. While safety stock buffers slightly increase short-term working capital requirements, they protect revenue continuity when unexpected external shocks paralyze single-source suppliers.

Moreover, human resource management plays a decisive role in sustaining innovation capacity within knowledge-intensive industries. High-performance work systems combine meritocratic talent acquisition, continuous professional feedback, equitable profit-sharing, and flexible hybrid work arrangements. When employees perceive procedural justice and meaningful career progression, voluntary turnover declines significantly and institutional knowledge accumulates organically over time.

Ultimately, integrating strategic foresight, financial prudence, ethical governance, and human-centric leadership enables modern enterprises to navigate uncertainty while generating enduring value for stakeholders. Future business administration scholarship must continue examining how artificial intelligence governance, decarbonization mandates, and cross-cultural workforce dynamics redefine managerial effectiveness in the twenty-first century. Organizations that institutionalize adaptive learning loops consistently outperform static incumbents when industry boundaries blur and regulatory frameworks evolve.`;

function countWordsClient(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getSimilarityTone(pct: number): {
  badgeText: string;
  barColor: string;
  pillBg: string;
  pillText: string;
} {
  if (pct < 15) {
    return {
      badgeText: "Mức thấp · An toàn",
      barColor: "#059669",
      pillBg: "bg-emerald-50 border-emerald-200",
      pillText: "text-emerald-700",
    };
  }
  if (pct < 25) {
    return {
      badgeText: "Mức trung bình · Chấp nhận được",
      barColor: "#2447E5",
      pillBg: "bg-blue-50 border-blue-200",
      pillText: "text-[#2447E5]",
    };
  }
  if (pct < 50) {
    return {
      badgeText: "Mức đáng lưu ý · Nên biên tập lại",
      barColor: "#D97706",
      pillBg: "bg-amber-50 border-amber-200",
      pillText: "text-amber-700",
    };
  }
  return {
    badgeText: "Trùng lặp cao · Cần viết lại",
    barColor: "#DC2626",
    pillBg: "bg-red-50 border-red-200",
    pillText: "text-red-700",
  };
}

function getAiTone(pct: number): {
  badgeText: string;
  barColor: string;
  pillBg: string;
  pillText: string;
} {
  if (pct < 20) {
    return {
      badgeText: "Văn phong tự nhiên của người viết",
      barColor: "#059669",
      pillBg: "bg-emerald-50 border-emerald-200",
      pillText: "text-emerald-700",
    };
  }
  if (pct < 45) {
    return {
      badgeText: "Có dấu hiệu câu từ máy móc / hỗ trợ AI",
      barColor: "#D97706",
      pillBg: "bg-amber-50 border-amber-200",
      pillText: "text-amber-700",
    };
  }
  return {
    badgeText: "Mật độ văn phong AI cao · Nên nhân hóa câu chữ",
    barColor: "#7C3AED",
    pillBg: "bg-violet-50 border-violet-200",
    pillText: "text-violet-700",
  };
}

export function PlagiarismCheckerSection() {
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState<string>("");
  const [authorInput, setAuthorInput] = useState<string>("");
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [quota, setQuota] = useState<QuotaApiResponse | null>(null);
  const [quotaLoading, setQuotaLoading] = useState<boolean>(true);

  const [checking, setChecking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlagiarismCheckPublicDto | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  const fetchQuota = useCallback(async () => {
    try {
      const res = await fetch("/api/plagiarism/quota", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as QuotaApiResponse;
      if (json.ok) {
        setQuota(json);
      }
    } catch {
      // Non-fatal on initial load
    } finally {
      setQuotaLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchQuota();
  }, [fetchQuota]);

  const validateAndPickFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXT_LIST.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setErrorMsg(
        "Định dạng chưa hỗ trợ. Vui lòng chọn tệp .docx, .pdf, .txt hoặc .md."
      );
      return;
    }
    if (file.size === 0) {
      setErrorMsg("Tệp bạn chọn đang trống (0 byte).");
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setErrorMsg("Dung lượng tệp vượt quá giới hạn tối đa 15MB.");
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmitCheck = async () => {
    setErrorMsg(null);

    if (inputMode === "file") {
      if (!selectedFile) {
        setErrorMsg(
          "Vui lòng tải lên tệp .docx, .pdf, .txt hoặc .md cần kiểm tra."
        );
        return;
      }
    } else {
      const wc = countWordsClient(pastedText);
      if (wc < 15) {
        setErrorMsg(
          "Vui lòng dán tối thiểu 15 từ để hệ thống phân tích độ trùng lặp & văn phong AI."
        );
        return;
      }
    }

    setChecking(true);
    try {
      const fd = new FormData();
      if (inputMode === "file" && selectedFile) {
        fd.append("file", selectedFile);
      } else {
        fd.append("text", pastedText.trim());
      }
      if (authorInput.trim()) {
        fd.append("author", authorInput.trim());
      }

      const res = await fetch("/api/plagiarism/check", {
        method: "POST",
        body: fd,
      });

      const data = (await res.json().catch(() => null)) as
        | { ok: true; result: PlagiarismCheckPublicDto }
        | { ok: false; error?: string }
        | null;

      if (!res.ok || !data || !data.ok) {
        setErrorMsg(
          (data && "error" in data && data.error) ||
            "Không thể thực hiện phân tích lúc này. Vui lòng thử lại sau ít phút."
        );
        return;
      }

      setResult(data.result);
      void fetchQuota();

      requestAnimationFrame(() => {
        resultAnchorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      });
    } catch {
      setErrorMsg(
        "Mất kết nối tới máy chủ kiểm tra. Vui lòng kiểm tra mạng và thử lại."
      );
    } finally {
      setChecking(false);
    }
  };

  const pastedWordCount = countWordsClient(pastedText);
  const isAuthenticated = Boolean(quota?.authenticated);
  const hasFreeFullCredit = Boolean(
    quota?.authenticated &&
      (quota.isUnlimitedAdmin || quota.remainingFreeFullChecks > 0)
  );
  const loginRedirectHref = "/login?redirect=%2F%23kiem-tra-dao-van";

  const simTone = result ? getSimilarityTone(result.overallSimilarityPct) : null;
  const aiTone = result ? getAiTone(result.aiDetection.detectedPct) : null;

  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-plagiarism-heading"
      className="v4-sec-soft border-y border-[#E5EAF5] py-14 md:py-20"
    >
      <div className="v4-wrap">
        {/* Header block */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2447E5]/20 bg-[#EEF2FC] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-[#2447E5]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              CÔNG CỤ GIẢ LẬP TURNITIN · KIỂM TRA TRÙNG LẶP &amp; VĂN PHONG AI
            </span>
          </div>

          <h2
            id="v4-plagiarism-heading"
            className="mt-3.5 text-2xl font-extrabold tracking-tight text-[#06162D] sm:text-3xl md:text-[34px] md:leading-[1.2]"
          >
            Kiểm tra nhanh tỷ lệ trùng lặp văn bản &amp; mức độ AI ngay tại chỗ.
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-[#5C6884] sm:text-base">
            Hỗ trợ tệp <strong>.docx, .pdf, .txt, .md</strong> (không lưu bài
            vào kho trường đại học). Xem trước miễn phí{" "}
            <strong>500 từ đầu</strong> ngay ngoài trang chủ — hoặc{" "}
            <strong className="text-[#2447E5]">đăng nhập nhận 1 lượt miễn phí</strong>{" "}
            quét trọn bộ toàn bài và tải đủ <strong>2 file PDF báo cáo</strong>.
          </p>
        </div>

        {/* Mandatory Transparent Simulation Disclaimer */}
        <div
          role="note"
          aria-label="Lưu ý công cụ giả lập Turnitin"
          className="mx-auto mt-5 max-w-4xl rounded-2xl border border-amber-200/90 bg-amber-50/85 px-4 py-3 text-xs leading-relaxed text-amber-950 shadow-sm sm:px-5"
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              <strong>Lưu ý minh bạch:</strong> Đây là{" "}
              <strong className="underline decoration-amber-500/60 underline-offset-2">
                công cụ giả lập Turnitin
              </strong>{" "}
              phân tích độ trùng lặp văn bản và đánh giá văn phong AI cục bộ nhằm
              mục đích tự rà soát học thuật,{" "}
              <strong>
                không phải kết quả chính thức của Turnitin hay bất kỳ đơn vị bên
                thứ ba nào
              </strong>
              .
            </p>
          </div>
        </div>

        {/* Double-Bezel Main Checker Window */}
        <div className="mx-auto mt-7 max-w-5xl rounded-[24px] border border-[#DCE5FA] bg-white p-4 shadow-[0_0_0_5px_#EEF3FD,0_18px_40px_rgba(6,22,45,0.06)] sm:p-6 md:p-7">
          {/* Top Status & Quota Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EEF9] pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  quota?.serviceOnline === false
                    ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    quota?.serviceOnline === false
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                />
                {quota?.serviceOnline === false
                  ? "Máy chủ phân tích cục bộ đang bảo trì"
                  : "Engine phân tích cục bộ sẵn sàng"}
              </span>

              {!quotaLoading && !isAuthenticated && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F6FF] px-3 py-1 text-xs font-semibold text-[#3B4A6B] ring-1 ring-[#DCE5FA]">
                  <Lock className="h-3.5 w-3.5 text-[#2447E5]" />
                  <span>
                    Chế độ khách: Phân tích <strong>500 từ đầu</strong> (che mờ
                    phần vượt quá 500 từ)
                  </span>
                </span>
              )}

              {!quotaLoading && isAuthenticated && hasFreeFullCredit && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FC] px-3 py-1 text-xs font-bold text-[#2447E5] ring-1 ring-[#2447E5]/25">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {quota?.user?.displayAlias}: Còn{" "}
                    <strong>
                      {quota?.isUnlimitedAdmin
                        ? "không giới hạn"
                        : `${quota?.remainingFreeFullChecks} lượt miễn phí`}
                    </strong>{" "}
                    quét toàn bài &amp; tải 2 PDF
                  </span>
                </span>
              )}

              {!quotaLoading && isAuthenticated && !hasFreeFullCredit && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Đã sử dụng 1/1 lượt miễn phí toàn bài · Lượt tiếp theo xem
                    trước 500 từ
                  </span>
                </span>
              )}
            </div>

            {!isAuthenticated ? (
              <Link
                href={loginRedirectHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2447E5]/30 bg-[#F5F8FF] px-3 py-1.5 text-xs font-bold text-[#2447E5] transition hover:border-[#2447E5] hover:bg-[#EBF0FF]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Đăng nhập nhận 1 lần tải full 2 PDF</span>
              </Link>
            ) : null}
          </div>

          {/* Saved Previous Free Report Banner (for logged-in users who already generated a full report) */}
          {isAuthenticated && quota?.lastReport && !result?.canDownloadPdfs && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <span className="font-bold">
                    Báo cáo đầy đủ gần nhất ({quota.lastReport.originalFilename}
                    ):
                  </span>{" "}
                  <span>
                    Trùng lặp{" "}
                    <strong>{quota.lastReport.overallSimilarityPct}%</strong> ·
                    Văn phong AI{" "}
                    <strong>{quota.lastReport.aiDetectedPct}%</strong> (
                    {quota.lastReport.totalWords.toLocaleString("vi-VN")} từ)
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={quota.lastReport.similarityPdfDownloadUrl}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-bold text-emerald-800 shadow-2xs transition hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải PDF Trùng lặp</span>
                </a>
                <a
                  href={quota.lastReport.aiPdfDownloadUrl}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-bold text-emerald-800 shadow-2xs transition hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải PDF Văn phong AI</span>
                </a>
              </div>
            </div>
          )}

          {/* Input Mode Switcher + Optional Author */}
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Chọn hình thức kiểm tra"
                  className="inline-flex rounded-xl border border-[#E2E9F8] bg-[#F6F8FF] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === "file"}
                    onClick={() => {
                      setInputMode("file");
                      setErrorMsg(null);
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      inputMode === "file"
                        ? "bg-[#2447E5] text-white shadow-xs"
                        : "text-[#5C6884] hover:text-[#06162D]"
                    }`}
                  >
                    Tải tệp (.docx, .pdf, .txt, .md)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === "text"}
                    onClick={() => {
                      setInputMode("text");
                      setErrorMsg(null);
                    }}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      inputMode === "text"
                        ? "bg-[#2447E5] text-white shadow-xs"
                        : "text-[#5C6884] hover:text-[#06162D]"
                    }`}
                  >
                    Dán văn bản trực tiếp
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInputMode("text");
                    setPastedText(SAMPLE_620_WORDS_ESSAY);
                    setErrorMsg(null);
                  }}
                  className="text-xs font-bold text-[#2447E5] underline decoration-[#2447E5]/40 underline-offset-4 transition hover:text-[#1532B5]"
                >
                  Nạp thử bài mẫu Quản trị kinh doanh (&gt;500 từ)
                </button>
              </div>

              {inputMode === "file" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    validateAndPickFile(dropped);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`mt-3 flex min-h-[176px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition ${
                    isDragging
                      ? "border-[#2447E5] bg-[#EEF3FF]"
                      : selectedFile
                        ? "border-emerald-400 bg-emerald-50/40"
                        : "border-[#CBD7F5] bg-[#FAFBFD] hover:border-[#2447E5]/70 hover:bg-[#F4F7FF]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".docx,.pdf,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain,text/markdown"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      validateAndPickFile(f);
                    }}
                  />

                  {selectedFile ? (
                    <>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <FileText className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-sm font-extrabold text-[#06162D]">
                        {selectedFile.name}
                      </p>
                      <p className="mt-1 text-xs text-[#5C6884]">
                        Dung lượng: {formatBytes(selectedFile.size)} · Bấm để
                        đổi tệp khác
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2447E5]">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-sm font-bold text-[#06162D]">
                        Kéo thả bài luận vào đây hoặc{" "}
                        <span className="text-[#2447E5] underline">
                          chọn tệp từ máy
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#5C6884]">
                        Định dạng hợp lệ: <strong>.docx, .pdf, .txt, .md</strong>{" "}
                        · Tối đa <strong>15MB</strong>
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="mt-3">
                  <textarea
                    value={pastedText}
                    onChange={(e) => {
                      setPastedText(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    rows={7}
                    placeholder="Dán đoạn bài luận tiếng Anh hoặc tiếng Việt cần kiểm tra trùng lặp & văn phong AI vào đây (tối thiểu 15 từ)..."
                    className="w-full rounded-2xl border border-[#CBD7F5] bg-[#FAFBFD] p-3.5 text-sm leading-relaxed text-[#06162D] outline-none transition focus:border-[#2447E5] focus:bg-white focus:ring-3 focus:ring-[#2447E5]/15"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6884]">
                    <span>
                      Số từ hiện tại:{" "}
                      <strong className="font-mono text-[#06162D]">
                        {pastedWordCount.toLocaleString("vi-VN")}
                      </strong>{" "}
                      từ
                      {!hasFreeFullCredit && pastedWordCount > 500 ? (
                        <span className="ml-1.5 font-semibold text-amber-700">
                          (Sẽ phân tích 500 từ đầu &amp; che mờ{" "}
                          {(pastedWordCount - 500).toLocaleString("vi-VN")} từ
                          còn lại)
                        </span>
                      ) : null}
                    </span>
                    {pastedText ? (
                      <button
                        type="button"
                        onClick={() => setPastedText("")}
                        className="font-semibold text-slate-500 hover:text-slate-800"
                      >
                        Xóa nội dung
                      </button>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Settings Summary & Submit Button */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6ECFA] bg-[#F7F9FF] p-4 lg:col-span-4">
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="plagiarism-author-input"
                    className="block text-xs font-bold text-[#06162D]"
                  >
                    Tên tác giả / Mã bài trên báo cáo (tùy chọn)
                  </label>
                  <input
                    id="plagiarism-author-input"
                    type="text"
                    maxLength={80}
                    value={authorInput}
                    onChange={(e) => setAuthorInput(e.target.value)}
                    placeholder="VD: Nguyen Van A - BUS101"
                    className="mt-1.5 w-full rounded-xl border border-[#D6E0F7] bg-white px-3 py-2 text-xs text-[#06162D] outline-none transition focus:border-[#2447E5]"
                  />
                </div>

                <div className="rounded-xl border border-[#E3EAF8] bg-white p-3 text-xs text-[#5C6884]">
                  <div className="font-bold text-[#06162D]">
                    Cấu hình đối chiếu tiêu chuẩn:
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    <li>• Nguồn đối chiếu: Internet, Crossref, OpenAlex &amp; kho nội bộ</li>
                    <li>• Tự động loại trừ danh mục Tài liệu tham khảo</li>
                    <li>• Ngưỡng cụm từ trùng tối thiểu: 7 từ liên tiếp</li>
                    <li>
                      • Chế độ hiện tại:{" "}
                      {hasFreeFullCredit ? (
                        <strong className="text-emerald-700">
                          Quét toàn bài + Xuất 2 file PDF
                        </strong>
                      ) : (
                        <strong className="text-[#2447E5]">
                          Xem trước 500 từ ngay tại chỗ
                        </strong>
                      )}
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={checking}
                  onClick={handleSubmitCheck}
                  className="v4-btn-solid w-full justify-center py-3 text-sm disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {checking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang quét trùng lặp &amp; văn phong AI...</span>
                    </>
                  ) : hasFreeFullCredit ? (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Phân tích toàn bài &amp; xuất 2 PDF miễn phí</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Phân tích ngay tại chỗ (500 từ đầu)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* ================================================================
              IN-PLACE ANALYSIS RESULTS DASHBOARD
              ================================================================ */}
          {result && simTone && aiTone && (
            <div
              ref={resultAnchorRef}
              aria-live="polite"
              className="mt-7 border-t-2 border-[#E6ECFA] pt-6"
            >
              {/* Result Top Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E9F8] bg-[#F7F9FF] px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C6884]">
                  <span className="font-extrabold text-[#06162D]">
                     Tệp: {result.originalFilename}
                  </span>
                  <span>
                    Mã bản quét:{" "}
                    <strong className="font-mono text-[#06162D]">
                      {result.submissionId}
                    </strong>
                  </span>
                  <span>
                    Phạm vi đã quét:{" "}
                    <strong className="font-mono text-[#2447E5]">
                      {result.analyzedWords.toLocaleString("vi-VN")} /{" "}
                      {result.totalWords.toLocaleString("vi-VN")} từ
                    </strong>
                  </span>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  Kết quả giả lập Turnitin tham khảo · Không phải báo cáo bên thứ ba
                </span>
              </div>

              {/* Dual Primary Gauges: Overall Similarity % & AI Writing % */}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {/* Gauge 1: Overall Similarity */}
                <div className="rounded-2xl border border-[#E4EAF7] bg-white p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold tracking-wide text-[#5C6884] uppercase">
                        Tỷ lệ trùng lặp văn bản (Similarity)
                      </p>
                      <div className="mt-2 flex items-baseline gap-2.5">
                        <span
                          className="font-mono text-4xl font-black tracking-tight"
                          style={{ color: simTone.barColor }}
                        >
                          {result.overallSimilarityPct}%
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${simTone.pillBg} ${simTone.pillText}`}
                        >
                          {simTone.badgeText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(2, result.overallSimilarityPct)}%`,
                        backgroundColor: simTone.barColor,
                      }}
                    />
                  </div>

                  {/* Category breakdown */}
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {(result.categories.length > 0
                      ? result.categories.slice(0, 3)
                      : [
                          { label: "Nguồn Internet", pct: result.overallSimilarityPct },
                          { label: "Ấn phẩm khoa học", pct: 0 },
                          { label: "Bài nộp đối chiếu", pct: 0 },
                        ]
                    ).map((cat, idx) => (
                      <div
                        key={`${cat.label}-${idx}`}
                        className="rounded-xl border border-[#EBF0FA] bg-[#FAFBFD] px-2 py-2"
                      >
                        <div className="font-mono text-sm font-extrabold text-[#06162D]">
                          {Math.round(cat.pct)}%
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[#5C6884]">
                          {cat.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Gauge 2: AI Writing Style Detection */}
                <div className="rounded-2xl border border-[#E4EAF7] bg-white p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold tracking-wide text-[#5C6884] uppercase">
                        Đánh giá văn phong AI (AI Writing)
                      </p>
                      <div className="mt-2 flex items-baseline gap-2.5">
                        <span
                          className="font-mono text-4xl font-black tracking-tight"
                          style={{ color: aiTone.barColor }}
                        >
                          {result.aiDetection.detectedPct}%
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${aiTone.pillBg} ${aiTone.pillText}`}
                        >
                          {aiTone.badgeText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(2, result.aiDetection.detectedPct)}%`,
                        backgroundColor: aiTone.barColor,
                      }}
                    />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-[#EBF0FA] bg-[#FAFBFD] px-2 py-2">
                      <div className="font-mono text-sm font-extrabold text-[#06162D]">
                        {result.aiDetection.aiOnlyPct}%
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5C6884]">
                        Thuần AI tạo sinh
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#EBF0FA] bg-[#FAFBFD] px-2 py-2">
                      <div className="font-mono text-sm font-extrabold text-[#06162D]">
                        {result.aiDetection.aiRevisedPct}%
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5C6884]">
                        AI biên tập lại
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#EBF0FA] bg-[#FAFBFD] px-2 py-2">
                      <div className="font-mono text-sm font-extrabold text-[#06162D]">
                        {result.aiDetection.flaggedSpans}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5C6884]">
                        Đoạn nghi vấn AI
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Top Matched Sources & Integrity Flags */}
              <div className="mt-4 grid gap-4 md:grid-cols-12">
                <div className="rounded-2xl border border-[#E4EAF7] bg-[#FAFBFD] p-4 md:col-span-7">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold tracking-wide text-[#06162D] uppercase">
                      Nguồn đối chiếu trùng lặp hàng đầu
                    </h3>
                    {result.hiddenSourcesCount > 0 && (
                      <span className="text-xs font-semibold text-[#2447E5]">
                        +{result.hiddenSourcesCount} nguồn khác trong bản đầy đủ
                      </span>
                    )}
                  </div>

                  {result.topSources.length === 0 ? (
                    <p className="mt-2.5 text-xs text-emerald-700">
                      Không phát hiện nguồn trùng lặp đáng kể trong phạm vi đã
                      quét.
                    </p>
                  ) : (
                    <ul className="mt-2.5 space-y-2">
                      {result.topSources.map((src, idx) => (
                        <li
                          key={`${src.name}-${idx}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#E6ECFA] bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[#06162D]">
                              #{idx + 1} · {src.name}
                            </div>
                            <div className="text-[11px] text-[#5C6884]">
                              {src.category}
                              {src.matched_words
                                ? ` · ${src.matched_words} từ khớp`
                                : ""}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-[#EEF2FC] px-2.5 py-1 font-mono text-xs font-extrabold text-[#2447E5]">
                            {Math.round(src.pct)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E4EAF7] bg-[#FAFBFD] p-4 md:col-span-5">
                  <h3 className="text-xs font-extrabold tracking-wide text-[#06162D] uppercase">
                    Cờ toàn vẹn tài liệu &amp; Nhóm trích dẫn
                  </h3>

                  {result.integrityFlags.length > 0 ? (
                    <ul className="mt-2.5 space-y-2">
                      {result.integrityFlags.map((flag, i) => (
                        <li
                          key={`${flag.flag_type}-${i}`}
                          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                        >
                          <div className="font-bold">
                            Cảnh báo: {flag.flag_type} ({flag.count})
                          </div>
                          <div className="mt-0.5 text-[11px]">
                            {flag.description}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        0 cờ gian lận ký tự ẩn (Hidden Text / Thay thế ký tự
                        Cyrillic).
                      </span>
                    </div>
                  )}

                  {result.matchGroups.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {result.matchGroups.slice(0, 3).map((grp, i) => (
                        <div
                          key={`${grp.code || grp.label || i}`}
                          className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-[#5C6884] ring-1 ring-[#E8EEF9]"
                        >
                          <span className="truncate">
                            {grp.label || grp.name || grp.code}
                          </span>
                          <strong className="font-mono text-[#06162D]">
                            {Math.round(grp.pct)}%
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ============================================================
                  500-WORD TEXT PREVIEW + BLURRED OVERFLOW (>500 WORDS)
                  ============================================================ */}
              {(result.visibleTextPreview || result.isTruncatedTo500) && (
                <div className="mt-5 overflow-hidden rounded-2xl border border-[#DCE5FA] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF9] bg-[#F7F9FF] px-4 py-2.5 text-xs">
                    <span className="font-extrabold text-[#06162D]">
                      {result.isTruncatedTo500
                        ? `Bản xem trước 500 từ đầu tiên (đã che mờ ${result.hiddenWordCount.toLocaleString("vi-VN")} từ vượt giới hạn)`
                        : "Nội dung văn bản đã đối chiếu"}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#2447E5]">
                      {result.analyzedWords.toLocaleString("vi-VN")} /{" "}
                      {result.totalWords.toLocaleString("vi-VN")} từ
                    </span>
                  </div>

                  <div className="p-4">
                    {result.visibleTextPreview && (
                      <div className="max-h-48 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-[#1E2B45]">
                        {result.visibleTextPreview}
                      </div>
                    )}

                    {result.isTruncatedTo500 && result.blurredOverflowText && (
                      <div className="relative mt-3 overflow-hidden rounded-xl border border-[#E2E9F8] bg-[#F8FAFF] p-4">
                        <p
                          aria-hidden="true"
                          className="pointer-events-none select-none text-xs leading-relaxed text-[#334155] blur-[5px]"
                        >
                          {result.blurredOverflowText}
                        </p>

                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-white/55 via-white/85 to-white/95 px-4 text-center backdrop-blur-[2px]">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06162D] px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                            <Lock className="h-3 w-3" />
                            <span>
                              Đang che mờ{" "}
                              {result.hiddenWordCount.toLocaleString("vi-VN")} từ
                              còn lại (vượt ngưỡng 500 từ ngoài trang chủ)
                            </span>
                          </span>

                          {result.mode === "GUEST_500_PREVIEW" ? (
                            <p className="mt-1.5 max-w-md text-xs font-medium text-[#334155]">
                              Đăng nhập miễn phí để mở khóa kiểm tra toàn bộ bài
                              viết và tải trọn bộ 2 báo cáo PDF chi tiết.
                            </p>
                          ) : (
                            <p className="mt-1.5 max-w-md text-xs font-medium text-[#334155]">
                              Bạn đã sử dụng 1 lượt miễn phí toàn bài. Cần hỗ trợ
                              hạ tỷ lệ trùng lặp &amp; biên tập lại văn phong AI?
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================
                  2 PDF REPORTS DOWNLOAD / LOGIN UNLOCK PANEL
                  ============================================================ */}
              {result.canDownloadPdfs &&
              result.similarityPdfDownloadUrl &&
              result.aiPdfDownloadUrl ? (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-[#F3F7FF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>ĐÃ MỞ KHÓA ĐẦY ĐỦ 2 BÁO CÁO PDF</span>
                      </span>
                      <h3 className="mt-1.5 text-base font-extrabold text-[#06162D]">
                        Xem trực tiếp hoặc tải xuống trọn bộ 2 file PDF phân tích
                      </h3>
                    </div>

                    <Link
                      href="/client/orders/new"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2447E5]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#2447E5] transition hover:border-[#2447E5] hover:bg-[#F3F7FF]"
                    >
                      <span>Cần cố vấn hỗ trợ paraphrase / hạ % AI?</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {/* PDF 1: Similarity Report */}
                    <div className="flex flex-col justify-between rounded-xl border border-[#DCE5FA] bg-white p-4 shadow-2xs">
                      <div>
                        <div className="text-xs font-extrabold text-[#2447E5]">
                          FILE BÁO CÁO 01 · SIMILARITY REPORT (GIẢ LẬP)
                        </div>
                        <div className="mt-1 text-sm font-bold text-[#06162D]">
                          Báo cáo đối chiếu Trùng lặp văn bản ({result.overallSimilarityPct}%)
                        </div>
                        <p className="mt-1 text-xs text-[#5C6884]">
                          Đánh dấu màu chi tiết từng câu trùng khớp nguồn học thuật
                          &amp; Internet trên toàn bộ{" "}
                          {result.totalWords.toLocaleString("vi-VN")} từ.
                        </p>
                      </div>
                      <div className="mt-3.5 flex flex-wrap items-center gap-2">
                        <a
                          href={result.similarityPdfDownloadUrl}
                          className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Tải PDF Trùng lặp</span>
                        </a>
                        {result.similarityPdfViewUrl && (
                          <a
                            href={result.similarityPdfViewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="v4-btn-outline v4-btn-sm justify-center"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Xem PDF</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* PDF 2: AI Writing Report */}
                    <div className="flex flex-col justify-between rounded-xl border border-[#DCE5FA] bg-white p-4 shadow-2xs">
                      <div>
                        <div className="text-xs font-extrabold text-violet-700">
                          FILE BÁO CÁO 02 · AI WRITING REPORT (GIẢ LẬP)
                        </div>
                        <div className="mt-1 text-sm font-bold text-[#06162D]">
                          Báo cáo đánh giá Văn phong AI ({result.aiDetection.detectedPct}%)
                        </div>
                        <p className="mt-1 text-xs text-[#5C6884]">
                          Khoanh vùng các đoạn nghi vấn AI tạo sinh (
                          {result.aiDetection.aiOnlyPct}%) và AI biên tập lại (
                          {result.aiDetection.aiRevisedPct}%).
                        </p>
                      </div>
                      <div className="mt-3.5 flex flex-wrap items-center gap-2">
                        <a
                          href={result.aiPdfDownloadUrl}
                          className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Tải PDF Văn phong AI</span>
                        </a>
                        {result.aiPdfViewUrl && (
                          <a
                            href={result.aiPdfViewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="v4-btn-outline v4-btn-sm justify-center"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Xem PDF</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : result.mode === "GUEST_500_PREVIEW" ? (
                /* Guest Conversion CTA to Login & Unlock 1 Free Full Check + 2 PDFs */
                <div className="mt-5 rounded-2xl border border-[#2447E5]/25 bg-gradient-to-r from-[#EEF3FF] via-[#F7F9FF] to-white p-5">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="max-w-2xl">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2447E5] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                        <Lock className="h-3 w-3" />
                        <span>MỞ KHÓA KẾT QUẢ ĐẦY ĐỦ &amp; 2 FILE PDF</span>
                      </span>
                      <h3 className="mt-2 text-base font-extrabold text-[#06162D] sm:text-lg">
                        Đăng nhập để lấy kết quả đầy đủ cho toàn bộ bài viết
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6884] sm:text-sm">
                        Sau khi đăng nhập, bạn nhận ngay{" "}
                        <strong className="text-[#06162D]">
                          1 lần miễn phí kiểm tra toàn văn bản
                        </strong>{" "}
                        (không bị giới hạn hay che mờ sau 500 từ) và tải về đầy
                        đủ{" "}
                        <strong className="text-[#06162D]">
                          2 file PDF báo cáo Trùng lặp &amp; Văn phong AI
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                      <Link
                        href={loginRedirectHref}
                        className="v4-btn-solid justify-center px-5 py-3 text-sm"
                      >
                        <Lock className="h-4 w-4" />
                        <span>Đăng nhập lấy kết quả đầy đủ</span>
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                /* Logged-in user who already used their 1 free full check */
                <div className="mt-5 rounded-2xl border border-[#DCE5FA] bg-[#F7F9FF] p-5">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <h3 className="text-base font-extrabold text-[#06162D]">
                        Bạn đã dùng 1 lượt xuất PDF miễn phí của tài khoản
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6884] sm:text-sm">
                        Bạn vẫn có thể tải lại 2 file PDF của lượt miễn phí trước
                        ở thanh thông báo phía trên, hoặc đăng yêu cầu để Cố vấn
                        chuyên ngành hỗ trợ chỉnh sửa, paraphrase hạ tỷ lệ trùng
                        lặp &amp; nhân hóa văn phong AI chuẩn học thuật.
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href="/client/orders/new"
                        className="v4-btn-solid justify-center"
                      >
                        <span>Đăng yêu cầu chỉnh sửa bài</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setResult(null);
                          setSelectedFile(null);
                        }}
                        className="v4-btn-outline justify-center"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Kiểm tra đoạn 500 từ khác</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default PlagiarismCheckerSection;
