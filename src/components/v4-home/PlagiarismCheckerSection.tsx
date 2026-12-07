"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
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
  engineMode?: "LOCAL_PYTHON" | "CLOUD_OPEN_SOURCE";
  openSourceProvidersCount?: number;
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

const SESSION_STORAGE_KEY = "am_pending_plagiarism_text";
const LOGIN_REDIRECT_HREF = "/login?redirect=%2F%23kiem-tra-dao-van";

const OPEN_SOURCE_INDEX_LABELS = [
  "Crossref",
  "OpenAlex",
  "Semantic Scholar",
  "arXiv",
  "Europe PMC",
  "DOAJ",
  "Zenodo",
  "HAL Open Science",
  "Wikipedia EN/VI",
  "Wikibooks",
  "Wikiversity",
];

const SAMPLE_EN_ESSAY_590W = `Strategic Management and Competitive Advantage in Modern Business Administration

In contemporary business administration, achieving sustainable competitive advantage requires organizations to align internal resource capabilities with rapidly shifting external market forces. Furthermore, classical strategic management frameworks underscore that firms cannot rely solely on short-term operational efficiency; instead, they must cultivate distinctive competencies that are valuable, rare, inimitable, and organizationally embedded. Porter argued that strategic positioning involves performing different activities from rivals or performing similar activities in fundamentally different ways. Consequently, corporate executives face persistent tension between cost leadership discipline and differentiation investments across global supply chains.

Moreover, digital transformation has reshaped organizational structure, consumer decision journeys, and data-driven managerial decision-making. Modern enterprises leverage predictive analytics, enterprise resource planning systems, and automated customer relationship pipelines to reduce information asymmetry across functional departments. However, empirical studies in organizational behavior demonstrate that technological adoption frequently fails when leadership neglects change management, psychological safety, and employee upskilling. Transformational leaders communicate a coherent strategic vision while empowering cross-functional teams to experiment iteratively without fear of punitive blame.

Additionally, from a financial management perspective, capital allocation decisions directly determine long-term shareholder value and corporate resilience during macroeconomic downturns. Chief financial officers evaluate investment proposals using discounted cash flow modeling, net present value criteria, internal rate of return thresholds, and scenario-based sensitivity analysis. Nevertheless, quantitative valuation models remain vulnerable to managerial overconfidence bias and overly optimistic revenue growth assumptions. Sound corporate governance mechanisms—including independent board oversight, transparent internal auditing, and balanced executive compensation incentives—mitigate agency conflicts between principals and managerial agents.

In marketing management, brand equity functions as a pivotal strategic asset that buffers firms against aggressive price competition. By integrating omnichannel customer touchpoints with authentic corporate social responsibility initiatives, organizations strengthen customer lifetime value and organic advocacy. Recent consumer research in emerging Southeast Asian markets indicates that younger demographics increasingly scrutinize environmental sustainability claims, ethical labor practices, and supply chain transparency before committing to repeat purchases. Greenwashing scandals rapidly erode institutional trust and trigger severe reputational penalties across digital communities.

Supply chain resilience has similarly emerged as a comprehensive boardroom priority following recent geopolitical disruptions, semiconductor shortages, and maritime logistics bottlenecks. Forward-looking operations managers are transitioning from rigid just-in-time inventory minimization toward diversified multi-sourcing strategies, regional nearshoring, and collaborative vendor risk monitoring. While safety stock buffers slightly increase short-term working capital requirements, they protect revenue continuity when unexpected external shocks paralyze single-source suppliers.

Ultimately, integrating strategic foresight, financial prudence, ethical governance, and human-centric leadership plays a crucial role in enabling modern enterprises to navigate uncertainty while generating enduring value for stakeholders. In conclusion, future business administration scholarship must continue examining how artificial intelligence governance, decarbonization mandates, and cross-cultural workforce dynamics redefine managerial effectiveness in the twenty-first century. Organizations that institutionalize adaptive learning loops consistently outperform static incumbents when industry boundaries blur and regulatory frameworks evolve across international trade corridors.`;

const SAMPLE_VI_ESSAY_560W = `Quản trị chiến lược và lợi thế cạnh tranh của doanh nghiệp Việt Nam trong kỷ nguyên chuyển đổi số

Trong bối cảnh hội nhập kinh tế quốc tế sâu rộng hiện nay, quản trị kinh doanh hiện đại đòi hỏi doanh nghiệp phải kết hợp linh hoạt giữa tối ưu hóa vận hành nội bộ và năng lực thích ứng nhanh với biến động thị trường. Nhìn chung, các lý thuyết quản trị chiến lược cổ điển cho thấy một doanh nghiệp không thể chỉ dựa vào lợi thế giá rẻ trong ngắn hạn để duy trì vị thế dẫn đầu. Bên cạnh đó, việc xây dựng năng lực cốt lõi khác biệt, khó bắt chước và gắn chặt với văn hóa tổ chức mới là chìa khóa giúp doanh nghiệp tạo ra lợi thế cạnh tranh bền vững trước áp lực từ các đối thủ trong nước lẫn tập đoàn đa quốc gia.

Ngoài ra, chuyển đổi số đang đóng vai trò quan trọng trong việc tái cấu trúc mô hình kinh doanh, hành trình trải nghiệm khách hàng và quy trình ra quyết định quản trị dựa trên dữ liệu thực tế. Không thể phủ nhận rằng việc ứng dụng hệ thống hoạch định nguồn lực doanh nghiệp, phân tích dữ liệu lớn và tự động hóa tiếp thị giúp giảm đáng kể chi phí giao dịch cũng như sai sót thủ công giữa các phòng ban. Tuy nhiên, nhiều nghiên cứu thực nghiệm về hành vi tổ chức chỉ ra rằng các dự án chuyển đổi công nghệ thường gặp trở ngại lớn nếu ban lãnh đạo bỏ qua yếu tố quản trị sự thay đổi và đào tạo lại đội ngũ nhân sự tuyến đầu.

Hơn nữa, xét trên khía cạnh quản trị tài chính doanh nghiệp, quyết định phân bổ nguồn vốn đầu tư tác động trực tiếp đến khả năng thanh khoản và sức chống chịu của tổ chức khi kinh tế vĩ mô suy giảm. Giám đốc tài chính thường kết hợp các chỉ tiêu giá trị hiện tại ròng, tỷ suất sinh lời nội bộ và phân tích kịch bản độ nhạy để sàng lọc dự án trước khi giải ngân. Mặt khác, quản trị công ty minh bạch với sự giám sát độc lập của hội đồng quản trị và hệ thống kiểm toán nội bộ chặt chẽ sẽ góp phần hạn chế xung đột lợi ích giữa cổ đông và ban điều hành.

Trong lĩnh vực quản trị marketing, tài sản thương hiệu được xem là nguồn lực vô hình giúp doanh nghiệp bảo vệ biên lợi nhuận trước các cuộc chiến giảm giá khốc liệt. Do đó, các nhãn hàng tại khu vực Đông Nam Á đang đẩy mạnh chiến lược tiếp thị đa kênh kết hợp trách nhiệm xã hội và phát triển bền vững nhằm nâng cao giá trị vòng đời khách hàng. Người tiêu dùng trẻ ngày càng quan tâm tới tính minh bạch của chuỗi cung ứng, nguồn gốc nguyên liệu thân thiện môi trường và cam kết đạo đức kinh doanh trước khi quyết định gắn bó lâu dài với một thương hiệu.

Song song với đó, quản trị chuỗi cung ứng linh hoạt cũng trở thành ưu tiên hàng đầu của hội đồng quản trị sau những cú sốc đứt gãy logistics toàn cầu. Thay vì phụ thuộc hoàn toàn vào một nhà cung cấp duy nhất để ép chi phí tồn kho xuống mức tối thiểu, doanh nghiệp hiện đại chủ động đa dạng hóa nguồn cung ứng khu vực và ứng dụng hệ thống cảnh báo rủi ro thời gian thực.

Tóm lại, sự phối hợp đồng bộ giữa tầm nhìn chiến lược dài hạn, kỷ luật tài chính thận trọng, quản trị nhân sự công bằng và năng lực ứng dụng công nghệ số là nền tảng toàn diện giúp doanh nghiệp Việt Nam thúc đẩy sự phát triển bền vững. Kết luận lại, những tổ chức biết xây dựng văn hóa học tập liên tục và cải tiến sáng tạo sẽ luôn nắm giữ ưu thế vượt trội khi ranh giới ngành nghề dịch chuyển nhanh chóng trong thập kỷ tới.`;

function countWordsClient(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function getAiVerdict(aiPct: number, simPct: number): {
  headline: string;
  subline: string;
  toneClass: string;
} {
  if (aiPct >= 55) {
    return {
      headline: "Mật độ văn phong AI cao",
      subline:
        simPct >= 20
          ? "Phát hiện đồng thời nhiều đoạn mang dấu hiệu AI và trùng khớp nguồn mở."
          : "Nhiều câu có nhịp văn đều và cụm từ đặc trưng của mô hình ngôn ngữ lớn.",
      toneClass: "border-violet-200 bg-violet-50/85 text-violet-950",
    };
  }
  if (aiPct >= 25 || simPct >= 25) {
    return {
      headline: "Văn phong hỗn hợp (AI & Người viết)",
      subline:
        simPct >= 25
          ? "Có tỷ lệ trùng lặp nguồn mở đáng lưu ý kèm một số đoạn có dấu hiệu biên tập AI."
          : "Một phần đoạn văn mang dấu hiệu hỗ trợ AI hoặc cấu trúc câu đồng đều.",
      toneClass: "border-amber-200 bg-amber-50/90 text-amber-950",
    };
  }
  return {
    headline: "Văn phong tự nhiên của người viết",
    subline:
      "Độ biến thiên câu tự nhiên và tỷ lệ trùng lặp nguồn mở ở mức thấp an toàn.",
    toneClass: "border-emerald-200 bg-emerald-50/85 text-emerald-950",
  };
}

function RadialScoreRing({
  value,
  label,
  sublabel,
  strokeColor,
  isIdle = false,
}: {
  value: number;
  label: string;
  sublabel: string;
  strokeColor: string;
  isIdle?: boolean;
}) {
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const dashOffset = isIdle
    ? circumference
    : circumference * (1 - clamped / 100);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E4EAF7] bg-white p-3.5 shadow-2xs">
      <div className="relative h-[68px] w-[68px] shrink-0">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="#EDF2FC"
            strokeWidth="6.5"
          />
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke={isIdle ? "#CBD5E1" : strokeColor}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-mono text-base font-black tracking-tight"
            style={{ color: isIdle ? "#94A3B8" : strokeColor }}
          >
            {isIdle ? "--%" : `${clamped}%`}
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs font-extrabold text-[#06162D]">{label}</div>
        <div className="mt-0.5 text-[11px] leading-snug text-[#5C6884]">
          {sublabel}
        </div>
      </div>
    </div>
  );
}

export function PlagiarismCheckerSection() {
  const [pastedText, setPastedText] = useState<string>("");
  const [isEditing, setIsEditing] = useState<boolean>(true);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const [quota, setQuota] = useState<QuotaApiResponse | null>(null);
  const [quotaLoading, setQuotaLoading] = useState<boolean>(true);

  const [checking, setChecking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlagiarismCheckPublicDto | null>(null);

  const rightPanelRef = useRef<HTMLDivElement | null>(null);

  const fetchQuota = useCallback(async () => {
    try {
      const res = await fetch("/api/plagiarism/quota", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as QuotaApiResponse;
      if (json.ok) {
        setQuota(json);
      }
    } catch {
      // Non-fatal
    } finally {
      setQuotaLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchQuota();
    try {
      const saved = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && saved.trim()) {
        setPastedText(saved);
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [fetchQuota]);

  const handleSavePendingBeforeLogin = () => {
    try {
      if (pastedText.trim()) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, pastedText);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handlePasteFromClipboard = async () => {
    setClipboardNotice(null);
    setErrorMsg(null);
    try {
      if (!navigator.clipboard?.readText) {
        setClipboardNotice("Trình duyệt không hỗ trợ đọc tự động — hãy bấm Ctrl+V trực tiếp vào ô văn bản.");
        return;
      }
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setClipboardNotice("Bộ nhớ tạm hiện đang trống.");
        return;
      }
      setPastedText(clip);
      setIsEditing(true);
    } catch {
      setClipboardNotice("Vui lòng bấm Ctrl+V (hoặc Cmd+V) trực tiếp vào ô soạn thảo bên dưới.");
    }
  };

  const handleLoadSample = (sample: string) => {
    setPastedText(sample);
    setResult(null);
    setIsEditing(true);
    setErrorMsg(null);
    setClipboardNotice(null);
  };

  const handleClear = () => {
    setPastedText("");
    setResult(null);
    setIsEditing(true);
    setErrorMsg(null);
    setClipboardNotice(null);
  };

  const handleRunScan = async () => {
    setErrorMsg(null);
    setClipboardNotice(null);

    const wc = countWordsClient(pastedText);
    if (wc < 15) {
      setErrorMsg(
        "Vui lòng dán hoặc gõ tối thiểu 15 từ để hệ thống phân tích đạo văn nguồn mở & văn phong AI."
      );
      return;
    }

    setChecking(true);
    try {
      const res = await fetch("/api/plagiarism/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: pastedText.trim(),
        }),
      });

      const data = (await res.json().catch(() => null)) as
        | { ok: true; result: PlagiarismCheckPublicDto }
        | { ok: false; error?: string }
        | null;

      if (!res.ok || !data || !data.ok) {
        setErrorMsg(
          (data && "error" in data && data.error) ||
            "Không thể thực hiện phân tích lúc này. Vui lòng thử lại sau vài giây."
        );
        return;
      }

      setResult(data.result);
      setIsEditing(false);
      void fetchQuota();

      // On mobile stacked view, gently scroll to show the results panel
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          rightPanelRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      }
    } catch {
      setErrorMsg(
        "Mất kết nối tới máy chủ phân tích. Vui lòng kiểm tra đường truyền và thử lại."
      );
    } finally {
      setChecking(false);
    }
  };

  const wordCount = countWordsClient(pastedText);
  const isAuthenticated = Boolean(quota?.authenticated);
  const hasFreeFullCredit = Boolean(
    quota?.authenticated &&
      (quota.isUnlimitedAdmin || quota.remainingFreeFullChecks > 0)
  );
  const providersCount = quota?.openSourceProvidersCount ?? 11;
  const wordLimitPct = Math.min(100, Math.round((wordCount / 500) * 100));

  const verdict = result
    ? getAiVerdict(result.aiDetection.detectedPct, result.overallSimilarityPct)
    : null;

  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-plagiarism-heading"
      className="v4-sec-soft border-y border-[#E5EAF5] py-14 md:py-20"
    >
      <div className="v4-wrap">
        {/* Top Heading Block */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2447E5]/20 bg-[#EEF2FC] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-[#2447E5]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              CÔNG CỤ GIẢ LẬP TURNITIN · QUÉT NGUỒN MỞ &amp; VĂN PHONG AI TRỰC TIẾP
            </span>
          </div>

          <h2
            id="v4-plagiarism-heading"
            className="mt-3.5 text-2xl font-extrabold tracking-tight text-[#06162D] sm:text-3xl md:text-[34px] md:leading-[1.2]"
          >
            Dán văn bản kiểm tra đạo văn nguồn mở &amp; tỷ lệ AI ngay tại chỗ.
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6884] sm:text-base">
            Dán trực tiếp đoạn bài viết vào khung bên trái — hệ thống đối chiếu
            song song <strong>{providersCount} kho học thuật &amp; bách khoa mở</strong>{" "}
            và trả kết quả ngay ở ô bên cạnh. Khách xem trước miễn phí{" "}
            <strong>500 từ đầu</strong> ·{" "}
            <strong className="text-[#2447E5]">
              Đăng nhập nhận 1 lượt miễn phí toàn bài &amp; tải đủ 2 báo cáo PDF
            </strong>
            .
          </p>
        </div>

        {/* Mandatory Transparent Simulation Disclaimer */}
        <div
          role="note"
          aria-label="Lưu ý công cụ giả lập Turnitin"
          className="mx-auto mt-5 max-w-5xl rounded-2xl border border-amber-200/90 bg-amber-50/85 px-4 py-2.5 text-xs leading-relaxed text-amber-950 shadow-2xs sm:px-5"
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              <strong>Lưu ý minh bạch:</strong> Đây là{" "}
              <strong className="underline decoration-amber-500/60 underline-offset-2">
                công cụ giả lập Turnitin
              </strong>{" "}
              phân tích trùng lặp nguồn mở &amp; đánh giá xác suất văn phong AI
              phục vụ tự rà soát học thuật,{" "}
              <strong>
                không phải kết quả chính thức của Turnitin hay bất kỳ đơn vị bên
                thứ ba nào
              </strong>{" "}
              (bài viết của bạn không bị lưu vào kho trường đại học).
            </p>
          </div>
        </div>

        {/* ================================================================
            GPTZERO-STYLE SIDE-BY-SIDE DOUBLE-BEZEL SPLIT STUDIO
            ================================================================ */}
        <div className="mt-6 overflow-hidden rounded-[24px] border border-[#DCE5FA] bg-white shadow-[0_0_0_5px_#EEF3FD,0_20px_48px_rgba(6,22,45,0.07)]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* ============================================================
                LEFT PANE (7 cols): DIRECT COPY-PASTE EDITOR & ANNOTATED VIEW
                ============================================================ */}
            <div className="flex flex-col bg-white lg:col-span-7 lg:border-r lg:border-[#E5EAF5]">
              {/* Editor Top Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF9] bg-[#FAFBFD] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2">
                  {result ? (
                    <div
                      role="tablist"
                      aria-label="Chế độ hiển thị văn bản"
                      className="inline-flex rounded-xl border border-[#DCE5FA] bg-white p-0.5 shadow-2xs"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={!isEditing}
                        onClick={() => setIsEditing(false)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          !isEditing
                            ? "bg-[#2447E5] text-white"
                            : "text-[#5C6884] hover:text-[#06162D]"
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Đánh dấu câu</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isEditing}
                        onClick={() => setIsEditing(true)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          isEditing
                            ? "bg-[#2447E5] text-white"
                            : "text-[#5C6884] hover:text-[#06162D]"
                        }`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Chỉnh sửa</span>
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#06162D]">
                      <Edit3 className="h-3.5 w-3.5 text-[#2447E5]" />
                      <span>Dán hoặc nhập văn bản trực tiếp</span>
                    </span>
                  )}
                </div>

                {/* Quick Paste / Sample / Clear Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8E2F8] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#06162D] transition hover:border-[#2447E5] hover:text-[#2447E5]"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5 text-[#2447E5]" />
                    <span>Dán nhanh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample(SAMPLE_EN_ESSAY_590W)}
                    className="rounded-lg border border-[#E2E9F8] bg-[#F3F6FF] px-2.5 py-1 text-[11.5px] font-bold text-[#2447E5] transition hover:bg-[#E7EEFF]"
                  >
                    Mẫu EN (&gt;500 từ)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                    className="rounded-lg border border-[#E2E9F8] bg-[#F3F6FF] px-2.5 py-1 text-[11.5px] font-bold text-[#2447E5] transition hover:bg-[#E7EEFF]"
                  >
                    Mẫu VI (&gt;500 từ)
                  </button>
                  {pastedText && (
                    <button
                      type="button"
                      onClick={handleClear}
                      aria-label="Xóa văn bản"
                      className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-[11.5px] font-semibold text-[#5C6884] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>

              {clipboardNotice && (
                <div className="border-b border-blue-100 bg-blue-50/70 px-5 py-2 text-xs font-medium text-[#1532B5]">
                  {clipboardNotice}
                </div>
              )}

              {/* Editor Canvas OR Annotated Highlight Canvas */}
              <div className="relative flex-1 min-h-[380px] sm:min-h-[440px] flex flex-col">
                {!result || isEditing ? (
                  <div className="relative flex-1 flex flex-col">
                    <textarea
                      aria-label="Văn bản kiểm tra đạo văn và AI"
                      value={pastedText}
                      onChange={(e) => {
                        setPastedText(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Dán (Ctrl+V) hoặc gõ trực tiếp đoạn tiểu luận, assignment tiếng Anh hoặc tiếng Việt vào đây (tối thiểu 15 từ) để quét nguồn mở & đánh giá văn phong AI..."
                      className="w-full flex-1 min-h-[380px] sm:min-h-[440px] resize-none bg-white px-5 py-4 text-[14.5px] leading-[1.78] text-[#06162D] placeholder:text-[#8A96B2] focus:outline-none"
                    />

                    {/* Subtle Floating Quick-Start Helper When Empty */}
                    {!pastedText && (
                      <div className="pointer-events-none absolute inset-x-5 bottom-5 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#8A96B2]">
                          Chưa có sẵn bài? Thử nhanh:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLoadSample(SAMPLE_EN_ESSAY_590W)}
                          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-[#F7F9FF] px-3 py-1 text-xs font-bold text-[#2447E5] shadow-2xs transition hover:border-[#2447E5] hover:bg-[#EEF2FC]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Assignment Quản trị EN (590 từ)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-[#F7F9FF] px-3 py-1 text-xs font-bold text-[#2447E5] shadow-2xs transition hover:border-[#2447E5] hover:bg-[#EEF2FC]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Tiểu luận tiếng Việt (560 từ)</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Annotated GPTZero-Style Highlight View */
                  <div className="flex flex-1 flex-col">
                    {/* Color Legend Strip */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#EDF1FA] bg-[#FCFDFF] px-5 py-2.5 text-[11px] font-semibold text-[#5C6884]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-violet-200 ring-1 ring-violet-400" />
                        <span>Thuần AI tạo sinh</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-amber-200 ring-1 ring-amber-400" />
                        <span>AI biên tập</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-rose-200 ring-1 ring-rose-400" />
                        <span>Trùng nguồn mở</span>
                      </span>
                    </div>

                    <div className="max-h-[460px] flex-1 overflow-y-auto px-5 py-4 text-[14.5px] leading-[1.82] text-[#06162D]">
                      <div className="whitespace-pre-wrap">
                        {result.annotatedSegments.map((seg, idx) => {
                          if (seg.highlight === "none") {
                            return <span key={idx}>{seg.text}</span>;
                          }
                          if (seg.highlight === "both") {
                            return (
                              <mark
                                key={idx}
                                title={
                                  seg.sourceIdx
                                    ? `Trùng nguồn mở #${seg.sourceIdx} & dấu hiệu văn phong AI`
                                    : "Trùng nguồn mở & dấu hiệu văn phong AI"
                                }
                                className="rounded-xs bg-fuchsia-100/95 px-0.5 text-[#06162D] decoration-fuchsia-500 underline decoration-2 underline-offset-2"
                              >
                                {seg.text}
                              </mark>
                            );
                          }
                          if (seg.highlight === "similarity") {
                            return (
                              <mark
                                key={idx}
                                title={
                                  seg.sourceIdx
                                    ? `Trùng khớp nguồn mở #${seg.sourceIdx}`
                                    : "Trùng khớp nguồn mở"
                                }
                                className="rounded-xs bg-rose-100/95 px-0.5 text-[#06162D] border-b-2 border-rose-400"
                              >
                                {seg.text}
                              </mark>
                            );
                          }
                          if (seg.highlight === "ai_only") {
                            return (
                              <mark
                                key={idx}
                                title="Đoạn câu mang đặc trưng văn phong thuần AI"
                                className="rounded-xs bg-violet-100/95 px-0.5 text-[#06162D] border-b-2 border-violet-400"
                              >
                                {seg.text}
                              </mark>
                            );
                          }
                          return (
                            <mark
                              key={idx}
                              title="Đoạn câu có dấu hiệu AI biên tập / viết lại"
                              className="rounded-xs bg-amber-100/95 px-0.5 text-[#06162D] border-b-2 border-amber-400"
                            >
                              {seg.text}
                            </mark>
                          );
                        })}
                      </div>

                      {/* 500-Word Cutoff Blurred Overflow Right Inside The Document */}
                      {result.isTruncatedTo500 && result.blurredOverflowText && (
                        <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#DCE5FA] bg-[#F8FAFF] p-4">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none select-none whitespace-pre-wrap text-[14px] leading-[1.78] text-[#334155] blur-[5px]"
                          >
                            {result.blurredOverflowText}
                          </div>

                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-white/55 via-white/85 to-white/95 px-4 text-center backdrop-blur-[2px]">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06162D] px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                              <Lock className="h-3 w-3" />
                              <span>
                                Đang che mờ{" "}
                                {result.hiddenWordCount.toLocaleString("vi-VN")}{" "}
                                từ còn lại (vượt giới hạn 500 từ ngoài trang chủ)
                              </span>
                            </span>

                            {result.mode === "GUEST_500_PREVIEW" ? (
                              <>
                                <p className="mt-1.5 max-w-md text-xs font-medium text-[#334155]">
                                  Đăng nhập miễn phí để mở khóa toàn bộ văn bản,
                                  quét không giới hạn 500 từ và tải trọn bộ 2
                                  file PDF báo cáo.
                                </p>
                                <Link
                                  href={LOGIN_REDIRECT_HREF}
                                  onClick={handleSavePendingBeforeLogin}
                                  className="v4-btn-solid v4-btn-sm mt-2.5"
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>Đăng nhập lấy kết quả đầy đủ</span>
                                </Link>
                              </>
                            ) : (
                              <>
                                <p className="mt-1.5 max-w-md text-xs font-medium text-[#334155]">
                                  Tài khoản đã dùng 1/1 lượt quét toàn bài miễn
                                  phí. Cần cố vấn chỉnh sửa hạ % AI &amp; đạo văn?
                                </p>
                                <Link
                                  href="/client/orders/new"
                                  className="v4-btn-solid v4-btn-sm mt-2.5"
                                >
                                  <span>Đăng yêu cầu chỉnh sửa chuẩn học thuật</span>
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Error Bar (if any) */}
              {errorMsg && (
                <div
                  role="alert"
                  className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 sm:mx-5"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Bottom Editor Action Bar (Word Counter + Scan CTA) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EEF9] bg-[#FAFBFD] px-4 py-3.5 sm:px-5">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-extrabold text-[#06162D]">
                      {hasFreeFullCredit
                        ? `${wordCount.toLocaleString("vi-VN")} từ`
                        : `${Math.min(wordCount, 500).toLocaleString("vi-VN")} / 500 từ`}
                    </span>

                    {hasFreeFullCredit ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        Chế độ toàn văn bản (1 lượt miễn phí)
                      </span>
                    ) : wordCount > 500 ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                        +{(wordCount - 500).toLocaleString("vi-VN")} từ vượt ngưỡng sẽ bị che mờ
                      </span>
                    ) : (
                      <span className="text-[11.5px] text-[#5C6884]">
                        Giới hạn xem trước miễn phí ngoài trang chủ
                      </span>
                    )}
                  </div>

                  {!hasFreeFullCredit && (
                    <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[#E5EAF5]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${wordLimitPct}%`,
                          backgroundColor:
                            wordCount > 500 ? "#D97706" : "#2447E5",
                        }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={checking}
                  onClick={handleRunScan}
                  className="v4-btn-solid px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {checking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang quét {providersCount} nguồn mở...</span>
                    </>
                  ) : hasFreeFullCredit ? (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Quét toàn bài &amp; Xuất 2 PDF</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Quét Đạo văn &amp; AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* ============================================================
                RIGHT PANE (5 cols): GPTZERO-STYLE LIVE DIAGNOSTICS SIDEBAR
                ============================================================ */}
            <div
              ref={rightPanelRef}
              aria-live="polite"
              className="flex flex-col bg-[#F7F9FF] p-4 sm:p-5 lg:col-span-5"
            >
              {/* Right Top Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3EAF8] pb-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>{providersCount} Cổng nguồn mở trực tuyến</span>
                </span>

                {!quotaLoading && !isAuthenticated && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#3B4A6B] ring-1 ring-[#DCE5FA]">
                    <Lock className="h-3 w-3 text-[#2447E5]" />
                    <span>Khách · 500 từ</span>
                  </span>
                )}

                {!quotaLoading && isAuthenticated && hasFreeFullCredit && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FC] px-2.5 py-1 text-[11px] font-extrabold text-[#2447E5] ring-1 ring-[#2447E5]/25">
                    <ShieldCheck className="h-3 w-3" />
                    <span>
                      {quota?.isUnlimitedAdmin
                        ? "Admin · Không giới hạn"
                        : `Còn ${quota?.remainingFreeFullChecks} lượt Full + 2 PDF`}
                    </span>
                  </span>
                )}

                {!quotaLoading && isAuthenticated && !hasFreeFullCredit && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    <span>Đã dùng 1/1 lượt PDF</span>
                  </span>
                )}
              </div>

              {/* STATE 1: SCANNING PROGRESS */}
              {checking ? (
                <div className="flex flex-1 flex-col justify-center py-8">
                  <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2447E5]">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-[#06162D]">
                          Đang phân tích văn bản trực tiếp...
                        </div>
                        <div className="text-xs text-[#5C6884]">
                          Thường hoàn tất trong 3–8 giây
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 text-xs text-[#3B4A6B]">
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#2447E5]" />
                        <span>
                          01. Đo nhịp câu (Burstiness), Entropy &amp; dấu hiệu LLM
                        </span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-violet-500" />
                        <span>
                          02. Truy vấn song song Crossref, OpenAlex, Semantic
                          Scholar, arXiv, DOAJ, Europe PMC, Zenodo, HAL &amp;
                          Wikipedia
                        </span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                        <span>
                          03. Tô màu câu nghi vấn &amp; tổng hợp tỷ lệ phần trăm
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : !result ? (
                /* STATE 2: IDLE / READY PREVIEW */
                <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-4">
                      <div className="text-xs font-extrabold tracking-wide text-[#5C6884] uppercase">
                        Bảng kết quả đối chiếu tức thì
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6884]">
                        Dán đoạn văn bản vào ô bên trái và bấm{" "}
                        <strong className="text-[#06162D]">
                          Quét Đạo văn &amp; AI
                        </strong>{" "}
                        — hệ thống sẽ phân loại xác suất AI, tìm nguồn mở trùng
                        khớp và đánh dấu trực tiếp từng câu nghi vấn.
                      </p>
                    </div>

                    {/* Preview Dual Rings */}
                    <div className="grid grid-cols-2 gap-3">
                      <RadialScoreRing
                        value={0}
                        label="Văn phong AI"
                        sublabel="Thuần AI & AI biên tập"
                        strokeColor="#7C3AED"
                        isIdle
                      />
                      <RadialScoreRing
                        value={0}
                        label="Trùng nguồn mở"
                        sublabel="Học thuật & Internet"
                        strokeColor="#2447E5"
                        isIdle
                      />
                    </div>

                    {/* Open-Source Coverage Badges */}
                    <div className="rounded-2xl border border-[#E4EAF7] bg-white p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#06162D] uppercase">
                        <Globe className="h-3.5 w-3.5 text-[#2447E5]" />
                        <span>Nguồn mở đang mở truy cập rà soát</span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {OPEN_SOURCE_INDEX_LABELS.map((name) => (
                          <span
                            key={name}
                            className="rounded-full border border-[#E4EAF7] bg-[#F7F9FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3B4A6B]"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Previous Free Report Quick Download (if logged in & already generated) */}
                    {isAuthenticated && quota?.lastReport && (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 text-xs text-emerald-950">
                        <div className="flex items-center gap-2 font-extrabold">
                          <FileCheck2 className="h-4 w-4 text-emerald-700" />
                          <span>Báo cáo miễn phí gần nhất của bạn</span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-emerald-900">
                          Trùng lặp{" "}
                          <strong>{quota.lastReport.overallSimilarityPct}%</strong>{" "}
                          · AI{" "}
                          <strong>{quota.lastReport.aiDetectedPct}%</strong> (
                          {quota.lastReport.totalWords.toLocaleString("vi-VN")}{" "}
                          từ)
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <a
                            href={quota.lastReport.similarityPdfDownloadUrl}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Tải PDF Trùng lặp</span>
                          </a>
                          <a
                            href={quota.lastReport.aiPdfDownloadUrl}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Tải PDF Văn phong AI</span>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Guest Bottom Benefit Hint */}
                  {!isAuthenticated && (
                    <div className="rounded-2xl border border-[#2447E5]/20 bg-[#EEF3FF] p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Đăng nhập nhận ngay 1 lượt quét toàn bài miễn phí
                      </div>
                      <p className="mt-1 leading-relaxed text-[#475569]">
                        Không giới hạn 500 từ, không che mờ văn bản và tải trọn
                        bộ <strong>2 file báo cáo PDF</strong> (Trùng lặp + Văn
                        phong AI).
                      </p>
                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#2447E5] hover:underline"
                      >
                        <span>Đăng nhập bằng Google ngay →</span>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                /* STATE 3: INSTANT GPTZERO-STYLE ANALYSIS RESULTS */
                <div className="mt-3.5 flex flex-1 flex-col justify-between gap-3.5">
                  <div className="space-y-3.5">
                    {/* 1. Verdict Classification Card */}
                    {verdict && (
                      <div
                        className={`rounded-2xl border p-3.5 ${verdict.toneClass}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-extrabold tracking-wide uppercase opacity-75">
                              Phân loại tổng hợp
                            </div>
                            <h3 className="mt-0.5 text-base font-black leading-snug">
                              {verdict.headline}
                            </h3>
                          </div>
                          <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#06162D] ring-1 ring-black/5">
                            {result.analyzedWords}/{result.totalWords} từ
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed opacity-90">
                          {verdict.subline}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold opacity-80">
                          <span>
                            Đối chiếu{" "}
                            <strong>{result.queriedProviders.length}</strong>{" "}
                            cổng nguồn mở ({result.candidateSourcesEvaluated}{" "}
                            tài liệu)
                          </span>
                          <span className="font-mono">
                            #{result.submissionId.slice(-8)}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 2. 3-Segment GPTZero Probability Breakdown Bar */}
                    <div className="rounded-2xl border border-[#E4EAF7] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-[#06162D]">
                        <span>Phân rã xác suất câu chữ</span>
                        <span className="font-mono text-[#5C6884]">
                          {result.aiDetection.flaggedSpans} đoạn nghi vấn AI
                        </span>
                      </div>

                      <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        {result.aiDetection.aiOnlyPct > 0 && (
                          <div
                            style={{ width: `${result.aiDetection.aiOnlyPct}%` }}
                            className="h-full bg-violet-600 transition-all duration-500"
                            title={`Thuần AI: ${result.aiDetection.aiOnlyPct}%`}
                          />
                        )}
                        {result.aiDetection.aiRevisedPct > 0 && (
                          <div
                            style={{
                              width: `${result.aiDetection.aiRevisedPct}%`,
                            }}
                            className="h-full bg-amber-500 transition-all duration-500"
                            title={`AI biên tập: ${result.aiDetection.aiRevisedPct}%`}
                          />
                        )}
                        <div
                          style={{ width: `${result.humanPct}%` }}
                          className="h-full bg-emerald-500 transition-all duration-500"
                          title={`Người viết: ${result.humanPct}%`}
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-violet-50/80 px-2 py-1.5">
                          <div className="font-mono text-sm font-black text-violet-700">
                            {result.aiDetection.aiOnlyPct}%
                          </div>
                          <div className="text-[10.5px] font-semibold text-violet-900">
                            Thuần AI
                          </div>
                        </div>
                        <div className="rounded-xl bg-amber-50/80 px-2 py-1.5">
                          <div className="font-mono text-sm font-black text-amber-700">
                            {result.aiDetection.aiRevisedPct}%
                          </div>
                          <div className="text-[10.5px] font-semibold text-amber-900">
                            AI biên tập
                          </div>
                        </div>
                        <div className="rounded-xl bg-emerald-50/80 px-2 py-1.5">
                          <div className="font-mono text-sm font-black text-emerald-700">
                            {result.humanPct}%
                          </div>
                          <div className="text-[10.5px] font-semibold text-emerald-900">
                            Người viết
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Dual Radial Score Rings */}
                    <div className="grid grid-cols-2 gap-3">
                      <RadialScoreRing
                        value={result.aiDetection.detectedPct}
                        label="Tổng văn phong AI"
                        sublabel={`${result.aiDetection.flaggedSpans} đoạn nghi vấn`}
                        strokeColor={
                          result.aiDetection.detectedPct >= 45
                            ? "#7C3AED"
                            : result.aiDetection.detectedPct >= 20
                              ? "#D97706"
                              : "#059669"
                        }
                      />
                      <RadialScoreRing
                        value={result.overallSimilarityPct}
                        label="Trùng nguồn mở"
                        sublabel={`${result.matchedWords} từ trùng khớp`}
                        strokeColor={
                          result.overallSimilarityPct >= 40
                            ? "#DC2626"
                            : result.overallSimilarityPct >= 20
                              ? "#D97706"
                              : "#2447E5"
                        }
                      />
                    </div>

                    {/* 4. Matched Open Sources List */}
                    <div className="rounded-2xl border border-[#E4EAF7] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold tracking-wide text-[#06162D] uppercase">
                          Nguồn mở đối chiếu trùng khớp
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C6884]">
                          {result.topSources.length} nguồn
                        </span>
                      </div>

                      {result.topSources.length === 0 ? (
                        <p className="mt-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800">
                          Không phát hiện đoạn trùng khớp đáng kể trên{" "}
                          {result.queriedProviders.length} cổng nguồn mở đã rà
                          soát.
                        </p>
                      ) : (
                        <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                          {result.topSources.map((src, idx) => {
                            const safeHref =
                              src.url && /^https?:\/\//i.test(src.url)
                                ? src.url
                                : null;
                            return (
                              <li
                                key={`${src.name}-${idx}`}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF1FA] bg-[#FAFBFD] px-2.5 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  {safeHref ? (
                                    <a
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex max-w-full items-center gap-1 truncate font-bold text-[#06162D] hover:text-[#2447E5] hover:underline"
                                    >
                                      <span className="truncate">
                                        #{idx + 1} · {src.name}
                                      </span>
                                      <ExternalLink className="h-3 w-3 shrink-0 text-[#2447E5]" />
                                    </a>
                                  ) : (
                                    <div className="truncate font-bold text-[#06162D]">
                                      #{idx + 1} · {src.name}
                                    </div>
                                  )}
                                  <div className="text-[10.5px] text-[#5C6884]">
                                    {src.category}
                                    {src.matched_words
                                      ? ` · ${src.matched_words} từ khớp`
                                      : ""}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-lg bg-[#EEF2FC] px-2 py-0.5 font-mono text-xs font-extrabold text-[#2447E5]">
                                  {Math.round(src.pct)}%
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {result.hiddenSourcesCount > 0 && (
                        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#F3F6FF] px-2.5 py-1.5 text-[11px] font-bold text-[#2447E5]">
                          <Lock className="h-3 w-3 shrink-0" />
                          <span>
                            +{result.hiddenSourcesCount} nguồn trùng lặp khác
                            được mở khi đăng nhập
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 5. Integrity Flags Compact Notice */}
                    {result.integrityFlags.length > 0 ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-950">
                        <strong>Cảnh báo toàn vẹn ký tự:</strong>{" "}
                        {result.integrityFlags
                          .map((f) => `${f.flag_type} (${f.count})`)
                          .join(" · ")}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[#5C6884]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          0 cờ gian lận ký tự ẩn hoặc thay thế ký tự Cyrillic.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 6. BOTTOM ACTION / 2-PDF DOWNLOAD OR LOGIN CONVERSION BOX */}
                  {result.canDownloadPdfs &&
                  result.similarityPdfDownloadUrl &&
                  result.aiPdfDownloadUrl ? (
                    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-[#EEF3FF] p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>ĐÃ MỞ KHÓA ĐẦY ĐỦ 2 FILE BÁO CÁO PDF</span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={result.similarityPdfDownloadUrl}
                            className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              Tải PDF Trùng lặp ({result.overallSimilarityPct}%)
                            </span>
                          </a>
                          {result.similarityPdfViewUrl && (
                            <a
                              href={result.similarityPdfViewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="v4-btn-outline v4-btn-sm"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Xem</span>
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={result.aiPdfDownloadUrl}
                            className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              Tải PDF Văn phong AI (
                              {result.aiDetection.detectedPct}%)
                            </span>
                          </a>
                          {result.aiPdfViewUrl && (
                            <a
                              href={result.aiPdfViewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="v4-btn-outline v4-btn-sm"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Xem</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 text-center">
                        <Link
                          href="/client/orders/new"
                          className="text-[11.5px] font-bold text-[#2447E5] hover:underline"
                        >
                          Cần cố vấn chuyên ngành hạ % đạo văn &amp; nhân hóa
                          văn phong AI? Đặt yêu cầu →
                        </Link>
                      </div>
                    </div>
                  ) : result.mode === "GUEST_500_PREVIEW" ? (
                    <div className="rounded-2xl border border-[#2447E5]/25 bg-gradient-to-br from-[#EEF3FF] to-white p-4">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#06162D]">
                        <Lock className="h-4 w-4 text-[#2447E5]" />
                        <span>Đăng nhập để lấy kết quả đầy đủ &amp; 2 file PDF</span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[#5C6884]">
                        Đăng nhập Google 1-chạm để nhận{" "}
                        <strong className="text-[#06162D]">
                          1 lần miễn phí kiểm tra toàn văn bản
                        </strong>{" "}
                        (mở khóa toàn bộ phần che mờ sau 500 từ) và tải về đủ 2
                        file báo cáo PDF.
                      </p>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] font-semibold text-[#5C6884]">
                        <div className="flex items-center gap-1.5 rounded-lg border border-dashed border-[#CBD7F5] bg-white px-2.5 py-1.5">
                          <Lock className="h-3 w-3 text-[#8A96B2]" />
                          <span className="truncate">Similarity_Report.pdf</span>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-lg border border-dashed border-[#CBD7F5] bg-white px-2.5 py-1.5">
                          <Lock className="h-3 w-3 text-[#8A96B2]" />
                          <span className="truncate">AI_Writing_Report.pdf</span>
                        </div>
                      </div>

                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="v4-btn-solid mt-3 w-full justify-center py-2.5 text-xs sm:text-sm"
                      >
                        <Lock className="h-4 w-4" />
                        <span>Đăng nhập lấy kết quả đầy đủ</span>
                      </Link>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Đã dùng 1/1 lượt xuất 2 file PDF miễn phí
                      </div>
                      <p className="mt-1 leading-relaxed text-[#5C6884]">
                        Cần hỗ trợ chỉnh sửa, viết lại chuẩn học thuật để hạ tỷ
                        lệ trùng lặp &amp; AI?
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {quota?.lastReport && (
                          <>
                            <a
                              href={quota.lastReport.similarityPdfDownloadUrl}
                              className="v4-btn-outline v4-btn-sm"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>PDF Trùng lặp cũ</span>
                            </a>
                            <a
                              href={quota.lastReport.aiPdfDownloadUrl}
                              className="v4-btn-outline v4-btn-sm"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>PDF AI cũ</span>
                            </a>
                          </>
                        )}
                        <Link
                          href="/client/orders/new"
                          className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                        >
                          <span>Đặt cố vấn sửa bài →</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PlagiarismCheckerSection;
