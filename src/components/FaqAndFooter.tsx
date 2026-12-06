"use client";

import { useState } from "react";
import Link from "next/link";
import { AssignMartLogo } from "@/components/AssignMartLogo";
import { FAQ_ITEMS } from "@/data/part4-content";

export function FaqAndFooter() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <>
      <section className="sec sec-alt" id="hoi-dap">
        <div className="wrap">
          <div className="faq-split">
            <div className="sec-head faq-intro">
              <div>
                <p className="sec-eyebrow">Giải đáp thắc mắc thực tế</p>
                <h2>Hỏi thẳng, đáp gọn</h2>
                <p>
                  5 câu hỏi sát sườn nhất trước khi bạn gửi tiền giữ cọc hoặc
                  nhận đơn kiếm thu nhập trên sàn.
                </p>
              </div>
            </div>

            <div className="faq-accordion">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openId === item.id;
                const btnId = `faq-btn-${item.id}`;
                const panelId = `faq-panel-${item.id}`;

                return (
                  <div
                    key={item.id}
                    className={`faq-acc-item${isOpen ? " is-open" : ""}`}
                  >
                    <h3>
                      <button
                        id={btnId}
                        type="button"
                        className="faq-acc-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                      >
                        <span className="faq-acc-q">
                          <span className="faq-acc-idx mono">0{idx + 1}.</span>
                          <span>{item.question}</span>
                        </span>
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          aria-hidden="true"
                          className="faq-acc-chevron"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      hidden={!isOpen}
                      className="faq-acc-panel"
                    >
                      <p>{item.answer}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <footer className="closing-sec">
        <div className="wrap">
          <div className="closing-banner">
            <div className="closing-copy">
              <h2>Đăng bài miễn phí trong 1 phút</h2>
              <p>
                Tự đặt mức giá từ 200.000đ, sàn giữ tiền trung gian và khóa cọc
                15% hai đầu sòng phẳng ngay từ đầu.
              </p>
            </div>
            <div className="closing-actions">
              <Link
                className="btn btn-primary"
                href="/login?vai-tro=khach"
              >
                Đăng bài tìm người làm
              </Link>
              <Link
                className="btn btn-secondary"
                href="/login?vai-tro=nguoi-lam"
              >
                Nhận bài kiếm thu nhập
              </Link>
            </div>
          </div>

          <div className="footer-bottom">
            <div className="footer-brand-col">
              <a
                href="#top"
                className="footer-brand-link"
                aria-label="Về đầu trang AssignMart"
              >
                <AssignMartLogo size={24} withWordmark />
              </a>
              <p className="footer-brand-desc">
                Nền tảng định hướng phương pháp &amp; hướng dẫn chi tiết khóa cọc hai đầu · Bảo vệ ngân sách của người học và công sức của cố vấn qua mã định danh ẩn danh.
              </p>
            </div>

            <nav className="footer-links" aria-label="Liên kết chuyên mục">
              <a href="#sanh-don">Sảnh đơn mẫu</a>
              <a href="#cach-hoat-dong">Cách giữ tiền</a>
              <a href="#so-sanh">So sánh thực tế</a>
              <a href="#bao-mat">Bảo mật ẩn danh</a>
              <a href="#bieu-phi">Biểu phí</a>
              <a href="#hoi-dap">Hỏi đáp</a>
              <Link href="/login" className="footer-login-cta">
                Đăng nhập
              </Link>
            </nav>
          </div>

          <div className="footer-ethics-note">
            <p>
              Chuẩn mực tham khảo học thuật &amp; quyền riêng tư: AssignMart vận
              hành cổng giữ tiền trung gian, hỗ trợ tài liệu tham khảo, hướng
              dẫn xử lý số liệu và chuẩn hóa trình bày phục vụ học tập, nghiên
              cứu hợp pháp. Mọi thành viên được bảo vệ danh tính qua mã{" "}
              <span className="mono">#K-xxxx</span> và{" "}
              <span className="mono">#M-xxxx</span>, tự động xóa thông tin tác
              giả lưu ẩn trong tệp văn bản.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
