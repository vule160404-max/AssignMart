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
  ShieldAlert,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";

export type PolicyHighlight =
  | "all"
  | "rules"
  | "terms"
  | "privacy"
  | "dispute"
  | "refund";

function formatVndSimple(n: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
}

const POLICY_TABS: Array<{ key: PolicyHighlight; label: string }> = [
  { key: "all", label: "Xem toàn bộ" },
  { key: "rules", label: "Quy tắc vận hành & Phí" },
  { key: "terms", label: "Điều khoản & Liêm chính" },
  { key: "privacy", label: "Bảo mật & Dữ liệu cá nhân" },
  { key: "dispute", label: "Tranh chấp & Bảo vệ Sàn" },
  { key: "refund", label: "Hoàn tiền & Miễn trừ" },
];

const DISPUTE_SCENARIO_ROWS = [
  {
    code: "TH1",
    scenario:
      "Cộng tác viên bỏ đơn, mất liên lạc hoặc trễ hạn chót đã cam kết (không do lỗi Khách chậm cung cấp dữ liệu)",
    clientOutcome:
      "Hoàn 100% ngân sách gốc về ví khả dụng + nhận 50% tiền cọc phạt để bù đắp thời gian chờ.",
    mentorOutcome:
      "Không nhận thù lao; bị tịch thu 100% khoản Cọc cam kết 15% đang khóa và trừ điểm uy tín.",
    platformProtection:
      "Sàn thu 50% khoản Cọc cam kết bị tịch thu vào Quỹ Xử Lý Sự Cố & Điều Phối Trọng Tài; không phát sinh bất kỳ nghĩa vụ đền bù thêm nào từ vốn của Sàn.",
  },
  {
    code: "TH2",
    scenario:
      "Cộng tác viên nộp tệp rỗng, lạc đề hoàn toàn, gian dối số liệu hoặc dùng AI tạo trích dẫn giả mạo (Hallucinated Citations)",
    clientOutcome:
      "Hoàn 100% ngân sách gốc về ví + nhận 50% cọc phạt của CTV.",
    mentorOutcome:
      "Tịch thu 100% cọc cam kết; hạ hạng hoặc khóa vĩnh viễn quyền CTV và lưu vết mã băm CCCD chống đăng ký lại.",
    platformProtection:
      "Sàn thu 50% cọc bị tịch thu bù chi phí thẩm định & trọng tài; miễn trừ hoàn toàn trách nhiệm liên đới đối với nội dung do CTV tải lên.",
  },
  {
    code: "TH3",
    scenario:
      "Tài liệu hướng dẫn đạt 50%–90% yêu cầu đề gốc nhưng hai bên bất đồng hoặc thống nhất dừng giữa chừng (Chia tách ngân sách — SPLIT)",
    clientOutcome:
      "Nhận lại phần ngân sách tương ứng với tỷ lệ phần việc chưa hoàn thành theo định lượng của Ban Trọng Tài.",
    mentorOutcome:
      "Nhận phần thù lao tương ứng khối lượng đạt chuẩn (sau khi trừ phí sàn) và được giải tỏa cọc cam kết nếu không vi phạm quy chế.",
    platformProtection:
      "Phần ngân sách được quyết toán vẫn khấu trừ đầy đủ 100% Phí vận hành nền tảng (15%–20%); Sàn tuyệt đối không hoàn hay bù lỗ phí vận hành đối với phần việc đã phát sinh.",
  },
  {
    code: "TH4",
    scenario:
      "Khách hàng đổi ý chủ quan, viện lý do cá nhân (đổi môn, tự làm xong, giảng viên đổi ý...) hoặc đòi làm thêm ngoài đề bài gốc",
    clientOutcome:
      "Bác yêu cầu hoàn tiền; mở khóa tệp hướng dẫn để Khách sử dụng theo phạm vi đề gốc.",
    mentorOutcome:
      "Được quyết toán 100% thù lao ròng và hoàn trả nguyên vẹn 100% cọc cam kết.",
    platformProtection:
      "Sàn thu đủ 100% Phí vận hành nền tảng (15%–20%); quyết định quyết toán trên sổ cái là chung thẩm và không thể đảo ngược.",
  },
  {
    code: "TH5",
    scenario:
      "Khách hàng chê chung chung/cảm tính để ép hủy đơn sau khi đã đọc toàn bộ bản xem trước đóng dấu mờ, hoặc từ chối cho CTV lượt sửa hợp lệ",
    clientOutcome:
      "Bắt buộc chỉ rõ từng mục sai lệch so với đề gốc và dành tối thiểu 01 lượt chỉnh sửa hợp lý (trừ đơn sát hạn < 06 giờ do lỗi CTV nộp muộn). Nếu từ chối phối hợp, bác yêu cầu hoàn tiền.",
    mentorOutcome:
      "Được bảo vệ công sức chất xám; quyết toán đủ thù lao và giải tỏa cọc nếu bài làm đáp ứng đề bài gốc.",
    platformProtection:
      "Chặn triệt để hành vi trục lợi \"xem chùa bản nháp\"; Sàn giữ nguyên 100% phí vận hành đơn hàng.",
  },
  {
    code: "TH6",
    scenario:
      "Khách hàng đã bấm \"Nghiệm thu / Mở khóa tệp gốc\" hoặc để quá 72 giờ tự động nghiệm thu rồi mới mở khiếu nại đòi hoàn tiền",
    clientOutcome:
      "Chốt chặn hoàn tất tuyệt đối: không hoàn tiền dưới mọi hình thức (chỉ hỗ trợ nhắn CTV rà soát lỗi kỹ thuật nhỏ trong 72h bảo hành theo thiện chí).",
    mentorOutcome:
      "Giữ nguyên khoản thù lao và cọc đã được giải ngân hợp lệ.",
    platformProtection:
      "Vì sản phẩm số không thể thu hồi sau khi mở khóa tệp gốc, Sàn giữ nguyên 100% phí vận hành và được miễn trừ tuyệt đối mọi nghĩa vụ hoàn trả hay bồi hoàn.",
  },
  {
    code: "TH7",
    scenario:
      "Một trong hai bên im lặng quá 24 giờ (hoặc 06 giờ đối với đơn gấp sát hạn) kể từ khi Ban Trọng Tài yêu cầu cung cấp đối chứng trong phòng làm việc",
    clientOutcome:
      "Nếu Khách im lặng: coi như chấp thuận bản nộp, hệ thống mở khóa tệp và quyết toán đơn.",
    mentorOutcome:
      "Nếu CTV im lặng: coi như bỏ đơn, hệ thống hoàn tiền cho Khách và tịch thu cọc 15%.",
    platformProtection:
      "Bên im lặng mặc nhiên từ bỏ quyền khiếu nại về sau; Sàn toàn quyền giải tỏa phong tỏa sổ cái và thu phí vận hành / phí xử lý sự cố tương ứng.",
  },
  {
    code: "TH8",
    scenario:
      "Giao dịch ngầm ngoài sàn, cố tình gửi SĐT/Zalo/QR lách bộ lọc, gian lận nguồn tiền nạp hoặc tự ý gửi tra soát thu hồi ngân hàng (Chargeback / Recall)",
    clientOutcome:
      "Mất toàn bộ quyền bảo vệ giữ tiền trung gian; phong tỏa tài khoản và cấn trừ trực tiếp số dư ví nếu phát sinh tra soát gian lận.",
    mentorOutcome:
      "Khóa vĩnh viễn tư cách CTV; tịch thu 100% toàn bộ khoản cọc cam kết đang khóa trên đơn vi phạm.",
    platformProtection:
      "Sàn miễn trừ 100% trách nhiệm, tịch thu 100% tiền cọc vi phạm sung Quỹ Bảo Đảm Vận Hành và cấn trừ trực tiếp mọi thiệt hại/chi phí phát sinh từ số dư hệ thống của bên vi phạm.",
  },
] as const;

export function LegalPoliciesContent({
  highlight = "all",
}: {
  highlight?: PolicyHighlight;
}) {
  const [activeTab, setActiveTab] = useState<PolicyHighlight>(highlight);

  const tierRows = [
    {
      name: "Cộng tác viên cấp 1",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_1_NOVICE / 100).toFixed(0)}%`,
      note: `Tối thiểu ${formatVndSimple(BRAND_CONFIG.minMentorBondVnd)} mỗi đơn. Áp dụng ngay khi vừa duyệt hồ sơ CTV.`,
    },
    {
      name: "Cộng tác viên cấp 2",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_2_VERIFIED / 100).toFixed(0)}%`,
      note: "Đạt từ ≥ 5 đơn hoàn tất, tỷ lệ đúng hẹn ≥ 90% và đánh giá trung bình ≥ 4.5★.",
    },
    {
      name: "Cộng tác viên cấp 3",
      bondPct: `${(BRAND_CONFIG.tierBondBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      feePct: `${(BRAND_CONFIG.tierFeeBps.TIER_3_ELITE / 100).toFixed(0)}%`,
      note: "Đạt từ ≥ 20 đơn hoàn tất, đúng hẹn ≥ 95%, đánh giá ≥ 4.85★ (0 lần vi phạm cọc): giảm cọc còn 10% & phí sàn chỉ 15%.",
    },
  ];

  const showRules = activeTab === "all" || activeTab === "rules";
  const showTerms = activeTab === "all" || activeTab === "terms";
  const showPrivacy = activeTab === "all" || activeTab === "privacy";
  const showDispute =
    activeTab === "all" || activeTab === "dispute" || activeTab === "refund";
  const showRefund =
    activeTab === "all" || activeTab === "refund" || activeTab === "dispute";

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
                · Liên hệ pháp lý &amp; hỗ trợ:{" "}
                <code className="font-mono text-[#1D4ED8]">
                  vule160404@gmail.com
                </code>{" "}
                · Hotline:{" "}
                <a
                  href="tel:+84334438325"
                  className="font-mono font-bold text-[#06162D] hover:text-[#1D4ED8] hover:underline"
                >
                  0334438325
                </a>{" "}
                /{" "}
                <a
                  href="tel:+84916045202"
                  className="font-mono font-bold text-[#06162D] hover:text-[#1D4ED8] hover:underline"
                >
                  0916045202
                </a>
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
                      Gửi đủ 100% ngân sách yêu cầu hướng dẫn vào sàn (tối thiểu
                      200.000đ, phí dịch vụ 0đ) trước khi mở tìm cố vấn.
                    </li>
                    <li>
                      Hủy đơn trước khi có người nhận hoặc đơn không được duyệt:
                      hoàn 100% lập tức về ví khả dụng.
                    </li>
                    <li>
                      Kiểm tra bản xem trước đóng dấu mờ trong 72 giờ và yêu cầu
                      chỉnh sửa miễn phí các phần thiếu so với đề bài gốc đã khóa.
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
                      lo bị bùng thù lao sau khi hoàn tất hướng dẫn.
                    </li>
                    <li>
                      Khóa cọc cam kết 15% đúng hẹn; hoàn lại nguyên vẹn 100%
                      tiền cọc cùng thù lao khi bàn giao đúng tiến độ &amp; đề gốc.
                    </li>
                    <li>
                      Cập nhật tiến độ mốc 50% – 80%, tự động giải ngân sau 72
                      giờ kể từ khi nộp bài nếu khách không yêu cầu sửa hay khiếu nại.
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
                    <strong>1. Bản chất Trung gian Công nghệ thuần túy:</strong>{" "}
                    AssignMart (<code>assignmart.forum</code>) là{" "}
                    <strong>
                      Nền tảng Công nghệ Trung gian Kết nối Gia sư, Định hướng
                      Phương pháp luận Học thuật và Hướng dẫn Tài liệu Tham khảo
                    </strong>
                    . AssignMart chỉ cung cấp hạ tầng kỹ thuật (phòng làm việc ẩn
                    danh, trình xem trước đóng dấu mờ, sổ cái tự động) giúp Khách
                    hàng (<code>#K-xxxx</code>) giao kết trực tiếp với Cộng tác
                    viên độc lập (<code>#M-xxxx</code>). AssignMart{" "}
                    <strong>không phải một bên trong hợp đồng chuyên môn</strong>{" "}
                    và không chịu trách nhiệm liên đới về nội dung học thuật hay
                    cam kết riêng giữa hai bên.
                  </p>
                  <p>
                    <strong>2. Độc lập quan hệ lao động &amp; dân sự:</strong>{" "}
                    AssignMart không phải cơ sở giáo dục, không cấp văn bằng/chứng
                    chỉ và không phải người sử dụng lao động của Cộng tác viên.
                    Cộng tác viên là cá nhân cung ứng dịch vụ tư vấn độc lập, tự
                    chịu trách nhiệm hoàn toàn trước pháp luật về tính nguyên gốc,
                    bản quyền và chất lượng chuyên môn của tài liệu hướng dẫn do
                    mình biên soạn.
                  </p>
                  <p>
                    <strong>3. Ủy quyền không hủy ngang trên sổ cái giao dịch:</strong>{" "}
                    Theo Điều 562 Bộ luật Dân sự 2015, ngay khi thao tác tạo đơn,
                    khóa tạm ứng hoặc khóa cọc cam kết trên hệ thống, Khách hàng
                    và Cộng tác viên xác nhận{" "}
                    <strong>ủy quyền không hủy ngang</strong> cho Ban Quản Trị /
                    Hội Đồng Trọng Tài Nội Bộ AssignMart thực hiện phong tỏa,
                    khấu trừ phí vận hành, khấu trừ phí xử lý sự cố, hoàn trả,
                    chia tách hoặc tịch thu khoản cọc trên sổ cái căn cứ theo quy
                    chế sàn mà không cần sự chấp thuận bổ sung của bên vi phạm
                    hoặc bên không phản hồi.
                  </p>
                  <p>
                    <strong>4. Nghĩa vụ thuế &amp; đối soát chứng từ:</strong>{" "}
                    Cộng tác viên độc lập tự chịu trách nhiệm kê khai và nộp thuế
                    thu nhập cá nhân (TNCN) theo Thông tư 40/2021/TT-BTC và pháp
                    luật quản lý thuế hiện hành. Sàn có quyền tạm giữ hoặc khấu
                    trừ khoản thuế/phí bắt buộc tại nguồn nếu có yêu cầu từ cơ
                    quan thuế có thẩm quyền.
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
                    <strong>1. Mục đích định hướng phương pháp &amp; tham khảo:</strong>{" "}
                    Toàn bộ tài liệu, bài phân tích mẫu, dàn ý nghiên cứu, mã nguồn
                    minh họa, hướng dẫn xử lý thống kê (SPSS, Stata, R, Python...)
                    trên AssignMart đều mang tính chất{" "}
                    <strong>
                      Tài liệu học tập tham khảo và Hướng dẫn chi tiết phương pháp
                    </strong>
                    , giúp người học hiểu bản chất để tự nghiên cứu và hoàn thiện
                    bài làm của cá nhân mình.
                  </p>
                  <p>
                    <strong>2. Các hành vi bị nghiêm cấm tuyệt đối:</strong>
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      Thi hộ, làm hộ bài kiểm tra trực tuyến đang diễn ra trong
                      giờ thi hoặc giả mạo danh tính sinh viên/thí sinh;
                    </li>
                    <li>
                      Làm giả, chỉnh sửa trái phép văn bằng, chứng chỉ, bảng điểm
                      hoặc giấy tờ của cơ quan nhà nước, cơ sở đào tạo;
                    </li>
                    <li>
                      Sao chép nguyên văn tài liệu tham khảo để nộp gian lận trái
                      quy chế liêm chính học thuật của cơ sở giáo dục;
                    </li>
                    <li>
                      Nội dung vi phạm Luật An ninh mạng 2018, xâm phạm bí mật
                      nhà nước hoặc quyền sở hữu trí tuệ của bên thứ ba.
                    </li>
                  </ul>
                  <p>
                    <strong>3. Chuyển giao toàn bộ rủi ro sử dụng cuối:</strong>{" "}
                    Kể từ thời điểm xem bản xem trước hoặc tải tệp hướng dẫn,
                    Khách hàng tự quyết định và tự chịu 100% trách nhiệm học vụ,
                    kỷ luật, dân sự và pháp lý về mục đích cũng như cách thức sử
                    dụng tài liệu đó; AssignMart được miễn trừ tuyệt đối khỏi mọi
                    hệ quả phát sinh bên ngoài nền tảng.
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
                      động chặn SĐT, Zalo, Facebook, email cá nhân, mã QR trong
                      phòng trao đổi và xóa tên tác giả ẩn trong file tài liệu.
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
                    vụ vận hành, chống lừa đảo và giải quyết tranh chấp:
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
                      <strong>Ngoại lệ cung cấp theo yêu cầu pháp luật &amp; chống gian lận:</strong>{" "}
                      Trong trường hợp phát sinh hành vi lừa đảo tài chính, giả mạo
                      giấy tờ, chiếm đoạt tài sản hoặc có văn bản yêu cầu hợp pháp
                      từ cơ quan nhà nước có thẩm quyền / ngân hàng thanh toán,
                      AssignMart có quyền trích xuất nhật ký giao dịch và hồ sơ định
                      danh liên quan để phối hợp xử lý mà không chịu trách nhiệm bồi
                      thường về bảo mật đối với bên vi phạm.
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
                    VI. Cookie &amp; Giá trị Pháp lý của Nhật ký Hệ thống
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    AssignMart chỉ dùng duy nhất 1 cookie phiên đăng nhập bảo mật
                    (không dùng cookie quảng cáo). Theo Luật Giao dịch điện tử
                    2023, toàn bộ dấu thời gian máy chủ (Server Timestamp), bút toán
                    sổ cái bất biến, mã băm tệp tin tải lên, lịch sử xem bản đóng dấu
                    mờ và lịch sử bấm mở khóa tệp gốc trên hệ thống AssignMart là{" "}
                    <strong>thông điệp dữ liệu gốc có giá trị chứng cứ cao nhất</strong>{" "}
                    và ràng buộc hiệu lực pháp lý đối với cả Khách hàng lẫn Cộng tác
                    viên trong mọi quy trình đối soát hoặc phân xử.
                  </p>
                </div>
              </article>
            </>
          )}

          {/* SECTION GROUP D: DISPUTE ARBITRATION MATRIX, REFUND & PLATFORM LIABILITY SHIELD */}
          {showDispute && (
            <article
              id="dispute-matrix"
              className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs space-y-5"
            >
              <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <h2 className="text-lg font-extrabold text-[#06162D]">
                  VII. Quy chế Trọng tài Tranh chấp 3 Bên (Khách hàng – Cộng tác viên – Sàn)
                </h2>
              </div>

              <div className="rounded-xl border border-[#DCE5FA] bg-[#F5F8FF] p-4 text-xs leading-relaxed text-slate-700 space-y-2">
                <p className="font-bold text-[#06162D]">
                  4 Nguyên tắc Trọng tài Bất di bất dịch bảo vệ tính minh bạch &amp; an toàn vận hành Sàn:
                </p>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>
                    <strong>Chỉ công nhận chứng cứ nội sàn (On-Platform Evidence Only):</strong>{" "}
                    Hội Đồng Trọng Tài Sàn <strong>chỉ căn cứ duy nhất</strong> vào
                    đề bài gốc, tệp đính kèm, bản xem trước đóng dấu mờ và tin nhắn
                    lưu trong Phòng làm việc ẩn danh của đơn hàng. Mọi ảnh chụp màn
                    hình Zalo, Telegram cá nhân, Facebook, email riêng hoặc thỏa
                    thuận miệng ngoài sàn <strong>đều bị bác bỏ hoàn toàn</strong>.
                  </li>
                  <li>
                    <strong>Nguyên tắc &ldquo;Đề bài gốc khóa cứng&rdquo; (Frozen Scope):</strong>{" "}
                    Tiêu chuẩn nghiệm thu chỉ đối chiếu với nội dung yêu cầu và tệp
                    đề bài tại thời điểm Cộng tác viên bấm khóa cọc nhận đơn. Mọi
                    yêu cầu bổ sung/thay đổi đề phát sinh sau đó mà không lập đơn
                    mới đều không được dùng làm lý do từ chối nghiệm thu hay đòi hoàn tiền.
                  </li>
                  <li>
                    <strong>Chốt chặn không hoàn tiền sau khi Mở khóa tệp gốc / Quá 72 giờ:</strong>{" "}
                    Do đặc thù sản phẩm tri thức số không thể thu hồi sau khi đã xem
                    bản gốc không đóng dấu mờ, thao tác bấm{" "}
                    <strong>&ldquo;Nghiệm thu &amp; Mở khóa tệp gốc&rdquo;</strong>{" "}
                    hoặc để quá <strong>72 giờ</strong> kể từ lúc Cộng tác viên nộp
                    bài mà không gửi yêu cầu sửa/khiếu nại hợp lệ trên web được xác
                    lập là sự nghiệm thu hoàn tất không thể hủy ngang.
                  </li>
                  <li>
                    <strong>Tính chung thẩm trên sổ cái &amp; Bảo toàn phí vận hành Sàn:</strong>{" "}
                    Phán quyết của Ban Trọng Tài AssignMart được ban hành trong{" "}
                    <strong>24–72 giờ làm việc</strong> và có hiệu lực thi hành ngay
                    trên sổ cái tạm ứng/ký quỹ. Đối với mọi đơn hàng đã thực hiện
                    toàn phần hoặc một phần (kể cả phân xử chia tách),{" "}
                    <strong>
                      AssignMart luôn được quyền khấu trừ trước Phí vận hành nền
                      tảng (15%–20%) hoặc Phí xử lý sự cố từ cọc vi phạm
                    </strong>
                    ; Sàn tuyệt đối không dùng nguồn vốn tự có để đền bù thay cho lỗi
                    của Khách hàng hay Cộng tác viên.
                  </li>
                </ol>
              </div>

              <div className="subpage-table-wrap">
                <table className="subpage-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tình huống tranh chấp thực tế</th>
                      <th>Xử lý phía Khách hàng</th>
                      <th>Xử lý phía Cộng tác viên</th>
                      <th>Quyền lợi &amp; Miễn trừ của Sàn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DISPUTE_SCENARIO_ROWS.map((item) => (
                      <tr key={item.code}>
                        <td className="mono font-extrabold text-[#1D4ED8]">
                          {item.code}
                        </td>
                        <td>
                          <strong>{item.scenario}</strong>
                        </td>
                        <td>{item.clientOutcome}</td>
                        <td>{item.mentorOutcome}</td>
                        <td className="text-[#0B2559] font-medium">
                          {item.platformProtection}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {showRefund && (
            <>
              <article
                id="payment-model"
                className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-[#1D4ED8]">
                  <Landmark className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    VIII. Cơ chế Tạm ứng Dịch vụ, Đối soát Nạp/Rút &amp; Chống Gian lận Tài chính
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    <strong>1. Không phải tổ chức tín dụng hay ví điện tử công cộng:</strong>{" "}
                    AssignMart{" "}
                    <strong>
                      không phải ngân hàng, không huy động vốn, không trả lãi suất
                    </strong>{" "}
                    trên số dư chờ giao dịch và không cung cấp dịch vụ chuyển tiền
                    cho bên thứ ba ngoài nền tảng. Số dư hiển thị là khoản tạm ứng
                    dịch vụ nội bộ phục vụ giao dịch trên AssignMart.
                  </p>
                  <p>
                    <strong>2. Quy tắc nạp tiền VietQR &amp; giới hạn tra soát sai cú pháp:</strong>{" "}
                    Thành viên có trách nhiệm quét đúng mã VietQR hoặc nhập chính
                    xác mã nội dung chuyển khoản tự động. Trường hợp chuyển nhầm số
                    tiền hoặc sai nội dung, thành viên phải gửi chứng từ UNC/sao kê
                    chính chủ trong vòng tối đa <strong>07 ngày lịch</strong> kể từ
                    thời điểm giao dịch; quá thời hạn trên hoặc không chứng minh được
                    tài khoản gốc hợp pháp, Sàn từ chối thụ lý và được miễn trừ mọi
                    trách nhiệm tra soát. Mọi chi phí chuyển khoản hoàn trả phát sinh
                    (nếu có) do người chuyển sai tự chi trả.
                  </p>
                  <p>
                    <strong>3. Chế tài nghiêm ngặt đối với thu hồi giao dịch (Chargeback) &amp; nguồn tiền bất hợp pháp:</strong>{" "}
                    Nghiêm cấm nạp tiền từ tài khoản ngân hàng không chính chủ/đang
                    tranh chấp hoặc gửi yêu cầu tra soát đòi hoàn tiền qua ngân hàng
                    sau khi hệ thống đã ghi nhận số dư hoặc mở khóa tài liệu. Ngay
                    khi phát hiện dấu hiệu bất thường, Sàn có toàn quyền{" "}
                    <strong>
                      đóng băng khẩn cấp toàn bộ số dư ví, tiền giữ hộ và tiền cọc
                      trên mọi đơn liên quan
                    </strong>{" "}
                    tối đa tới 180 ngày để đối chiếu an ninh, đồng thời khấu trừ
                    trực tiếp mọi thiệt hại, phí ngân hàng và phí xử lý pháp lý phát
                    sinh cho Sàn.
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
                    IX. Chính sách Hoàn tiền Ví &amp; Rút tiền Ngân hàng Định danh
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Hoàn 100% lập tức về ví nội sàn:</strong> Khi đơn chưa
                      có Cộng tác viên nhận mà Khách chủ động hủy, khi đơn bị từ chối
                      duyệt đăng, hoặc theo phán quyết hoàn tiền của Ban Trọng Tài.
                    </li>
                    <li>
                      <strong>Rút tiền về ngân hàng:</strong> Tối thiểu 50.000đ/lần
                      về tối đa 02 tài khoản ngân hàng đã khóa cố định kèm mã PIN 6
                      số. Thời gian xử lý tiêu chuẩn từ 15 phút – 24 giờ làm việc
                      (không tính thời gian bảo trì liên ngân hàng Napas hoặc ngày
                      nghỉ lễ). Sàn có quyền tạm hoãn lệnh rút để xác minh bổ sung
                      nếu phát hiện đơn hàng vừa quyết toán có dấu hiệu thông đồng
                      rửa tiền hoặc khiếu nại gian lận.
                    </li>
                  </ul>
                </div>
              </article>

              <article
                id="disclaimer"
                className="scroll-mt-24 rounded-2xl border border-amber-200 bg-[#FFFDF7] p-6 shadow-xs"
              >
                <div className="flex items-center gap-2.5 text-amber-700">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <h2 className="text-lg font-extrabold text-[#06162D]">
                    X. Tuyên bố Miễn trừ Trách nhiệm Toàn diện, Bồi hoàn cho Sàn &amp; Trần Bồi thường Tối đa
                  </h2>
                </div>
                <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                  <p>
                    <strong>1. Miễn trừ kết quả học tập, điểm số &amp; đánh giá bên thứ ba:</strong>{" "}
                    AssignMart và Cộng tác viên không cam kết bất kỳ mức điểm số cụ
                    thể (A/B/C/thang điểm 10), kết quả hội đồng chấm khóa luận, tỷ
                    lệ trùng lặp trên phần mềm kiểm tra riêng của từng trường hay
                    quyết định học vụ của giảng viên/nhà trường. Sự chênh lệch giữa
                    kỳ vọng điểm số cá nhân của Khách và kết quả chấm điểm của bên
                    thứ ba <strong>không phải căn cứ pháp lý để đòi Sàn hoàn tiền hay bồi thường</strong>.
                  </p>
                  <p>
                    <strong>2. Nghĩa vụ Bồi hoàn bảo vệ Sàn (Indemnification) &amp; Quyền Cấn trừ tự động (Set-off):</strong>{" "}
                    Trường hợp hành vi của Khách hàng hoặc Cộng tác viên (vi phạm
                    quy chế đào tạo, xâm phạm quyền tác giả, làm giả hồ sơ KYC, giao
                    dịch nguồn tiền phi pháp, hoặc phát tán thông tin sai sự thật gây
                    tổn hại uy tín AssignMart) làm phát sinh bất kỳ khiếu nại, xử
                    phạt hành chính, chi phí luật sư hay thiệt hại tài chính nào đối
                    với AssignMart,{" "}
                    <strong>
                      thành viên vi phạm cam kết chịu 100% trách nhiệm độc lập, miễn
                      trừ hoàn toàn cho AssignMart và bồi hoàn toàn bộ chi phí phát
                      sinh
                    </strong>
                    . AssignMart có toàn quyền thực hiện{" "}
                    <strong>cấn trừ trực tiếp (Set-off)</strong> không cần báo trước
                    vào mọi khoản số dư ví khả dụng, tiền giữ hộ hoặc tiền cọc đang
                    khóa của thành viên đó trên nền tảng để thu hồi thiệt hại.
                  </p>
                  <p>
                    <strong>3. Miễn trừ Sự kiện Bất khả kháng &amp; Hạ tầng Bên thứ ba (Điều 156 BLDS 2015):</strong>{" "}
                    AssignMart được miễn trừ hoàn toàn trách nhiệm dân sự trong
                    trường hợp gián đoạn dịch vụ, chậm thông báo hoặc chậm chuyển
                    khoản xuất phát từ sự cố hệ thống ngân hàng/Napas/VietQR, Google
                    OAuth, Telegram API, đứt cáp quang, sự cố trung tâm dữ liệu đám
                    mây, tấn công mạng quy mô lớn (DDoS) hoặc quyết định của cơ quan
                    nhà nước có thẩm quyền.
                  </p>
                  <p>
                    <strong>4. Thời hiệu khiếu nại nghiêm ngặt &amp; Trần trách nhiệm bồi thường tối đa:</strong>
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>
                      <strong>Thời hiệu khiếu nại:</strong> Tối đa{" "}
                      <strong>72 giờ</strong> kể từ thời điểm Cộng tác viên tải lên
                      bản nộp (và phải trước khi mở khóa tệp gốc) đối với tranh chấp
                      chất lượng đơn hàng; tối đa <strong>07 ngày lịch</strong> đối
                      với tra soát giao dịch nạp/rút ví. Quá thời hạn trên, quyền
                      khiếu nại đương nhiên chấm dứt.
                    </li>
                    <li>
                      <strong>Trần giới hạn bồi thường tối đa (Liability Cap):</strong>{" "}
                      Trong mọi tình huống pháp lý mà pháp luật hiện hành không cho
                      phép loại trừ hoàn toàn trách nhiệm,{" "}
                      <strong>
                        tổng mức trách nhiệm tài chính tối đa của AssignMart đối với
                        bất kỳ khiếu nại nào không bao giờ vượt quá 100% khoản Phí
                        vận hành nền tảng thực tế mà AssignMart đã thu ròng từ chính
                        đơn hàng phát sinh sự cố đó
                      </strong>{" "}
                      (tương đương <code>0đ</code> đối với đơn chưa thu phí sàn).
                      AssignMart không chịu trách nhiệm đối với bất kỳ thiệt hại gián
                      tiếp, tổn thất học phí, cơ hội học bổng, lợi nhuận dự kiến hay
                      tổn thất tinh thần nào.
                    </li>
                  </ul>
                </div>
              </article>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
