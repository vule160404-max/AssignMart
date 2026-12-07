"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  extractFileTextInBrowser,
  generateBrowserTurnitinSimPdfBlob,
  runBrowserOpenSourceAndAiScan,
} from "@/modules/plagiarism/browser-plagiarism-engine";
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

const SESSION_STORAGE_KEY = "am_pending_plagiarism_text";
const DRAFT_STORAGE_KEY = "am_draft_plagiarism_text";
const LOGIN_REDIRECT_HREF = "/login?redirect=%2Fclient%2Fcheck-turnitin";
const PORTAL_TURNITIN_HREF = "/client/check-turnitin";
const GUEST_PREVIEW_WORD_LIMIT = 250;

const OPEN_SOURCE_INDEX_LABELS = [
  "Crossref",
  "OpenAlex",
  "DOAJ",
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function hasSessionHintCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === "am_has_session=1");
}

function getVerdict(
  aiPct: number | null,
  simPct: number,
  aiBlockedForVnFile: boolean
): {
  headline: string;
  subline: string;
  toneClass: string;
} {
  if (aiBlockedForVnFile) {
    if (simPct >= 25) {
      return {
        headline: `Trùng lặp nguồn mở đáng lưu ý (${simPct}%)`,
        subline:
          "Đã hoàn tất đối chiếu Đạo văn nguồn mở cho tệp tiếng Việt (tính năng kiểm tra AI không áp dụng cho tệp tiếng Việt sau khi đăng nhập).",
        toneClass: "border-amber-200 bg-amber-50/90 text-amber-950",
      };
    }
    return {
      headline: `Tỷ lệ trùng lặp nguồn mở thấp (${simPct}%)`,
      subline:
        "Đã hoàn tất đối chiếu Đạo văn nguồn mở cho tệp tiếng Việt (tính năng kiểm tra AI chỉ áp dụng cho tệp tiếng Anh hoặc chế độ Copy-Paste bên ngoài).",
      toneClass: "border-emerald-200 bg-emerald-50/85 text-emerald-950",
    };
  }

  const safeAi = aiPct ?? 0;
  if (safeAi >= 55) {
    return {
      headline: "Mật độ văn phong AI cao",
      subline:
        simPct >= 20
          ? "Phát hiện đồng thời nhiều đoạn mang dấu hiệu AI và trùng khớp nguồn mở."
          : "Nhiều câu có nhịp văn đều và cụm từ đặc trưng của mô hình ngôn ngữ lớn.",
      toneClass: "border-violet-200 bg-violet-50/85 text-violet-950",
    };
  }
  if (safeAi >= 25 || simPct >= 25) {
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
  isBlocked = false,
}: {
  value: number | null;
  label: string;
  sublabel: string;
  strokeColor: string;
  isIdle?: boolean;
  isBlocked?: boolean;
}) {
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value ?? 0));
  const dashOffset =
    isIdle || isBlocked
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
            stroke={isIdle || isBlocked ? "#CBD5E1" : strokeColor}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-mono text-sm font-black tracking-tight"
            style={{ color: isIdle || isBlocked ? "#94A3B8" : strokeColor }}
          >
            {isBlocked ? "N/A" : isIdle ? "--%" : `${clamped}%`}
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
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const [quota, setQuota] = useState<QuotaApiResponse | null>(initialQuota);
  const [quotaLoading, setQuotaLoading] = useState<boolean>(false);

  const [checking, setChecking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlagiarismCheckPublicDto | null>(null);

  // Client-side generated Blob PDF URLs (0 ms Vercel Fluid CPU!)
  const [blobSimPdfUrl, setBlobSimPdfUrl] = useState<string | null>(null);
  const [blobAiPdfUrl, setBlobAiPdfUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rightPanelRef = useRef<HTMLDivElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const draftHydratedRef = useRef<boolean>(false);

  const clearBlobUrls = useCallback(() => {
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current = [];
    setBlobSimPdfUrl(null);
    setBlobAiPdfUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      clearBlobUrls();
    };
  }, [clearBlobUrls]);

  const fetchQuota = useCallback(async () => {
    setQuotaLoading(true);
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
    // ZERO Vercel serverless calls on Landing Page load for anonymous guests,
    // and skip redundant fetch inside (portal)/check-turnitin when server provided initialQuota.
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

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      if (pastedText.trim()) {
        window.sessionStorage.setItem(DRAFT_STORAGE_KEY, pastedText);
      } else {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, [pastedText]);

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
        setClipboardNotice(
          "Trình duyệt không hỗ trợ đọc tự động — hãy bấm Ctrl+V trực tiếp vào ô văn bản."
        );
        return;
      }
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setClipboardNotice("Bộ nhớ tạm hiện đang trống.");
        return;
      }
      setInputMode("paste");
      setPastedText(clip);
      setIsEditing(true);
    } catch {
      setClipboardNotice(
        "Vui lòng bấm Ctrl+V (hoặc Cmd+V) trực tiếp vào ô soạn thảo bên dưới."
      );
    }
  };

  const handleLoadSample = (sample: string) => {
    setInputMode("paste");
    setPastedText(sample);
    setResult(null);
    clearBlobUrls();
    setIsEditing(true);
    setErrorMsg(null);
    setClipboardNotice(null);
  };

  const handleClear = () => {
    setPastedText("");
    setPickedFileInfo(null);
    setResult(null);
    clearBlobUrls();
    setIsEditing(true);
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

  const isAuthenticated = Boolean(quota?.authenticated);
  const hasFreeFullCredit = Boolean(
    quota?.authenticated &&
      (quota.isUnlimitedAdmin || quota.remainingFreeFullChecks > 0)
  );
  const activeMode: "paste" | "file" =
    isPortalSurface && isAuthenticated ? inputMode : "paste";
  const pastedIsVietnamese = pastedText.trim()
    ? isVietnameseDocumentText(pastedText)
    : false;

  const handleRunFullEnglishPasteScan = async () => {
    setErrorMsg(null);
    setClipboardNotice(null);
    clearBlobUrls();
    const cleaned = pastedText.trim();
    const wc = countWordsClient(cleaned);
    if (wc < 15) {
      setErrorMsg("Vui lòng dán tối thiểu 15 từ để phân tích.");
      return;
    }
    if (isVietnameseDocumentText(cleaned)) {
      setErrorMsg(
        "Lượt xuất full 2 PDF (Đạo văn + AI) chỉ áp dụng cho bài tiếng Anh. Với tiếng Việt bạn có thể dán kiểm tra AI trực tiếp miễn phí 250 từ/lần."
      );
      return;
    }
    setChecking(true);
    try {
      const qRes = await fetch("/api/plagiarism/consume-quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalFilename: "English_Essay_Full.txt",
          totalWords: wc,
          isVietnameseFile: false,
        }),
      });
      const qJson = (await qRes.json().catch(() => null)) as
        | {
            ok: true;
            submissionId: string;
            submissionDate: string;
            remainingFreeFullChecks: number;
          }
        | { ok: false; error?: string }
        | null;
      if (!qRes.ok || !qJson || !qJson.ok) {
        setErrorMsg(
          (qJson && "error" in qJson && qJson.error) ||
            "Không thể xác nhận lượt miễn phí."
        );
        return;
      }

      const scanResult = await runBrowserOpenSourceAndAiScan({
        text: cleaned,
        filename: "English_Essay_Full.txt",
        inputSource: "file",
        isAuthenticated: true,
        fullMode: true,
        submissionIdOverride: qJson.submissionId,
        submissionDateOverride: qJson.submissionDate,
        remainingFreeFullChecks: qJson.remainingFreeFullChecks,
      });

      const authorLabel = quota?.user?.displayAlias || "Thành viên AssignMart";
      const [simBlob, aiBlob] = await Promise.all([
        generateBrowserTurnitinSimPdfBlob({
          type: "similarity",
          result: scanResult,
          author: authorLabel,
        }),
        generateBrowserTurnitinSimPdfBlob({
          type: "ai",
          result: scanResult,
          author: authorLabel,
        }),
      ]);
      const simUrl = URL.createObjectURL(simBlob);
      const aiUrl = URL.createObjectURL(aiBlob);
      blobUrlsRef.current.push(simUrl, aiUrl);
      setBlobSimPdfUrl(simUrl);
      setBlobAiPdfUrl(aiUrl);
      setResult(scanResult);
      setIsEditing(false);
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

    // Validate input based on active mode
    if (activeMode === "file") {
      if (!pickedFileInfo) {
        setErrorMsg(
          "Vui lòng chọn tệp (.docx, .pdf, .txt hoặc .md) để quét toàn bài."
        );
        return;
      }
    } else {
      const wc = countWordsClient(pastedText);
      if (wc < 15) {
        setErrorMsg(
          "Vui lòng dán hoặc gõ tối thiểu 15 từ để hệ thống phân tích đạo văn nguồn mở & văn phong AI."
        );
        return;
      }
    }

    setChecking(true);
    try {
      // CASE A: Copy-Paste Mode (Guest Outside OR Logged-In Quick Paste)
      // Always runs 100% IN THE USER'S BROWSER (0.000 ms Vercel Active Fluid CPU!)
      // Vietnamese & English AI + Plagiarism are BOTH freely allowed!
      if (activeMode === "paste") {
        const scanResult = await runBrowserOpenSourceAndAiScan({
          text: pastedText.trim(),
          filename: "Van_Ban_Dan_Truc_Tiep.txt",
          inputSource: "paste",
          isAuthenticated: isPortalSurface && isAuthenticated,
          fullMode: false, // Quick paste mode is 250-word preview without burning 1 free file PDF credit
        });
        setResult(scanResult);
        setIsEditing(false);
      } else if (pickedFileInfo) {
        // CASE B: Logged-In FILE Upload Mode
        // Strictly blocks AI checking on Vietnamese files!
        const useLocalPython = quota?.engineMode === "LOCAL_PYTHON";

        if (useLocalPython) {
          // Local PC with Python ReportLab server online
          const fd = new FormData();
          fd.append("file", pickedFileInfo.file);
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
                "Không thể phân tích tệp lúc này. Vui lòng thử lại."
            );
            return;
          }
          setResult(data.result);
          setIsEditing(false);
          void fetchQuota();
        } else {
          // Production Vercel Zero-Fluid-CPU Architecture:
          // Only claims 1 free credit via tiny <3ms DB route, while full open-source scan + Unicode PDF build run 100% in the browser!
          let submissionIdOverride: string | undefined;
          let submissionDateOverride: string | undefined;
          let remainingAfter = 0;
          const runAsFull = hasFreeFullCredit;

          if (runAsFull) {
            const qRes = await fetch("/api/plagiarism/consume-quota", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                originalFilename: pickedFileInfo.file.name,
                totalWords: pickedFileInfo.wordCount,
                isVietnameseFile: pickedFileInfo.isVietnamese,
              }),
            });
            const qJson = (await qRes.json().catch(() => null)) as
              | {
                  ok: true;
                  submissionId: string;
                  submissionDate: string;
                  remainingFreeFullChecks: number;
                }
              | { ok: false; error?: string }
              | null;

            if (!qRes.ok || !qJson || !qJson.ok) {
              setErrorMsg(
                (qJson && "error" in qJson && qJson.error) ||
                  "Không thể xác nhận lượt kiểm tra miễn phí."
              );
              return;
            }
            submissionIdOverride = qJson.submissionId;
            submissionDateOverride = qJson.submissionDate;
            remainingAfter = qJson.remainingFreeFullChecks;
          }

          const scanResult = await runBrowserOpenSourceAndAiScan({
            text: pickedFileInfo.text,
            filename: pickedFileInfo.file.name,
            inputSource: "file",
            isAuthenticated: true,
            fullMode: runAsFull,
            submissionIdOverride,
            submissionDateOverride,
            remainingFreeFullChecks: remainingAfter,
            richBlocks: pickedFileInfo.richBlocks,
            fileSizeBytes: pickedFileInfo.fileSizeBytes ?? pickedFileInfo.file.size,
          });

          if (runAsFull) {
            const authorLabel =
              quota?.user?.displayAlias || "Thành viên AssignMart";
            const simBlob = await generateBrowserTurnitinSimPdfBlob({
              type: "similarity",
              result: scanResult,
              author: authorLabel,
            });
            const simUrl = URL.createObjectURL(simBlob);
            blobUrlsRef.current.push(simUrl);
            setBlobSimPdfUrl(simUrl);

            if (!scanResult.aiBlockedForVietnameseFile) {
              const aiBlob = await generateBrowserTurnitinSimPdfBlob({
                type: "ai",
                result: scanResult,
                author: authorLabel,
              });
              const aiUrl = URL.createObjectURL(aiBlob);
              blobUrlsRef.current.push(aiUrl);
              setBlobAiPdfUrl(aiUrl);
            }
            void fetchQuota();
          }

          setResult(scanResult);
          setIsEditing(false);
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

  const wordCount =
    activeMode === "file"
      ? pickedFileInfo?.wordCount ?? 0
      : countWordsClient(pastedText);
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

  const verdict = result
    ? getVerdict(
        result.aiDetection.detectedPct,
        result.overallSimilarityPct,
        result.aiBlockedForVietnameseFile
      )
    : null;

  const studioContent = (
    <>
      {/* Mandatory Transparent Simulation Disclaimer */}
      <div
        role="note"
        aria-label="Lưu ý công cụ giả lập Turnitin"
        className={
          isPortalSurface
            ? "rounded-2xl border border-amber-200/90 bg-amber-50/85 px-4 py-2.5 text-xs leading-relaxed text-amber-950 shadow-2xs sm:px-5"
            : "mx-auto mt-5 max-w-5xl rounded-2xl border border-amber-200/90 bg-amber-50/85 px-4 py-2.5 text-xs leading-relaxed text-amber-950 shadow-2xs sm:px-5"
        }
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
            (bài viết của bạn được xử lý kín đáo, không lưu vào kho trường đại
            học).
          </p>
        </div>
      </div>

      {/* ================================================================
          GPTZERO-STYLE SIDE-BY-SIDE DOUBLE-BEZEL SPLIT STUDIO
          ================================================================ */}
      <div
        className={
          isPortalSurface
            ? "mt-4 overflow-hidden rounded-[24px] border border-[#DCE5FA] bg-white shadow-[0_0_0_4px_#EEF3FD,0_16px_40px_rgba(6,22,45,0.06)]"
            : "mt-6 overflow-hidden rounded-[24px] border border-[#DCE5FA] bg-white shadow-[0_0_0_5px_#EEF3FD,0_20px_48px_rgba(6,22,45,0.07)]"
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* ============================================================
              LEFT PANE (7 cols): OUTSIDE COPY-PASTE OR PORTAL FILE/PASTE
              ============================================================ */}
          <div className="flex flex-col bg-white lg:col-span-7 lg:border-r lg:border-[#E5EAF5]">
            {/* Editor Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF9] bg-[#FAFBFD] px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                {/* Dedicated File Upload + Copy-Paste switcher lives ONLY inside the authenticated Portal tab */}
                {isPortalSurface && isAuthenticated && (
                  <div
                    role="tablist"
                    aria-label="Chọn hình thức kiểm tra trong khu làm việc"
                    className="inline-flex rounded-xl border border-[#DCE5FA] bg-white p-0.5 shadow-2xs"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === "file"}
                      onClick={() => {
                        setInputMode("file");
                        setResult(null);
                        clearBlobUrls();
                        setIsEditing(true);
                        setErrorMsg(null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        activeMode === "file"
                          ? "bg-[#2447E5] text-white"
                          : "text-[#5C6884] hover:text-[#06162D]"
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Tải file xuất PDF</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeMode === "paste"}
                      onClick={() => {
                        setInputMode("paste");
                        setResult(null);
                        clearBlobUrls();
                        setIsEditing(true);
                        setErrorMsg(null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        activeMode === "paste"
                          ? "bg-[#2447E5] text-white"
                          : "text-[#5C6884] hover:text-[#06162D]"
                      }`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Dán văn bản (AI VI/EN)</span>
                    </button>
                  </div>
                )}

                {!isPortalSurface && !result && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#06162D]">
                    <Edit3 className="h-3.5 w-3.5 text-[#2447E5]" />
                    <span>Dán hoặc nhập văn bản trực tiếp (Hỗ trợ tiếng Việt &amp; Anh)</span>
                  </span>
                )}

                  {result && (
                    <div
                      role="tablist"
                      aria-label="Chế độ xem văn bản"
                      className="inline-flex rounded-xl border border-[#DCE5FA] bg-white p-0.5 shadow-2xs"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={!isEditing}
                        onClick={() => setIsEditing(false)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          !isEditing
                            ? "bg-[#06162D] text-white"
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
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          isEditing
                            ? "bg-[#06162D] text-white"
                            : "text-[#5C6884] hover:text-[#06162D]"
                        }`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{activeMode === "file" ? "Đổi tệp" : "Chỉnh sửa"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick Paste / Sample / Clear Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeMode === "paste" && (
                    <>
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
                        Mẫu EN
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                        className="rounded-lg border border-[#E2E9F8] bg-[#F3F6FF] px-2.5 py-1 text-[11.5px] font-bold text-[#2447E5] transition hover:bg-[#E7EEFF]"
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

              {/* Editor Canvas OR Logged-In File Dropzone OR Annotated Highlight View */}
              <div className="relative flex flex-1 min-h-[380px] sm:min-h-[440px] flex-col">
                {result && !isEditing ? (
                  /* Annotated GPTZero-Style Highlight View */
                  <div className="flex flex-1 flex-col">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#EDF1FA] bg-[#FCFDFF] px-5 py-2.5 text-[11px] font-semibold text-[#5C6884]">
                      {!result.aiBlockedForVietnameseFile && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-xs bg-violet-200 ring-1 ring-violet-400" />
                            <span>Thuần AI tạo sinh</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-xs bg-amber-200 ring-1 ring-amber-400" />
                            <span>AI biên tập</span>
                          </span>
                        </>
                      )}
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
                                className="rounded-xs bg-fuchsia-100/95 px-0.5 text-[#06162D] underline decoration-fuchsia-500 decoration-2 underline-offset-2"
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
                                className="rounded-xs border-b-2 border-rose-400 bg-rose-100/95 px-0.5 text-[#06162D]"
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
                                className="rounded-xs border-b-2 border-violet-400 bg-violet-100/95 px-0.5 text-[#06162D]"
                              >
                                {seg.text}
                              </mark>
                            );
                          }
                          return (
                            <mark
                              key={idx}
                              title="Đoạn câu có dấu hiệu AI biên tập / viết lại"
                              className="rounded-xs border-b-2 border-amber-400 bg-amber-100/95 px-0.5 text-[#06162D]"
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
                                từ còn lại (vượt giới hạn 250 từ xem trước)
                              </span>
                            </span>

                            {!isAuthenticated ? (
                              <>
                                <p className="mt-1.5 max-w-md text-xs font-medium text-[#334155]">
                                  Đăng nhập miễn phí để mở tab Check Turnitin bên
                                  trong: tải tệp toàn bài và xuất báo cáo PDF
                                  chi tiết.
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
                            ) : !isPortalSurface ? (
                              <Link
                                href={PORTAL_TURNITIN_HREF}
                                onClick={handleSavePendingBeforeLogin}
                                className="v4-btn-solid v4-btn-sm mt-2.5"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>
                                  Mở Tab Check Turnitin đầy đủ bên trong →
                                </span>
                              </Link>
                            ) : hasFreeFullCredit &&
                              activeMode === "paste" &&
                              !pastedIsVietnamese ? (
                              <button
                                type="button"
                                onClick={() => void handleRunFullEnglishPasteScan()}
                                className="v4-btn-solid v4-btn-sm mt-2.5"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>
                                  Dùng 1 lượt miễn phí mở khóa toàn bài tiếng Anh
                                  &amp; Xuất 2 PDF
                                </span>
                              </button>
                            ) : hasFreeFullCredit ? (
                              <div className="mt-2 flex flex-col items-center gap-1.5">
                                {activeMode === "paste" && pastedIsVietnamese && (
                                  <p className="max-w-md text-[11px] text-[#475569]">
                                    Mẹo: Bạn có thể chia từng đoạn ≤250 từ dán
                                    kiểm tra AI tiếng Việt thoải mái không mất
                                    lượt (lượt tải file PDF sau đăng nhập không
                                    chạy check AI cho tệp tiếng Việt).
                                  </p>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInputMode("file");
                                    setResult(null);
                                    setIsEditing(true);
                                  }}
                                  className="v4-btn-solid v4-btn-sm"
                                >
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>
                                    Chuyển sang Tải file để dùng 1 lượt miễn phí
                                    toàn bài
                                  </span>
                                </button>
                              </div>
                            ) : (
                              <Link
                                href="/client/orders/new"
                                className="v4-btn-solid v4-btn-sm mt-2.5"
                              >
                                <span>Đăng yêu cầu cố vấn chỉnh sửa bài</span>
                              </Link>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : activeMode === "file" && isAuthenticated ? (
                  /* Logged-In File Upload Panel (ONLY rendered after Login!) */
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
                      className={`flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center transition ${
                        isDragging
                          ? "border-[#2447E5] bg-[#EEF3FF]"
                          : pickedFileInfo
                            ? pickedFileInfo.isVietnamese
                              ? "border-amber-400 bg-amber-50/40"
                              : "border-emerald-400 bg-emerald-50/40"
                            : "border-[#CBD7F5] bg-[#FAFBFD] hover:border-[#2447E5] hover:bg-[#F4F7FF]"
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
                          <Loader2 className="h-8 w-8 animate-spin text-[#2447E5]" />
                          <p className="mt-3 text-sm font-bold text-[#06162D]">
                            Đang đọc cấu trúc tệp &amp; nhận diện ngôn ngữ trên máy
                            bạn...
                          </p>
                        </>
                      ) : pickedFileInfo ? (
                        <>
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                              pickedFileInfo.isVietnamese
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            <FileText className="h-6 w-6" />
                          </div>
                          <p className="mt-3 text-sm font-extrabold text-[#06162D]">
                            {pickedFileInfo.file.name}
                          </p>
                          <p className="mt-1 text-xs text-[#5C6884]">
                            {formatBytes(pickedFileInfo.file.size)} ·{" "}
                            <strong className="font-mono text-[#06162D]">
                              {pickedFileInfo.wordCount.toLocaleString("vi-VN")}{" "}
                              từ
                            </strong>{" "}
                            · Bấm để đổi tệp khác
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#2447E5]">
                            <Upload className="h-6 w-6" />
                          </div>
                          <p className="mt-3 text-sm font-extrabold text-[#06162D]">
                            Kéo thả tệp bài luận vào đây hoặc{" "}
                            <span className="text-[#2447E5] underline">
                              chọn tệp từ máy
                            </span>
                          </p>
                          <p className="mt-1 text-xs text-[#5C6884]">
                            Hỗ trợ <strong>.docx, .pdf, .txt, .md</strong> (tối
                            đa 15MB) · Xử lý ngay trên trình duyệt, không lưu bài
                          </p>
                        </>
                      )}
                    </div>

                    {/* Immediate File Language Rule Feedback */}
                    {pickedFileInfo && pickedFileInfo.isVietnamese ? (
                      <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
                        <div className="flex items-start gap-2.5">
                          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <div>
                            <div className="font-extrabold">
                              Phát hiện tệp nội dung tiếng Việt — Không kiểm tra AI trên tệp tải lên
                            </div>
                            <p className="mt-1">
                              Theo quy chuẩn kiểm tra tệp sau đăng nhập, hệ thống{" "}
                              <strong>không kiểm tra AI</strong> và{" "}
                              <strong>không xuất PDF AI</strong> cho tệp tiếng
                              Việt. Tệp này vẫn sẽ được quét{" "}
                              <strong>Đạo văn nguồn mở toàn bài</strong> &amp;
                              xuất <strong>1 báo cáo PDF Trùng lặp</strong>. Nếu
                              bạn muốn ước lượng nhanh văn phong AI tiếng Việt,
                              hãy dùng tab{" "}
                              <button
                                type="button"
                                onClick={() => {
                                  setPastedText(pickedFileInfo.text);
                                  setInputMode("paste");
                                  setErrorMsg(null);
                                }}
                                className="font-extrabold text-[#2447E5] underline"
                              >
                                Dán văn bản (AI VI/EN)
                              </button>
                              .
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : pickedFileInfo ? (
                      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-semibold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          Tệp tiếng Anh hợp lệ — Đủ điều kiện quét toàn bài &amp;
                          xuất trọn bộ <strong>2 file PDF</strong> (Trùng lặp
                          nguồn mở + Văn phong AI).
                        </span>
                      </div>
                    ) : (
                      <div className="mt-4 rounded-xl border border-[#E4EAF7] bg-[#F7F9FF] px-3.5 py-2.5 text-xs text-[#5C6884]">
                        <strong>Quy định kiểm tra tệp sau đăng nhập:</strong> Tệp{" "}
                        <strong>tiếng Anh</strong> được kiểm tra &amp; xuất đủ{" "}
                        <strong>2 PDF (Đạo văn + AI)</strong>. Tệp{" "}
                        <strong>tiếng Việt</strong> chỉ quét{" "}
                        <strong>Đạo văn nguồn mở (1 PDF)</strong> và không chạy
                        kiểm tra AI.
                      </div>
                    )}
                  </div>
                ) : (
                  /* Direct Copy-Paste Editor (Guest Outside + Quick Paste Tab) */
                  <div className="relative flex flex-1 flex-col">
                    <textarea
                      aria-label="Văn bản kiểm tra đạo văn và AI"
                      value={pastedText}
                      onChange={(e) => {
                        setPastedText(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Dán (Ctrl+V) hoặc gõ trực tiếp đoạn tiểu luận, assignment tiếng Việt hoặc tiếng Anh vào đây (tối thiểu 15 từ) — kiểm tra nhanh Đạo văn nguồn mở & Văn phong AI hoàn toàn thoải mái..."
                      className="min-h-[380px] sm:min-h-[440px] w-full flex-1 resize-none bg-white px-5 py-4 text-[14.5px] leading-[1.78] text-[#06162D] placeholder:text-[#8A96B2] focus:outline-none"
                    />

                    {!pastedText && (
                      <div className="pointer-events-none absolute inset-x-5 bottom-5 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#8A96B2]">
                          Thử nhanh ngay:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLoadSample(SAMPLE_VI_ESSAY_560W)}
                          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-[#F7F9FF] px-3 py-1 text-xs font-bold text-[#2447E5] shadow-2xs transition hover:border-[#2447E5] hover:bg-[#EEF2FC]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Tiểu luận tiếng Việt (560 từ)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadSample(SAMPLE_EN_ESSAY_590W)}
                          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#DCE5FA] bg-[#F7F9FF] px-3 py-1 text-xs font-bold text-[#2447E5] shadow-2xs transition hover:border-[#2447E5] hover:bg-[#EEF2FC]"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Assignment EN (590 từ)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 sm:mx-5"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Bottom Editor Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EEF9] bg-[#FAFBFD] px-4 py-3.5 sm:px-5">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-extrabold text-[#06162D]">
                      {activeMode === "file" && hasFreeFullCredit
                        ? `${wordCount.toLocaleString("vi-VN")} từ`
                        : `${Math.min(wordCount, GUEST_PREVIEW_WORD_LIMIT).toLocaleString("vi-VN")} / ${GUEST_PREVIEW_WORD_LIMIT} từ`}
                    </span>

                    {activeMode === "file" && hasFreeFullCredit ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        {pickedFileInfo?.isVietnamese
                          ? "Toàn bài · Đạo văn PDF (Không check AI tệp VI)"
                          : "Toàn bài · Xuất đủ 2 file PDF miễn phí"}
                      </span>
                    ) : wordCount > GUEST_PREVIEW_WORD_LIMIT ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                        +{(wordCount - GUEST_PREVIEW_WORD_LIMIT).toLocaleString("vi-VN")} từ vượt
                        ngưỡng sẽ bị che mờ
                      </span>
                    ) : (
                      <span className="text-[11.5px] text-[#5C6884]">
                        Copy-Paste kiểm tra AI tiếng Việt &amp; Anh thoải mái
                      </span>
                    )}
                  </div>

                  {!(activeMode === "file" && hasFreeFullCredit) && (
                    <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[#E5EAF5]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${wordLimitPct}%`,
                          backgroundColor:
                            wordCount > GUEST_PREVIEW_WORD_LIMIT
                              ? "#D97706"
                              : "#2447E5",
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isPortalSurface &&
                    isAuthenticated &&
                    hasFreeFullCredit &&
                    activeMode === "paste" &&
                    wordCount >= 15 &&
                    !pastedIsVietnamese && (
                      <button
                        type="button"
                        disabled={checking || extractingFile}
                        onClick={() => void handleRunFullEnglishPasteScan()}
                        className="v4-btn-outline px-3.5 py-2.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Quét toàn bài &amp; 2 PDF (1 lượt)</span>
                      </button>
                    )}

                  <button
                    type="button"
                    disabled={checking || extractingFile}
                    onClick={handleRunScan}
                    className="v4-btn-solid px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {checking ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Đang quét nguồn mở trực tiếp...</span>
                      </>
                    ) : activeMode === "file" && hasFreeFullCredit ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>
                          {pickedFileInfo?.isVietnamese
                            ? "Quét Đạo văn & Xuất PDF Trùng lặp"
                            : "Quét toàn bài & Xuất 2 PDF miễn phí"}
                        </span>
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
                  <span>Quét nguồn mở trực tiếp · Sẵn sàng</span>
                </span>

                {!isPortalSurface ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#3B4A6B] ring-1 ring-[#DCE5FA]">
                    <Lock className="h-3 w-3 text-[#2447E5]" />
                    <span>Bản ngoài · Giới hạn 250 từ</span>
                  </span>
                ) : !quotaLoading && isAuthenticated && hasFreeFullCredit ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FC] px-2.5 py-1 text-[11px] font-extrabold text-[#2447E5] ring-1 ring-[#2447E5]/25">
                    <ShieldCheck className="h-3 w-3" />
                    <span>
                      {quota?.isUnlimitedAdmin
                        ? "Admin · Không giới hạn"
                        : `Còn ${quota?.remainingFreeFullChecks} lượt tải file Full PDF`}
                    </span>
                  </span>
                ) : !quotaLoading && isAuthenticated && !hasFreeFullCredit ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    <span>Đã dùng 1/1 lượt PDF</span>
                  </span>
                ) : null}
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
                          Đang đối chiếu nguồn mở trực tiếp...
                        </div>
                        <div className="text-xs text-[#5C6884]">
                          Xử lý tốc độ cao ngay trên trình duyệt
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 text-xs text-[#3B4A6B]">
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#2447E5]" />
                        <span>
                          01. Truy vấn song song Crossref, OpenAlex, DOAJ, HAL
                          Open Science &amp; Wikipedia EN/VI
                        </span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-violet-500" />
                        <span>
                          {activeMode === "file" && pickedFileInfo?.isVietnamese
                            ? "02. Bỏ qua kiểm tra AI theo quy định tệp tiếng Việt sau đăng nhập"
                            : "02. Đo nhịp câu (Burstiness), Entropy & nhận diện dấu hiệu AI"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FF] px-3 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                        <span>
                          03. Tô màu đoạn khớp &amp; xuất báo cáo kết quả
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
                        {activeMode === "file"
                          ? "Tải lên tệp .docx, .pdf, .txt hoặc .md bên trái để quét toàn văn bản. Tệp tiếng Anh xuất đủ 2 file PDF (Đạo văn + AI); tệp tiếng Việt chỉ quét Đạo văn & xuất 1 PDF Trùng lặp."
                          : "Dán văn bản tiếng Việt hoặc tiếng Anh vào khung bên trái rồi bấm Quét Đạo văn & AI — kết quả phân rã % AI và nguồn mở sẽ hiển thị ngay tại đây."}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <RadialScoreRing
                        value={null}
                        label="Văn phong AI"
                        sublabel={
                          activeMode === "file" && pickedFileInfo?.isVietnamese
                            ? "Không áp dụng tệp VI"
                            : "Thuần AI & AI biên tập"
                        }
                        strokeColor="#7C3AED"
                        isIdle
                        isBlocked={Boolean(
                          activeMode === "file" && pickedFileInfo?.isVietnamese
                        )}
                      />
                      <RadialScoreRing
                        value={null}
                        label="Trùng nguồn mở"
                        sublabel="Học thuật & Internet"
                        strokeColor="#2447E5"
                        isIdle
                      />
                    </div>

                    <div className="rounded-2xl border border-[#E4EAF7] bg-white p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#06162D] uppercase">
                        <Globe className="h-3.5 w-3.5 text-[#2447E5]" />
                        <span>Cổng học thuật &amp; nguồn mở đang kết nối</span>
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

                    {isPortalSurface && isAuthenticated && quota?.lastReport && (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 text-xs text-emerald-950">
                        <div className="flex items-center gap-2 font-extrabold">
                          <FileCheck2 className="h-4 w-4 text-emerald-700" />
                          <span>Báo cáo miễn phí gần nhất của bạn</span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-emerald-900">
                          Trùng lặp{" "}
                          <strong>{quota.lastReport.overallSimilarityPct}%</strong>
                          {quota.lastReport.aiDetectedPct !== null
                            ? ` · AI ${quota.lastReport.aiDetectedPct}%`
                            : " · Tệp tiếng Việt (không check AI)"}{" "}
                          ({quota.lastReport.totalWords.toLocaleString("vi-VN")}{" "}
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
                          {quota.lastReport.aiPdfDownloadUrl && (
                            <a
                              href={quota.lastReport.aiPdfDownloadUrl}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Tải PDF Văn phong AI</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isAuthenticated ? (
                    <div className="rounded-2xl border border-[#2447E5]/20 bg-[#EEF3FF] p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Đăng nhập để mở Tab Check Turnitin bên trong (1 lượt miễn phí)
                      </div>
                      <p className="mt-1 leading-relaxed text-[#475569]">
                        Mở khóa tải tệp <strong>.docx / .pdf / .txt / .md</strong>{" "}
                        không giới hạn 250 từ &amp; xuất báo cáo PDF chi tiết.
                      </p>
                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#2447E5] hover:underline"
                      >
                        <span>Đăng nhập bằng Google ngay →</span>
                      </Link>
                    </div>
                  ) : !isPortalSurface ? (
                    <div className="rounded-2xl border border-[#2447E5]/20 bg-[#EEF3FF] p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Bạn đã đăng nhập — Mở Tab Check Turnitin đầy đủ bên trong
                      </div>
                      <p className="mt-1 leading-relaxed text-[#475569]">
                        Tab bên ngoài chỉ giới hạn dán 250 từ (không tải tệp &amp;
                        không xuất PDF). Chuyển vào tab{" "}
                        <strong>Check Turnitin</strong> bên trong khu làm việc để
                        dùng full chức năng tải tệp &amp; xuất PDF.
                      </p>
                      <Link
                        href={PORTAL_TURNITIN_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="v4-btn-solid v4-btn-sm mt-2.5 w-full justify-center"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Mở Tab Check Turnitin đầy đủ bên trong →</span>
                      </Link>
                    </div>
                  ) : null}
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

                    {/* 2. AI Breakdown Bar OR Vietnamese-File AI Disabled Notice */}
                    {result.aiBlockedForVietnameseFile ? (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                        <div className="flex items-start gap-2">
                          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <div>
                            <div className="font-extrabold">
                              Không kiểm tra AI cho tệp tiếng Việt sau đăng nhập
                            </div>
                            <p className="mt-1 leading-relaxed text-amber-900">
                              {result.aiBlockedReason}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                if (pickedFileInfo?.text) {
                                  setPastedText(pickedFileInfo.text);
                                }
                                setInputMode("paste");
                                setResult(null);
                                setIsEditing(true);
                              }}
                              className="mt-2 inline-flex items-center gap-1 font-extrabold text-[#2447E5] underline"
                            >
                              <span>
                                Chuyển sang Copy-Paste để kiểm tra nhanh AI tiếng
                                Việt →
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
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
                              style={{
                                width: `${result.aiDetection.aiOnlyPct}%`,
                              }}
                              className="h-full bg-violet-600 transition-all duration-500"
                            />
                          )}
                          {result.aiDetection.aiRevisedPct > 0 && (
                            <div
                              style={{
                                width: `${result.aiDetection.aiRevisedPct}%`,
                              }}
                              className="h-full bg-amber-500 transition-all duration-500"
                            />
                          )}
                          <div
                            style={{ width: `${result.humanPct}%` }}
                            className="h-full bg-emerald-500 transition-all duration-500"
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
                    )}

                    {/* 3. Dual Radial Score Rings */}
                    <div className="grid grid-cols-2 gap-3">
                      <RadialScoreRing
                        value={result.aiDetection.detectedPct}
                        label="Tổng văn phong AI"
                        sublabel={
                          result.aiBlockedForVietnameseFile
                            ? "Không áp dụng tệp VI"
                            : `${result.aiDetection.flaggedSpans} đoạn nghi vấn`
                        }
                        strokeColor={
                          (result.aiDetection.detectedPct ?? 0) >= 45
                            ? "#7C3AED"
                            : (result.aiDetection.detectedPct ?? 0) >= 20
                              ? "#D97706"
                              : "#059669"
                        }
                        isBlocked={result.aiBlockedForVietnameseFile}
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
                            được mở ở bản toàn bài
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 5. Integrity Flags Notice */}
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

                  {/* 6. BOTTOM PDF DOWNLOAD / LOGIN UNLOCK BOX */}
                  {isPortalSurface && result.canDownloadPdfs && effectiveSimDownloadUrl ? (
                    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-[#EEF3FF] p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {result.aiBlockedForVietnameseFile
                            ? "ĐÃ XUẤT BÁO CÁO PDF TRÙNG LẶP ĐẠO VĂN (TỆP TIẾNG VIỆT)"
                            : "ĐÃ MỞ KHÓA ĐẦY ĐỦ 2 FILE BÁO CÁO PDF"}
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={effectiveSimDownloadUrl}
                            download={`${cleanStemForDownload}_Bao_Cao_Trung_Lap_Sim.pdf`}
                            className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              Tải PDF Trùng lặp ({result.overallSimilarityPct}%)
                            </span>
                          </a>
                          {effectiveSimViewUrl && (
                            <a
                              href={effectiveSimViewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="v4-btn-outline v4-btn-sm"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Xem</span>
                            </a>
                          )}
                        </div>

                        {effectiveAiDownloadUrl ? (
                          <div className="flex items-center gap-1.5">
                            <a
                              href={effectiveAiDownloadUrl}
                              download={`${cleanStemForDownload}_Bao_Cao_Van_Phong_AI_Sim.pdf`}
                              className="v4-btn-solid v4-btn-sm flex-1 justify-center"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>
                                Tải PDF Văn phong AI (
                                {result.aiDetection.detectedPct}%)
                              </span>
                            </a>
                            {effectiveAiViewUrl && (
                              <a
                                href={effectiveAiViewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="v4-btn-outline v4-btn-sm"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Xem</span>
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-[11px] font-semibold text-amber-900">
                            <Ban className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                            <span>
                              PDF Văn phong AI: Không áp dụng cho tệp nội dung
                              tiếng Việt.
                            </span>
                          </div>
                        )}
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
                  ) : !isAuthenticated ? (
                    <div className="rounded-2xl border border-[#2447E5]/25 bg-gradient-to-br from-[#EEF3FF] to-white p-4">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#06162D]">
                        <Lock className="h-4 w-4 text-[#2447E5]" />
                        <span>Đăng nhập để tải file quét toàn bài &amp; xuất PDF</span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[#5C6884]">
                        Đăng nhập Google 1-chạm để nhận{" "}
                        <strong className="text-[#06162D]">
                          1 lần miễn phí kiểm tra file toàn bài
                        </strong>{" "}
                        (tải về đầy đủ 2 file PDF cho tệp tiếng Anh; tệp tiếng
                        Việt xuất PDF Trùng lặp đạo văn).
                      </p>

                      <Link
                        href={LOGIN_REDIRECT_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="v4-btn-solid mt-3 w-full justify-center py-2.5 text-xs sm:text-sm"
                      >
                        <Lock className="h-4 w-4" />
                        <span>Đăng nhập lấy kết quả đầy đủ</span>
                      </Link>
                    </div>
                  ) : !isPortalSurface ? (
                    <div className="rounded-2xl border border-[#2447E5]/25 bg-gradient-to-br from-[#EEF3FF] to-white p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Chuyển vào Tab Check Turnitin bên trong để tải file &amp; xuất PDF
                      </div>
                      <p className="mt-1 text-[#5C6884]">
                        Tab bên ngoài giới hạn 250 từ, không tải tệp và không xuất
                        báo cáo PDF. Toàn bộ tính năng full nằm gọn tại tab{" "}
                        <strong>Check Turnitin</strong> bên trong khu làm việc.
                      </p>
                      <Link
                        href={PORTAL_TURNITIN_HREF}
                        onClick={handleSavePendingBeforeLogin}
                        className="v4-btn-solid v4-btn-sm mt-2.5 w-full justify-center"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Mở Tab Check Turnitin đầy đủ bên trong →</span>
                      </Link>
                    </div>
                  ) : hasFreeFullCredit && activeMode === "paste" ? (
                    <div className="rounded-2xl border border-[#2447E5]/25 bg-gradient-to-br from-[#EEF3FF] to-white p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Bạn còn 1 lượt kiểm tra file toàn bài &amp; xuất PDF miễn
                        phí
                      </div>
                      <p className="mt-1 text-[#5C6884]">
                        Chuyển sang tab <strong>Tải file xuất PDF</strong> để
                        tải tệp .docx/.pdf kiểm tra không giới hạn 250 từ.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setInputMode("file");
                          setResult(null);
                          setIsEditing(true);
                        }}
                        className="v4-btn-solid v4-btn-sm mt-2.5 w-full justify-center"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Mở khung Tải file xuất PDF ngay</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#DCE5FA] bg-white p-3.5 text-xs">
                      <div className="font-extrabold text-[#06162D]">
                        Đã dùng 1/1 lượt xuất PDF miễn phí của tài khoản
                      </div>
                      <p className="mt-1 leading-relaxed text-[#5C6884]">
                        Bạn vẫn có thể dùng tab <strong>Dán văn bản</strong>{" "}
                        kiểm tra nhanh 250 từ không giới hạn số lần, hoặc đặt cố
                        vấn hỗ trợ chỉnh sửa chuẩn học thuật.
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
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
    </>
  );

  if (isPortalSurface) {
    return <div id="kiem-tra-dao-van">{studioContent}</div>;
  }

  return (
    <section
      id="kiem-tra-dao-van"
      aria-labelledby="v4-plagiarism-heading"
      className="v4-sec-soft border-b border-[#E5EAF5] pt-6 pb-14 md:pt-8 md:pb-20"
    >
      <div className="v4-wrap">
        {/* Top Heading Block (Public Outside Tab — 250-Word Preview Only) */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2447E5]/20 bg-[#EEF2FC] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-[#2447E5]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              TAB CHECK TURNITIN · MIỄN PHÍ 250 TỪ TRƯỚC ĐĂNG NHẬP
            </span>
          </div>

          <h1
            id="v4-plagiarism-heading"
            className="mt-3.5 text-2xl font-extrabold tracking-tight text-[#06162D] sm:text-3xl md:text-[34px] md:leading-[1.2]"
          >
            Dán văn bản kiểm tra đạo văn nguồn mở &amp; tỷ lệ AI ngay tại chỗ.
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-[#5C6884] sm:text-base">
            Bản xem trước ngoài trang chủ cho phép copy-paste tiếng Việt hoặc
            tiếng Anh tối đa <strong>250 từ đầu</strong> (không tải tệp &amp;
            không tải báo cáo PDF) —{" "}
            <strong className="text-[#2447E5]">
              đăng nhập vào tab Check Turnitin bên trong để tải file toàn bài
              miễn phí 1 lần &amp; xuất báo cáo PDF đầy đủ
            </strong>
            .
          </p>
        </div>

        {studioContent}
      </div>
    </section>
  );
}

export default PlagiarismCheckerSection;
