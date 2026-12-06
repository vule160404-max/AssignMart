import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  MessageSquareLock,
  Star,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { formatVnd } from "@/lib/codes";
import { getPublicOrderByCode } from "@/modules/orders/dto-mapper";
import { AmIcon } from "@/components/icons/AmIcon";
import { CountdownBadge } from "@/components/forum/CountdownBadge";
import { CopyCodeButton } from "@/components/forum/CopyCodeButton";

export const dynamic = "force-dynamic";

interface OrderDetailPageProps {
  params: Promise<{ orderCode: string }>;
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function getAcademicLevelLabel(level: string): string {
  switch (level) {
    case "UNDERGRAD":
      return "Đại học";
    case "MASTER":
      return "Thạc sĩ";
    case "DOCTORAL":
      return "Tiến sĩ";
    default:
      return "Học thuật";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "DRAFT_UNPAID":
      return "Chờ cọc · Chưa mở sảnh";
    case "FUNDED_PENDING_APPROVAL":
      return "Đã cọc · Chờ sàn duyệt";
    case "PUBLISHED_OPEN":
      return "Đang mở nhận đơn";
    case "IN_PROGRESS":
    case "SUBMITTED_QA_PENDING":
      return "Đang thực hiện";
    case "DELIVERED_AWAITING_CLIENT":
      return "Đã giao bài · Chờ khách xem";
    case "REVISION_REQUESTED":
      return "Đang chỉnh sửa theo góp ý";
    case "COMPLETED_WARRANTY_HOLD":
      return "Khách đã nhận bài · Bảo hành 48 giờ";
    case "SETTLED":
      return "Hoàn thành & đã trả tiền xong";
    case "DISPUTED":
    case "DISPUTED_OR_REASSIGNING":
      return "Sàn đang hỗ trợ giải quyết";
    default:
      return "Đang xử lý";
  }
}

export default async function PublicOrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { orderCode } = await params;
  const user = await getCurrentUser();
  const order = await getPublicOrderByCode(orderCode, user);

  if (!order) {
    notFound();
  }

  const feePercent = (order.platformFeeBps / 100).toFixed(0);
  const isFulfilledInHouse =
    Boolean(
      order.mentorAlias?.includes("Ban Chuyên Môn") ||
        order.mentorAlias?.includes("Đội ngũ")
    ) && order.mentorBondAmount === 0;
  const cleanUserCode = user?.publicCode?.replace(/^#+/, "") ?? "";
  const isMentorViewer = Boolean(
    user &&
      user.role === "MENTOR" &&
      !order.clientAlias.endsWith(`#${cleanUserCode}`)
  );

  const timelineSteps = [
    {
      title: "Khách đã gửi đủ 100% ngân sách vào két sàn",
      done: order.isClientEscrow100Locked,
      time: formatDateTimeVi(order.createdAt),
    },
    {
      title: "Sàn duyệt đề bài và niêm yết lên sảnh",
      done:
        order.status !== "DRAFT_UNPAID" &&
        order.status !== "FUNDED_PENDING_APPROVAL",
      time: "Đã kiểm tra yêu cầu",
    },
    {
      title: "Chuyên gia đặt cọc cam kết đúng hẹn & nhận đơn",
      done: Boolean(order.mentorAlias),
      time: order.mentorAlias ?? "Đang chờ chuyên gia nhận",
    },
    {
      title: "Báo tiến độ giữa giờ (mốc 50%)",
      done: Boolean(order.heartbeat50DoneAt),
      time: order.heartbeat50DoneAt
        ? formatDateTimeVi(order.heartbeat50DoneAt)
        : order.heartbeat50DueAt
          ? `Dự kiến ${formatDateTimeVi(order.heartbeat50DueAt)}`
          : "Kích hoạt khi có người nhận",
    },
    {
      title: "Báo tiến độ gần xong (mốc 80%)",
      done: Boolean(order.heartbeat80DoneAt),
      time: order.heartbeat80DoneAt
        ? formatDateTimeVi(order.heartbeat80DoneAt)
        : order.heartbeat80DueAt
          ? `Dự kiến ${formatDateTimeVi(order.heartbeat80DueAt)}`
          : "Kích hoạt khi có người nhận",
    },
    {
      title: "Bàn giao bản xem trước đóng dấu mờ sạch tên ẩn",
      done: Boolean(order.deliveredAt),
      time: order.deliveredAt ? formatDateTimeVi(order.deliveredAt) : "Chưa gửi bài",
    },
    {
      title: "Khách đồng ý nhận bài & mở khóa trả tiền",
      done:
        order.status === "SETTLED" ||
        order.status === "COMPLETED_WARRANTY_HOLD",
      time: order.settledAt
        ? formatDateTimeVi(order.settledAt)
        : `Kèm ${order.warrantyHours} giờ bảo hành`,
    },
  ];

  return (
    <div className="subpage-main">
      {/* V4 Subpage Hero Band */}
      <section className="subpage-hero">
        <div className="wrap">
          <nav className="subpage-breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link href="/marketplace">Sảnh đơn</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/marketplace?category=${encodeURIComponent(order.categorySlug)}`}>
              {order.categoryName}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="mono">#{order.orderCode}</span>
          </nav>

          <div className="subpage-hero-inner">
            <div className="flex flex-wrap items-center gap-2">
              <div className="subpage-eyebrow mb-0">
                <span className="subpage-eyebrow-dot" aria-hidden="true" />
                <span>{getStatusLabel(order.status)}</span>
              </div>
              <span className="subpage-step-badge mono mb-0">#{order.orderCode}</span>
              <CopyCodeButton value={order.orderCode} label="Chép mã" compact />
            </div>

            <h1 className="mt-3 break-words [overflow-wrap:anywhere]">
              {order.title}{" "}
              <span className="serif-voice">({formatVnd(order.orderAmount)})</span>
            </h1>

            <p className="subpage-lead">
              {order.categoryName} · Bậc {getAcademicLevelLabel(order.academicLevel)} · Đăng bởi{" "}
              <strong>{order.clientAlias}</strong> · Người thực hiện:{" "}
              <strong>{order.mentorAlias ?? "Đang mở tìm chuyên gia"}</strong> ·{" "}
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {order.viewsCount} lượt xem
              </span>
            </p>

            <div className="subpage-hero-actions">
              {order.status === "DRAFT_UNPAID" && (
                <Link
                  href={`/client/orders/${order.orderCode}/pay`}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-amber-700"
                >
                  <span>Khóa cọc từ ví (Chờ cọc)</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              )}
              {order.canOpenWorkspace && order.status !== "DRAFT_UNPAID" && (
                <Link
                  href={`/workspace/${order.orderCode}`}
                  className="v4-btn-solid"
                >
                  <MessageSquareLock className="h-4 w-4" />
                  <span>Mở phòng hợp tác ẩn danh</span>
                  <span className="v4-btn-arrow" aria-hidden="true">&rarr;</span>
                </Link>
              )}
              {order.canClaimAsMentor && (
                <Link href="/mentor/market" className="v4-btn-solid">
                  <span>Đặt cọc cam kết &amp; nhận đơn</span>
                  <span className="v4-btn-arrow" aria-hidden="true">&rarr;</span>
                </Link>
              )}
              <Link href="/theo-doi-don" className="v4-btn-outline">
                Theo dõi đơn hàng
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Band: Left Detail + Right 2-Stub Voucher */}
      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap subpage-voucher-layout">
          {/* Left Column: Summary + Gated Prompt + Progress Timeline */}
          <div className="space-y-5 min-w-0">
            <article className="subpage-card">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="doc-clean" cushion="xs" size={16} />
                  <h3>Tóm tắt yêu cầu công khai</h3>
                </div>
                <p className="mt-3 whitespace-pre-line break-words [overflow-wrap:anywhere]">
                  {order.publicSummary}
                </p>
              </div>
            </article>

            {/* Gated Private Instructions inside V4 Double Bezel Window */}
            <div className="v4-double-bezel-window">
              <div className="v4-pipe-win-head">
                <span className="inline-flex items-center gap-2 font-bold text-[#0B2559]">
                  <Lock className="h-4 w-4 text-[#12489B]" />
                  <span>Đề bài gốc &amp; tài liệu đính kèm</span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    order.privateInstructions
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {order.privateInstructions ? "Đã mở quyền xem" : "Đang khóa riêng"}
                </span>
              </div>

              <div className="v4-pipe-win-body">
                {order.privateInstructions ? (
                  <div className="whitespace-pre-line break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-[#0B1528]">
                    {order.privateInstructions}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm font-bold text-[#0B2559]">
                      Đề bài chi tiết &amp; tệp dữ liệu chỉ mở cho chuyên gia đã duyệt bằng cấp
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Mọi tệp Word / PDF đính kèm đều được tự động xóa sạch tên thật ẩn bên trong
                      trước khi mở cho chuyên gia trong phòng hợp tác ẩn danh.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link href="/mentor/market" className="v4-btn-solid v4-btn-sm">
                        <span>Vào chợ chuyên gia nhận đơn</span>
                        <span className="v4-btn-arrow" aria-hidden="true">&rarr;</span>
                      </Link>
                      <Link href="/login" className="v4-btn-outline v4-btn-sm">
                        Đăng nhập tài khoản
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Progress Timeline */}
            <article className="subpage-card">
              <div>
                <div className="flex items-center gap-2.5">
                  <AmIcon name="clock-guard" cushion="xs" size={16} />
                  <h3>Tiến trình thực hiện bài</h3>
                </div>
                <ol className="mt-4 divide-y divide-slate-100">
                  {timelineSteps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          step.done
                            ? "bg-[#059669] text-white"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {step.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                      </span>
                      <div className="flex flex-1 flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={`font-semibold ${
                            step.done ? "text-[#0B1528]" : "text-slate-500"
                          }`}
                        >
                          {step.title}
                        </span>
                        <span className="mono text-[11px] tabular-nums text-slate-500">
                          {step.time}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </article>

            {order.review && (
              <article className="subpage-card subpage-card-featured">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3>Nhận xét từ {order.clientAlias}</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      {order.review.stars.toFixed(1)} / 5.0
                    </span>
                  </div>
                  <p className="mt-2 italic text-[#0B1528]">
                    &ldquo;{order.review.publicComment}&rdquo;
                  </p>
                </div>
                <div className="subpage-meta-row">
                  <span>
                    Chất lượng: <strong>{order.review.qualityScore}/5</strong> · Đúng hẹn:{" "}
                    <strong>{order.review.timelinessScore}/5</strong>
                  </span>
                  <span className="mono">{formatDateTimeVi(order.review.createdAt)}</span>
                </div>
              </article>
            )}
          </div>

          {/* Right Column: V4 Perforated 2-Stub Voucher Receipt */}
          <aside className="space-y-4">
            <div className="escrow-voucher" aria-label="Phiếu khóa cọc 2 cuống của đơn hàng">
              <div className="voucher-crest">
                <div className="vc-left">
                  <AmIcon name="dual-lock" cushion="none" size={14} />
                  <span>Phiếu bảo vệ 2 cuống</span>
                </div>
                <span className="vc-serial">#{order.orderCode}</span>
              </div>

              <div className="voucher-top">
                <div className="amt-row">
                  <span className="amt-caption">
                    {isMentorViewer ? "Tiền nhận về khi xong" : "Ngân sách đơn"}
                  </span>
                  <span className="amt-big tabular-nums">
                    {formatVnd(
                      isMentorViewer
                        ? order.estimatedMentorNetPayout
                        : order.orderAmount
                    )}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <span className="font-semibold text-slate-600">Hạn bàn giao</span>
                  <CountdownBadge deadlineAt={order.deadlineAt} status={order.status} />
                </div>
              </div>

              <div className="perforation" aria-hidden="true">
                <div className="perf-line" />
                <span className="perf-clasp">
                  {isMentorViewer ? "Chi tiết đơn nhận làm" : "Thông tin cọc đơn"}
                </span>
              </div>

              <div className="voucher-stubs">
                <div className="stubs-two">
                  <div className="stub-col">
                    <small>{isMentorViewer ? "Tiền nhận về" : "Ngân sách đơn"}</small>
                    <strong className="tabular-nums">
                      {formatVnd(
                        isMentorViewer
                          ? order.estimatedMentorNetPayout
                          : order.orderAmount
                      )}
                    </strong>
                    <span className="sub-hint">
                      {isMentorViewer
                        ? "Chuyển về ví khi khách nghiệm thu"
                        : order.isClientEscrow100Locked
                          ? "Đã khóa đủ từ ví"
                          : "Đang chờ khách cọc"}
                    </span>
                  </div>
                  <div className="stub-col">
                    <small>Cọc đúng hạn</small>
                    <strong className="tabular-nums">
                      {isFulfilledInHouse
                        ? "Miễn cọc"
                        : formatVnd(order.mentorBondAmount)}
                    </strong>
                    <span className="sub-hint">
                      {isFulfilledInHouse
                        ? "Đội ngũ sàn đảm nhận"
                        : order.mentorBondLocked
                          ? "Đã cọc đúng hạn"
                          : "Hoàn 100% khi giao đúng hạn"}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  {!isMentorViewer && (
                    <>
                      <div className="flex justify-between">
                        <span>Phí dịch vụ ({feePercent}%):</span>
                        <strong className="mono tabular-nums text-[#0B1528]">
                          {formatVnd(order.orderAmount - order.estimatedMentorNetPayout)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Chuyên gia nhận về:</span>
                        <strong className="mono tabular-nums text-[#059669]">
                          {formatVnd(order.estimatedMentorNetPayout)}
                        </strong>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span>Bảo hành chỉnh sửa:</span>
                    <strong className="text-[#0B1528]">{order.warrantyHours} giờ</strong>
                  </div>
                </div>

                <div className="voucher-foot">
                  <div className="vf-outcome">
                    <span>Trạng thái bảo vệ</span>
                    <strong>
                      {order.isClientEscrow100Locked ? "Đã khóa 100%" : "Chờ cọc"}
                    </strong>
                  </div>
                  {order.status === "DRAFT_UNPAID" ? (
                    <Link
                      className="stamp-btn"
                      href={`/client/orders/${order.orderCode}/pay`}
                    >
                      <span>Nạp cọc ngay</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  ) : order.canOpenWorkspace &&
                    (order.status !== "SETTLED" || user?.role === "ADMIN") ? (
                    <Link
                      className="stamp-btn"
                      href={`/workspace/${order.orderCode}`}
                    >
                      <span>
                        {order.status === "SETTLED"
                          ? "Nhật ký chat (Admin)"
                          : "Mở phòng làm việc"}
                      </span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  ) : order.canClaimAsMentor ? (
                    <Link className="stamp-btn" href="/mentor/market">
                      <span>Nhận đơn ngay</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  ) : (
                    <Link className="stamp-btn" href="/theo-doi-don">
                      <span>Theo dõi đơn</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="subpage-card">
              <div>
                <h3>Quyền lợi bảo vệ cho đơn này</h3>
                <ul className="subpage-check-list">
                  <li>
                    <span className="subpage-check-icon">✓</span>
                    <span>Sàn chỉ chuyển tiền sau khi khách xem bản dấu mờ và đồng ý nhận bài.</span>
                  </li>
                  <li>
                    <span className="subpage-check-icon">✓</span>
                    <span>Tự động xóa tên thật ẩn trong file Word / PDF và chặn lộ SĐT riêng.</span>
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
