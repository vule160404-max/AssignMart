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
} from "lucide-react";

export type PolicyHighlight = "all" | "privacy" | "terms";

const TOC_ITEMS = [
  { id: "terms", label: "1. Điều khoản & Định vị dịch vụ" },
  { id: "academic-integrity", label: "2. Liêm chính học thuật" },
  { id: "privacy", label: "3. Chính sách bảo mật" },
  { id: "data-collection", label: "4. Thu thập dữ liệu (NĐ 13)" },
  { id: "payment-model", label: "5. Cơ chế tạm ứng dịch vụ" },
  { id: "refund", label: "6. Hoàn tiền & Tranh chấp" },
  { id: "disclaimer", label: "7. Miễn trừ trách nhiệm" },
  { id: "cookies", label: "8. Cookie & Nhật ký kiểm toán" },
] as const;

export function LegalPoliciesContent({
  highlight = "all",
}: {
  highlight?: PolicyHighlight;
}) {
  return (
    <section className="subpage-sec">
      <div className="wrap space-y-6">
        {/* Quick Anchor Navigation */}
        <div className="rounded-2xl border border-[#DCE5FA] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EEF9] pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Mục lục Bộ Quy chế Pháp lý AssignMart
              </span>
              <p className="mt-0.5 text-xs text-slate-500">
                Hiệu lực áp dụng: <strong>06/12/2026</strong> · Áp dụng trên toàn bộ tên miền{" "}
                <code className="font-mono text-[#06162D]">assignmart.forum</code> · Liên hệ pháp lý &amp; dữ liệu:{" "}
                <code className="font-mono text-[#1D4ED8]">vule160404@gmail.com</code>
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                href="/terms"
                className={`rounded-lg px-3 py-1.5 font-bold ${
                  highlight === "terms"
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-[#F3F7FE] text-[#1D4ED8] hover:bg-[#E6EFFD]"
                }`}
              >
                Điều khoản (/terms)
              </Link>
              <Link
                href="/privacy"
                className={`rounded-lg px-3 py-1.5 font-bold ${
                  highlight === "privacy"
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-[#F3F7FE] text-[#1D4ED8] hover:bg-[#E6EFFD]"
                }`}
              >
                Bảo mật (/privacy)
              </Link>
              <Link
                href="/policies"
                className={`rounded-lg px-3 py-1.5 font-bold ${
                  highlight === "all"
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-[#F3F7FE] text-[#1D4ED8] hover:bg-[#E6EFFD]"
                }`}
              >
                Toàn bộ (/policies)
              </Link>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {TOC_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-lg border border-[#DCE5FA] bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#06162D] transition-colors hover:border-[#1D4ED8] hover:bg-[#F3F7FE] hover:text-[#1D4ED8]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>

        {/* 1. Terms of Service & Platform Positioning */}
        <article
          id="terms"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <Scale className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              1. Điều khoản Sử dụng &amp; Định vị Pháp lý Nền tảng
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>1.1. Bản chất dịch vụ:</strong> AssignMart (<code>assignmart.forum</code>) là{" "}
              <strong>
                Nền tảng Công nghệ Trung gian Kết nối Gia sư, Tư vấn Phương pháp luận Học thuật và
                Chia sẻ Tài liệu Tham khảo
              </strong>
              . AssignMart chỉ cung cấp hạ tầng kỹ thuật giúp Người dùng có nhu cầu học tập/nghiên cứu
              (<code>#K-xxxx</code>) kết nối với Cộng tác viên Chuyên môn độc lập (<code>#M-xxxx</code>)
              trong môi trường ẩn danh và có cơ chế bảo vệ giao dịch minh bạch.
            </p>
            <p>
              <strong>1.2. Độc lập quan hệ pháp lý:</strong> AssignMart không phải cơ sở giáo dục,
              không cấp văn bằng/chứng chỉ và không phải người sử dụng lao động của các Chuyên gia
              (Mentor). Mọi Chuyên gia tham gia nền tảng là đối tác cung cấp dịch vụ tư vấn độc lập,
              tự chịu trách nhiệm về chất lượng chuyên môn và nghĩa vụ thuế cá nhân (nếu có) theo quy
              định pháp luật hiện hành.
            </p>
            <p>
              <strong>1.3. Điều kiện tài khoản &amp; Xác thực Google duy nhất:</strong> Người dùng phải
              từ đủ 18 tuổi (hoặc có sự đồng ý của người đại diện hợp pháp theo Bộ luật Dân sự 2015).
              Nền tảng áp dụng phương thức đăng nhập duy nhất qua <strong>Google OAuth 2.0</strong> và
              yêu cầu thiết lập một <strong>Username</strong> duy nhất trên web trước khi giao dịch
              hoặc kết nối Telegram thông báo. Người dùng chịu hoàn toàn trách nhiệm đối với mọi thao
              tác phát sinh từ tài khoản Google của mình.
            </p>
          </div>
        </article>

        {/* 2. Academic Integrity & Lawful Reference Use */}
        <article
          id="academic-integrity"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <BookOpenCheck className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              2. Chính sách Liêm chính Học thuật &amp; Phạm vi Sử dụng Hợp pháp
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>2.1. Mục đích tham khảo &amp; hướng dẫn (Study Reference Only):</strong> Toàn bộ
              tài liệu, bài phân tích mẫu, dàn ý nghiên cứu, mã nguồn minh họa, hướng dẫn xử lý số liệu
              thống kê (SPSS, Stata, R, Python...) hoặc góp ý biên tập được chia sẻ trên AssignMart đều
              chỉ mang tính chất <strong>Tài liệu học tập tham khảo và Hướng dẫn phương pháp</strong>,
              nhằm hỗ trợ người học hiểu bản chất vấn đề và tự hoàn thiện bài tập của bản thân.
            </p>
            <p>
              <strong>2.2. Các hành vi bị nghiêm cấm tuyệt đối:</strong> AssignMart từ chối cung cấp
              hạ tầng và có quyền hủy đơn, khóa tài khoản vĩnh viễn đối với mọi yêu cầu liên quan đến:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Thi hộ, làm bài kiểm tra trực tuyến theo thời gian thực (real-time exam proctoring bypass)
                hoặc giả mạo danh tính thí sinh/sinh viên;
              </li>
              <li>
                Làm giả, chỉnh sửa trái phép văn bằng, bảng điểm, giấy xác nhận của cơ sở đào tạo hoặc
                giấy tờ của cơ quan nhà nước;
              </li>
              <li>
                Đạo văn, sao chép nguyên văn tài liệu tham khảo để nộp như sản phẩm tự thực hiện trái
                với quy chế đào tạo của nhà trường;
              </li>
              <li>
                Nội dung vi phạm Luật An ninh mạng 2018, xâm phạm bí mật nhà nước, thuần phong mỹ tục
                hoặc quyền sở hữu trí tuệ của bên thứ ba.
              </li>
            </ul>
            <p>
              <strong>2.3. Trách nhiệm sử dụng cuối:</strong> Người dùng tự quyết định và tự chịu toàn
              bộ trách nhiệm học vụ, dân sự và pháp lý về cách thức sử dụng tài liệu tham khảo sau khi
              tiếp nhận hướng dẫn từ Chuyên gia.
            </p>
          </div>
        </article>

        {/* 3. Privacy Policy */}
        <article
          id="privacy"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              3. Chính sách Bảo mật Thông tin (Privacy Policy)
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>3.1. Nguyên tắc Ẩn danh Hai chiều:</strong> Danh tính thật (Email Google, Họ tên,
              Số điện thoại, Số tài khoản ngân hàng) được cách ly hoàn toàn khỏi giao diện công khai và
              phòng trao đổi. Khách hàng và Chuyên gia chỉ nhìn thấy nhau thông qua mã ẩn danh (
              <code>#K-xxxx</code>, <code>#M-xxxx</code>) và <code>@username</code> tự chọn.
            </p>
            <p>
              <strong>3.2. Biện pháp Bảo vệ Kỹ thuật:</strong>
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Không lưu trữ mật khẩu người dùng:</strong> Mọi phiên đăng nhập được ủy quyền
                trực tiếp qua giao thức bảo mật <strong>Google OAuth 2.0</strong> và lưu bằng Cookie
                phiên <code>HttpOnly</code> có chữ ký mật mã HMAC-SHA256.
              </li>
              <li>
                <strong>Bộ lọc chống rò rỉ dữ liệu tự động (DLP):</strong> Hệ thống tự động phát hiện và
                chặn tin nhắn/tệp tin chứa số điện thoại, tài khoản Zalo, Facebook, Email cá nhân trong
                phòng làm việc để ngăn lộ danh tính và tránh giao dịch ngoài vùng bảo vệ.
              </li>
              <li>
                <strong>Bảo mật kênh thông báo Telegram:</strong> Thông báo biến động đơn hàng và số dư
                chỉ gửi 1-1 tới tài khoản Telegram đã xác thực khớp với <code>username</code> trên web;
                nền tảng không gửi email rác hoặc chia sẻ danh sách liên hệ ra bên ngoài.
              </li>
            </ul>
          </div>
        </article>

        {/* 4. Data Collection & PDPD Decree 13/2023/ND-CP */}
        <article
          id="data-collection"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <Database className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              4. Chính sách Thu thập &amp; Xử lý Dữ liệu Cá nhân (Tuân thủ Nghị định 13/2023/NĐ-CP)
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>4.1. Nguyên tắc thu thập tối thiểu (Data Minimization):</strong> AssignMart chỉ
              thu thập đúng nhóm dữ liệu cần thiết để vận hành an toàn và phòng chống gian lận:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Dữ liệu định danh cơ bản:</strong> Địa chỉ Email Google, Google Subject ID, ảnh
                đại diện (do Google cấp khi bạn bấm Đồng ý đăng nhập), Username ẩn danh do bạn tự đặt và
                Số điện thoại liên hệ (chỉ Quản trị viên sử dụng khi xử lý sự cố/xác minh rút tiền).
              </li>
              <li>
                <strong>Dữ liệu thông báo tự nguyện:</strong> Telegram Chat ID và Telegram Username (chỉ
                được ghi nhận khi bạn chủ động mở <code>@AssignMart_Bot</code>, bấm Start và nhập đúng
                Username web của mình).
              </li>
              <li>
                <strong>Dữ liệu đối soát thanh toán/hoàn tiền:</strong> Tên ngân hàng, Số tài khoản, Tên
                chủ tài khoản ngân hàng do bạn nhập khi gửi yêu cầu rút/hoàn số dư, cùng lịch sử giao
                dịch đối soát trên sổ cái.
              </li>
              <li>
                <strong>Dữ liệu hồ sơ Chuyên gia (nếu đăng ký Mentor):</strong> Bằng cấp/chứng chỉ xác
                minh năng lực chuyên môn (chỉ Quản trị viên xem duyệt, tuyệt đối không công khai).
              </li>
            </ul>
            <p>
              <strong>4.2. Cam kết không thương mại hóa dữ liệu:</strong> AssignMart{" "}
              <strong>không bán, không cho thuê, không trao đổi</strong> dữ liệu cá nhân của người dùng
              cho bất kỳ mạng quảng cáo hay bên thứ ba nào. Dữ liệu chỉ có thể được cung cấp khi có yêu
              cầu hợp pháp bằng văn bản từ cơ quan nhà nước có thẩm quyền theo quy định pháp luật Việt
              Nam.
            </p>
            <p>
              <strong>4.3. Quyền của Chủ thể dữ liệu (Điều 9 Nghị định 13/2023/NĐ-CP):</strong> Bạn có
              đầy đủ quyền được biết, quyền đồng ý/rút lại sự đồng ý, quyền xem/chỉnh sửa dữ liệu trong
              mục <strong>Cài đặt ⚙️</strong>, quyền ngắt kết nối Telegram bất kỳ lúc nào và quyền yêu
              cầu <strong>xóa tài khoản &amp; dữ liệu cá nhân</strong> bằng cách gửi email từ chính tài
              khoản Google đã đăng ký tới <code>vule160404@gmail.com</code> (xử lý trong tối đa 72 giờ
              làm việc; riêng nhật ký sổ cái tài chính được ẩn danh hóa và lưu giữ tối thiểu theo thời
              hạn kế toán/phòng chống gian lận).
            </p>
          </div>
        </article>

        {/* 5. Non-Banking Intermediary & Prepaid Service Credit Model */}
        <article
          id="payment-model"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <Landmark className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              5. Cơ chế Hạn mức Tạm ứng Dịch vụ &amp; Tuyên bố Trung gian Công nghệ
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>5.1. Không phải tổ chức tín dụng hay ví điện tử đa năng:</strong> AssignMart{" "}
              <strong>không phải ngân hàng, không phải tổ chức tín dụng, không huy động vốn, không trả
              lãi suất, không cho vay</strong> và không cung cấp dịch vụ trung gian thanh toán/ví điện
              tử cho hàng hóa, dịch vụ của bên thứ ba ngoài phạm vi AssignMart.
            </p>
            <p>
              <strong>5.2. Bản chất số dư tài khoản:</strong> Số dư ghi nhận trên tài khoản thành viên là{" "}
              <strong>Hạn mức Tạm ứng Dịch vụ nội bộ (Prepaid Service Credit)</strong> được thanh toán
              trước thông qua chuyển khoản ngân hàng hợp lệ (VietQR) nhằm bảo chứng cam kết thực hiện
              giao dịch tư vấn học thuật giữa Người đặt yêu cầu và Chuyên gia trên AssignMart.
            </p>
            <p>
              <strong>5.3. Đối soát chống gian lận 6 lớp:</strong> Mọi biến động nạp, khóa tạm giữ, giải
              ngân thù lao và hoàn/rút số dư đều được ghi nhận bằng bút toán bất biến trên sổ cái kế
              toán và bảo vệ bằng chữ ký toàn vẹn HMAC-SHA256. Mọi hành vi lợi dụng lỗi kỹ thuật, rửa
              tiền hoặc tạo giao dịch ảo đều bị tự động đóng băng để kiểm tra.
            </p>
          </div>
        </article>

        {/* 6. Refund & Dispute Resolution Policy */}
        <article
          id="refund"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <RefreshCcw className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              6. Chính sách Hoàn tiền, Nghiệm thu &amp; Giải quyết Tranh chấp
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>6.1. Các trường hợp được hoàn 100% hạn mức ngay về Số dư khả dụng:</strong>
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Yêu cầu không được Quản trị viên duyệt đăng lên Sảnh đơn (hoàn 100% lập tức kèm lý do);
              </li>
              <li>
                Khách hàng chủ động bấm hủy đơn trước khi có Chuyên gia đặt cọc nhận thực hiện;
              </li>
              <li>
                Chuyên gia bỏ ngang hoặc trễ hạn bàn giao so với cam kết (Khách được hoàn 100% tiền tạm
                giữ gốc và hưởng thêm khoản bồi hoàn trách nhiệm trích từ tiền cọc cam kết 15% của
                Chuyên gia theo quy chế sàn).
              </li>
            </ul>
            <p>
              <strong>6.2. Quy trình Nghiệm thu &amp; Thời hạn 72 giờ:</strong> Khi Chuyên gia tải lên
              bản xem trước có dấu mờ (watermark), Khách hàng có tối đa <strong>72 giờ</strong> để kiểm
              tra đối chiếu với đề bài ban đầu, bấm <strong>Yêu cầu chỉnh sửa miễn phí</strong> (nếu còn
              thiếu/sai so với mô tả gốc) hoặc bấm <strong>Nghiệm thu mở khóa tài liệu gốc</strong>. Sau
              72 giờ không có phản hồi hay khiếu nại, hệ thống tự động hoàn tất nghiệm thu và giải ngân
              thù lao cho Chuyên gia. Khi giao dịch đã nghiệm thu và mở khóa tệp gốc, giao dịch được xem
              là hoàn tất không hủy ngang (trừ trường hợp phát hiện gian lận nghiêm trọng trong thời hạn
              bảo hành kỹ thuật).
            </p>
            <p>
              <strong>6.3. Phân xử tranh chấp độc lập:</strong> Khi một trong hai bên mở Khiếu nại, toàn
              bộ khoản tạm giữ và cọc trách nhiệm sẽ được phong tỏa an toàn. Ban Điều Phối AssignMart
              xem xét <strong>duy nhất bằng chứng trao đổi và tệp tin lưu tại Phòng làm việc nội bộ</strong>{" "}
              (không chấp nhận bằng chứng trao đổi ngoài sàn) để ra phán quyết cuối cùng trong 24–72 giờ
              theo 3 hình thức: (a) Hoàn 100% cho Khách; (b) Giải ngân 100% cho Chuyên gia; hoặc (c) Chia
              tỷ lệ tương ứng khối lượng đã hoàn thành thực tế.
            </p>
            <p>
              <strong>6.4. Hoàn/Rút số dư khả dụng về tài khoản ngân hàng:</strong> Thành viên có quyền
              tạo lệnh rút/hoàn số dư khả dụng hợp lệ (tối thiểu 50.000đ/lần) về tài khoản ngân hàng nội
              địa thuộc hệ thống NAPAS. Thời gian đối soát và chuyển khoản dự kiến từ{" "}
              <strong>15 phút đến 24 giờ làm việc</strong>.
            </p>
          </div>
        </article>

        {/* 7. Comprehensive Disclaimer & Limitation of Liability */}
        <article
          id="disclaimer"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-amber-600">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              7. Tuyên bố Miễn trừ Trách nhiệm &amp; Giới hạn Bồi thường
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>7.1. Không cam kết kết quả đánh giá của bên thứ ba:</strong> Vì tài liệu trên
              AssignMart chỉ phục vụ mục đích tham khảo và hướng dẫn phương pháp, AssignMart{" "}
              <strong>không cam kết hay bảo đảm</strong> bất kỳ điểm số, xếp loại, kết quả thi cử hay
              quyết định học vụ nào từ nhà trường, giảng viên hoặc hội đồng chấm điểm của bên thứ ba.
            </p>
            <p>
              <strong>7.2. Cơ chế Miễn trừ Trung gian &amp; Gỡ bỏ Vi phạm (Notice &amp; Takedown):</strong>{" "}
              Người dùng và Chuyên gia tự chịu trách nhiệm pháp lý đối với tính hợp pháp và bản quyền của
              mọi văn bản, dữ liệu, hình ảnh do mình tải lên. AssignMart không thể kiểm duyệt toàn diện
              bản quyền nguồn gốc của mọi tài liệu riêng tư; tuy nhiên, ngay khi nhận được thông báo hợp
              lệ về nội dung xâm phạm bản quyền hoặc vi phạm pháp luật gửi tới{" "}
              <code>vule160404@gmail.com</code>, AssignMart cam kết xác minh và gỡ bỏ trong vòng{" "}
              <strong>24–48 giờ</strong>.
            </p>
            <p>
              <strong>7.3. Miễn trừ giao dịch ngoài sàn:</strong> Mọi thỏa thuận, chuyển khoản trực tiếp
              hoặc trao đổi thông tin liên hệ diễn ra bên ngoài hạ tầng AssignMart đều nằm hoàn toàn ngoài
              phạm vi kiểm soát và miễn trừ mọi trách nhiệm bảo vệ, hoàn tiền hay giải quyết tranh chấp
              của AssignMart.
            </p>
            <p>
              <strong>7.4. Sự kiện bất khả kháng &amp; Giới hạn trách nhiệm dân sự:</strong> AssignMart
              được miễn trừ trách nhiệm đối với các gián đoạn tạm thời do sự kiện bất khả kháng (ngân
              hàng/NAPAS bảo trì, đứt cáp quang, gián đoạn dịch vụ Google OAuth hoặc Telegram Bot API).
              Trong mọi trường hợp phát sinh trách nhiệm bồi thường theo phán quyết có hiệu lực, tổng
              mức trách nhiệm tài chính tối đa của AssignMart không vượt quá tổng khoản phí dịch vụ nền
              tảng mà AssignMart đã thu thực tế từ giao dịch trực tiếp phát sinh khiếu nại đó.
            </p>
          </div>
        </article>

        {/* 8. Cookies & Activity Audit Logging */}
        <article
          id="cookies"
          className="scroll-mt-24 rounded-2xl border border-[#DCE5FA] bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#1D4ED8]">
            <Cookie className="h-5 w-5 shrink-0" />
            <h2 className="text-lg font-extrabold text-[#06162D]">
              8. Chính sách Cookie &amp; Nhật ký Kiểm toán Hoạt động
            </h2>
          </div>
          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
            <p>
              <strong>8.1. Cookie thiết yếu duy nhất:</strong> AssignMart chỉ lưu duy nhất Cookie phiên
              kỹ thuật thiết yếu (<code>uniescrow_session</code>, gắn cờ bảo mật <code>HttpOnly</code>{" "}
              và chữ ký mật mã HMAC) để duy trì trạng thái đăng nhập Google của bạn. Nền tảng{" "}
              <strong>không sử dụng Cookie quảng cáo</strong> hay trình theo dõi hành vi bán dữ liệu của
              bên thứ ba.
            </p>
            <p>
              <strong>8.2. Nhật ký Hoạt động Minh bạch:</strong> Nhằm ngăn chặn hành vi rửa tiền, gian
              lận tài chính và làm căn cứ khách quan khi giải quyết tranh chấp/duyệt rút tiền, hệ thống
              tự động ghi nhận Nhật ký Hoạt động của thành viên (bao gồm thời điểm đăng nhập, đặt
              Username, liên kết Telegram, lịch sử nạp hạn mức, tạo/nhận đơn hàng, nộp tài liệu và yêu
              cầu rút tiền).
            </p>
            <p>
              <strong>8.3. Cập nhật chính sách:</strong> AssignMart có thể điều chỉnh nội dung Bộ Chính
              sách này để phù hợp với thay đổi của pháp luật Việt Nam và vận hành thực tế. Phiên bản mới
              nhất luôn được công bố công khai tại <code>assignmart.forum/policies</code>; việc tiếp tục
              sử dụng dịch vụ sau ngày cập nhật đồng nghĩa với việc bạn chấp thuận các điều khoản đã công
              bố.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
