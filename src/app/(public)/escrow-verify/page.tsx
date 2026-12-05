import Link from "next/link";
import { AlertTriangle, BadgeCheck, CheckCircle2 } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { formatVnd } from "@/lib/codes";
import {
  getEscrowReceiptByCode,
  listPublicForumOrders,
} from "@/modules/orders/dto-mapper";
import { AmIcon } from "@/components/icons/AmIcon";
import { SharedSubpageShell } from "@/components/subpage/SharedSubpageShell";
import { CopyCodeButton } from "@/components/forum/CopyCodeButton";

export const dynamic = "force-dynamic";

interface EscrowVerifyPageProps {
  searchParams: Promise<{ code?: string }>;
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function translateStatus(status: string): string {
  const map: Record<string, string> = {
    DRAFT_UNPAID: "Chờ khách gửi tiền",
    FUNDED_PENDING_APPROVAL: "Đã nhận đủ tiền · Chờ sàn duyệt bài",
    PUBLISHED_OPEN: "Đang mở tìm chuyên gia",
    IN_PROGRESS: "Đang thực hiện",
    SUBMITTED_QA_PENDING: "Đang tạo bản xem trước",
    DELIVERED_AWAITING_CLIENT: "Đã gửi bản xem trước · Chờ khách duyệt",
    REVISION_REQUESTED: "Đang chỉnh sửa theo yêu cầu",
    COMPLETED_WARRANTY_HOLD: "Đã đồng ý nhận bài · Bảo hành 48 giờ",
    SETTLED: "Đã hoàn thành & trả tiền xong",
    DISPUTED: "Sàn đang hỗ trợ giải quyết",
    DISPUTED_OR_REASSIGNING: "Đang tìm người làm thay",
    CANCELLED_REFUNDED: "Đã hủy & hoàn tiền 100%",
    REJECTED_REFUNDED: "Không duyệt & đã hoàn tiền 100%",
  };
  return map[status] ?? "Đang xử lý";
}

function translateEntryType(entryType: string): string {
  const map: Record<string, string> = {
    DEPOSIT_WEBHOOK: "Khách nạp tiền tự động vào ví",
    LOCK_ORDER_ESCROW: "Sàn giữ hộ 100% tiền bài",
    REFUND_ORDER_ESCROW: "Hoàn lại 100% tiền bài về ví khách",
    LOCK_MENTOR_BOND: "Chuyên gia đặt cọc cam kết đúng hẹn",
    RELEASE_MENTOR_BOND: "Hoàn lại 100% tiền cọc cam kết cho người làm",
    SLASH_MENTOR_BOND: "Trừ tiền cọc cam kết do trễ hạn / vi phạm",
    PAYOUT_EARNING: "Trả thù lao cho người nhận bài",
    PLATFORM_FEE: "Phí vận hành sàn",
    IN_HOUSE_REVENUE: "Hoàn tất đơn do đội ngũ sàn thực hiện",
    COMPENSATION_CREDIT: "Bồi thường trễ hẹn cho khách đặt bài",
    WITHDRAWAL: "Rút tiền từ ví về ngân hàng",
    WITHDRAWAL_REQUEST: "Gửi yêu cầu rút tiền về ngân hàng",
    WITHDRAWAL_REJECT_REFUND: "Hoàn lại tiền yêu cầu rút bị từ chối",
  };
  return map[entryType] ?? "Cập nhật giao dịch";
}

function translateBucket(bucket: string): string {
  const map: Record<string, string> = {
    AVAILABLE: "Ví sử dụng",
    CLIENT_ESCROW: "Ngăn giữ tiền hộ của khách",
    MENTOR_BOND: "Ngăn cọc cam kết đúng hẹn",
    PENDING_CLEARANCE: "Chờ hết 48 giờ bảo hành",
    PLATFORM_FEE: "Phí vận hành sàn",
    IN_HOUSE_REVENUE: "Đội ngũ của sàn",
    INCIDENT_FUND: "Quỹ hỗ trợ sự cố",
  };
  return map[bucket] ?? "Tài khoản bảo vệ";
}

function computeStepIndex(
  status: string,
  isClientLocked: boolean,
  isMentorBonded: boolean
): number {
  if (status === "SETTLED") return 5;
  if (
    status === "DELIVERED_AWAITING_CLIENT" ||
    status === "COMPLETED_WARRANTY_HOLD" ||
    status === "SUBMITTED_QA_PENDING"
  ) {
    return 4;
  }
  if (
    status === "IN_PROGRESS" ||
    status === "REVISION_REQUESTED" ||
    status === "DISPUTED" ||
    status === "DISPUTED_OR_REASSIGNING" ||
    isMentorBonded
  ) {
    return 3;
  }
  if (status === "PUBLISHED_OPEN") return 2;
  if (status === "FUNDED_PENDING_APPROVAL" || isClientLocked) return 1;
  return 0;
}

export default async function EscrowVerifyPage({
  searchParams,
}: EscrowVerifyPageProps) {
  const sp = await searchParams;
  const rawCode = sp.code?.trim() || "";

  const [receipt, sampleOrders] = await Promise.all([
    rawCode ? getEscrowReceiptByCode(rawCode) : Promise.resolve(null),
    listPublicForumOrders({ limit: 6 }),
  ]);

  const completedStep = receipt
    ? computeStepIndex(
        receipt.status,
        receipt.isClientEscrow100Verified,
        receipt.isMentorBondVerified
      )
    : 0;

  const progressSteps = [
    { step: 1, label: "Khách gửi đủ tiền", desc: "Giữ hộ 100% tại sàn" },
    { step: 2, label: "Sàn duyệt đăng", desc: "Mở trên sảnh đơn" },
    { step: 3, label: "Đặt cọc cam kết", desc: "Chuyên gia nhận bài" },
    { step: 4, label: "Soi bản dấu mờ", desc: "Khách kiểm tra bài" },
    { step: 5, label: "Mở khóa trả tiền", desc: "Hoàn cọc & trả công" },
  ];

  return (
    <SharedSubpageShell
      eyebrow="Đối soát biên nhận công khai"
      title="Kiểm tra tiền đang giữ hộ"
      accentTitle="minh bạch từng con số."
      description={`Nhập mã đơn hàng hoặc mã chuyển khoản để kiểm tra tức thì xem ${BRAND_CONFIG.name} đã giữ đủ 100% tiền bài của khách và tiền cọc cam kết của chuyên gia hay chưa.`}
      ctaLabel="Vào sảnh đơn thực tế"
      ctaHref="/marketplace"
      secondaryCtaLabel="Tính thử phiếu 2 cuống"
      secondaryCtaHref="/khoa-coc-hai-dau"
    >
      {/* Search Bar Strip */}
      <section className="subpage-filter-strip">
        <div className="wrap space-y-3">
          <form
            action="/escrow-verify"
            method="get"
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              type="text"
              name="code"
              defaultValue={rawCode}
              required
              autoCapitalize="characters"
              autoCorrect="off"
              enterKeyHint="search"
              placeholder="Nhập mã đơn (VD: UE-261204-...) hoặc mã chuyển khoản (UEORD...)"
              className="flex-1 rounded-xl border border-[#0B1528]/14 bg-[#FAFBFD] px-4 py-2.5 font-mono text-base text-[#0B1528] placeholder:text-slate-400 focus:border-[#12489B] focus:bg-white focus:outline-none sm:text-sm"
            />
            <button type="submit" className="v4-btn-solid shrink-0 cursor-pointer">
              <span>Kiểm tra biên nhận</span>
              <span className="v4-btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </form>

          {sampleOrders.length > 0 && (
            <div className="subpage-filter-pills">
              <span className="text-xs font-semibold text-slate-500">
                Tra nhanh đơn đang có trên sàn:
              </span>
              {sampleOrders.map((o) => {
                const isSelected =
                  rawCode.replace(/^#/, "").toUpperCase() ===
                  o.orderCode.toUpperCase();
                return (
                  <Link
                    key={o.id}
                    href={`/escrow-verify?code=${encodeURIComponent(o.orderCode)}`}
                    className={`subpage-pill mono${isSelected ? " is-active" : ""}`}
                  >
                    #{o.orderCode}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="subpage-sec subpage-sec-alt">
        <div className="wrap space-y-6">
          {/* Empty Initial State */}
          {!rawCode && (
            <>
              <div className="subpage-grid-3">
                <article className="subpage-card">
                  <div>
                    <AmIcon name="dual-lock" cushion="md" size={18} />
                    <h3 className="mt-3">Biết chắc tiền đã vào két sàn</h3>
                    <p>
                      Chuyên gia kiểm tra được ngay khách đã nạp đủ 100% tiền giữ hộ trước khi bỏ
                      công sức làm bài.
                    </p>
                  </div>
                </article>
                <article className="subpage-card">
                  <div>
                    <AmIcon name="clock-guard" cushion="md" size={18} />
                    <h3 className="mt-3">Lịch sử rõ ràng từng mốc giờ</h3>
                    <p>
                      Mọi lần giữ tiền, đặt cọc cam kết, hoàn tiền hay trả thù lao đều ghi nhận
                      công khai theo thời gian thực.
                    </p>
                  </div>
                </article>
                <article className="subpage-card">
                  <div>
                    <AmIcon name="anon-vault" cushion="md" size={18} />
                    <h3 className="mt-3">Ẩn danh tuyệt đối hai chiều</h3>
                    <p>
                      Biên nhận chỉ hiển thị mã bí danh #K-xxxx và #M-xxxx, không bao giờ lộ tên
                      thật, email hay SĐT.
                    </p>
                  </div>
                </article>
              </div>

              {sampleOrders.length > 0 && (
                <div className="subpage-card">
                  <div>
                    <h3>Chọn một đơn thực tế để xem thử phiếu xác nhận</h3>
                    <div className="subpage-grid-3 mt-4">
                      {sampleOrders.map((o) => (
                        <Link
                          key={o.id}
                          href={`/escrow-verify?code=${encodeURIComponent(o.orderCode)}`}
                          className="rounded-xl border border-[#0B1528]/10 bg-[#FAFBFD] p-3.5 transition-colors hover:border-[#12489B]/40 hover:bg-[#F3F7FE]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="mono text-xs font-bold text-[#0B2559]">
                              #{o.orderCode}
                            </span>
                            <span className="mono text-xs font-bold text-[#059669] tabular-nums">
                              {formatVnd(o.orderAmount)}
                            </span>
                          </div>
                          <div className="mt-1 line-clamp-1 text-xs text-slate-600">
                            {o.title}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Not Found */}
          {rawCode && !receipt && (
            <div className="subpage-callout border-red-200 bg-red-50">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div className="subpage-callout-copy">
                  <strong className="text-red-900">
                    Không tìm thấy biên nhận giữ tiền cho mã &ldquo;{rawCode}&rdquo;
                  </strong>
                  <p>
                    Hãy kiểm tra lại mã đơn dạng{" "}
                    <span className="mono font-bold">
                      {BRAND_CONFIG.codePrefix}-YYMMDD-XXXX
                    </span>{" "}
                    hoặc mã chuyển khoản <span className="mono font-bold">UEORD...</span>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Verified 2-Stub Voucher Receipt + 5-Step Progress + History */}
          {receipt && (
            <div className="space-y-6">
              <div className="subpage-voucher-layout">
                {/* Left: Verified Summary + 5 Steps */}
                <div className="space-y-5">
                  <article className="subpage-card subpage-card-featured">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#059669]">
                          <BadgeCheck className="h-5 w-5" />
                          <span>Biên nhận giữ tiền hộ hợp lệ</span>
                        </div>
                        <Link
                          href={`/orders/${receipt.orderCode}`}
                          className="subpage-inline-link"
                        >
                          Xem chi tiết đơn &rarr;
                        </Link>
                      </div>

                      <h2 className="mt-3 text-lg font-extrabold text-[#0B1528] break-words">
                        {receipt.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        Trạng thái hiện tại:{" "}
                        <strong className="text-[#0B2559]">
                          {translateStatus(receipt.status)}
                        </strong>
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4">
                        <div>
                          <div className="text-[11px] text-slate-500">Mã đơn hàng</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="mono text-sm font-extrabold text-[#0B2559]">
                              #{receipt.orderCode}
                            </span>
                            <CopyCodeButton
                              value={receipt.orderCode}
                              label="Chép mã"
                              compact
                            />
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Mã chuyển khoản</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="mono text-sm font-bold text-slate-800">
                              {receipt.receiptReference}
                            </span>
                            <CopyCodeButton
                              value={receipt.receiptReference}
                              label="Chép mã CK"
                              compact
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F3F7FE] p-3.5 text-xs">
                        <div>
                          <div className="text-slate-500">Khách đặt bài</div>
                          <strong className="text-[#0B2559]">{receipt.clientAlias}</strong>
                        </div>
                        <div>
                          <div className="text-slate-500">Người nhận bài</div>
                          <strong className="text-[#059669]">
                            {receipt.mentorAlias ?? "Đang chờ chuyên gia"}
                          </strong>
                        </div>
                        <div>
                          <div className="text-slate-500">Ngày tạo đơn</div>
                          <span className="mono text-slate-700">
                            {formatDateTimeVi(receipt.createdAt)}
                          </span>
                        </div>
                        <div>
                          <div className="text-slate-500">
                            {receipt.settledAt ? "Trả tiền xong lúc" : "Hạn giao bài"}
                          </div>
                          <span className="mono text-slate-700">
                            {formatDateTimeVi(receipt.settledAt ?? receipt.deadlineAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>

                  {/* 5-Step Progress */}
                  <article className="subpage-card">
                    <div>
                      <h3>Tiến độ 5 bước bảo vệ</h3>
                      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
                        {progressSteps.map((item) => {
                          const isDone = completedStep >= item.step;
                          return (
                            <li
                              key={item.step}
                              className={`rounded-xl border p-2.5 ${
                                isDone
                                  ? "border-emerald-200 bg-emerald-50/70"
                                  : "border-slate-200 bg-[#FAFBFD]"
                              }`}
                            >
                              <span
                                className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                                  isDone
                                    ? "bg-[#059669] text-white"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                ) : (
                                  item.step
                                )}
                              </span>
                              <div
                                className={`mt-1.5 text-xs font-bold ${
                                  isDone ? "text-emerald-950" : "text-slate-500"
                                }`}
                              >
                                {item.label}
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                {item.desc}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </article>
                </div>

                {/* Right: Perforated 2-Stub Voucher */}
                <div className="escrow-voucher">
                  <div className="voucher-crest">
                    <div className="vc-left">
                      <AmIcon name="dual-lock" cushion="none" size={14} />
                      <span>Phiếu giữ tiền 2 cuống</span>
                    </div>
                    <span className="vc-serial">#{receipt.orderCode}</span>
                  </div>

                  <div className="voucher-top">
                    <div className="amt-row">
                      <span className="amt-caption">Tổng ngân sách đơn</span>
                      <span className="amt-big tabular-nums">
                        {formatVnd(receipt.orderAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="perforation" aria-hidden="true">
                    <div className="perf-line" />
                    <span className="perf-clasp">Xác thực khóa tiền</span>
                  </div>

                  <div className="voucher-stubs">
                    <div className="stubs-two">
                      <div className="stub-col">
                        <small>Cuống khách đặt (100%)</small>
                        <strong className="tabular-nums">
                          {formatVnd(receipt.orderAmount)}
                        </strong>
                        <span className="sub-hint">
                          {receipt.isClientEscrow100Verified
                            ? "Đã xác nhận giữ đủ tại sàn"
                            : "Đang chờ khách chuyển đủ"}
                        </span>
                      </div>
                      <div className="stub-col">
                        <small>Cuống người làm (Cọc)</small>
                        <strong className="tabular-nums">
                          {receipt.fulfilledInHouse
                            ? "Miễn cọc"
                            : formatVnd(receipt.mentorBondAmount)}
                        </strong>
                        <span className="sub-hint">
                          {receipt.fulfilledInHouse
                            ? "Đội ngũ của sàn trực tiếp làm"
                            : receipt.isMentorBondVerified
                              ? "Đã khóa cọc đúng hẹn"
                              : "Chờ người nhận đặt cọc"}
                        </span>
                      </div>
                    </div>

                    <div className="voucher-foot">
                      <div className="vf-outcome">
                        <span>Bảo hành chỉnh sửa</span>
                        <strong>{receipt.warrantyHours} giờ</strong>
                      </div>
                      <Link className="stamp-btn" href={`/orders/${receipt.orderCode}`}>
                        <span>Mở đơn này</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Plain-Vietnamese Transaction History Table */}
              <div className="subpage-table-wrap">
                <table className="subpage-table">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Nội dung ghi nhận</th>
                      <th>Ngăn ví</th>
                      <th style={{ textAlign: "right" }}>Số tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipt.ledgerAuditTrail.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-slate-500">
                          Chưa có lịch sử giao dịch cho mã này.
                        </td>
                      </tr>
                    ) : (
                      receipt.ledgerAuditTrail.map((entry, idx) => (
                        <tr key={idx}>
                          <td className="mono whitespace-nowrap text-xs text-slate-600">
                            {formatDateTimeVi(entry.createdAt)}
                          </td>
                          <td>
                            <strong>{translateEntryType(entry.entryType)}</strong>
                          </td>
                          <td>{translateBucket(entry.bucket)}</td>
                          <td
                            style={{ textAlign: "right" }}
                            className={`mono whitespace-nowrap font-bold tabular-nums ${
                              entry.direction === "CREDIT"
                                ? "text-[#059669]"
                                : "text-[#0B2559]"
                            }`}
                          >
                            {entry.direction === "CREDIT" ? "+" : "-"}
                            {formatVnd(entry.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </SharedSubpageShell>
  );
}
