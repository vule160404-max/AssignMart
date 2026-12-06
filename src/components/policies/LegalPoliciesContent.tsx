"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Scale,
  Database,
  RefreshCcw,
  AlertTriangle,
  BookOpenCheck,
  Cookie,
  Landmark,
  Gavel,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";

export type PolicyHighlight = "all" | "rules" | "terms" | "privacy" | "refund";

function formatVndSimple(n: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
}

const POLICY_TABS: Array<{ key: PolicyHighlight; label: string }> = [
  { key: "all", label: "Xem toàn bộ" },
  { key: "rules", label: "Quy tắc vận hành & Phí" },
  { key: "terms", label: "Điều khoản & Liêm chính" },
  { key: "privacy", label: "Bảo mật & Dữ liệu cá nhân" },
  { key: "refund", label: "Hoàn tiền & Miễn trừ" },
];

export function LegalPoliciesContent({
  highlight = "all",
}: {
  highlight?: PolicyHighlight;
}) {
  const [activeTab, setActiveTab] = useState<PolicyHighlight>(highlight);

  const tierRows = [
    {
      name: "Cộng tác viên mới",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      note: `Tối thiểu ${formatVndSimple(BRAND_CONFIG.minMentorBondVnd)} mỗi đơn. Áp dụng ngay khi vừa duyệt bằng cấp.`,
    },
    {
      name: "Cộng tác viên chính thức",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      note: "Hoàn thành tốt nhiều đơn đúng hẹn và duy trì đánh giá tích cực.",
    },
    {
      name: "Cố vấn ưu tú",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      note: "Hạng cao nhất: ưu đãi giảm phí sàn và giảm tỷ lệ cọc cam kết.",
    },
  ];

  const showRules = activeTab === "all" || activeTab === "rules";
  const showTerms = activeTab === "all" || activeTab === "terms";
  const showPrivacy = activeTab === "all" || activeTab === "privacy";
  const showRefund = activeTab === "all" || activeTab === "refund";

  return (
    <section className="subpage-sec">
      <div className="wrap space-y-6">
        {/* Unified Navigation Header + Smooth Filter Tabs */}
        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF9] pb-3.5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Trung tâm Quy tắc, Điều khoản &amp; Chính sách AssignMart
              </span>
              <p className="mt-0.5 text-xs text-slate-500">
                Hiệu lực áp dụng: <strong>06/12/2026</strong> · Tên miền{" "}
                <code className="font-mono text-[#06162D]">assignmart.forum</code>{" "}
                · Liên hệ pháp lý &amp; dữ liệu:{" "}
                <code className="font-mono text-[#1D4ED8]">
                  vule160404@gmail.com
                </code>
              </p>
            </div>
            <Link href="/hoi-dap" className="v4-btn-outline v4-btn-sm">
              Xem câu hỏi thường gặp
            </Link>
          </div>

          <div
            className="no-scrollbar mt-3.5 flex items-center gap-2 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Lọc nhóm quy định và chính sách"
          >
            {POLICY_TABS.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 cursor-pointer items-center rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,border-color,color] duration-150 ${
                    selected
                      ? "bg-[#1D4ED8] text-white shadow-[0_2px_0_#1532B5]"
                      : "border border-[#DCE5FA] bg-[#FAFBFD] text-slate-700 hover:bg-[#F3F7FE]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Content Panel */}
        <div key={activeTab} className="animate-panel-swap space-y-6">
          {/* SECTION GROUP A: OPERATIONAL RULES & FEES */}
          {showRules && (
            <article
              id="rules"
              className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs space-y-5"
            >
              <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                <Gavel className="h-5 w-5 shrink-0" />
                <h2 className="text-lg font-extrabold text-[#06162D]">
                  I. Quy tắc Vận hành Sàn, Khóa cọc &amp; Bảo mật Giao dịch
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Phí đặt bài cho Khách
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-emerald-700">
                    0đ
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Cọc cam kết tối thiểu
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#06162D]">
                    {formatVndSimple(BRAND_CONFIG.minMentorBondVnd)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Thời gian xem trước bài
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#1D4ED8]">
                    {BRAND_CONFIG.autoAcceptHours} giờ
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE5FA] bg-[#F7FAFF] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Bảo hành chỉnh sửa
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-amber-700">
                    {BRAND_CONFIG.warrantyHours} giờ
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm text-slate-700">
                <div className="rounded-xl border border-[#E6EEFC] bg-[#FAFBFD] p-4 space-y-1.5">
                  <h3 className="font-bold text-[#06162D]">
                    Quyền lợi &amp; nghĩa vụ Khách hàng (#K-xxxx)
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                    <li>
                      Gửi đủ 100% ngân sách bài làm vào sàn (tối thiểu 200.000đ,
                      phí dịch vụ 0đ) trước khi mở tìm cộng tác viên.
                    </li>
                    <li>
                      Hủy đơn trước khi có người nhận hoặc đơn không được duyệt:
                      hoàn 100% lập tức về ví khả dụng.
                    </li>
                    <li>
                      Kiểm tra bản xem trước đóng dấu mờ trong 72 giờ và yêu cầu
                      sửa miễn phí các phần thiếu so với đề bài gốc.
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-[#E6EEFC] bg-[#FAFBFD] p-4 space-y-1.5">
                  <h3 className="font-bold text-[#06162D]">
                    Quyền lợi &amp; nghĩa vụ Cộng tác viên (#M-xxxx)
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                    <li>
                      Chỉ nhận những đơn đã có sẵn 100% ngân sách tại sàn, không
                      lo bị bùng tiền công sau khi hoàn tất.
                    </li>
                    <li>
                      Khóa cọc cam kết 15% đúng hẹn; hoàn lại nguyên vẹn 100%
                      tiền cọc cùng thù lao khi giao đúng tiến độ.
                    </li>
                    <li>
                      Cập nhật tiến độ mốc 50% – 80%, tự động giải ngân sau 72
                      giờ kể từ khi nộp bài nếu khách không yêu cầu sửa.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="subpage-table-wrap">
                <table className="subpage-table">
                  <thead>
                    <tr>
                      <th>Hạng Cộng tác viên</th>
                      <th>Cọc cam kết</th>
                      <th>Phí vận hành sàn</th>
                      <th>Điều kiện áp dụng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tierRows.map((row) => (
                      <tr key={row.name}>
                        <td>
                          <strong>{row.name}</strong>
                        </td>
                        <td className="mono font-bold">{row.bondPct}</td>
                        <td className="mono font-bold text-[#12489B]">
                          {row.feePct}
                        </td>
                        <td>{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                <strong>Quy định tài khoản hợp nhất &amp; bảo mật rút tiền:</strong>{" "}
                Mỗi tài khoản Google gắn <strong>1 Username cố định</strong>{" "}
                không thể thay đổi. Thành viên có thể vừa đăng yêu cầu tư vấn học
                thuật vừa nộp hồ sơ xét duyệt năng lực để trở thành{" "}
                <strong>Cộng tác viên / Cố vấn đã xác minh</strong> (nghiêm cấm
                tự nhận yêu cầu do chính mình đăng). Tài khoản ngân hàng nhận
                tiền (tối đa 2, phải trùng tên thật trên CCCD đối với CTV) được
                khóa cố định và xác thực bằng <strong>Mã PIN 6 số vĩnh viễn</strong>.
              </p>
            </article>
          )}

          {/* SECTION GROUP B: TERMS & ACADEMIC INTEGRITY */}
          {showTerms && (
            <>
              <article
                id="terms"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <Scale className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    II. Điều khoản Sử dụng &amp; Định vị Pháp lý Nền tảng
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    <strong>1. Bản chất dịch vụ:</strong> AssignMart (
                    <code>assignmart.forum</code>) là{" "}
                    <strong>
                      Nền tảng Công nghệ Trung gian Kết nối Gia sư, Tư vấn Phương
                      pháp luận Học thuật và Chia sẻ Tài liệu Tham khảo
                    </strong>
                    . AssignMart chỉ cung cấp hạ tầng kỹ thuật giúp Khách hàng (
                    <code>#K-xxxx</code>) kết nối với Cộng tác viên độc lập (
                    <code>#M-xxxx</code>) trong môi trường ẩn danh và có cơ chế bảo
                    vệ giao dịch minh bạch.
                  </p>
                  <p>
                    <strong>2. Độc lập quan hệ pháp lý:</strong> AssignMart không
                    phải cơ sở giáo dục, không cấp văn bằng/chứng chỉ và không phải
                    người sử dụng lao động của Cộng tác viên. Cộng tác viên là đối
                    tác cung cấp dịch vụ tư vấn độc lập, tự chịu trách nhiệm về
                    chuyên môn và nghĩa vụ thuế cá nhân theo quy định pháp luật.
                  </p>
                  <p>
                    <strong>3. Điều kiện tài khoản:</strong> Người dùng từ đủ 18
                    tuổi (hoặc có sự đồng ý của người đại diện hợp pháp theo Bộ
                    luật Dân sự 2015), đăng nhập duy nhất qua{" "}
                    <strong>tài khoản Google chính chủ</strong> và đặt 1 Username
                    cố định không thay đổi. Thành viên chỉ được kích hoạt quyền
                    Cộng tác viên sau khi vượt qua quy trình thẩm định danh tính
                    &amp; năng lực chuyên môn của Ban Quản Trị.
                  </p>
                  <p>
                    <strong>4. Nghĩa vụ thuế &amp; hóa đơn:</strong> Cộng tác viên
                    cung cấp dịch vụ tư vấn độc lập tự chịu trách nhiệm kê khai
                    và thực hiện nghĩa vụ thuế thu nhập cá nhân (TNCN) theo Thông
                    tư 40/2021/TT-BTC và pháp luật quản lý thuế hiện hành. Nền
                    tảng cung cấp sao kê đối soát minh bạch và thực hiện khấu trừ
                    thuế tại nguồn (nếu thuộc diện bắt buộc theo quy định pháp
                    luật tại thời điểm chi trả).
                  </p>
                </div>
              </article>

              <article
                id="academic-integrity"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <BookOpenCheck className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    III. Chính sách Liêm chính Học thuật &amp; Phạm vi Sử dụng Hợp pháp
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    <strong>1. Mục đích tham khảo &amp; hướng dẫn cách làm:</strong>{" "}
                    Toàn bộ tài liệu, bài phân tích mẫu, dàn ý nghiên cứu, mã nguồn
                    minh họa, hướng dẫn xử lý thống kê (SPSS, Stata, R, Python...)
                    trên AssignMart đều mang tính chất{" "}
                    <strong>Tài liệu học tập tham khảo và Hướng dẫn phương pháp</strong>
                    , giúp người học hiểu bản chất và tự hoàn thiện bài tập của mình.
                  </p>
                  <p>
                    <strong>2. Các hành vi bị nghiêm cấm tuyệt đối:</strong>
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      Thi hộ, làm hộ bài kiểm tra trực tuyến đang diễn ra hoặc giả
                      mạo danh tính sinh viên/thí sinh;
                    </li>
                    <li>
                      Làm giả, chỉnh sửa trái phép văn bằng, bảng điểm hoặc giấy tờ
                      của cơ quan, nhà trường;
                    </li>
                    <li>
                      Đạo văn, sao chép nguyên văn tài liệu tham khảo để nộp trái
                      quy chế đào tạo của nhà trường;
                    </li>
                    <li>
                      Nội dung vi phạm Luật An ninh mạng 2018 hoặc xâm phạm quyền
                      sở hữu trí tuệ của bên thứ ba.
                    </li>
                  </ul>
                  <p>
                    <strong>3. Trách nhiệm sử dụng cuối:</strong> Người dùng tự
                    quyết định và tự chịu trách nhiệm học vụ, dân sự và pháp lý về
                    cách thức sử dụng tài liệu tham khảo sau khi tiếp nhận.
                  </p>
                </div>
              </article>
            </>
          )}

          {/* SECTION GROUP C: PRIVACY, DATA COLLECTION & COOKIES */}
          {showPrivacy && (
            <>
              <article
                id="privacy"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    IV. Chính sách Bảo mật Thông tin &amp; Ẩn danh Hai chiều
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    Danh tính thật (Email Google, Họ tên, SĐT, Số tài khoản ngân
                    hàng) được tách biệt hoàn toàn khỏi giao diện trao đổi. Hai bên
                    chỉ hiển thị qua mã bí danh (<code>#K-xxxx</code>,{" "}
                    <code>#M-xxxx</code>) và <code>@username</code>.
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Đăng nhập Google duy nhất:</strong> Không lưu mật khẩu
                      tài khoản; mã PIN rút tiền 6 số được băm bảo mật một chiều.
                    </li>
                    <li>
                      <strong>Tự chặn lộ thông tin liên hệ:</strong> Hệ thống tự
                      động chặn SĐT, Zalo, Facebook, email cá nhân trong phòng trao
                      đổi và xóa tên tác giả ẩn trong file tài liệu.
                    </li>
                    <li>
                      <strong>Thông báo Telegram riêng tư 1-1:</strong> Chỉ gửi tới
                      tài khoản Telegram đã xác thực khớp Username trên web.
                    </li>
                  </ul>
                </div>
              </article>

              <article
                id="data-collection"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <Database className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    V. Thu thập &amp; Xử lý Dữ liệu Cá nhân (Tuân thủ Nghị định 13/2023/NĐ-CP)
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    AssignMart áp dụng nguyên tắc thu thập dữ liệu tối thiểu phục
                    vụ vận hành và phòng chống gian lận:
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Dữ liệu cá nhân cơ bản (mọi thành viên):</strong>{" "}
                      Email Google, Username ẩn danh cố định, SĐT liên hệ kín, tài
                      khoản Telegram tự nguyện liên kết và tài khoản ngân hàng nhận
                      tiền cố định.
                    </li>
                    <li>
                      <strong>
                        Dữ liệu cá nhân nhạy cảm (chỉ thu thập khi thành viên tự
                        nguyện đăng ký Cộng tác viên):
                      </strong>{" "}
                      Ảnh CCCD gắn chip, ảnh chân dung cầm CCCD + mã viết tay
                      (Liveness Proof) và bằng cấp/bảng điểm. Dữ liệu nhạy cảm chỉ
                      được tiếp nhận sau khi có xác nhận đồng ý rõ ràng (Opt-in),
                      lưu tách biệt chỉ Quản trị viên có quyền đối chiếu chống giả
                      mạo (số CCCD được băm SHA-256 chống lập tài khoản ảo) và{" "}
                      <strong>tuyệt đối không hiển thị công khai hay cho đối tác xem</strong>.
                    </li>
                    <li>
                      <strong>Quyền của chủ thể dữ liệu &amp; thời hạn lưu giữ:</strong>{" "}
                      Không bán, không cho thuê hay chia sẻ cho bên thứ ba quảng
                      cáo. Bạn có quyền xem dữ liệu, ngắt Telegram hoặc gửi yêu cầu
                      xóa ảnh CCCD/dữ liệu cá nhân sau khi đối soát hoặc ngừng hợp
                      tác từ chính email Google đã đăng ký tới{" "}
                      <code>vule160404@gmail.com</code> (xử lý trong tối đa 72 giờ).
                    </li>
                  </ul>
                </div>
              </article>

              <article
                id="cookies"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <Cookie className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    VI. Cookie &amp; Nhật ký Kiểm toán Hoạt động
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    AssignMart chỉ dùng duy nhất 1 cookie phiên đăng nhập bảo mật
                    (không dùng cookie quảng cáo). Mọi thao tác nạp/rút tiền, tạo
                    đơn, khóa cọc, nộp bài và giải ngân được ghi nhận trong nhật ký
                    hoạt động không thể sửa nhằm bảo vệ quyền lợi hai bên khi đối
                    soát.
                  </p>
                </div>
              </article>
            </>
          )}

          {/* SECTION GROUP D: PAYMENT MODEL, REFUND & DISCLAIMER */}
          {showRefund && (
            <>
              <article
                id="payment-model"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <Landmark className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    VII. Cơ chế Tạm ứng Dịch vụ &amp; Tuyên bố Trung gian Công nghệ
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    AssignMart{" "}
                    <strong>
                      không phải ngân hàng, không phải tổ chức tín dụng, không huy
                      động vốn, không trả lãi suất
                    </strong>{" "}
                    và không cung cấp ví điện tử thanh toán cho bên thứ ba ngoài
                    phạm vi nền tảng. Số dư hiển thị là hạn mức trả trước chỉ dùng
                    cho giao dịch tư vấn học thuật trên AssignMart, được đối chiếu
                    tự động chống gian lận trên từng bút toán sổ cái.
                  </p>
                </div>
              </article>

              <article
                id="refund"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <RefreshCcw className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    VIII. Chính sách Hoàn tiền, Nghiệm thu &amp; Giải quyết Tranh chấp
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Hoàn 100% lập tức về ví:</strong> Khi đơn không được
                      duyệt, khi khách hủy trước lúc có cộng tác viên nhận, hoặc
                      khi cộng tác viên bỏ dở/trễ hạn (kèm tiền đền bù trích từ cọc
                      cam kết 15%).
                    </li>
                    <li>
                      <strong>Nghiệm thu 72 giờ:</strong> Khách xem bản đóng dấu mờ
                      và có 72 giờ yêu cầu sửa miễn phí theo đề gốc hoặc bấm duyệt
                      mở tệp gốc. Quá 72 giờ không phản hồi, hệ thống tự quyết toán
                      cho cộng tác viên.
                    </li>
                    <li>
                      <strong>Phân xử tranh chấp độc lập:</strong> Ban quản trị chỉ
                      căn cứ dữ liệu trao đổi và tệp tin lưu tại phòng làm việc nội
                      bộ để phân xử trong 24–72 giờ (hoàn 100%, trả 100% hoặc chia
                      tỷ lệ theo khối lượng thực tế).
                    </li>
                    <li>
                      <strong>Rút tiền về ngân hàng:</strong> Tối thiểu 50.000đ/lần
                      về tối đa 2 tài khoản ngân hàng đã khóa cố định kèm mã PIN 6
                      số, thời gian chuyển khoản 15 phút – 24 giờ làm việc.
                    </li>
                  </ul>
                </div>
              </article>

              <article
                id="disclaimer"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-amber-600">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    IX. Tuyên bố Miễn trừ Trách nhiệm &amp; Giới hạn Bồi thường
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    <strong>1. Không cam kết điểm số từ bên thứ ba:</strong> Tài
                    liệu trên sàn chỉ mang tính tham khảo và hướng dẫn phương pháp;
                    AssignMart không bảo đảm điểm số hay quyết định học vụ từ nhà
                    trường/giảng viên.
                  </p>
                  <p>
                    <strong>2. Miễn trừ giao dịch ngoài sàn:</strong> Mọi thỏa
                    thuận, chuyển khoản hoặc liên hệ riêng bên ngoài AssignMart
                    không thuộc phạm vi bảo vệ và miễn trừ mọi trách nhiệm giải
                    quyết tranh chấp của nền tảng.
                  </p>
                  <p>
                    <strong>3. Phản ánh bản quyền &amp; Giới hạn trách nhiệm:</strong>{" "}
                    Mọi phản ánh vi phạm bản quyền/pháp luật gửi tới{" "}
                    <code>vule160404@gmail.com</code> được xác minh và gỡ bỏ trong
                    24–48 giờ. Tổng mức bồi thường tối đa (nếu phát sinh theo phán
                    quyết có hiệu lực) không vượt quá khoản phí nền tảng đã thu
                    thực tế từ giao dịch đó.
                  </p>
                </div>
              </article>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
