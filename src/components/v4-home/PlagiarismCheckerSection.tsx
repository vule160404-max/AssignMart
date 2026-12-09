"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clipboard,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import "@/styles/turnitin-studio.css";
import {
  extractFileTextInBrowser,
  generateBrowserTurnitinSimPdfBlob,
  runBrowserOpenSourceAndAiScan,
} from "@/modules/plagiarism/browser-plagiarism-engine";
import { prewarmBrowserNeuralAi } from "@/modules/plagiarism/browser-neural-ai";
import type { RichDocBlock } from "@/modules/plagiarism/turnitin-pdf-builder";
import { isVietnameseDocumentText } from "@/modules/plagiarism/language-utils";
import type { PlagiarismCheckPublicDto } from "@/modules/plagiarism/turnitin-sim.service";

export interface QuotaLastReportDto {
  reportId: string;
  originalFilename: string;
  submissionId: string;
  submissionDate: string;
  overallSimilarityPct: number;
  aiDetectedPct: number | null;
  aiBlockedForVietnameseFile?: boolean;
  totalWords: number;
  createdAt: string;
  similarityPdfViewUrl: string;
  similarityPdfDownloadUrl: string;
  aiPdfViewUrl: string | null;
  aiPdfDownloadUrl: string | null;
}

export interface QuotaApiResponse {
  ok: boolean;
  authenticated: boolean;
  serviceOnline: boolean;
  engineMode?: "LOCAL_PYTHON" | "CLOUD_OPEN_SOURCE";
  openSourceProvidersCount?: number;
  guestWordLimit: number;
  freeChecksLimit: number;
  freeChecksUsed: number;
  remainingFreeFullChecks: number;
  paidChecksCount?: number;
  fullCheckPriceVnd?: number;
  availableBalance?: number;
  canAffordFullCheck?: boolean;
  isUnlimitedAdmin: boolean;
  user: {
    publicCode: string;
    username: string | null;
    displayAlias: string;
    role: string;
  } | null;
  lastReport: QuotaLastReportDto | null;
}

export interface PlagiarismCheckerSectionProps {
  surface?: "public-tab" | "portal";
  initialQuota?: QuotaApiResponse | null;
}

interface ExtractedPickedFile {
  file: File;
  text: string;
  wordCount: number;
  isVietnamese: boolean;
  richBlocks?: RichDocBlock[];
  fileSizeBytes?: number;
}

interface InlineTopupQr {
  qrImageUrl: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  addInfo: string;
}

const SESSION_STORAGE_KEY = "am_pending_plagiarism_text";
const DRAFT_STORAGE_KEY = "am_draft_plagiarism_text";
const LOGIN_REDIRECT_HREF = "/login?redirect=%2Fclient%2Fcheck-turnitin";
const PORTAL_TURNITIN_HREF = "/client/check-turnitin";
const GUEST_PREVIEW_WORD_LIMIT = 250;
const DEFAULT_CHECK_PRICE_VND = 25_000;
const TOPUP_PRESETS = [
  { amount: 25_000, label: "25.000đ", sub: "1 lượt" },
  { amount: 50_000, label: "50.000đ", sub: "2 lượt" },
  { amount: 100_000, label: "100.000đ", sub: "4 lượt" },
] as const;

const SCAN_PHASES = [
  "Đang khởi chạy mô hình Neural AI (TMR-RoBERTa) & phân tích câu...",
  "Đang quét trực tiếp 16+ kho học thuật, luận văn & nguồn mở toàn cầu...",
  "Đang so khớp 3 tầng (nguyên văn, biến thể, paraphrase) & dựng báo cáo...",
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
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    const isSpace = c === 32 || c === 10 || c === 13 || c === 9 || c === 160;
    if (isSpace) {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      count += 1;
    }
  }
  return count;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatVnd(amount: number): string {
  return `${Math.max(0, Math.round(amount)).toLocaleString("vi-VN")}đ`;
}

function createClientIdempotencyKey(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  return `chk_${Date.now().toString(36)}_${rand}`;
}

function hasSessionHintCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === "am_has_session=1");
}

function getCleanVerdict(
  aiPct: number | null,
  simPct: number,
  aiBlockedForVnFile: boolean,
  belowThreshold = false,
  lowScoreMasked = false
): {
  headline: string;
  subline: string;
  accentColor: string;
} {
  if (aiBlockedForVnFile) {
    if (simPct >= 25) {
      return {
        headline: "Phát hiện trùng lặp nguồn mở đáng lưu ý",
        subline:
          "Đã hoàn tất đối chiếu đạo văn nguồn mở toàn bài cho tệp tiếng Việt (tệp tải lên tiếng Việt không chạy kiểm tra AI).",
        accentColor: "#D97706",
      };
    }
    return {
      headline: "Tỷ lệ trùng lặp nguồn mở ở mức thấp",
      subline:
        "Đã hoàn tất đối chiếu đạo văn nguồn mở toàn bài cho tệp tiếng Việt (chế độ dán văn bản vẫn hỗ trợ check AI tiếng Việt).",
      accentColor: "#15803D",
    };
  }

  if (belowThreshold) {
    return {
      headline: "Chưa đủ 300 từ văn xuôi chuẩn Turnitin",
      subline:
        "Turnitin yêu cầu tối thiểu 300 từ văn xuôi liền mạch (không tính bảng, gạch đầu dòng, trích dẫn, tài liệu tham khảo) để xuất tỷ lệ AI.",
      accentColor: "#6B7280",
    };
  }

  if (lowScoreMasked) {
    return {
      headline: "Dưới ngưỡng 20% (Ẩn theo chuẩn Turnitin *%)",
      subline:
        "Theo chuẩn Turnitin, tỷ lệ 1%–19% được ẩn dưới dạng *% và không tô màu để tránh báo oan văn bản do người viết.",
      accentColor: "#15803D",
    };
  }

  const safeAi = aiPct ?? 0;
  if (safeAi >= 55) {
    return {
      headline: "Văn bản mang nhiều dấu hiệu AI",
      subline:
        simPct >= 20
          ? "Phát hiện đồng thời mật độ văn phong AI cao và nhiều đoạn trùng khớp nguồn mở."
          : "Cửa sổ trượt Neural AIW-2/AIR-1 phát hiện cấu trúc đặc trưng của mô hình ngôn ngữ lớn.",
      accentColor: "#DC2626",
    };
  }
  if (safeAi >= 20 || simPct >= 25) {
    return {
      headline: "Văn phong hỗn hợp AI và người viết",
      subline:
        simPct >= 25
          ? "Có tỷ lệ trùng lặp nguồn mở đáng lưu ý đi kèm một số đoạn có dấu hiệu AI."
          : "Một số đoạn văn xuôi có dấu hiệu AI hoặc AI paraphrase xen kẽ phần người tự viết.",
      accentColor: "#D97706",
    };
  }
  return {
    headline: "Văn bản chủ yếu do người viết",
    subline:
      "Nhịp độ câu tự nhiên, độ biến thiên từ vựng tốt và tỷ lệ trùng lặp nguồn mở thấp.",
    accentColor: "#15803D",
  };
}

/**
 * ZeroGPT-inspired 180-degree precision semicircular dial with smooth count-up.
 * Calm monochrome track, traffic-light semantic stroke, crisp tabular numbers.
 */
function ZeroGptGauge({
  value,
  label,
  isIdle = false,
  displayTextOverride,
}: {
  value: number | null;
  label: string;
  isIdle?: boolean;
  displayTextOverride?: string | null;
}) {
  const target = isIdle || value === null ? 0 : Math.max(0, Math.min(100, Math.round(value)));
  const [displayValue, setDisplayValue] = useState<number>(target);

  useEffect(() => {
    if (isIdle || value === null) {
      setDisplayValue(0);
      return;
    }
    let frameId = 0;
    const duration = 560;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayValue(Math.round(from + (target - from) * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, isIdle, value]);

  const radius = 76;
  const arcLen = Math.PI * radius; // semicircle length
  const strokeDashoffset =
    isIdle || value === null || displayTextOverride === "--%"
      ? arcLen
      : displayTextOverride === "*%"
        ? arcLen * 0.88
        : arcLen * (1 - target / 100);

  const strokeColor =
    isIdle || value === null || displayTextOverride === "--%"
      ? "#D1D5DB"
      : displayTextOverride === "*%"
        ? "#16A34A"
        : target >= 55
          ? "#DC2626"
          : target >= 20
            ? "#D97706"
            : "#16A34A";

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[106px] w-[188px]">
        <svg viewBox="0 0 188 106" className="h-full w-full overflow-visible" aria-hidden="true">
          <path
            d="M 18 94 A 76 76 0 0 1 170 94"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 18 94 A 76 76 0 0 1 170 94"
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={strokeDashoffset}
            className="ts-gauge-arc"
          />
        </svg>

        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span
            className="text-[32px] font-bold leading-none tracking-tight tabular-nums"
            style={{
              color:
                isIdle || value === null || displayTextOverride === "--%"
                  ? "#9CA3AF"
                  : "#111827",
            }}
          >
            {displayTextOverride
              ? displayTextOverride
              : isIdle || value === null
                ? "--%"
                : `${displayValue}%`}
          </span>
          <span className="mt-1.5 text-[12px] font-medium text-[#6B7280]">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}

export function PlagiarismCheckerSection({
  surface = "public-tab",
  initialQuota = null,
}: PlagiarismCheckerSectionProps = {}) {
  const isPortalSurface = surface === "portal";
  const [inputMode, setInputMode] = useState<"paste" | "file">(
    isPortalSurface ? "file" : "paste"
  );
  const [pastedText, setPastedText] = useState<string>("");
  const [pickedFileInfo, setPickedFileInfo] = useState<ExtractedPickedFile | null>(null);
  const [extractingFile, setExtractingFile] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [isEditing, setIsEditing] = useState<boolean>(true);
  const [highlightFilter, setHighlightFilter] = useState<"all" | "ai" | "sim">("all");
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const [quota, setQuota] = useState<QuotaApiResponse | null>(initialQuota);
  const [checking, setChecking] = useState<boolean>(false);
  const [scanPhaseIdx, setScanPhaseIdx] = useState<number>(0);
  const [liveScanStatus, setLiveScanStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlagiarismCheckPublicDto | null>(null);
  const [lastChargedVnd, setLastChargedVnd] = useState<number | null>(null);

  // Inline VietQR top-up drawer (right rail) when balance < 25,000đ
  const [showTopupPanel, setShowTopupPanel] = useState<boolean>(false);
  const [topupAmount, setTopupAmount] = useState<number>(DEFAULT_CHECK_PRICE_VND);
  const [topupQr, setTopupQr] = useState<InlineTopupQr | null>(null);
  const [topupLoading, setTopupLoading] = useState<boolean>(false);
  const [topupVerifying, setTopupVerifying] = useState<boolean>(false);
  const [topupNotice, setTopupNotice] = useState<{ type: "ok" | "err" | "info"; text: string } | null>(null);
  const [topupBaseline, setTopupBaseline] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Client-side generated Blob PDF URLs (0 ms Vercel Fluid CPU)
  const [blobSimPdfUrl, setBlobSimPdfUrl] = useState<string | null>(null);
  const [blobAiPdfUrl, setBlobAiPdfUrl] = useState<string | null>(null);
  const [buildingPdfs, setBuildingPdfs] = useState<boolean>(false);
  // Progressive DOM windowing for huge 10k-30k word highlighted documents (prevents 4,000-node mount freeze!)
  const [visibleSegCount, setVisibleSegCount] = useState<number>(240);
  const pdfBuildGenRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rightPanelRef = useRef<HTMLDivElement | null>(null);
  const highlightScrollRef = useRef<HTMLDivElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const draftHydratedRef = useRef<boolean>(false);

  const clearBlobUrls = useCallback(() => {
    pdfBuildGenRef.current += 1;
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current = [];
    setBlobSimPdfUrl(null);
    setBlobAiPdfUrl(null);
    setBuildingPdfs(false);
  }, []);

  const buildPdfsInBackground = useCallback(
    (scanResult: PlagiarismCheckPublicDto, authorLabel: string) => {
      const gen = pdfBuildGenRef.current + 1;
      pdfBuildGenRef.current = gen;
      setBuildingPdfs(true);

      // Yield 2 frames so React paints the scan results & gauge smoothly before PDF layout begins
      setTimeout(() => {
        void (async () => {
          try {
            const simBlob = await generateBrowserTurnitinSimPdfBlob({
              type: "similarity",
              result: scanResult,
              author: authorLabel,
            });
            if (pdfBuildGenRef.current !== gen) return;
            const simUrl = URL.createObjectURL(simBlob);
            blobUrlsRef.current.push(simUrl);
            setBlobSimPdfUrl(simUrl);

            if (!scanResult.aiBlockedForVietnameseFile) {
              // Yield a frame between the 2 PDFs so scrolling/clicks stay responsive
              await new Promise((r) => setTimeout(r, 16));
              if (pdfBuildGenRef.current !== gen) return;
              const aiBlob = await generateBrowserTurnitinSimPdfBlob({
                type: "ai",
                result: scanResult,
                author: authorLabel,
              });
              if (pdfBuildGenRef.current !== gen) return;
              const aiUrl = URL.createObjectURL(aiBlob);
              blobUrlsRef.current.push(aiUrl);
              setBlobAiPdfUrl(aiUrl);
            }
          } catch {
            // Non-fatal: user still has full interactive web report
          } finally {
            if (pdfBuildGenRef.current === gen) {
              setBuildingPdfs(false);
            }
          }
        })();
      }, 32);
    },
    []
  );

  useEffect(() => {
    setVisibleSegCount(240);
    if (result && !isEditing && highlightScrollRef.current) {
      highlightScrollRef.current.scrollTop = 0;
    }
  }, [result, isEditing]);

  useEffect(() => {
    return () => {
      clearBlobUrls();
    };
  }, [clearBlobUrls]);

  // Quiet phase text cycle while scanning
  useEffect(() => {
    if (!checking) {
      setScanPhaseIdx(0);
      setLiveScanStatus(null);
      return;
    }
    const timer = setInterval(() => {
      setScanPhaseIdx((prev) => (prev + 1) % SCAN_PHASES.length);
    }, 1700);
    return () => clearInterval(timer);
  }, [checking]);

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
    }
  }, []);

  useEffect(() => {
    if (!initialQuota && hasSessionHintCookie()) {
      void fetchQuota();
    }

    try {
      const saved = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && saved.trim()) {
        setPastedText(saved);
        if (isPortalSurface) {
          setInputMode("paste");
        }
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        const draft = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (draft && draft.trim()) {
          setPastedText(draft);
        }
      }
    } catch {
      // Ignore storage restrictions
    } finally {
      draftHydratedRef.current = true;
    }
  }, [fetchQuota, initialQuota, isPortalSurface]);

  // Debounced draft persistence (avoids 75KB synchronous sessionStorage writes on every keystroke)
  useEffect(() => {
    if (!draftHydratedRef.current) return;
    const timer = setTimeout(() => {
      try {
        if (pastedText.trim()) {
          window.sessionStorage.setItem(DRAFT_STORAGE_KEY, pastedText.slice(0, 60_000));
        } else {
          window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [pastedText]);

  const isAuthenticated = Boolean(quota?.authenticated);
  const isUnlimitedAdmin = Boolean(quota?.isUnlimitedAdmin);
  const checkPriceVnd = quota?.fullCheckPriceVnd ?? DEFAULT_CHECK_PRICE_VND;
  const availableBalance = quota?.availableBalance ?? 0;
  const canAffordFullCheck = Boolean(
    isAuthenticated && (isUnlimitedAdmin || availableBalance >= checkPriceVnd)
  );
  const activeMode: "paste" | "file" =
    isPortalSurface && isAuthenticated ? inputMode : "paste";
  const pastedIsVietnamese = useMemo(() => {
    if (!pastedText) return false;
    const sample = pastedText.length > 4000 ? pastedText.slice(0, 4000) : pastedText;
    return sample.trim() ? isVietnameseDocumentText(sample) : false;
  }, [pastedText]);

  const generateInlineTopupQr = useCallback(
    async (amountVnd: number) => {
      setTopupLoading(true);
      setTopupNotice(null);
      setTopupAmount(amountVnd);
      try {
        const res = await fetch("/api/wallet/topup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: amountVnd }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          setTopupNotice({
            type: "err",
            text: data?.error || "Không thể tạo mã VietQR lúc này. Vui lòng thử lại.",
          });
          return;
        }
        setTopupBaseline(availableBalance);
        setTopupQr({
          qrImageUrl: data.qrImageUrl,
          bankCode: data.bankCode,
          bankName: data.bankName,
          accountNumber: data.accountNumber,
          accountHolder: data.accountHolder,
          amount: data.amount ?? amountVnd,
          addInfo: data.addInfo,
        });
      } catch {
        setTopupNotice({
          type: "err",
          text: "Lỗi kết nối khi tạo mã VietQR. Vui lòng thử lại.",
        });
      } finally {
        setTopupLoading(false);
      }
    },
    [availableBalance]
  );

  const openTopupPanel = useCallback(
    (suggestedAmount?: number) => {
      const missing = Math.max(checkPriceVnd, checkPriceVnd - availableBalance);
      const initialAmt =
        suggestedAmount ??
        (missing <= 25_000 ? 25_000 : missing <= 50_000 ? 50_000 : 100_000);
      setShowTopupPanel(true);
      setErrorMsg(null);
      void generateInlineTopupQr(initialAmt);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          rightPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    },
    [availableBalance, checkPriceVnd, generateInlineTopupQr]
  );

  const handleVerifyTopup = async () => {
    setTopupVerifying(true);
    setTopupNotice(null);
    try {
      const res = await fetch("/api/wallet/topup/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          triggerScan: true,
          baselineBalance: topupBaseline ?? availableBalance,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTopupNotice({
          type: "err",
          text: data?.error || "Không thể kiểm tra giao dịch lúc này.",
        });
        return;
      }

      const nextBal =
        typeof data.availableBalance === "number"
          ? data.availableBalance
          : availableBalance;

      setQuota((prev) =>
        prev
          ? {
              ...prev,
              availableBalance: nextBal,
              canAffordFullCheck: prev.isUnlimitedAdmin || nextBal >= checkPriceVnd,
            }
          : prev
      );

      if (data.credited && typeof data.deltaVnd === "number" && data.deltaVnd > 0) {
        setTopupNotice({
          type: "ok",
          text: `Đã nhận +${formatVnd(data.deltaVnd)}. Số dư khả dụng hiện tại: ${formatVnd(nextBal)}.`,
        });
        setTopupBaseline(nextBal);
      } else if (nextBal >= checkPriceVnd) {
        setTopupNotice({
          type: "ok",
          text: `Ví hiện có ${formatVnd(nextBal)} — bạn đã đủ số dư thanh toán xuất báo cáo.`,
        });
      } else {
        setTopupNotice({
          type: "info",
          text: "Chưa thấy giao dịch mới ghi nhận. Vui lòng đợi 10–20 giây sau khi chuyển khoản rồi bấm kiểm tra lại.",
        });
      }
    } catch {
      setTopupNotice({
        type: "err",
        text: "Không thể kết nối máy chủ kiểm tra số dư.",
      });
    } finally {
      setTopupVerifying(false);
    }
  };

  const handleCopyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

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
        setClipboardNotice("Trình duyệt không hỗ trợ đọc tự động — hãy bấm Ctrl+V vào khung soạn thảo.");
        return;
      }
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setClipboardNotice("Bộ nhớ tạm đang trống.");
        return;
      }
      setInputMode("paste");
      setPastedText(clip);
      setIsEditing(true);
    } catch {
      setClipboardNotice("Vui lòng bấm Ctrl+V (hoặc Cmd+V) trực tiếp vào khung văn bản.");
    }
  };

  const handleLoadSample = (sample: string) => {
    setInputMode("paste");
    setPastedText(sample);
    setResult(null);
    setLastChargedVnd(null);
    clearBlobUrls();
    setIsEditing(true);
    setErrorMsg(null);
    setClipboardNotice(null);
  };

  const handleClear = () => {
    setPastedText("");
    setPickedFileInfo(null);
    setResult(null);
    setLastChargedVnd(null);
    clearBlobUrls();
    setIsEditing(true);
    setHighlightFilter("all");
    setErrorMsg(null);
    setClipboardNotice(null);
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectFile = async (file: File | null) => {
    setErrorMsg(null);
    setResult(null);
    setLastChargedVnd(null);
    clearBlobUrls();
    if (!file) {
      setPickedFileInfo(null);
      return;
    }
    setExtractingFile(true);
    try {
      const info = await extractFileTextInBrowser(file);
      setPickedFileInfo({
        file,
        text: info.text,
        wordCount: info.wordCount,
        isVietnamese: info.isVietnamese,
        richBlocks: info.richBlocks,
        fileSizeBytes: info.fileSizeBytes ?? file.size,
      });
      if (!info.isVietnamese) {
        // Start downloading & caching TMR-RoBERTa ONNX silently while user prepares to scan
        prewarmBrowserNeuralAi();
      }
      setIsEditing(true);
    } catch (err) {
      setPickedFileInfo(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể đọc tệp tải lên. Vui lòng thử lại."
      );
    } finally {
      setExtractingFile(false);
    }
  };

  const handleRunFullEnglishPasteScan = async () => {
    setErrorMsg(null);
    setClipboardNotice(null);
    clearBlobUrls();

    if (!canAffordFullCheck) {
      openTopupPanel();
      return;
    }

    const cleaned = pastedText.trim();
    const wc = countWordsClient(cleaned);
    if (wc < 15) {
      setErrorMsg("Vui lòng dán tối thiểu 15 từ để phân tích.");
      return;
    }
    if (isVietnameseDocumentText(cleaned)) {
      setErrorMsg(
        "Xuất full 2 PDF (Đạo văn + AI) áp dụng cho bài tiếng Anh. Với tiếng Việt, bạn có thể dán kiểm tra AI miễn phí theo từng đoạn 250 từ."
      );
      return;
    }

    setShowTopupPanel(false);
    setChecking(true);
    try {
      const qRes = await fetch("/api/plagiarism/consume-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalFilename: "English_Essay_Full.txt",
          totalWords: wc,
          isVietnameseFile: false,
          idempotencyKey: createClientIdempotencyKey(),
        }),
      });
      const qJson = (await qRes.json().catch(() => null)) as
        | {
            ok: true;
            submissionId: string;
            submissionDate: string;
            chargedVnd: number;
            availableBalanceAfter: number;
            remainingFreeFullChecks: number;
          }
        | { ok: false; error?: string; code?: string }
        | null;

      if (!qRes.ok || !qJson || !qJson.ok) {
        if (qRes.status === 402 || (qJson && "code" in qJson && qJson.code === "INSUFFICIENT_BALANCE")) {
          openTopupPanel();
        }
        setErrorMsg(
          (qJson && "error" in qJson && qJson.error) ||
            "Không thể thanh toán lượt xuất báo cáo PDF."
        );
        return;
      }

      setLastChargedVnd(qJson.chargedVnd ?? 0);
      setQuota((prev) =>
        prev
          ? {
              ...prev,
              availableBalance: qJson.availableBalanceAfter,
              canAffordFullCheck:
                prev.isUnlimitedAdmin || qJson.availableBalanceAfter >= checkPriceVnd,
            }
          : prev
      );

      const scanResult = await runBrowserOpenSourceAndAiScan({
        text: cleaned,
        filename: "English_Essay_Full.txt",
        inputSource: "file",
        isAuthenticated: true,
        fullMode: true,
        submissionIdOverride: qJson.submissionId,
        submissionDateOverride: qJson.submissionDate,
        remainingFreeFullChecks: qJson.remainingFreeFullChecks,
        onProgress: (msg) => setLiveScanStatus(msg),
      });

      const authorLabel = quota?.user?.displayAlias || "Thành viên AssignMart";
      setResult(scanResult);
      setIsEditing(false);
      setHighlightFilter("all");
      buildPdfsInBackground(scanResult, authorLabel);
      void fetchQuota();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể xuất báo cáo toàn bài. Vui lòng thử lại."
      );
    } finally {
      setChecking(false);
    }
  };

  const handleRunScan = async () => {
    setErrorMsg(null);
    setClipboardNotice(null);
    clearBlobUrls();

    if (activeMode === "file") {
      if (!pickedFileInfo) {
        setErrorMsg("Vui lòng chọn tệp (.docx, .pdf, .txt hoặc .md) trước khi kiểm tra.");
        return;
      }
      if (!canAffordFullCheck) {
        openTopupPanel();
        return;
      }
    } else {
      const wc = countWordsClient(pastedText);
      if (wc < 15) {
        setErrorMsg("Vui lòng dán hoặc nhập tối thiểu 15 từ để hệ thống phân tích.");
        return;
      }
    }

    setShowTopupPanel(false);
    setChecking(true);
    try {
      if (activeMode === "paste") {
        // Free Copy-Paste 250-word scan (0ms Vercel Fluid CPU)
        setLastChargedVnd(null);
        const scanResult = await runBrowserOpenSourceAndAiScan({
          text: pastedText.trim(),
          filename: "Van_Ban_Dan_Truc_Tiep.txt",
          inputSource: "paste",
          isAuthenticated: isPortalSurface && isAuthenticated,
          fullMode: false,
          onProgress: (msg) => setLiveScanStatus(msg),
        });
        setResult(scanResult);
        setIsEditing(false);
        setHighlightFilter("all");
      } else if (pickedFileInfo) {
        // Paid 25,000đ Full File Upload & Exact Turnitin-report-gen PDF Export
        const useLocalPython = quota?.engineMode === "LOCAL_PYTHON";

        if (useLocalPython) {
          const fd = new FormData();
          fd.append("file", pickedFileInfo.file);
          const res = await fetch("/api/plagiarism/check", {
            method: "POST",
            body: fd,
          });
          const data = (await res.json().catch(() => null)) as
            | { ok: true; result: PlagiarismCheckPublicDto }
            | { ok: false; error?: string; code?: string }
            | null;
          if (!res.ok || !data || !data.ok) {
            if (res.status === 402 || (data && "code" in data && data.code === "INSUFFICIENT_BALANCE")) {
              openTopupPanel();
            }
            setErrorMsg(
              (data && "error" in data && data.error) ||
                "Không thể phân tích tệp lúc này. Vui lòng thử lại."
            );
            return;
          }
          setLastChargedVnd(isUnlimitedAdmin ? 0 : checkPriceVnd);
          setResult(data.result);
          setIsEditing(false);
          setHighlightFilter("all");
          void fetchQuota();
        } else {
          // Zero-Fluid-CPU Production Flow: Atomic 25,000đ debit via <5ms API,
          // then full open-source scan + exact turnitin-report-gen PDF generation in browser!
          const qRes = await fetch("/api/plagiarism/consume-quota", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              originalFilename: pickedFileInfo.file.name,
              totalWords: pickedFileInfo.wordCount,
              isVietnameseFile: pickedFileInfo.isVietnamese,
              idempotencyKey: createClientIdempotencyKey(),
            }),
          });
          const qJson = (await qRes.json().catch(() => null)) as
            | {
                ok: true;
                submissionId: string;
                submissionDate: string;
                chargedVnd: number;
                availableBalanceAfter: number;
                remainingFreeFullChecks: number;
              }
            | { ok: false; error?: string; code?: string }
            | null;

          if (!qRes.ok || !qJson || !qJson.ok) {
            if (qRes.status === 402 || (qJson && "code" in qJson && qJson.code === "INSUFFICIENT_BALANCE")) {
              openTopupPanel();
            }
            setErrorMsg(
              (qJson && "error" in qJson && qJson.error) ||
                "Không thể thanh toán lượt xuất báo cáo PDF."
            );
            return;
          }

          setLastChargedVnd(qJson.chargedVnd ?? 0);
          setQuota((prev) =>
            prev
              ? {
                  ...prev,
                  availableBalance: qJson.availableBalanceAfter,
                  canAffordFullCheck:
                    prev.isUnlimitedAdmin || qJson.availableBalanceAfter >= checkPriceVnd,
                }
              : prev
          );

          const scanResult = await runBrowserOpenSourceAndAiScan({
            text: pickedFileInfo.text,
            filename: pickedFileInfo.file.name,
            inputSource: "file",
            isAuthenticated: true,
            fullMode: true,
            submissionIdOverride: qJson.submissionId,
            submissionDateOverride: qJson.submissionDate,
            remainingFreeFullChecks: qJson.remainingFreeFullChecks,
            richBlocks: pickedFileInfo.richBlocks,
            fileSizeBytes: pickedFileInfo.fileSizeBytes ?? pickedFileInfo.file.size,
            onProgress: (msg) => setLiveScanStatus(msg),
          });

          const authorLabel = quota?.user?.displayAlias || "Thành viên AssignMart";
          setResult(scanResult);
          setIsEditing(false);
          setHighlightFilter("all");
          buildPdfsInBackground(scanResult, authorLabel);
          void fetchQuota();
        }
      }

      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          rightPanelRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể hoàn tất quá trình phân tích. Vui lòng thử lại."
      );
    } finally {
      setChecking(false);
    }
  };

  const pastedWordCount = useMemo(() => countWordsClient(pastedText), [pastedText]);
  const wordCount =
    activeMode === "file" ? pickedFileInfo?.wordCount ?? 0 : pastedWordCount;
  const wordLimitPct = Math.min(
    100,
    Math.round((wordCount / GUEST_PREVIEW_WORD_LIMIT) * 100)
  );

  const effectiveSimDownloadUrl = isPortalSurface
    ? blobSimPdfUrl || result?.similarityPdfDownloadUrl || null
    : null;
  const effectiveSimViewUrl = isPortalSurface
    ? blobSimPdfUrl || result?.similarityPdfViewUrl || null
    : null;
  const effectiveAiDownloadUrl =
    !isPortalSurface || result?.aiBlockedForVietnameseFile
      ? null
      : blobAiPdfUrl || result?.aiPdfDownloadUrl || null;
  const effectiveAiViewUrl =
    !isPortalSurface || result?.aiBlockedForVietnameseFile
      ? null
      : blobAiPdfUrl || result?.aiPdfViewUrl || null;

  const cleanStemForDownload = (result?.originalFilename || "AssignMart")
    .replace(/\.[^.]+$/, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .slice(0, 48);

  const isTurnitinBelowThreshold = Boolean(
    result && !result.aiBlockedForVietnameseFile && result.aiDetection.belowThreshold
  );
  const isTurnitinLowMasked = Boolean(
    result && !result.aiBlockedForVietnameseFile && !isTurnitinBelowThreshold && result.aiLowScoreMasked
  );
  const primaryGaugeOverride = isTurnitinBelowThreshold
    ? "--%"
    : isTurnitinLowMasked
      ? "*%"
      : null;

  const verdict = result
    ? getCleanVerdict(
        result.aiDetection.detectedPct,
        result.overallSimilarityPct,
        result.aiBlockedForVietnameseFile,
        isTurnitinBelowThreshold,
        isTurnitinLowMasked
      )
    : null;

  const primaryGaugeValue = result
    ? result.aiBlockedForVietnameseFile
      ? result.overallSimilarityPct
      : result.aiDetection.detectedPct
    : null;
  const primaryGaugeLabel = result
    ? result.aiBlockedForVietnameseFile
      ? "Trùng lặp nguồn mở"
      : "Văn phong AI"
    : activeMode === "file" && pickedFileInfo?.isVietnamese
      ? "Trùng lặp nguồn mở"
      : "Văn phong AI";

  const studioContent = (
    <div className="ts-studio">
      {/* Compact Exact Disclaimer Bar (Boss Man's exact wording) */}
      <div
        role="note"
        aria-label="Lưu ý công cụ kiểm tra AI và đạo văn"
        className="flex items-center gap-2.5 rounded-xl border border-[#E6E2D9] bg-[#FAF9F6] px-4 py-2.5 text-[13px] leading-snug text-[#374151]"
      >
        <Info className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#111827]">Lưu ý:</strong> Quét thật bằng mô hình{" "}
          <strong className="font-semibold text-[#111827]">Neural AI (TMR-RoBERTa)</strong> kết hợp{" "}
          <strong className="font-semibold tabular-nums text-[#111827]">16+</strong> kho học thuật,
          luận văn &amp; nguồn mở toàn cầu (độ chính xác chuẩn{" "}
          <strong className="font-semibold tabular-nums text-[#111827]">99%</strong> trên tập kiểm
          thử; không truy cập kho bài nộp nội bộ của các trường đại học và không thay thế kết quả
          chính thức của Turnitin).
        </p>
      </div>

      {/* Main Single-Frame Clean Split Studio */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_28px_-14px_rgba(16,24,40,0.08)]">
        {/* Hairline Indeterminate Scan Bar (only active during scan) */}
        {checking ? (
          <div className="ts-scan-track" aria-hidden="true">
            <div className="ts-scan-bar" />
          </div>
        ) : (
          <div className="h-[2px] w-full bg-transparent" aria-hidden="true" />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-[#E5E7EB]">
          {/* ============================================================
              LEFT WORKSPACE (7 COLS): PURE PAPER EDITOR / UPLOAD / HIGHLIGHTS
              ============================================================ */}
          <div className="flex flex-col bg-white lg:col-span-7">
            {/* Minimal Utilitarian Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                {isPortalSurface && isAuthenticated ? (
                  <div
                    role="tablist"
                    aria-label="Chế độ kiểm tra"
                    className="inline-flex rounded-lg bg-[#F3F4F6] p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === "file"}
                      onClick={() => {
                        setInputMode("file");
                        setResult(null);
                        setLastChargedVnd(null);
                        clearBlobUrls();
                        setIsEditing(true);
                        setErrorMsg(null);
                      }}
                      className={`ts-press inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                        activeMode === "file"
                          ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                          : "text-[#6B7280] hover:text-[#111827]"
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {isUnlimitedAdmin ? "Tải tệp xuất PDF" : "Tải tệp · 25.000đ"}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === "paste"}
                      onClick={() => {
                        setInputMode("paste");
                        setResult(null);
                        setLastChargedVnd(null);
                        clearBlobUrls();
                        setIsEditing(true);
                        setErrorMsg(null);
                      }}
                      className={`ts-press inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                        activeMode === "paste"
                          ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                          : "text-[#6B7280] hover:text-[#111827]"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Dán văn bản</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-[13px] font-semibold text-[#111827]">
                    Văn bản kiểm tra nhanh
                  </span>
                )}

                {result && (
                  <div
                    role="tablist"
                    aria-label="Chế độ xem"
                    className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={!isEditing}
                      onClick={() => setIsEditing(false)}
                      className={`ts-press rounded-md px-2.5 py-1 text-xs font-medium ${
                        !isEditing
                          ? "bg-[#111827] text-white"
                          : "text-[#6B7280] hover:text-[#111827]"
                      }`}
                    >
                      Đánh dấu câu
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isEditing}
                      onClick={() => setIsEditing(true)}
                      className={`ts-press rounded-md px-2.5 py-1 text-xs font-medium ${
                        isEditing
                          ? "bg-[#111827] text-white"
                          : "text-[#6B7280] hover:text-[#111827]"
                      }`}
                    >
                      {activeMode === "file" ? "Đổi tệp" : "Chỉnh sửa"}
                    </button>
                  </div>
                )}
              </div>

              {/* Quiet Flat Utility Buttons */}
              <div className="flex items-center gap-1">
                {activeMode === "paste" && (
                  <>
                    <button
                      type="button"
                      onClick={handlePasteFromClipboard}
                      className="ts-press inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      <Clipboard className="h-3.5 w-3.5" />
                      <span>Dán</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample(SAMPLE_EN_ESSAY_590W)}
                      className="ts-press rounded-md px-2 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      Mẫu EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                      className="ts-press rounded-md px-2 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    >
                      Mẫu VI
                    </button>
                  </>
                )}
                {(pastedText || pickedFileInfo) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label="Xóa nội dung"
                    className="ts-press inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            </div>

            {clipboardNotice && (
              <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-2 text-xs text-[#4B5563]">
                {clipboardNotice}
              </div>
            )}

            {/* Main Paper Canvas */}
            <div className="relative flex min-h-[400px] flex-1 flex-col sm:min-h-[460px]">
              {result && !isEditing ? (
                /* ZeroGPT-Style Clean Highlighted Prose View */
                <div className="ts-reveal flex flex-1 flex-col">
                  {/* Interactive Highlight Filter Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] bg-[#FCFCFD] px-5 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHighlightFilter("all")}
                        className={`ts-press rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                          highlightFilter === "all"
                            ? "bg-[#111827] text-white"
                            : "text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                        }`}
                      >
                        Tất cả
                      </button>
                      {!result.aiBlockedForVietnameseFile && (
                        <button
                          type="button"
                          onClick={() =>
                            setHighlightFilter((prev) => (prev === "ai" ? "all" : "ai"))
                          }
                          className={`ts-press inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                            highlightFilter === "ai"
                              ? "bg-[#FEF08A] text-[#111827]"
                              : "text-[#4B5563] hover:bg-[#F3F4F6]"
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-[2px] bg-[#FEF08A] ring-1 ring-[#EAB308]/60" />
                          <span>Văn phong AI</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setHighlightFilter((prev) => (prev === "sim" ? "all" : "sim"))
                        }
                        className={`ts-press inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                          highlightFilter === "sim"
                            ? "bg-[#FFE4E6] text-[#111827]"
                            : "text-[#4B5563] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        <span className="h-2.5 w-2.5 rounded-[2px] bg-[#FFE4E6] ring-1 ring-[#FB7185]/70" />
                        <span>Trùng nguồn mở</span>
                      </button>
                    </div>

                    <span className="text-[11.5px] tabular-nums text-[#6B7280]">
                      {result.analyzedWords.toLocaleString("vi-VN")}/
                      {result.totalWords.toLocaleString("vi-VN")} từ
                    </span>
                  </div>

                  {/* Readable Document Surface (Progressively windowed for 10k–30k word smooth scrolling) */}
                  <div
                    ref={highlightScrollRef}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      if (
                        result &&
                        visibleSegCount < result.annotatedSegments.length &&
                        el.scrollTop + el.clientHeight >= el.scrollHeight - 280
                      ) {
                        setVisibleSegCount((prev) =>
                          Math.min(result.annotatedSegments.length, prev + 240)
                        );
                      }
                    }}
                    className="ts-scroll max-h-[500px] flex-1 overflow-y-auto px-5 py-5 text-[15px] leading-[1.85] text-[#111827] sm:px-6"
                  >
                    <div className="whitespace-pre-wrap">
                      {result.annotatedSegments.slice(0, visibleSegCount).map((seg, idx) => {
                        if (seg.highlight === "none") {
                          return <span key={idx}>{seg.text}</span>;
                        }
                        const isAiKind =
                          seg.highlight === "ai_only" || seg.highlight === "ai_revised";
                        const isSimKind = seg.highlight === "similarity";
                        const dimmed =
                          (highlightFilter === "ai" && isSimKind) ||
                          (highlightFilter === "sim" && isAiKind);

                        if (seg.highlight === "both") {
                          const cls =
                            highlightFilter === "ai"
                              ? "ts-hl-ai"
                              : highlightFilter === "sim"
                                ? "ts-hl-sim"
                                : "ts-hl-both";
                          return (
                            <mark
                              key={idx}
                              title={
                                seg.sourceIdx
                                  ? `Trùng nguồn mở #${seg.sourceIdx} & dấu hiệu văn phong AI`
                                  : "Trùng nguồn mở & dấu hiệu văn phong AI"
                              }
                              className={cls}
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
                              className={`ts-hl-sim ${dimmed ? "ts-hl-dim" : ""}`}
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        if (seg.highlight === "ai_only") {
                          return (
                            <mark
                              key={idx}
                              title="Đoạn câu mang đặc trưng văn phong AI"
                              className={`ts-hl-ai ${dimmed ? "ts-hl-dim" : ""}`}
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        return (
                          <mark
                            key={idx}
                            title="Đoạn câu có dấu hiệu AI biên tập"
                            className={`ts-hl-ai-rev ${dimmed ? "ts-hl-dim" : ""}`}
                          >
                            {seg.text}
                          </mark>
                        );
                      })}
                    </div>

                    {visibleSegCount < result.annotatedSegments.length && (
                      <div className="mt-4 flex items-center justify-center gap-2 border-t border-[#F3F4F6] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setVisibleSegCount((prev) =>
                              Math.min(result.annotatedSegments.length, prev + 360)
                            )
                          }
                          className="ts-press rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                        >
                          Hiện thêm nội dung (đang hiển thị{" "}
                          {Math.round(
                            (visibleSegCount / result.annotatedSegments.length) * 100
                          )}
                          %)
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisibleSegCount(result.annotatedSegments.length)}
                          className="ts-press rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                        >
                          Hiện toàn bộ
                        </button>
                      </div>
                    )}

                    {/* 250-Word Preview Cutoff Overlay */}
                    {result.isTruncatedTo500 && result.blurredOverflowText && (
                      <div className="relative mt-5 max-h-[168px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none select-none whitespace-pre-wrap text-[14.5px] leading-[1.75] text-[#4B5563] blur-[5px]"
                        >
                          {result.blurredOverflowText}
                        </div>

                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-white/55 via-white/90 to-white px-5 text-center backdrop-blur-[1.5px]">
                          <p className="text-xs font-semibold text-[#111827] tabular-nums">
                            Đã ẩn {result.hiddenWordCount.toLocaleString("vi-VN")} từ còn lại (giới
                            hạn xem trước 250 từ)
                          </p>
                          <p className="mt-1 max-w-sm text-xs text-[#6B7280]">
                            {!isAuthenticated
                              ? "Đăng nhập để kiểm tra toàn bài không giới hạn từ và xuất báo cáo PDF (25.000đ/lần)."
                              : "Chuyển sang chế độ Tải tệp toàn bài để quét hết văn bản và tải báo cáo PDF (25.000đ/lần)."}
                          </p>

                          {!isAuthenticated ? (
                            <Link
                              href={LOGIN_REDIRECT_HREF}
                              onClick={handleSavePendingBeforeLogin}
                              className="ts-press mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              <span>Đăng nhập kiểm tra toàn bài</span>
                            </Link>
                          ) : !isPortalSurface ? (
                            <Link
                              href={PORTAL_TURNITIN_HREF}
                              onClick={handleSavePendingBeforeLogin}
                              className="ts-press mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                            >
                              <span>Mở Tab Check Turnitin đầy đủ</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : !pastedIsVietnamese ? (
                            <button
                              type="button"
                              onClick={() => void handleRunFullEnglishPasteScan()}
                              className="ts-press mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                            >
                              <span>
                                {isUnlimitedAdmin
                                  ? "Quét toàn bài & xuất 2 PDF"
                                  : canAffordFullCheck
                                    ? `Thanh toán ${formatVnd(checkPriceVnd)} · Xuất 2 PDF toàn bài`
                                    : `Nạp ${formatVnd(checkPriceVnd)} để mở khóa toàn bài`}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setInputMode("file");
                                setResult(null);
                                setIsEditing(true);
                              }}
                              className="ts-press mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>Chuyển sang tải tệp toàn bài (25.000đ)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : activeMode === "file" && isAuthenticated ? (
                /* Minimalist File Dropzone (Portal Only) */
                <div className="flex flex-1 flex-col justify-center p-5 sm:p-6">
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
                      void handleSelectFile(dropped);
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
                    className={`ts-press flex min-h-[250px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center ${
                      isDragging
                        ? "border-[#1D4ED8] bg-[#F0F5FF]"
                        : pickedFileInfo
                          ? "border-[#D1D5DB] bg-[#FAFAFB] hover:border-[#9CA3AF]"
                          : "border-[#D1D5DB] bg-[#FAFAFB] hover:border-[#1D4ED8] hover:bg-[#F8FAFF]"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".docx,.pdf,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain,text/markdown"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        void handleSelectFile(f);
                      }}
                    />

                    {extractingFile ? (
                      <>
                        <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8]" />
                        <p className="mt-3 text-sm font-medium text-[#111827]">
                          Đang đọc tệp trên trình duyệt...
                        </p>
                      </>
                    ) : pickedFileInfo ? (
                      <>
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#111827]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <p className="mt-3 max-w-full truncate text-sm font-semibold text-[#111827]">
                          {pickedFileInfo.file.name}
                        </p>
                        <p className="mt-1 text-xs text-[#6B7280] tabular-nums">
                          {formatBytes(pickedFileInfo.file.size)} ·{" "}
                          {pickedFileInfo.wordCount.toLocaleString("vi-VN")} từ ·{" "}
                          <span className="font-medium text-[#1D4ED8] underline underline-offset-2">
                            Chọn tệp khác
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151]">
                          <Upload className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-[#111827]">
                          Kéo thả tệp vào đây hoặc{" "}
                          <span className="text-[#1D4ED8] underline underline-offset-2">
                            chọn từ máy
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-[#6B7280]">
                          Hỗ trợ .docx, .pdf, .txt, .md (tối đa 15MB) · Không lưu bài lên kho
                          trường
                        </p>
                      </>
                    )}
                  </div>

                  {/* Clean Single-Row Language & Billing Note */}
                  <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] px-4 py-3 text-xs leading-relaxed text-[#4B5563]">
                    {pickedFileInfo && pickedFileInfo.isVietnamese ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong className="font-semibold text-[#111827]">
                            Tệp tiếng Việt:
                          </strong>{" "}
                          Xuất 1 file PDF Trùng lặp đạo văn (không chạy AI cho tệp tiếng Việt).
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPastedText(pickedFileInfo.text);
                            setInputMode("paste");
                            setErrorMsg(null);
                          }}
                          className="font-semibold text-[#1D4ED8] hover:underline"
                        >
                          Dán chữ để check AI VI →
                        </button>
                      </div>
                    ) : pickedFileInfo ? (
                      <div className="flex items-center gap-2 text-[#111827]">
                        <Check className="h-4 w-4 shrink-0 text-[#16A34A]" />
                        <span>
                          <strong>Tệp tiếng Anh hợp lệ:</strong> Quét toàn bài và xuất trọn bộ 2
                          file PDF (Trùng lặp nguồn mở + Văn phong AI).
                        </span>
                      </div>
                    ) : (
                      <span>
                        <strong className="font-semibold text-[#111827]">
                          Phí xuất báo cáo:
                        </strong>{" "}
                        {isUnlimitedAdmin
                          ? "Miễn phí nội bộ (Admin)."
                          : `${formatVnd(checkPriceVnd)} / lần kiểm tra toàn bài & tải báo cáo PDF (trừ trực tiếp từ Ví AssignMart).`}{" "}
                        Tệp tiếng Anh xuất đủ 2 PDF; tệp tiếng Việt xuất 1 PDF Trùng lặp.
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                /* ZeroGPT-Style Distraction-Free Pure Paper Textarea */
                <div className="relative flex flex-1 flex-col">
                  <textarea
                    aria-label="Văn bản kiểm tra đạo văn và AI"
                    value={pastedText}
                    onChange={(e) => {
                      setPastedText(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Dán (Ctrl+V) hoặc nhập đoạn bài viết tiếng Việt / tiếng Anh tại đây (tối thiểu 15 từ)..."
                    className="ts-scroll min-h-[400px] w-full flex-1 resize-none bg-white px-5 py-5 text-[15px] leading-[1.82] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none sm:min-h-[460px] sm:px-6"
                  />

                  {!pastedText && (
                    <div className="pointer-events-none absolute inset-x-5 bottom-4 flex flex-wrap items-center gap-2 sm:inset-x-6">
                      <span className="text-xs text-[#9CA3AF]">Hoặc thử nhanh:</span>
                      <button
                        type="button"
                        onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                        className="ts-press pointer-events-auto rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#374151] hover:border-[#D1D5DB] hover:bg-[#F9FAFB]"
                      >
                        Đoạn mẫu tiếng Việt
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadSample(SAMPLE_EN_ESSAY_590W)}
                        className="ts-press pointer-events-auto rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#374151] hover:border-[#D1D5DB] hover:bg-[#F9FAFB]"
                      >
                        Đoạn mẫu tiếng Anh
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mx-4 mb-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] sm:mx-5"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Clean Bottom Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-[#FAFAFB] px-4 py-3 sm:px-5">
              {/* Left: Word Count / Wallet Fee Status */}
              <div className="flex flex-col gap-1">
                {activeMode === "file" ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563] tabular-nums">
                    <span className="font-semibold text-[#111827]">
                      {wordCount.toLocaleString("vi-VN")} từ
                    </span>
                    <span className="text-[#D1D5DB]">|</span>
                    {isUnlimitedAdmin ? (
                      <span className="font-medium text-[#15803D]">Admin · Miễn phí</span>
                    ) : (
                      <span>
                        Phí:{" "}
                        <strong className="font-semibold text-[#111827]">
                          {formatVnd(checkPriceVnd)}
                        </strong>{" "}
                        · Ví:{" "}
                        <strong
                          className={`font-semibold ${
                            canAffordFullCheck ? "text-[#15803D]" : "text-[#DC2626]"
                          }`}
                        >
                          {formatVnd(availableBalance)}
                        </strong>
                      </span>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-[#111827]">
                        {Math.min(wordCount, GUEST_PREVIEW_WORD_LIMIT).toLocaleString("vi-VN")} /{" "}
                        {GUEST_PREVIEW_WORD_LIMIT} từ
                      </span>
                      {wordCount > GUEST_PREVIEW_WORD_LIMIT ? (
                        <span className="text-[#B45309]">
                          (+{(wordCount - GUEST_PREVIEW_WORD_LIMIT).toLocaleString("vi-VN")} từ vượt
                          giới hạn xem trước)
                        </span>
                      ) : (
                        <span className="text-[#6B7280]">Xem trước miễn phí</span>
                      )}
                    </div>
                    <div className="h-[3px] w-40 overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className="h-full rounded-full transition-[width,background-color] duration-200 ease-out"
                        style={{
                          width: `${wordLimitPct}%`,
                          backgroundColor:
                            wordCount > GUEST_PREVIEW_WORD_LIMIT ? "#D97706" : "#1D4ED8",
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Right: Single Primary Action */}
              <div className="flex flex-wrap items-center gap-2">
                {isPortalSurface &&
                  isAuthenticated &&
                  activeMode === "paste" &&
                  wordCount >= 15 &&
                  !pastedIsVietnamese && (
                    <button
                      type="button"
                      disabled={checking || extractingFile}
                      onClick={() => void handleRunFullEnglishPasteScan()}
                      className="ts-press inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span>
                        {isUnlimitedAdmin
                          ? "Xuất 2 PDF toàn bài"
                          : `Xuất 2 PDF · ${formatVnd(checkPriceVnd)}`}
                      </span>
                    </button>
                  )}

                <button
                  type="button"
                  disabled={checking || extractingFile}
                  onClick={handleRunScan}
                  className="ts-press inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {checking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang phân tích...</span>
                    </>
                  ) : activeMode === "file" ? (
                    isUnlimitedAdmin ? (
                      <>
                        <span>Quét toàn bài &amp; Xuất PDF</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    ) : canAffordFullCheck ? (
                      <>
                        <span>Thanh toán {formatVnd(checkPriceVnd)} &amp; Xuất PDF</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        <QrCode className="h-4 w-4" />
                        <span>Nạp {formatVnd(checkPriceVnd)} để xuất báo cáo</span>
                      </>
                    )
                  ) : (
                    <>
                      <span>Kiểm tra văn bản</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* ============================================================
              RIGHT INSPECTOR RAIL (5 COLS): CLEAN ZEROGPT GAUGE & REPORT
              ============================================================ */}
          <div
            ref={rightPanelRef}
            aria-live="polite"
            className="flex flex-col bg-[#FAFAFB] lg:col-span-5"
          >
            {/* Compact Top Wallet / Mode Strip */}
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-3 text-xs">
              <span className="font-semibold text-[#111827]">
                {showTopupPanel ? "Nạp ví thanh toán PDF" : "Kết quả phân tích"}
              </span>

              {isPortalSurface && isAuthenticated ? (
                <div className="flex items-center gap-2 tabular-nums">
                  {isUnlimitedAdmin ? (
                    <span className="font-medium text-[#15803D]">Admin · Miễn phí</span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 text-[#4B5563]">
                        <Wallet className="h-3.5 w-3.5 text-[#6B7280]" />
                        <strong className="font-semibold text-[#111827]">
                          {formatVnd(availableBalance)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          showTopupPanel ? setShowTopupPanel(false) : openTopupPanel()
                        }
                        className="ts-press inline-flex items-center gap-0.5 rounded-md border border-[#D1D5DB] bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#111827] hover:bg-[#F3F4F6]"
                      >
                        {showTopupPanel ? (
                          <>
                            <X className="h-3 w-3" />
                            <span>Đóng</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            <span>Nạp ví</span>
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <span className="text-[#6B7280] tabular-nums">Giới hạn 250 từ</span>
              )}
            </div>

            {/* INLINE VIETQR TOP-UP PANEL (25.000đ / lượt) */}
            {showTopupPanel && isPortalSurface && isAuthenticated ? (
              <div className="ts-reveal flex flex-1 flex-col divide-y divide-[#E5E7EB]">
                <div className="p-5">
                  <p className="text-xs leading-relaxed text-[#4B5563]">
                    Mỗi lượt kiểm tra toàn bài và xuất báo cáo PDF chuẩn Turnitin có phí{" "}
                    <strong className="font-semibold text-[#111827] tabular-nums">
                      {formatVnd(checkPriceVnd)}
                    </strong>
                    . Chọn mức nạp qua VietQR, hệ thống tự cộng vào ví sau vài giây.
                  </p>

                  {/* Preset Amount Selector */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {TOPUP_PRESETS.map((preset) => (
                      <button
                        key={preset.amount}
                        type="button"
                        onClick={() => void generateInlineTopupQr(preset.amount)}
                        className={`ts-press rounded-lg border px-2.5 py-2 text-left ${
                          topupAmount === preset.amount
                            ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E5E7EB] bg-white text-[#111827] hover:border-[#D1D5DB]"
                        }`}
                      >
                        <div className="text-xs font-bold tabular-nums">{preset.label}</div>
                        <div className="text-[11px] text-[#6B7280]">{preset.sub}</div>
                      </button>
                    ))}
                  </div>

                  {/* QR Display */}
                  <div className="mt-4 flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-white p-4">
                    {topupLoading ? (
                      <div className="flex h-40 w-40 flex-col items-center justify-center gap-2 text-xs text-[#6B7280]">
                        <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" />
                        <span>Đang tạo mã QR...</span>
                      </div>
                    ) : topupQr?.qrImageUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={topupQr.qrImageUrl}
                          alt={`Mã VietQR nạp ví ${topupQr.addInfo}`}
                          className="h-44 w-44 rounded-lg object-contain"
                        />
                        <div className="mt-3 w-full divide-y divide-[#F3F4F6] text-xs">
                          <div className="flex items-center justify-between gap-2 py-1.5">
                            <span className="text-[#6B7280]">Ngân hàng</span>
                            <span className="font-medium text-[#111827]">
                              {topupQr.bankCode} · {topupQr.accountHolder}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-1.5">
                            <span className="text-[#6B7280]">Số tài khoản</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText("acc", topupQr.accountNumber)}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#111827] hover:text-[#1D4ED8]"
                            >
                              <span>{topupQr.accountNumber}</span>
                              {copiedKey === "acc" ? (
                                <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                              ) : (
                                <Copy className="h-3 w-3 text-[#9CA3AF]" />
                              )}
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-1.5">
                            <span className="text-[#6B7280]">Số tiền</span>
                            <span className="font-semibold text-[#111827] tabular-nums">
                              {formatVnd(topupQr.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 py-1.5">
                            <span className="text-[#6B7280]">Nội dung CK</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText("memo", topupQr.addInfo)}
                              className="inline-flex items-center gap-1 font-mono font-bold text-[#1D4ED8] hover:underline"
                            >
                              <span>{topupQr.addInfo}</span>
                              {copiedKey === "memo" ? (
                                <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="py-8 text-xs text-[#6B7280]">
                        Chọn mức nạp phía trên để hiển thị mã VietQR.
                      </div>
                    )}
                  </div>

                  {topupNotice && (
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                        topupNotice.type === "ok"
                          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                          : topupNotice.type === "err"
                            ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                            : "border-[#E5E7EB] bg-white text-[#4B5563]"
                      }`}
                    >
                      {topupNotice.text}
                    </div>
                  )}

                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={topupVerifying}
                      onClick={() => void handleVerifyTopup()}
                      className="ts-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:opacity-60"
                    >
                      {topupVerifying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>Tôi đã chuyển khoản · Kiểm tra số dư</span>
                    </button>

                    {canAffordFullCheck && (
                      <button
                        type="button"
                        onClick={() => setShowTopupPanel(false)}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        <span>Tiếp tục thanh toán {formatVnd(checkPriceVnd)} &amp; Xuất PDF</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : checking ? (
              /* STATE 1: CALM SCANNING STATE (Zero pulsing rainbow dots!) */
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8]" />
                <p className="mt-4 text-sm font-semibold text-[#111827]">
                  Đang phân tích văn bản
                </p>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#6B7280]">
                  {liveScanStatus || SCAN_PHASES[scanPhaseIdx]}
                </p>
              </div>
            ) : !result ? (
              /* STATE 2: CALM IDLE STATE */
              <div className="flex flex-1 flex-col justify-between divide-y divide-[#E5E7EB]">
                <div className="px-5 py-7">
                  <ZeroGptGauge value={null} label={primaryGaugeLabel} isIdle />
                  <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed text-[#6B7280]">
                    {activeMode === "file"
                      ? "Tải lên tệp .docx, .pdf, .txt hoặc .md bên trái để quét toàn bài và xuất báo cáo PDF chuẩn Turnitin."
                      : "Dán đoạn văn bản tiếng Việt hoặc tiếng Anh bên trái rồi bấm Kiểm tra văn bản để xem tỷ lệ AI và nguồn trùng khớp."}
                  </p>
                </div>

                {/* Clean 2-Row Utilitarian Pricing & Scope Summary */}
                <div className="divide-y divide-[#E5E7EB] px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-[#4B5563]">Dán chữ kiểm tra nhanh (≤ 250 từ)</span>
                    <span className="font-semibold text-[#15803D]">Miễn phí</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-[#4B5563]">Quét tệp toàn bài &amp; xuất PDF</span>
                    <span className="font-semibold text-[#111827] tabular-nums">
                      {isUnlimitedAdmin ? "Admin · 0đ" : `${formatVnd(checkPriceVnd)} / lần`}
                    </span>
                  </div>
                </div>

                {/* Bottom Action Prompt when on Public Tab or Last Report Available */}
                <div className="p-5">
                  {isPortalSurface && isAuthenticated && quota?.lastReport ? (
                    <div className="space-y-2">
                      <div className="text-[11.5px] font-medium text-[#6B7280]">
                        Báo cáo gần nhất: {quota.lastReport.originalFilename}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={quota.lastReport.similarityPdfDownloadUrl}
                          className="ts-press inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF Trùng lặp</span>
                        </a>
                        {quota.lastReport.aiPdfDownloadUrl && (
                          <a
                            href={quota.lastReport.aiPdfDownloadUrl}
                            className="ts-press inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>PDF Văn phong AI</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ) : !isAuthenticated ? (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Đăng nhập để mở tab tải tệp toàn bài (không giới hạn 250 từ) và xuất báo cáo
                        PDF với phí <strong className="text-[#111827]">25.000đ/lần</strong>.
                      </p>
                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6]"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Đăng nhập để tải file &amp; xuất PDF</span>
                      </Link>
                    </div>
                  ) : !isPortalSurface ? (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Chuyển vào tab Check Turnitin bên trong khu làm việc để tải tệp toàn bài và
                        xuất báo cáo PDF ({formatVnd(checkPriceVnd)}/lần).
                      </p>
                      <Link
                        href={PORTAL_TURNITIN_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                      >
                        <span>Mở Tab Check Turnitin đầy đủ</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : !canAffordFullCheck ? (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Số dư ví hiện tại là{" "}
                        <strong className="font-semibold text-[#111827] tabular-nums">
                          {formatVnd(availableBalance)}
                        </strong>
                        . Nạp tối thiểu{" "}
                        <strong className="font-semibold text-[#111827] tabular-nums">
                          {formatVnd(checkPriceVnd)}
                        </strong>{" "}
                        để quét tệp toàn bài và tải báo cáo PDF.
                      </p>
                      <button
                        type="button"
                        onClick={() => openTopupPanel()}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Nạp 25.000đ qua VietQR ngay</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#6B7280]">
                      Số dư ví đủ điều kiện thanh toán. Chọn tệp ở khung bên trái để bắt đầu.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* STATE 3: ZEROGPT-INSPIRED CLEAN ANALYSIS REPORT */
              <div className="ts-reveal flex flex-1 flex-col divide-y divide-[#E5E7EB]">
                {/* 1. Primary Gauge & Verdict */}
                <div className="px-5 py-6 text-center">
                  <ZeroGptGauge
                    value={primaryGaugeValue}
                    label={primaryGaugeLabel}
                    displayTextOverride={primaryGaugeOverride}
                  />
                  {verdict && (
                    <>
                      <h3 className="mt-3 text-[15px] font-bold text-[#111827]">
                        {verdict.headline}
                      </h3>
                      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#6B7280]">
                        {verdict.subline}
                      </p>
                    </>
                  )}
                  <div className="mt-2.5 text-[11.5px] text-[#9CA3AF] tabular-nums">
                    {result.analyzedWords.toLocaleString("vi-VN")}/
                    {result.totalWords.toLocaleString("vi-VN")} từ ·{" "}
                    {result.queriedProviders.length} cổng nguồn mở · #
                    {result.submissionId.slice(-8)}
                  </div>
                </div>

                {/* 2. Flat Unified Proportions Bar (No pastel mini-card soup!) */}
                <div className="px-5 py-4">
                  {!result.aiBlockedForVietnameseFile ? (
                    <>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#374151]">Tỷ lệ phân rã văn phong</span>
                        <span className="text-[#6B7280] tabular-nums">
                          {result.aiDetection.flaggedSpans} đoạn nghi vấn
                        </span>
                      </div>

                      <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                        {!isTurnitinBelowThreshold &&
                          !isTurnitinLowMasked &&
                          result.aiDetection.aiOnlyPct > 0 && (
                            <div
                              style={{ width: `${result.aiDetection.aiOnlyPct}%` }}
                              className="h-full bg-[#06B6D4] transition-[width] duration-500 ease-out"
                            />
                          )}
                        {!isTurnitinBelowThreshold &&
                          !isTurnitinLowMasked &&
                          result.aiDetection.aiRevisedPct > 0 && (
                            <div
                              style={{ width: `${result.aiDetection.aiRevisedPct}%` }}
                              className="h-full bg-[#8B5CF6] transition-[width] duration-500 ease-out"
                            />
                          )}
                        <div
                          style={{
                            width: `${
                              isTurnitinBelowThreshold
                                ? 0
                                : isTurnitinLowMasked
                                  ? 100
                                  : result.humanPct
                            }%`,
                          }}
                          className="h-full bg-[#16A34A] transition-[width] duration-500 ease-out"
                        />
                      </div>

                      <div className="mt-3 grid grid-cols-3 divide-x divide-[#E5E7EB] text-center tabular-nums">
                        <div>
                          <div className="text-sm font-bold text-[#111827]">
                            {isTurnitinBelowThreshold
                              ? "--%"
                              : isTurnitinLowMasked
                                ? "*%"
                                : `${result.aiDetection.aiOnlyPct}%`}
                          </div>
                          <div className="text-[11px] text-[#0891B2]">Thuần AI (AIW-2)</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#111827]">
                            {isTurnitinBelowThreshold
                              ? "--%"
                              : isTurnitinLowMasked
                                ? "*%"
                                : `${result.aiDetection.aiRevisedPct}%`}
                          </div>
                          <div className="text-[11px] text-[#7C3AED]">AI Paraphrase (AIR-1)</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#111827]">
                            {isTurnitinBelowThreshold
                              ? "--%"
                              : isTurnitinLowMasked
                                ? ">80%"
                                : `${result.humanPct}%`}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">Người viết</div>
                        </div>
                      </div>
                      {result.mode === "AUTHENTICATED_FULL_REPORT" &&
                        !result.aiBlockedForVietnameseFile &&
                        result.aiDetection.usedNeuralModel === false && (
                          <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] leading-snug text-[#92400E]">
                            Trình duyệt chưa tải được mô hình Neural ONNX (mạng yếu hoặc chặn CDN),
                            đang hiển thị chế độ dự phòng ngoại tuyến. Hãy bấm quét lại khi mạng ổn
                            định để đạt độ chính xác chuẩn Turnitin AIW-2/AIR-1.
                          </div>
                        )}
                    </>
                  ) : (
                    <div className="flex items-start justify-between gap-3 text-xs">
                      <p className="leading-relaxed text-[#4B5563]">
                        Tệp tải lên tiếng Việt chỉ xuất báo cáo Trùng lặp đạo văn (không chạy AI).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (pickedFileInfo?.text) setPastedText(pickedFileInfo.text);
                          setInputMode("paste");
                          setResult(null);
                          setIsEditing(true);
                        }}
                        className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Dán check AI →
                      </button>
                    </div>
                  )}

                  {/* Secondary Similarity & Integrity Hairline Row */}
                  <div className="mt-3.5 flex items-center justify-between border-t border-[#F3F4F6] pt-3 text-xs tabular-nums">
                    <span className="text-[#4B5563]">
                      Trùng nguồn mở:{" "}
                      <strong className="font-semibold text-[#111827]">
                        {result.overallSimilarityPct}%
                      </strong>{" "}
                      ({result.matchedWords} từ)
                    </span>
                    <span className="text-[#6B7280]">
                      {result.integrityFlags.length === 0
                        ? "0 cờ ký tự ẩn"
                        : `${result.integrityFlags.length} cờ ký tự`}
                    </span>
                  </div>
                </div>

                {/* 3. Scannable Matched Open Sources */}
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111827]">Nguồn mở trùng khớp</span>
                    <span className="text-[#6B7280] tabular-nums">
                      {result.topSources.length} nguồn
                    </span>
                  </div>

                  {result.topSources.length === 0 ? (
                    <p className="mt-2 text-xs text-[#6B7280]">
                      Không phát hiện đoạn trùng khớp đáng kể trên {result.queriedProviders.length}{" "}
                      cổng nguồn mở.
                    </p>
                  ) : (
                    <ul className="ts-scroll mt-2.5 max-h-40 divide-y divide-[#F3F4F6] overflow-y-auto pr-1">
                      {result.topSources.map((src, idx) => {
                        const safeHref =
                          src.url && /^https?:\/\//i.test(src.url) ? src.url : null;
                        return (
                          <li
                            key={`${src.name}-${idx}`}
                            className="flex items-center justify-between gap-2.5 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#F3F4F6] text-[11px] font-semibold text-[#374151] tabular-nums">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                {safeHref ? (
                                  <a
                                    href={safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex max-w-full items-center gap-1 truncate font-medium text-[#111827] hover:text-[#1D4ED8] hover:underline"
                                  >
                                    <span className="truncate">{src.name}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 text-[#9CA3AF]" />
                                  </a>
                                ) : (
                                  <div className="truncate font-medium text-[#111827]">
                                    {src.name}
                                  </div>
                                )}
                                <div className="text-[11px] text-[#6B7280]">
                                  {src.category}
                                  {src.matched_words ? ` · ${src.matched_words} từ` : ""}
                                </div>
                              </div>
                            </div>
                            <span className="shrink-0 font-semibold text-[#111827] tabular-nums">
                              {Math.round(src.pct)}%
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {result.hiddenSourcesCount > 0 && (
                    <p className="mt-2 text-[11.5px] text-[#6B7280]">
                      +{result.hiddenSourcesCount} nguồn khác hiển thị ở báo cáo toàn bài PDF.
                    </p>
                  )}
                </div>

                {/* 4. Report Export / Payment Footer */}
                <div className="mt-auto p-5">
                  {isPortalSurface && result.canDownloadPdfs && buildingPdfs && !effectiveSimDownloadUrl ? (
                    <div className="flex items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-3 text-xs font-medium text-[#374151]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
                      <span>Đang hoàn thiện tệp báo cáo PDF chuẩn Turnitin...</span>
                    </div>
                  ) : isPortalSurface && result.canDownloadPdfs && effectiveSimDownloadUrl ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#111827]">Tệp báo cáo PDF</span>
                        {lastChargedVnd !== null && lastChargedVnd > 0 && (
                          <span className="text-[11.5px] text-[#15803D] tabular-nums">
                            Đã thanh toán {formatVnd(lastChargedVnd)}
                          </span>
                        )}
                      </div>

                      {/* Attachment Row 1: Similarity PDF */}
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[#111827]">
                              Báo cáo Trùng lặp ({result.overallSimilarityPct}%)
                            </div>
                            <div className="text-[11px] text-[#6B7280]">Định dạng PDF chuẩn</div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {effectiveSimViewUrl && (
                            <a
                              href={effectiveSimViewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ts-press rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
                            >
                              Xem
                            </a>
                          )}
                          <a
                            href={effectiveSimDownloadUrl}
                            download={`${cleanStemForDownload}_Bao_Cao_Trung_Lap_Sim.pdf`}
                            className="ts-press inline-flex items-center gap-1 rounded-md bg-[#111827] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1F2937]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Tải</span>
                          </a>
                        </div>
                      </div>

                      {/* Attachment Row 2: AI PDF */}
                      {effectiveAiDownloadUrl ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-[#0284C7]" />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[#111827]">
                                Báo cáo Văn phong AI ({result.aiDetection.detectedPct}%)
                              </div>
                              <div className="text-[11px] text-[#6B7280]">Định dạng PDF chuẩn</div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {effectiveAiViewUrl && (
                              <a
                                href={effectiveAiViewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ts-press rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
                              >
                                Xem
                              </a>
                            )}
                            <a
                              href={effectiveAiDownloadUrl}
                              download={`${cleanStemForDownload}_Bao_Cao_Van_Phong_AI_Sim.pdf`}
                              className="ts-press inline-flex items-center gap-1 rounded-md bg-[#111827] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1F2937]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Tải</span>
                            </a>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11.5px] text-[#6B7280]">
                          PDF Văn phong AI không áp dụng cho tệp nội dung tiếng Việt.
                        </p>
                      )}

                      <div className="pt-1 text-center">
                        <Link
                          href="/client/orders/new"
                          className="text-xs font-medium text-[#1D4ED8] hover:underline"
                        >
                          Cần cố vấn chỉnh sửa hạ % đạo văn &amp; AI? Đặt yêu cầu →
                        </Link>
                      </div>
                    </div>
                  ) : !isAuthenticated ? (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Đăng nhập để tải tệp toàn bài không giới hạn từ và xuất báo cáo PDF (
                        <strong className="text-[#111827]">25.000đ/lần</strong>).
                      </p>
                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Đăng nhập tải file &amp; xuất PDF</span>
                      </Link>
                    </div>
                  ) : !isPortalSurface ? (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Bản ngoài giới hạn 250 từ và không xuất PDF. Vào tab Check Turnitin bên
                        trong để tải tệp toàn bài ({formatVnd(checkPriceVnd)}/lần).
                      </p>
                      <Link
                        href={PORTAL_TURNITIN_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        <span>Mở Tab Check Turnitin đầy đủ</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs leading-relaxed text-[#4B5563]">
                        Muốn quét toàn bộ tài liệu và tải file báo cáo PDF? Chuyển sang chế độ tải
                        tệp ({isUnlimitedAdmin ? "Admin miễn phí" : `${formatVnd(checkPriceVnd)}/lần`}
                        ).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setInputMode("file");
                          setResult(null);
                          setIsEditing(true);
                        }}
                        className="ts-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Chuyển sang Tải tệp xuất PDF</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (isPortalSurface) {
    return <div id="kiem-tra-dao-van">{studioContent}</div>;
  }

  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-plagiarism-heading"
      className="border-b border-[#E5E7EB] bg-[#FFFFFF] pt-8 pb-16 md:pt-10 md:pb-20"
    >
      <div className="v4-wrap">
        {/* Clean Utilitarian Page Header — Zero AI-slop Eyebrow / Sparkles */}
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1
              id="v4-plagiarism-heading"
              className="text-2xl font-bold tracking-tight text-[#111827] sm:text-[28px]"
            >
              Kiểm tra Đạo văn &amp; Văn phong AI
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Dán nhanh tối đa 250 từ xem trước miễn phí · Đăng nhập để tải tệp toàn bài và xuất báo
              cáo PDF (25.000đ/lần).
            </p>
          </div>
          <Link
            href={LOGIN_REDIRECT_HREF}
            onClick={handleSavePendingBeforeLogin}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline"
          >
            <span>Đăng nhập xuất báo cáo PDF</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {studioContent}
      </div>
    </section>
  );
}

export default PlagiarismCheckerSection;
