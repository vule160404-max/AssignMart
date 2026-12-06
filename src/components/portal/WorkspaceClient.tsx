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
  const [messages, setMessages] = useState<MaskedChatMessageDto[]>(
    initialThread.messages
  );
  const [mutedUntil, setMutedUntil] = useState<string | null>(
    initialThread.mutedUntil
  );

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(initialThread.messages.length);
  const [inlinePreviewId, setInlinePreviewId] = useState<string | null>(null);

  const [chatText, setChatText] = useState("");
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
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
  const [deliverNote, setDeliverNote] = useState("");

  const [revisionReason, setRevisionReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [showDisputeBox, setShowDisputeBox] = useState(false);
  const [reviewStars, setReviewStars] = useState(5);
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

  const pollWorkspace = useCallback(async () => {
    try {
      const [ordRes, msgRes] = await Promise.all([
        fetch(`/api/orders/${order.orderCode}`, { cache: "no-store" }),
        fetch(`/api/orders/${order.orderCode}/messages`, { cache: "no-store" }),
      ]);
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
      if (msgRes.ok) {
        const md = await msgRes.json();
        if (Array.isArray(md.messages)) {
          setMessages(md.messages);
          setMutedUntil(md.mutedUntil ?? null);
        }
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [order.orderCode, router]);

  useEffect(() => {
    const timer = setInterval(pollWorkspace, 2500);
    return () => clearInterval(timer);
  }, [pollWorkspace]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!chatText.trim() && !chatFile) return;

    setDlpAlert(null);
    setSendingChat(true);
    try {
      let res: Response;
      if (chatFile) {
        const fd = new FormData();
        if (chatText.trim()) fd.append("text", chatText.trim());
        fd.append("file", chatFile);
        fd.append("fileStage", "CHAT_ATTACHMENT");
        res = await fetch(`/api/orders/${order.orderCode}/messages`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/orders/${order.orderCode}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: chatText.trim() }),
        });
      }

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
          setDlpAlert({ message: data.error || "Không thể gửi tin nhắn." });
        }
        return;
      }

      setChatText("");
      setChatFile(null);
      await pollWorkspace();
    } finally {
      setSendingChat(false);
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

  async function handleUploadDeliverable(e: React.FormEvent) {
    e.preventDefault();
    if (!deliverFile) {
      setActionMsg({
        type: "err",
        text: "Vui lòng chọn tệp bài làm (.docx, .pdf, .xlsx, .zip...).",
      });
      return;
    }
    setActionMsg(null);
    setBusyAction("deliver");
    try {
      const fd = new FormData();
      fd.append("file", deliverFile);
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
      setDeliverNote("");
      if (data.previewFile?.id) {
        setInlinePreviewId(data.previewFile.id);
      }
      setActionMsg({
        type: "ok",
        text: "Đã xóa tên thật ẩn trong tệp gốc và tạo bản xem trước có chữ mờ bảo vệ cho khách xem!",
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
        setActionMsg({
          type: "err",
          text: data.error || "Không thể xác nhận nhận bài.",
        });
        return;
      }
      setActionMsg({
        type: "ok",
        text: "Đã đồng ý nhận bài! File gốc đã được mở khóa và sàn đã chuyển tiền cho người làm.",
      });
      window.dispatchEvent(new Event("uniescrow:wallet-sync"));
      await pollWorkspace();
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
                        {formatDateTimeVi(msg.createdAt)}
                      </span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                        msg.isSelf
                          ? "rounded-br-xs bg-[#2447E5] text-white"
                          : "rounded-bl-xs border border-[#DCE5FA] bg-white text-[#06162D]"
                      }`}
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
                  disabled={sendingChat || isMutedNow}
                  onChange={(e) => setChatFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <input
                type="text"
                maxLength={2000}
                value={chatText}
                disabled={sendingChat || isMutedNow}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhập nội dung trao đổi về bài làm..."
                className="min-w-0 flex-1 rounded-xl border border-[#DCE5FA] px-3.5 py-2.5 text-sm text-[#06162D] focus:border-[#2447E5] focus:outline-none disabled:bg-slate-100 sm:text-xs"
              />
              <button
                type="submit"
                disabled={
                  sendingChat || isMutedNow || (!chatText.trim() && !chatFile)
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2447E5] border border-[#2447E5] shadow-[0_3px_0_#1532B5] px-4 py-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#1D3ED4] hover:-translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 active:translate-y-px"
              >
                {sendingChat ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {sendingChat ? "Đang gửi..." : "Gửi"}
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

            <div className="mt-3 space-y-2.5 text-xs">
              {previewFiles.map((f) => {
                const isViewing = inlinePreviewId === f.id;
                return (
                  <div
                    key={f.id}
                    className="rounded-xl bg-teal-50/80 p-3.5"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-teal-950">
                          Bản xem trước (có chữ mờ bảo vệ)
                        </div>
                        <div
                          className="truncate font-mono text-[10px] text-teal-800"
                          title={f.sanitizedFilename}
                        >
                          {middleTruncateFilename(f.sanitizedFilename)} •{" "}
                          {(f.byteSize / 1024).toFixed(1)} KB
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setInlinePreviewId(isViewing ? null : f.id)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-teal-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-900 transition-transform duration-150 hover:bg-teal-100 active:scale-[0.98]"
                        >
                          {isViewing ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" /> Ẩn
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" /> Xem trực tiếp
                            </>
                          )}
                        </button>
                        <a
                          href={`/api/orders/${order.orderCode}/files/${f.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-teal-700 px-2.5 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-teal-800 active:scale-[0.98]"
                        >
                          <Download className="h-3.5 w-3.5" /> Tải xem
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}

              {activePreviewFile && (
                <div className="overflow-hidden rounded-xl border border-teal-200 bg-slate-100">
                  <div className="flex items-center justify-between bg-teal-800 px-3 py-1.5 text-[11px] font-bold text-white">
                    <span className="truncate">
                      Xem trực tiếp: {activePreviewFile.sanitizedFilename}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInlinePreviewId(null)}
                      className="cursor-pointer text-teal-100 hover:text-white"
                    >
                      Đóng
                    </button>
                  </div>
                  <iframe
                    src={`/api/orders/${order.orderCode}/files/${activePreviewFile.id}`}
                    title={`Xem trước ${activePreviewFile.sanitizedFilename}`}
                    className="h-80 w-full bg-white"
                  />
                </div>
              )}

              {deliverableFiles.map((f) => (
                <div
                  key={f.id}
                  className={`flex min-w-0 items-center justify-between gap-2 rounded-xl px-3.5 py-3 ${
                    f.canViewerDownload ? "bg-emerald-50" : "bg-amber-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#06162D]">
                      {f.canViewerDownload ? (
                        <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      )}
                      <span className="truncate">
                        File bài làm gốc
                      </span>
                    </div>
                    <div
                      className="truncate font-mono text-[10px] text-slate-600"
                      title={f.sanitizedFilename}
                    >
                      {middleTruncateFilename(f.sanitizedFilename)}
                    </div>
                  </div>
                  {f.canViewerDownload ? (
                    <a
                      href={`/api/orders/${order.orderCode}/files/${f.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white transition-transform duration-150 hover:bg-emerald-800 active:scale-[0.98]"
                    >
                      <Download className="h-3.5 w-3.5" /> Tải file gốc
                    </a>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-200/80 px-2.5 py-1 text-[10px] font-bold text-amber-900">
                      Mở khi đồng ý nhận bài
                    </span>
                  )}
                </div>
              ))}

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

          {/* CLIENT CONTROLS */}
          {order.isViewerClient &&
            ["DELIVERED_AWAITING_CLIENT", "COMPLETED_WARRANTY_HOLD"].includes(
              order.status
            ) && (
              <div className="subpage-card subpage-card-featured space-y-3 border-emerald-200">
                <div className="text-sm font-bold text-emerald-950">
                  Xác nhận bản hướng dẫn chi tiết &amp; Mở khóa file gốc
                </div>
                {order.deliveryNote && (
                  <div className="rounded-xl bg-[#F3F7FE] p-3 text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                    <strong>Lời nhắn của Cố vấn hướng dẫn:</strong> {order.deliveryNote}
                  </div>
                )}
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleAcceptDeliverable}
                  className="v4-btn-solid w-full text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyAction === "accept" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                  {busyAction === "accept"
                    ? "Đang hoàn tất & chuyển tiền..."
                    : "Đồng ý nhận bài & Mở khóa file gốc"}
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
              className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]"
            >
              <div className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                <span>Đánh giá người làm bài</span>
              </div>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setReviewStars(s)}
                    className={`cursor-pointer rounded-xl border px-3 py-1 text-xs font-bold transition-transform duration-150 active:scale-[0.95] ${
                      reviewStars >= s
                        ? "border-amber-400 bg-amber-400 text-slate-950"
                        : "border-[#DCE5FA] bg-white text-slate-500"
                    }`}
                  >
                    {s}★
                  </button>
                ))}
              </div>
              <textarea
                required
                minLength={5}
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Nhận xét về chất lượng bài làm và sự đúng hẹn..."
                className="w-full rounded-xl border border-amber-200 bg-white p-2.5 text-sm sm:text-xs"
              />
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2447E5] px-4 py-2 text-xs font-bold text-white transition-transform duration-150 active:scale-[0.98]"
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
                className="space-y-3 rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-[0_14px_36px_-18px_rgba(7,22,54,0.10)]"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#06162D]">
                  <Upload className="h-4 w-4 text-[#2447E5]" />
                  <span>Nộp bài làm cho khách xem trước</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  File Word / PDF gửi lên sẽ tự động xóa tên thật ẩn bên trong và tạo bản xem trước có chữ mờ bảo vệ cho khách kiểm tra trước khi mở khóa file gốc.
                </p>
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv,.md,.r,.py,.do,.sav,.zip"
                  onChange={(e) => setDeliverFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border border-[#DCE5FA] bg-[#F3F7FE] p-2 text-xs text-slate-700"
                />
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
                    ? "Đang xử lý & tạo bản xem trước..."
                    : "Tải lên & Gửi khách xem trước"}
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
    </PortalPage>
  );
}
