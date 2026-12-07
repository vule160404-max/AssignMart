"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  ShieldCheck,
  Send,
  Paperclip,
  Download,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  FileCheck2,
  RotateCcw,
  AlertOctagon,
  Star,
  Upload,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  Pencil,
} from "lucide-react";
import type { MaskedWorkspaceOrderDto } from "@/modules/orders/dto-mapper";
import type {
  MaskedChatMessageDto,
  OrderChatThreadDto,
} from "@/modules/chat/chat.service";
import {
  ACADEMIC_LEVEL_LABELS,
  formatDateTimeVi,
  formatVndClient,
  ORDER_STATUS_META,
  orderProgress,
} from "./formatters";
import { IconCushion, PortalPage, ProgressRing } from "./PortalHero";

function middleTruncateFilename(name: string, maxLen = 34): string {
  if (name.length <= maxLen) return name;
  const keepStart = Math.ceil((maxLen - 1) * 0.55);
  const keepEnd = Math.floor((maxLen - 1) * 0.45);
  return `${name.slice(0, keepStart)}…${name.slice(-keepEnd)}`;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}

function extractFileExtBadge(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot < 0 || dot >= filename.length - 1) return "FILE";
  return filename.slice(dot + 1).toUpperCase().slice(0, 6);
}

function formatCleanSystemMessage(content: string): string {
  return content
    .replace(/\s*•\s*Bị từ chối xác thực/gi, "")
    .replace(/\s*\(sàn đã giữ đủ 100% tiền\)/gi, "")
    .replace(/\s*Hai bên trao đổi ẩn danh an toàn tại đây\.?/gi, "")
    .replace(/Phòng trao đổi kín đã mở:/gi, "Phòng làm việc đã mở:")
    .replace(/đã đặt cọc cam kết đúng hẹn/gi, "cọc đúng hạn")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const REVIEW_STAR_LABELS: Record<number, string> = {
  1: "Rất tệ",
  2: "Chưa đạt",
  3: "Bình thường",
  4: "Hài lòng",
  5: "Rất hài lòng",
};

type WorkspaceChatMessage = MaskedChatMessageDto & {
  pending?: boolean;
};

export function WorkspaceClient({
  initialOrder,
  initialThread,
  backHref = "/client",
}: {
  initialOrder: MaskedWorkspaceOrderDto;
  initialThread: OrderChatThreadDto;
  backHref?: string;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<MaskedWorkspaceOrderDto>(initialOrder);
  const [messages, setMessages] = useState<WorkspaceChatMessage[]>(
    initialThread.messages
  );
  const [mutedUntil, setMutedUntil] = useState<string | null>(
    initialThread.mutedUntil
  );

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const prevMsgCountRef = useRef<number>(initialThread.messages.length);
  const latestServerMsgTimeRef = useRef<string | null>(
    initialThread.messages.length > 0
      ? initialThread.messages[initialThread.messages.length - 1].createdAt
      : null
  );
  const chatPollInFlightRef = useRef(false);
  const orderPollInFlightRef = useRef(false);
  const deliverMainInputRef = useRef<HTMLInputElement | null>(null);
  const deliverPreviewInputRef = useRef<HTMLInputElement | null>(null);
  const [inlinePreviewId, setInlinePreviewId] = useState<string | null>(() => {
    if (initialOrder.status === "DELIVERED_AWAITING_CLIENT") {
      const initialPreviews = initialOrder.files.filter(
        (f) => f.fileStage === "WATERMARKED_PREVIEW"
      );
      return initialPreviews[initialPreviews.length - 1]?.id ?? null;
    }
    return null;
  });
  const [previewExpanded, setPreviewExpanded] = useState(false);

  const [chatText, setChatText] = useState("");
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [uploadingChatFile, setUploadingChatFile] = useState(false);
  const [dlpAlert, setDlpAlert] = useState<{
    message: string;
    violations?: string[];
    strikeNumber?: number;
    mutedUntil?: string | null;
  } | null>(null);

  const [hbStage, setHbStage] = useState<50 | 80>(
    initialOrder.heartbeat50DoneAt ? 80 : 50
  );
  const [hbNote, setHbNote] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [deliverFile, setDeliverFile] = useState<File | null>(null);
  const [deliverPreviewPdf, setDeliverPreviewPdf] = useState<File | null>(null);
  const [useSamePdfAsPreview, setUseSamePdfAsPreview] = useState(true);
  const [deliverNote, setDeliverNote] = useState("");

  const [revisionReason, setRevisionReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [showAcceptConfirm, setShowAcceptConfirm] = useState(false);
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [showDisputeBox, setShowDisputeBox] = useState(false);
  const [reviewStars, setReviewStars] = useState(5);
  const [hoverStars, setHoverStars] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState("");
  const [showEditBrief, setShowEditBrief] = useState(false);
  const [editTitle, setEditTitle] = useState(initialOrder.title);
  const [editPublicSummary, setEditPublicSummary] = useState(
    initialOrder.publicSummary
  );
  const [editPrivateInstructions, setEditPrivateInstructions] = useState(
    initialOrder.privateInstructions
  );
  const [editDeadlineAt, setEditDeadlineAt] = useState(() => {
    const dt = new Date(initialOrder.deadlineAt);
    const pad = (n: number) => String(n).padStart(2, "0");
    return Number.isNaN(dt.getTime())
      ? ""
      : `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  });

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    if (messages.length > prevMsgCountRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const refreshOrderState = useCallback(async () => {
    if (orderPollInFlightRef.current) return;
    orderPollInFlightRef.current = true;
    try {
      const ordRes = await fetch(`/api/orders/${order.orderCode}`, {
        cache: "no-store",
      });
      if (ordRes.ok) {
        const od = await ordRes.json();
        if (od.mode === "workspace" && od.order) {
          setOrder((prev) => {
            if (prev.status !== "SETTLED" && od.order.status === "SETTLED") {
              window.dispatchEvent(new Event("uniescrow:wallet-sync"));
              router.refresh();
            }
            return od.order;
          });
        }
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      orderPollInFlightRef.current = false;
    }
  }, [order.orderCode, router]);

  const pollChatDelta = useCallback(async () => {
    if (chatPollInFlightRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    chatPollInFlightRef.current = true;
    try {
      const afterParam = latestServerMsgTimeRef.current
        ? `?after=${encodeURIComponent(latestServerMsgTimeRef.current)}`
        : "";
      const msgRes = await fetch(
        `/api/orders/${order.orderCode}/messages${afterParam}`,
        { cache: "no-store" }
      );
      if (msgRes.ok) {
        const md = await msgRes.json();
        if (typeof md.mutedUntil !== "undefined") {
          setMutedUntil(md.mutedUntil ?? null);
        }
        if (Array.isArray(md.messages) && md.messages.length > 0) {
          const incoming = md.messages as MaskedChatMessageDto[];
          const lastIncoming = incoming[incoming.length - 1];
          if (lastIncoming?.createdAt) {
            latestServerMsgTimeRef.current = lastIncoming.createdAt;
          }
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const fresh = incoming.filter((m) => !existingIds.has(m.id));
            if (fresh.length === 0) return prev;
            // Reconcile any optimistic bubbles matching incoming confirmed self messages
            const cleaned = prev.filter((m) => {
              if (!m.pending) return true;
              return !fresh.some(
                (f) => f.isSelf && f.content.trim() === m.content.trim()
              );
            });
            return [...cleaned, ...fresh];
          });
          if (incoming.some((m) => m.senderRole === "ADMIN_SYSTEM")) {
            void refreshOrderState();
          }
        }
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      chatPollInFlightRef.current = false;
    }
  }, [order.orderCode, refreshOrderState]);

  const pollWorkspace = useCallback(async () => {
    await Promise.all([refreshOrderState(), pollChatDelta()]);
  }, [refreshOrderState, pollChatDelta]);

  const lastChatActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    lastChatActivityRef.current = Date.now();
  }, [messages.length]);

  useEffect(() => {
    const isTerminalStatus =
      order.status === "COMPLETED" ||
      order.status === "SETTLED" ||
      order.status === "CANCELLED";
    if (isTerminalStatus) return;

    let cancelled = false;
    let chatTimeout: ReturnType<typeof setTimeout> | null = null;

    const scheduleChatPoll = () => {
      if (cancelled) return;
      const idleMs = Date.now() - lastChatActivityRef.current;
      const nextDelay =
        idleMs < 60_000 ? 6000 : idleMs < 300_000 ? 15000 : 30000;
      chatTimeout = setTimeout(async () => {
        if (cancelled) return;
        if (typeof document === "undefined" || !document.hidden) {
          await pollChatDelta();
        }
        scheduleChatPoll();
      }, nextDelay);
    };

    scheduleChatPoll();

    const orderTimer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) {
        void refreshOrderState();
      }
    }, 30000);

    const onVisible = () => {
      if (!document.hidden) {
        lastChatActivityRef.current = Date.now();
        void pollChatDelta();
        void refreshOrderState();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (chatTimeout) clearTimeout(chatTimeout);
      clearInterval(orderTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [order.status, pollChatDelta, refreshOrderState]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmedText = chatText.trim();
    const fileToSend = chatFile;
    if (!trimmedText && !fileToSend) return;

    setDlpAlert(null);

    // Fast path: text-only messages render optimistically at 0ms so user can keep typing seamlessly
    if (!fileToSend) {
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimisticAlias = order.isViewerClient
        ? order.clientAlias
        : order.isViewerMentor
          ? (order.mentorAlias ?? "Bạn")
          : "Admin";
      const optimisticMsg: WorkspaceChatMessage = {
        id: tempId,
        senderAlias: optimisticAlias,
        senderRole: order.isViewerClient
          ? "CLIENT"
          : order.isViewerMentor
            ? "MENTOR"
            : "ADMIN_SYSTEM",
        content: trimmedText,
        attachment: null,
        isSelf: true,
        createdAt: new Date().toISOString(),
        pending: true,
      };

      setChatText("");
      setMessages((prev) => [...prev, optimisticMsg]);
      chatInputRef.current?.focus();

      try {
        const res = await fetch(`/api/orders/${order.orderCode}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmedText }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          setChatText((curr) => (curr ? curr : trimmedText));
          if (data.dlpBlocked || data.muted) {
            setDlpAlert({
              message: data.error,
              violations: data.violations,
              strikeNumber: data.strikeNumber,
              mutedUntil: data.mutedUntil,
            });
            if (data.mutedUntil) setMutedUntil(data.mutedUntil);
          } else {
            setDlpAlert({ message: data.error || "Không thể gửi tin nhắn." });
          }
          return;
        }

        const confirmed = data.message as MaskedChatMessageDto | undefined;
        if (confirmed?.id) {
          latestServerMsgTimeRef.current = confirmed.createdAt;
          setMessages((prev) => {
            const withoutDup = prev.filter(
              (m) => m.id !== tempId && m.id !== confirmed.id
            );
            return [...withoutDup, confirmed];
          });
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, pending: false } : m))
          );
        }
      } catch {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setChatText((curr) => (curr ? curr : trimmedText));
        setDlpAlert({
          message: "Kết nối mạng tạm gián đoạn. Vui lòng gửi lại.",
        });
      }
      return;
    }

    // File attachment upload path
    setUploadingChatFile(true);
    try {
      const fd = new FormData();
      if (trimmedText) fd.append("text", trimmedText);
      fd.append("file", fileToSend);
      fd.append("fileStage", "CHAT_ATTACHMENT");
      const res = await fetch(`/api/orders/${order.orderCode}/messages`, {
        method: "POST",
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.dlpBlocked || data.muted) {
          setDlpAlert({
            message: data.error,
            violations: data.violations,
            strikeNumber: data.strikeNumber,
            mutedUntil: data.mutedUntil,
          });
          if (data.mutedUntil) setMutedUntil(data.mutedUntil);
        } else {
          setDlpAlert({ message: data.error || "Không thể gửi tệp đính kèm." });
        }
        return;
      }

      setChatText("");
      setChatFile(null);
      const confirmed = data.message as MaskedChatMessageDto | undefined;
      if (confirmed?.id) {
        latestServerMsgTimeRef.current = confirmed.createdAt;
        setMessages((prev) =>
          prev.some((m) => m.id === confirmed.id) ? prev : [...prev, confirmed]
        );
      } else {
        await pollChatDelta();
      }
    } finally {
      setUploadingChatFile(false);
    }
  }

  async function handleHeartbeat(e: React.FormEvent) {
    e.preventDefault();
    setActionMsg(null);
    setBusyAction("heartbeat");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: hbStage, note: hbNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: "err", text: data.error || "Lỗi báo tiến độ." });
        return;
      }
      setHbNote("");
      setActionMsg({
        type: "ok",
        text: `Đã ghi nhận báo cáo tiến độ lần ${hbStage === 50 ? "1" : "2"} vào phòng làm việc.`,
      });
      await pollWorkspace();
    } finally {
      setBusyAction(null);
    }
  }

  const isDeliverFilePdf = Boolean(
    deliverFile &&
      (deliverFile.name.toLowerCase().endsWith(".pdf") ||
        deliverFile.type.toLowerCase() === "application/pdf")
  );
  const needsSeparatePreviewPdf = !(isDeliverFilePdf && useSamePdfAsPreview);

  async function handleUploadDeliverable(e: React.FormEvent) {
    e.preventDefault();
    if (!deliverFile) {
      setActionMsg({
        type: "err",
        text: "Vui lòng chọn tệp bản hoàn chỉnh giao khách.",
      });
      return;
    }
    if (needsSeparatePreviewPdf && !deliverPreviewPdf) {
      setActionMsg({
        type: "err",
        text: "Vui lòng đính kèm thêm 1 tệp PDF xem trước để khách kiểm tra nội dung.",
      });
      return;
    }
    if (
      deliverPreviewPdf &&
      !deliverPreviewPdf.name.toLowerCase().endsWith(".pdf") &&
      !deliverPreviewPdf.type.toLowerCase().includes("pdf")
    ) {
      setActionMsg({
        type: "err",
        text: "Tệp xem trước bắt buộc phải có định dạng .pdf.",
      });
      return;
    }

    setActionMsg(null);
    setBusyAction("deliver");
    try {
      const fd = new FormData();
      fd.append("file", deliverFile);
      fd.append("requireTwoFiles", "1");
      fd.append(
        "useSamePdfAsPreview",
        isDeliverFilePdf && useSamePdfAsPreview ? "true" : "false"
      );
      if (needsSeparatePreviewPdf && deliverPreviewPdf) {
        fd.append("previewFile", deliverPreviewPdf);
      }
      fd.append("deliveryNote", deliverNote.trim());
      const res = await fetch(`/api/orders/${order.orderCode}/deliver`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({
          type: "err",
          text: data.error || "Không thể tải lên tệp bài làm.",
        });
        return;
      }
      setDeliverFile(null);
      setDeliverPreviewPdf(null);
      setDeliverNote("");
      if (deliverMainInputRef.current) deliverMainInputRef.current.value = "";
      if (deliverPreviewInputRef.current) deliverPreviewInputRef.current.value = "";
      if (data.previewFile?.id) {
        setInlinePreviewId(data.previewFile.id);
      }
      setActionMsg({
        type: "ok",
        text: "Đã nộp bài thành công! Bản PDF xem trước (có dấu mờ) đã mở cho khách kiểm tra, tệp hoàn chỉnh đang được khóa chờ nghiệm thu.",
      });
      await pollWorkspace();
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAcceptDeliverable() {
    setActionMsg(null);
    setBusyAction("accept");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}/accept`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setShowAcceptConfirm(false);
        setActionMsg({
          type: "err",
          text: data.error || "Không thể xác nhận nhận bài.",
        });
        return;
      }
      setShowAcceptConfirm(false);
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      router.push(`/theo-doi-don?settled=${encodeURIComponent(order.orderCode)}`);
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevision(e: React.FormEvent) {
    e.preventDefault();
    setActionMsg(null);
    setBusyAction("revision");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}/revision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: revisionReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: "err", text: data.error || "Không thể gửi yêu cầu sửa." });
        return;
      }
      setShowRevisionBox(false);
      setRevisionReason("");
      setActionMsg({
        type: "ok",
        text: "Đã gửi yêu cầu chỉnh sửa thêm tới người làm bài.",
      });
      await pollWorkspace();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDispute(e: React.FormEvent) {
    e.preventDefault();
    setActionMsg(null);
    setBusyAction("dispute");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}/dispute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: disputeReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: "err", text: data.error || "Không thể gửi yêu cầu phân xử." });
        return;
      }
      setShowDisputeBox(false);
      setDisputeReason("");
      setActionMsg({
        type: "ok",
        text: "Đã gửi yêu cầu sàn phân xử. Toàn bộ tiền giữ hộ và tiền cọc được giữ nguyên chờ xử lý.",
      });
      await pollWorkspace();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setActionMsg(null);
    setBusyAction("review");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stars: reviewStars,
          qualityScore: reviewStars,
          timelinessScore: reviewStars,
          publicComment: reviewComment,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: "err", text: data.error || "Không thể gửi đánh giá." });
        return;
      }
      setActionMsg({
        type: "ok",
        text: "Cảm ơn bạn! Đánh giá đã được lưu vào hồ sơ uy tín của người làm bài.",
      });
      await pollWorkspace();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveBriefEdit(e: React.FormEvent) {
    e.preventDefault();
    setActionMsg(null);
    setBusyAction("edit_brief");
    try {
      const res = await fetch(`/api/orders/${order.orderCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          publicSummary: editPublicSummary,
          privateInstructions: editPrivateInstructions,
          deadlineAt: editDeadlineAt
            ? new Date(editDeadlineAt).toISOString()
            : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({
          type: "err",
          text: data.error || "Không thể cập nhật nội dung đề bài.",
        });
        return;
      }
      setShowEditBrief(false);
      setActionMsg({
        type: "ok",
        text: "Đã cập nhật nội dung đề bài thành công.",
      });
      await pollWorkspace();
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReleaseVirtualSeedClaim() {
    setActionMsg(null);
    setBusyAction("release-virtual");
    try {
      const res = await fetch("/api/admin/seed-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "release_claim",
          orderCode: order.orderCode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({
          type: "err",
          text: data.error || "Không thể hủy nhận đơn ảo.",
        });
        return;
      }
      setActionMsg({
        type: "ok",
        text: `Đã hủy đơn ảo #${order.orderCode} và hoàn 100% cọc cam kết về ví Cộng tác viên.`,
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      await pollWorkspace();
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  const statusMeta = ORDER_STATUS_META[order.status] ?? {
    label: order.status,
    className: "border-slate-200 bg-slate-100 text-slate-800",
  };
  const previewFiles = order.files.filter(
    (f) => f.fileStage === "WATERMARKED_PREVIEW"
  );
  const deliverableFiles = order.files.filter(
    (f) => f.fileStage === "FINAL_DELIVERABLE"
  );
  const otherFiles = order.files.filter(
    (f) =>
      f.fileStage !== "WATERMARKED_PREVIEW" &&
      f.fileStage !== "FINAL_DELIVERABLE"
  );

  const isMutedNow = Boolean(mutedUntil && new Date(mutedUntil) > new Date());
  const canMentorWork =
    (order.isViewerMentor || order.isViewerAdmin) &&
    [
      "IN_PROGRESS",
      "REVISION_REQUESTED",
      "SUBMITTED_QA_PENDING",
      "DELIVERED_AWAITING_CLIENT",
    ].includes(order.status);

  const stepperItems = [
    {
      label: "Đã giữ tiền",
      done: order.isClientEscrow100Locked,
      active: order.status === "FUNDED_PENDING_APPROVAL",
    },
    {
      label: "Đã nhận bài",
      done:
        order.mentorBondLocked ||
        order.fulfilledInHouse ||
        Boolean(order.claimedAt),
      active: order.status === "PUBLISHED_OPEN",
    },
    {
      label: "Tiến độ 50%",
      done: Boolean(order.heartbeat50DoneAt),
      active: Boolean(order.claimedAt) && !order.heartbeat50DoneAt,
    },
    {
      label: "Tiến độ 80%",
      done: Boolean(order.heartbeat80DoneAt),
      active: Boolean(order.heartbeat50DoneAt) && !order.heartbeat80DoneAt,
    },
    {
      label: "Đã gửi bài",
      done: Boolean(order.deliveredAt) || previewFiles.length > 0,
      active: order.status === "DELIVERED_AWAITING_CLIENT",
    },
    {
      label: "Hoàn tất",
      done: order.status === "SETTLED",
      active: order.status === "COMPLETED_WARRANTY_HOLD",
    },
  ];

  const activePreviewFile =
    previewFiles.find((f) => f.id === inlinePreviewId) ?? null;

  const isMentorOnly = order.isViewerMentor && !order.isViewerAdmin;
  const mentorNetPayout =
    order.orderAmount -
    Math.floor((order.orderAmount * order.platformFeeBps) / 10000);
  const cleanMentorAlias = order.mentorAlias
    ? order.mentorAlias.replace(/\s*•\s*Bị từ chối xác thực/gi, "").trim()
    : null;
  const pairLabel = `${order.clientAlias} ↔ ${cleanMentorAlias ?? "Chờ nhận"}`;

  return (
    <PortalPage
      className="space-y-6"
      hero={{
        crumbs: [
          { label: "Khu quản lý", href: backHref },
          { label: `Phòng làm việc #${order.orderCode}` },
        ],
        eyebrow: pairLabel,
        title: order.title,
        description: `${order.categoryName} • ${
          ACADEMIC_LEVEL_LABELS[order.academicLevel] ?? order.academicLevel
        } • Hạn giao: ${formatDateTimeVi(order.deadlineAt)}`,
        actions: (
          <div className="subpage-card subpage-card-featured min-w-[230px] text-right">
            <div className="flex items-center justify-between gap-3">
              <span className="board-status">
                <ProgressRing {...orderProgress(order.status)} />
                <span>{statusMeta.label}</span>
              </span>
              <span className="font-mono text-xs font-bold text-[#2447E5]">
                #{order.orderCode}
              </span>
            </div>
            {isMentorOnly ? (
              <div>
                <div className="text-[11px] font-semibold text-slate-500">
                  Tiền nhận về
                </div>
                <div className="font-mono text-2xl font-extrabold tabular-nums text-emerald-700">
                  {formatVndClient(mentorNetPayout)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Cọc đúng hạn: {formatVndClient(order.mentorBondAmount)}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-[11px] font-semibold text-slate-500">
                  Ngân sách đơn
                </div>
                <div className="font-mono text-2xl font-extrabold tabular-nums text-[#06162D]">
                  {formatVndClient(order.orderAmount)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {order.fulfilledInHouse
                    ? "Đội ngũ sàn thực hiện"
                    : `Cọc đúng hạn: ${formatVndClient(order.mentorBondAmount)}`}
                </div>
              </div>
            )}
          </div>
        ),
        footer: (
          <div className="v4-double-bezel-window space-y-4">
            {/* 6-Step Pipeline Styled Like InteractivePipelineSection */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {stepperItems.map((step, idx) => (
                <div
                  key={step.label}
                  className={`v4-pipe-step-card flex flex-col justify-between gap-1.5 ${
                    step.done
                      ? "border-emerald-200 bg-emerald-50/70"
                      : step.active
                        ? "border-[#2447E5]/40 bg-[#F3F7FE]"
                        : ""
                  }`}
                >
                  <div className="v4-pipe-step-top">
                    <span>BƯỚC 0{idx + 1}</span>
                    <span
                      className={`v4-status-micro-chip ${
                        step.done
                          ? "bg-emerald-100 text-emerald-800"
                          : step.active
                            ? "bg-[#2447E5] text-white"
                            : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {step.done ? "XONG" : step.active ? "ĐANG LÀM" : "CHỜ"}
                    </span>
                  </div>
                  <div className="v4-pipe-step-val text-xs leading-snug">
                    {step.label}
                  </div>
                </div>
              ))}
            </div>

            {/* 2-Sided Protection Summary */}
            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3.5 sm:grid-cols-2">
              {isMentorOnly ? (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <IconCushion tone="emerald" size="xs">
                        <Lock className="h-3.5 w-3.5" />
                      </IconCushion>
                      <span className="font-semibold text-slate-700">
                        Tiền nhận về khi xong
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      {formatVndClient(mentorNetPayout)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <IconCushion tone="sapphire" size="xs">
                        <ShieldCheck className="h-3.5 w-3.5" />
                      </IconCushion>
                      <span className="font-semibold text-slate-700">
                        Cọc đúng hạn đã đặt
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#2447E5] tabular-nums">
                      {order.mentorBondLocked
                        ? formatVndClient(order.mentorBondAmount)
                        : order.mentorBondAmount > 0
                          ? formatVndClient(order.mentorBondAmount)
                          : "Miễn cọc"}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <IconCushion tone="emerald" size="xs">
                        <Lock className="h-3.5 w-3.5" />
                      </IconCushion>
                      <span className="font-semibold text-slate-700">
                        Ngân sách đang giữ
                      </span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      {order.isClientEscrow100Locked
                        ? formatVndClient(order.orderAmount)
                        : "Chờ cọc"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#F3F7FE] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <IconCushion tone="sapphire" size="xs">
                        <ShieldCheck className="h-3.5 w-3.5" />
                      </IconCushion>
                      <span className="font-semibold text-slate-700">
                        Cọc đúng hạn
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#2447E5] tabular-nums">
                      {order.fulfilledInHouse
                        ? "Đội ngũ sàn"
                        : order.mentorBondLocked
                          ? `Đã cọc ${formatVndClient(order.mentorBondAmount)}`
                          : formatVndClient(order.mentorBondAmount)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Progress Reports (Lần 1 / Lần 2) */}
            {order.claimedAt && (
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F3F7FE] p-3.5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  {order.heartbeat50DoneAt ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold text-[#06162D]">
                      Báo tiến độ giữa giờ — Lần 1 (50%)
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Hạn báo: {formatDateTimeVi(order.heartbeat50DueAt)}
                    </div>
                    {order.heartbeat50DoneAt ? (
                      <div className="mt-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900 break-words [overflow-wrap:anywhere]">
                        Đã báo lúc {formatDateTimeVi(order.heartbeat50DoneAt)}:{" "}
                        {order.heartbeat50Note}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-amber-800">
                        Đang chờ người làm báo tiến độ lần 1
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  {order.heartbeat80DoneAt ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold text-[#06162D]">
                      Báo tiến độ giữa giờ — Lần 2 (80%)
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Hạn báo: {formatDateTimeVi(order.heartbeat80DueAt)}
                    </div>
                    {order.heartbeat80DoneAt ? (
                      <div className="mt-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900 break-words [overflow-wrap:anywhere]">
                        Đã báo lúc {formatDateTimeVi(order.heartbeat80DoneAt)}:{" "}
                        {order.heartbeat80Note}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-amber-800">
                        Đang chờ người làm báo tiến độ lần 2
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ),
      }}
    >

      {order.isViewerAdmin && order.isVirtualSeed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fuchsia-300 bg-fuchsia-50 px-5 py-3.5 text-xs text-fuchsia-950">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-fuchsia-300 bg-fuchsia-200 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-fuchsia-900">
              ĐƠN ẢO
            </span>
            <span className="font-semibold">
              Chỉ Admin thấy nhãn này: đây là đơn cộng đồng (Seed), không có tiền ký quỹ thật từ khách và sẽ không tự giải ngân.
            </span>
          </div>
          {order.status !== "CANCELLED_REFUNDED" && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleReleaseVirtualSeedClaim}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-fuchsia-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-fuchsia-800 disabled:opacity-50"
            >
              {busyAction === "release-virtual" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Hủy đơn ảo &amp; Hoàn 100% cọc CTV
            </button>
          )}
        </div>
      )}

      {actionMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            actionMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Masked Chat Room */}
        <div className="v4-double-bezel-window flex flex-col overflow-hidden p-0 lg:col-span-7">
          <div className="v4-pipe-win-head m-0 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
              <IconCushion tone="sapphire" size="xs">
                <ShieldCheck className="h-3.5 w-3.5" />
              </IconCushion>
              <span>Trao đổi công việc</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
              Đang đồng bộ
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F3F7FE] px-5 py-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 shrink-0 text-[#2447E5]" />
              Không gửi SĐT, Zalo, email hoặc mã QR trong khung chat.
            </span>
          </div>

          {dlpAlert && (
            <div className="m-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-rose-900">
                      Tin nhắn vừa bị chặn để bảo vệ giao dịch
                    </span>
                    {typeof dlpAlert.strikeNumber === "number" && (
                      <div className="flex items-center gap-1">
                        {[1, 2, 3].map((n) => (
                          <span
                            key={n}
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              n <= dlpAlert.strikeNumber!
                                ? "bg-rose-600 text-white"
                                : "bg-white text-rose-400"
                            }`}
                          >
                            {n}/3
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-1">{dlpAlert.message}</div>
                </div>
              </div>
            </div>
          )}

          {/* Messages Feed */}
          <div
            ref={chatScrollRef}
            className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F3F7FE]/60 p-4"
            style={{ maxHeight: "480px", minHeight: "340px" }}
          >
            {messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Chưa có tin nhắn nào.
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.senderRole === "ADMIN_SYSTEM") {
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-lg rounded-xl bg-slate-100/90 px-3.5 py-2 text-center text-[11px] text-slate-600"
                    >
                      <span className="break-words [overflow-wrap:anywhere]">
                        {formatCleanSystemMessage(msg.content)}
                      </span>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                        {formatDateTimeVi(msg.createdAt)}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.isSelf ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="mb-1 text-[10px] font-semibold text-slate-500">
                      {msg.senderAlias} •{" "}
                      <span className="font-mono tabular-nums">
                        {msg.pending
                          ? "Đang gửi..."
                          : formatDateTimeVi(msg.createdAt)}
                      </span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs transition-opacity ${
                        msg.isSelf
                          ? "rounded-br-xs bg-[#2447E5] text-white"
                          : "rounded-bl-xs border border-[#DCE5FA] bg-white text-[#06162D]"
                      } ${msg.pending ? "opacity-75" : ""}`}
                    >
                      <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {msg.content}
                      </div>
                      {msg.attachment && (
                        <div className="mt-2 border-t border-white/20 pt-1.5">
                          {msg.attachment.canDownload ? (
                            <a
                              href={`/api/orders/${order.orderCode}/files/${msg.attachment.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-1.5 text-[11px] font-bold underline ${
                                msg.isSelf ? "text-indigo-100" : "text-[#2447E5]"
                              }`}
                            >
                              <Download className="h-3.5 w-3.5 shrink-0" />
                              <span className="break-all">
                                {middleTruncateFilename(
                                  msg.attachment.sanitizedFilename
                                )}
                              </span>
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                              <Lock className="h-3 w-3 shrink-0" />{" "}
                              {middleTruncateFilename(
                                msg.attachment.sanitizedFilename
                              )}{" "}
                              (Mở sau khi đồng ý nhận bài)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Compose Box */}
          <form
            onSubmit={handleSendMessage}
            className="border-t border-slate-100 bg-white p-3.5"
          >
            {isMutedNow && (
              <div className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
                Bạn đang tạm khóa nhắn tin đến {formatDateTimeVi(mutedUntil)}{" "}
                do gửi thông tin liên hệ riêng 3 lần.
              </div>
            )}
            {chatFile && (
              <div className="mb-2 flex min-w-0 items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3 py-1.5 text-[11px] text-[#2447E5]">
                <span className="min-w-0 flex-1 truncate" title={chatFile.name}>
                  Đã chọn tệp: <strong>{chatFile.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setChatFile(null)}
                  className="shrink-0 cursor-pointer font-bold text-rose-700 hover:underline"
                >
                  Bỏ chọn
                </button>
              </div>
            )}
            <div className="flex min-w-0 items-center gap-2">
              <label
                className="shrink-0 cursor-pointer rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] p-2.5 text-slate-600 transition-colors hover:bg-slate-100"
                title="Đính kèm tài liệu hoặc hình ảnh"
              >
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  className="hidden"
                  disabled={uploadingChatFile || isMutedNow}
                  onChange={(e) => setChatFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <input
                ref={chatInputRef}
                type="text"
                maxLength={2000}
                value={chatText}
                disabled={uploadingChatFile || isMutedNow}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhập nội dung trao đổi về bài làm..."
                className="min-w-0 flex-1 rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none disabled:bg-slate-100 sm:text-xs"
              />
              <button
                type="submit"
                disabled={
                  uploadingChatFile || isMutedNow || (!chatText.trim() && !chatFile)
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 active:translate-y-px"
              >
                {uploadingChatFile ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {uploadingChatFile ? "Đang tải tệp..." : "Gửi"}
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT: Private Brief, Deliverable Gate + Inline PDF Viewer, Controls */}
        <div className="space-y-4 lg:col-span-5">
          {/* Private Instructions */}
          <div className="subpage-card">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-[#06162D]">
                Yêu cầu chi tiết của bài làm
              </div>
              {order.isViewerClient &&
                ["DRAFT_UNPAID", "FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"].includes(
                  order.status
                ) &&
                !order.mentorAlias && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!showEditBrief) {
                        setEditTitle(order.title);
                        setEditPublicSummary(order.publicSummary);
                        setEditPrivateInstructions(order.privateInstructions);
                      }
                      setShowEditBrief((p) => !p);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DCE5FA] bg-[#F3F7FE] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#E5EEFD]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{showEditBrief ? "Đóng" : "Sửa đề bài"}</span>
                  </button>
                )}
            </div>
            {showEditBrief ? (
              <form onSubmit={handleSaveBriefEdit} className="mt-3 space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700">Tiêu đề</label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700">
                    Mô tả công khai
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={2}
                    value={editPublicSummary}
                    onChange={(e) => setEditPublicSummary(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700">
                    Yêu cầu chi tiết riêng tư
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={editPrivateInstructions}
                    onChange={(e) => setEditPrivateInstructions(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700">Hạn cần nhận</label>
                  <input
                    type="datetime-local"
                    required
                    value={editDeadlineAt}
                    onChange={(e) => setEditDeadlineAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE5FA] bg-white px-3 py-2 text-xs text-[#06162D]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditBrief(false)}
                    className="v4-btn-outline v4-btn-sm"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="v4-btn-solid v4-btn-sm disabled:opacity-50"
                  >
                    {busyAction === "edit_brief" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    <span>Lưu thay đổi</span>
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 break-words [overflow-wrap:anywhere]">
                {order.privateInstructions}
              </p>
            )}
          </div>

          {/* Deliverable Gate & File Vault + Inline PDF Preview */}
          <div className="v4-double-bezel-window">
            <div className="v4-pipe-win-head">
              <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                <IconCushion tone="emerald" size="xs">
                  <FileCheck2 className="h-3.5 w-3.5" />
                </IconCushion>
                <span>Tệp bài làm &amp; Bản xem trước</span>
              </div>
            </div>

            <div className="mt-3 space-y-3 text-xs">
              {/* 1. PDF Preview Section (View-Only for Client) */}
              {previewFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-teal-900">
                    <span>1. Bản PDF xem trước (chỉ xem trực tiếp)</span>
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      Có dấu mờ bảo vệ
                    </span>
                  </div>
                  {previewFiles.map((f, idx) => {
                    const isViewing = inlinePreviewId === f.id;
                    const isLatest = idx === previewFiles.length - 1;
                    return (
                      <div
                        key={f.id}
                        className="rounded-xl border border-teal-200/80 bg-teal-50/70 p-3"
                      >
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 font-bold text-teal-950">
                              <span className="rounded bg-teal-700 px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                                PDF
                              </span>
                              <span className="truncate">
                                Bản xem trước{previewFiles.length > 1 ? ` #${idx + 1}` : ""}
                              </span>
                              {isLatest && previewFiles.length > 1 && (
                                <span className="rounded-full bg-teal-200/80 px-1.5 py-0.5 text-[9.5px] font-bold text-teal-900">
                                  Mới nhất
                                </span>
                              )}
                            </div>
                            <div
                              className="mt-0.5 truncate font-mono text-[10px] text-teal-800"
                              title={f.sanitizedFilename}
                            >
                              {middleTruncateFilename(f.sanitizedFilename)} ·{" "}
                              {formatFileSize(f.byteSize)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setInlinePreviewId(isViewing ? null : f.id)
                            }
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors active:scale-[0.98] ${
                              isViewing
                                ? "border border-teal-300 bg-white text-teal-900 hover:bg-teal-100"
                                : "bg-teal-700 text-white hover:bg-teal-800"
                            }`}
                          >
                            {isViewing ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Thu gọn
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Xem bài PDF
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activePreviewFile && (
                <div className="overflow-hidden rounded-xl border border-teal-300 bg-slate-100 shadow-xs">
                  <div className="flex items-center justify-between gap-2 bg-teal-800 px-3 py-2 text-[11px] font-bold text-white">
                    <span className="truncate">
                      Xem trực tiếp PDF: {middleTruncateFilename(activePreviewFile.sanitizedFilename, 28)}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewExpanded((v) => !v)}
                        className="cursor-pointer rounded bg-teal-700 px-2 py-0.5 text-[10.5px] text-white hover:bg-teal-600"
                      >
                        {previewExpanded ? "Cỡ vừa" : "Mở rộng"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInlinePreviewId(null)}
                        className="cursor-pointer text-teal-100 hover:text-white"
                      >
                        Đóng
                      </button>
                    </div>
                  </div>
                  <iframe
                    src={`/api/orders/${order.orderCode}/files/${activePreviewFile.id}#toolbar=0&navpanes=0`}
                    title={`Xem trước ${activePreviewFile.sanitizedFilename}`}
                    className={`w-full bg-white transition-[height] duration-200 ${
                      previewExpanded ? "h-[640px]" : "h-[420px]"
                    }`}
                  />
                </div>
              )}

              {/* 2. Final Deliverable Section (Download-Only, Locked Until Accepted) */}
              {deliverableFiles.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#06162D]">
                    <span>2. Bản hoàn chỉnh (chỉ tải xuống)</span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Không xem trước
                    </span>
                  </div>
                  {deliverableFiles.map((f, idx) => {
                    const extBadge = extractFileExtBadge(f.sanitizedFilename);
                    return (
                      <div
                        key={f.id}
                        className={`flex min-w-0 items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 ${
                          f.canViewerDownload
                            ? "border-emerald-200 bg-emerald-50/80"
                            : "border-amber-200 bg-amber-50/80"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 font-bold text-[#06162D]">
                            {f.canViewerDownload ? (
                              <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold ${
                                f.canViewerDownload
                                  ? "bg-emerald-700 text-white"
                                  : "bg-amber-700 text-white"
                              }`}
                            >
                              .{extBadge}
                            </span>
                            <span className="truncate">
                              Bản hoàn chỉnh{deliverableFiles.length > 1 ? ` #${idx + 1}` : ""}
                            </span>
                          </div>
                          <div
                            className="mt-0.5 truncate font-mono text-[10px] text-slate-600"
                            title={f.sanitizedFilename}
                          >
                            {middleTruncateFilename(f.sanitizedFilename)} ·{" "}
                            {formatFileSize(f.byteSize)}
                          </div>
                          {!f.canViewerDownload && (
                            <div className="mt-1 text-[10.5px] font-medium text-amber-900">
                              Mở khóa nút tải xuống ngay khi bạn bấm Đồng ý nhận bài.
                            </div>
                          )}
                        </div>
                        {f.canViewerDownload ? (
                          <a
                            href={`/api/orders/${order.orderCode}/files/${f.id}`}
                            download={f.sanitizedFilename}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition-transform duration-150 hover:bg-emerald-800 active:scale-[0.98]"
                          >
                            <Download className="h-3.5 w-3.5" /> Tải bản hoàn chỉnh
                          </a>
                        ) : (
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-200/80 px-2.5 py-1 text-[10px] font-bold text-amber-950">
                            Đang khóa
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {otherFiles.map((f) => (
                <div
                  key={f.id}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-[#F3F7FE] px-3.5 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    {f.fileStage === "PROMPT_ATTACHMENT" && (
                      <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        Đề bài
                      </span>
                    )}
                    <div
                      className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-700"
                      title={f.sanitizedFilename}
                    >
                      {middleTruncateFilename(f.sanitizedFilename)}
                    </div>
                  </div>
                  <a
                    href={`/api/orders/${order.orderCode}/files/${f.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-[11px] font-bold text-[#2447E5] underline"
                  >
                    Tải về
                  </a>
                </div>
              ))}

              {order.files.length === 0 && (
                <div className="py-3 text-center text-[11px] text-slate-400">
                  Chưa có tệp bài làm nào được tải lên.
                </div>
              )}
            </div>
          </div>

          {order.isViewerAdmin && order.status === "SETTLED" && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-xs font-semibold text-indigo-950">
              Đơn đã hoàn tất: Phòng chat đã đóng với Khách hàng và CTV. Chỉ Quản trị viên xem được toàn bộ lịch sử trao đổi này để đối chiếu tranh chấp.
            </div>
          )}

          {/* CLIENT CONTROLS */}
          {order.isViewerClient &&
            ["DELIVERED_AWAITING_CLIENT", "COMPLETED_WARRANTY_HOLD"].includes(
              order.status
            ) && (
              <div className="subpage-card subpage-card-featured space-y-3 border-emerald-200">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-emerald-950">
                    Nghiệm thu &amp; Mở tải bản hoàn chỉnh
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Xem kỹ bản PDF xem trước ở mục 1 phía trên. Khi bấm đồng ý, phòng chat sẽ đóng và chuyển sang trang Theo dõi đơn để bạn tải bản hoàn chỉnh (lưu giữ 7 ngày).
                  </p>
                </div>
                {order.deliveryNote && (
                  <div className="rounded-xl bg-[#F3F7FE] p-3 text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                    <strong>Lời nhắn người làm bài:</strong> {order.deliveryNote}
                  </div>
                )}
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setShowAcceptConfirm(true)}
                  className="v4-btn-solid w-full text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyAction === "accept" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                  {busyAction === "accept"
                    ? "Đang hoàn tất..."
                    : "Đồng ý nhận bài & Thanh toán"}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRevisionBox((p) => !p);
                      setShowDisputeBox(false);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-[11px] font-bold text-amber-900 transition-transform duration-150 hover:bg-amber-50 active:scale-[0.98]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Nhờ chỉnh sửa thêm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDisputeBox((p) => !p);
                      setShowRevisionBox(false);
                    }}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-[11px] font-bold text-rose-700 transition-transform duration-150 hover:bg-rose-50 active:scale-[0.98]"
                  >
                    <AlertOctagon className="h-3.5 w-3.5" /> Nhờ sàn phân xử
                  </button>
                </div>

                {showRevisionBox && (
                  <form onSubmit={handleRevision} className="space-y-2 pt-1">
                    <textarea
                      required
                      rows={2}
                      value={revisionReason}
                      onChange={(e) => setRevisionReason(e.target.value)}
                      placeholder="Ghi rõ phần bạn muốn chỉnh sửa thêm..."
                      className="w-full rounded-xl border border-amber-200 bg-white p-2.5 text-sm sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition-transform duration-150 active:scale-[0.98]"
                    >
                      {busyAction === "revision" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Gửi yêu cầu chỉnh sửa
                    </button>
                  </form>
                )}

                {showDisputeBox && (
                  <form onSubmit={handleDispute} className="space-y-2 pt-1">
                    <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] leading-relaxed text-rose-950">
                      <strong>Quy tắc phân xử bắt buộc:</strong> Sàn chỉ căn cứ
                      chứng cứ trong phòng làm việc và đề bài gốc; bên không phản
                      hồi trong 24h coi như từ bỏ quyền phản bác; phần việc đã
                      thực hiện vẫn khấu trừ phí vận hành sàn theo{" "}
                      <Link
                        href="/policies?tab=dispute#dispute-matrix"
                        target="_blank"
                        className="font-bold underline"
                      >
                        Quy chế Trọng tài 3 bên
                      </Link>
                      .
                    </div>
                    <textarea
                      required
                      minLength={10}
                      rows={2}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Nêu rõ mục sai lệch cụ thể so với đề gốc để nhờ sàn phân xử (tối thiểu 10 ký tự)..."
                      className="w-full rounded-xl border border-rose-200 bg-white p-2.5 text-sm sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-bold text-white transition-transform duration-150 active:scale-[0.98]"
                    >
                      {busyAction === "dispute" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Giữ nguyên tiền &amp; Gửi sàn phân xử
                    </button>
                  </form>
                )}
              </div>
            )}

          {order.isViewerClient &&
            ["IN_PROGRESS", "REVISION_REQUESTED"].includes(order.status) && (
              <div className="rounded-2xl border border-[#DCE5FA] bg-white p-4 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
                <button
                  type="button"
                  onClick={() => setShowDisputeBox((p) => !p)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-rose-700 hover:underline"
                >
                  <AlertOctagon className="h-3.5 w-3.5" />
                  Báo sự cố / Nhờ sàn phân xử
                </button>
                {showDisputeBox && (
                  <form onSubmit={handleDispute} className="mt-2 space-y-2">
                    <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] leading-relaxed text-rose-950">
                      <strong>Quy tắc phân xử bắt buộc:</strong> Chỉ chấp nhận
                      chứng cứ nội sàn; phán quyết của Ban Trọng Tài có hiệu lực
                      thi hành ngay trên sổ cái theo{" "}
                      <Link
                        href="/policies?tab=dispute#dispute-matrix"
                        target="_blank"
                        className="font-bold underline"
                      >
                        Quy chế Trọng tài 3 bên
                      </Link>
                      .
                    </div>
                    <textarea
                      required
                      minLength={10}
                      rows={2}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Mô tả sự cố (tối thiểu 10 ký tự)..."
                      className="w-full rounded-xl border border-rose-200 p-2.5 text-sm sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="cursor-pointer rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-bold text-white transition-transform duration-150 active:scale-[0.98]"
                    >
                      Gửi yêu cầu phân xử
                    </button>
                  </form>
                )}
              </div>
            )}

          {order.isViewerClient && order.status === "SETTLED" && !order.review && (
            <form
              onSubmit={handleReview}
              className="space-y-3.5 rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#06162D]">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                  <span>Đánh giá người làm bài</span>
                </div>
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {hoverStars ?? reviewStars}/5 ·{" "}
                  {REVIEW_STAR_LABELS[hoverStars ?? reviewStars]}
                </span>
              </div>

              <div
                className="flex items-center gap-2"
                onMouseLeave={() => setHoverStars(null)}
              >
                {[1, 2, 3, 4, 5].map((s) => {
                  const active = (hoverStars ?? reviewStars) >= s;
                  const isSelected = reviewStars === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setReviewStars(s)}
                      onMouseEnter={() => setHoverStars(s)}
                      aria-label={`Chọn ${s} sao (${REVIEW_STAR_LABELS[s]})`}
                      className={`inline-flex h-11 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border transition-all duration-150 active:scale-[0.95] ${
                        active
                          ? isSelected
                            ? "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-400/40"
                            : "border-amber-300 bg-amber-50/80 text-amber-900"
                          : "border-slate-200 bg-slate-50 text-slate-400 hover:border-amber-300 hover:bg-amber-50/40"
                      }`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          active
                            ? "fill-amber-400 text-amber-500"
                            : "fill-transparent text-slate-300"
                        }`}
                      />
                      <span
                        className={`mt-0.5 font-mono text-[10px] font-bold leading-none ${
                          active ? "text-amber-900" : "text-slate-400"
                        }`}
                      >
                        {s}
                      </span>
                    </button>
                  );
                })}
              </div>

              <textarea
                required
                minLength={5}
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Nhận xét về chất lượng bài làm và sự đúng hẹn..."
                className="w-full rounded-xl border border-[#DCE5FA] bg-[#FAFBFD] p-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:bg-white focus:outline-none sm:text-xs"
              />
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2447E5] px-4 py-2.5 text-xs font-bold text-white shadow-[0_3px_0_#1532B5] transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50"
              >
                {busyAction === "review" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Gửi đánh giá công khai
              </button>
            </form>
          )}

          {order.review && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs">
              <div className="font-bold text-emerald-950">
                Đánh giá của bạn: {order.review.stars}.0★
              </div>
              <p className="mt-1 text-slate-700 break-words [overflow-wrap:anywhere]">
                “{order.review.publicComment}”
              </p>
            </div>
          )}

          {/* MENTOR / ADMIN CONTROLS */}
          {canMentorWork && (
            <>
              <form
                onSubmit={handleHeartbeat}
                className="space-y-3 rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]"
              >
                <div className="text-sm font-bold text-[#06162D]">
                  Báo tiến độ giữa giờ
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHbStage(50)}
                    className={`flex-1 cursor-pointer rounded-xl border py-2 text-xs font-bold transition-transform duration-150 active:scale-[0.98] ${
                      hbStage === 50
                        ? "border-[#2447E5] bg-[#2447E5] text-white"
                        : "border-[#DCE5FA] bg-[#F3F7FE] text-slate-700"
                    }`}
                  >
                    Lần 1 (50%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHbStage(80)}
                    className={`flex-1 cursor-pointer rounded-xl border py-2 text-xs font-bold transition-transform duration-150 active:scale-[0.98] ${
                      hbStage === 80
                        ? "border-[#2447E5] bg-[#2447E5] text-white"
                        : "border-[#DCE5FA] bg-[#F3F7FE] text-slate-700"
                    }`}
                  >
                    Lần 2 (80%)
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={hbNote}
                  onChange={(e) => setHbNote(e.target.value)}
                  placeholder="VD: Đã chạy xong mô hình và bảng kết quả sơ bộ..."
                  className="w-full rounded-xl border border-[#DCE5FA] px-3 py-2 text-sm sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] py-2.5 text-xs font-bold text-white transition-colors duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                >
                  {busyAction === "heartbeat" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {busyAction === "heartbeat"
                    ? "Đang gửi báo cáo..."
                    : `Gửi báo tiến độ lần ${hbStage === 50 ? "1" : "2"}`}
                </button>
              </form>

              <form
                onSubmit={handleUploadDeliverable}
                className="space-y-3.5 rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                  <Upload className="h-4 w-4 text-[#2447E5]" />
                  <span>Nộp bài làm cho khách xem trước</span>
                </div>

                {/* Slot 1: Final Deliverable (Any format, download-only after accept) */}
                <div className="space-y-1.5 rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label className="font-bold text-[#06162D]">
                      1. Tệp bản hoàn chỉnh (mọi định dạng) *
                    </label>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      Khóa · Chỉ tải về
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Gửi .docx, .xlsx, .pptx, .zip, .rar, .sav, .py, .pdf... Khách không xem trước được tệp này, chỉ tải về sau khi nghiệm thu.
                  </p>
                  <input
                    ref={deliverMainInputRef}
                    type="file"
                    required
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      setDeliverFile(picked);
                      if (
                        picked &&
                        (picked.name.toLowerCase().endsWith(".pdf") ||
                          picked.type.toLowerCase() === "application/pdf")
                      ) {
                        setUseSamePdfAsPreview(true);
                      }
                    }}
                    className="block w-full cursor-pointer rounded-lg border border-[#DCE5FA] bg-white p-2 text-xs text-slate-700 file:mr-2.5 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#EEF3FF] file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-[#1D4ED8]"
                  />
                  {deliverFile && (
                    <div className="font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                      Đã chọn: {middleTruncateFilename(deliverFile.name, 36)} ·{" "}
                      {formatFileSize(deliverFile.size)}
                    </div>
                  )}

                  {isDeliverFilePdf && (
                    <label className="mt-1.5 flex cursor-pointer items-center gap-2 rounded-lg border border-teal-200 bg-teal-50/80 px-2.5 py-2 text-[11px] font-semibold text-teal-950">
                      <input
                        type="checkbox"
                        checked={useSamePdfAsPreview}
                        onChange={(e) => setUseSamePdfAsPreview(e.target.checked)}
                        className="h-3.5 w-3.5 accent-teal-700"
                      />
                      <span>
                        Dùng chính file PDF này làm bản xem trước (hệ thống tự đóng dấu mờ)
                      </span>
                    </label>
                  )}
                </div>

                {/* Slot 2: Required PDF Preview (View-only for Client) */}
                {needsSeparatePreviewPdf && (
                  <div className="space-y-1.5 rounded-xl border border-teal-200 bg-teal-50/40 p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label className="font-bold text-teal-950">
                        2. Tệp PDF xem trước cho khách (.pdf) *
                      </label>
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        Hiển thị trực tiếp
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Xuất bài sang PDF (Word/Slide/Excel → Save as PDF) để giữ chuẩn 100% font tiếng Việt, bảng biểu và công thức. Sàn tự đóng dấu mờ chéo.
                    </p>
                    <input
                      ref={deliverPreviewInputRef}
                      type="file"
                      required={needsSeparatePreviewPdf}
                      accept=".pdf,application/pdf"
                      onChange={(e) =>
                        setDeliverPreviewPdf(e.target.files?.[0] ?? null)
                      }
                      className="block w-full cursor-pointer rounded-lg border border-teal-200 bg-white p-2 text-xs text-slate-700 file:mr-2.5 file:cursor-pointer file:rounded-md file:border-0 file:bg-teal-100 file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-teal-900"
                    />
                    {deliverPreviewPdf && (
                      <div className="font-mono text-[10.5px] font-semibold text-teal-800">
                        Đã chọn PDF xem trước:{" "}
                        {middleTruncateFilename(deliverPreviewPdf.name, 34)} ·{" "}
                        {formatFileSize(deliverPreviewPdf.size)}
                      </div>
                    )}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={deliverNote}
                  onChange={(e) => setDeliverNote(e.target.value)}
                  placeholder="Lời nhắn tóm tắt kết quả gửi tới khách..."
                  className="w-full rounded-xl border border-[#DCE5FA] bg-white p-2.5 text-sm sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:opacity-50 active:translate-y-px"
                >
                  {busyAction === "deliver" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {busyAction === "deliver"
                    ? "Đang tải lên & đóng dấu mờ PDF..."
                    : "Nộp bài & Gửi khách xem trước"}
                </button>
              </form>

              {order.isViewerMentor &&
                ["IN_PROGRESS", "DELIVERED_AWAITING_CLIENT", "REVISION_REQUESTED"].includes(
                  order.status
                ) && (
                  <div className="rounded-2xl border border-[#DCE5FA] bg-white p-4 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]">
                    <button
                      type="button"
                      onClick={() => setShowDisputeBox((p) => !p)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-rose-700 hover:underline"
                    >
                      <AlertOctagon className="h-3.5 w-3.5" />
                      Báo sự cố / Nhờ sàn bảo vệ công sức CTV
                    </button>
                    {showDisputeBox && (
                      <form onSubmit={handleDispute} className="mt-2 space-y-2">
                        <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] leading-relaxed text-rose-950">
                          Dùng khi Khách đòi làm thêm ngoài đề gốc hoặc chê cảm
                          tính. Ban Trọng Tài phân xử theo chứng cứ nội sàn và{" "}
                          <Link
                            href="/policies?tab=dispute#dispute-matrix"
                            target="_blank"
                            className="font-bold underline"
                          >
                            Quy chế Trọng tài 3 bên
                          </Link>
                          .
                        </div>
                        <textarea
                          required
                          minLength={10}
                          rows={2}
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value)}
                          placeholder="Nêu rõ sự cố hoặc điểm Khách yêu cầu vượt ngoài đề bài gốc (tối thiểu 10 ký tự)..."
                          className="w-full rounded-xl border border-rose-200 p-2.5 text-sm sm:text-xs"
                        />
                        <button
                          type="submit"
                          disabled={busyAction !== null}
                          className="cursor-pointer rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-bold text-white transition-transform duration-150 active:scale-[0.98]"
                        >
                          Gửi yêu cầu phân xử
                        </button>
                      </form>
                    )}
                  </div>
                )}
            </>
          )}
        </div>
      </div>

      {/* Irreversible Acceptance Confirmation Modal */}
      {showAcceptConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06162D]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="accept-confirm-title"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="accept-confirm-title"
                  className="text-base font-extrabold text-[#06162D]"
                >
                  Xác nhận đồng ý &amp; thanh toán?
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Bạn có chắc chắn đã kiểm tra kỹ bản xem trước của đơn{" "}
                  <strong className="font-mono text-[#06162D]">
                    #{order.orderCode}
                  </strong>
                  ?
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs leading-relaxed text-rose-950">
              <div className="font-bold text-rose-900">
                Lưu ý quan trọng — Thao tác này không thể hoàn tác:
              </div>
              <div>• Tiền đơn hàng sẽ được thanh toán ngay cho người làm bài.</div>
              <div>
                • Phòng chat sẽ đóng lại và đưa bạn về trang{" "}
                <strong>Theo dõi đơn</strong> để tải lại tệp nháp &amp; bản hoàn chỉnh.
              </div>
              <div>
                • Các tệp đã bàn giao được lưu để tải lại trong vòng{" "}
                <strong>7 ngày</strong> rồi tự động xóa khỏi hệ thống.
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction === "accept"}
                onClick={() => setShowAcceptConfirm(false)}
                className="v4-btn-outline v4-btn-sm cursor-pointer"
              >
                Hủy, kiểm tra lại
              </button>
              <button
                type="button"
                disabled={busyAction === "accept"}
                onClick={handleAcceptDeliverable}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-[0_3px_0_#065F46] transition-colors hover:bg-emerald-800 disabled:opacity-60"
              >
                {busyAction === "accept" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {busyAction === "accept"
                    ? "Đang thanh toán..."
                    : "Chắc chắn — Đồng ý & Thanh toán"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalPage>
  );
}
