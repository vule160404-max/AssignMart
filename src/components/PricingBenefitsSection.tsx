import Link from "next/link";
import { PRICING_CARDS } from "@/data/part4-content";

export function PricingBenefitsSection() {
  return (
    <section className="sec" id="bieu-phi">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-eyebrow">Quyền lợi hai vai trò minh bạch</p>
            <h2>Biểu phí rõ ngay từ đầu</h2>
            <p>
              Không thu phí tạo tài khoản, không gài phụ phí mập mờ. Ai cũng
              biết chính xác số tiền mình gửi và nhận trước khi bắt đầu.
            </p>
          </div>
        </div>

        <div className="pricing-two-cols">
          {PRICING_CARDS.map((card) => {
            const isBuyer = card.id === "buyer";
            return (
              <article
                key={card.id}
                className={`role-pane${isBuyer ? " role-pane-featured" : ""}`}
              >
                <div>
                  <div className="rp-top-line">
                    <h3>{card.roleTitle}</h3>
                    <span className="rp-code mono">{card.anonymousCode}</span>
                  </div>

                  <div className="rp-highlight-box">
                    <strong
                      className={`rp-fee-big${
                        isBuyer ? " rp-fee-free" : " rp-fee-worker"
                      }`}
                    >
                      {card.feeHeadline}
                    </strong>
                    <span className="rp-fee-sub">{card.feeSubnote}</span>
                  </div>

                  <ul className="point-items">
                    {card.benefits.map((b) => (
                      <li key={b.lead}>
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke={isBuyer ? "#12489B" : "#059669"}
                          strokeWidth="2.2"
                          aria-hidden="true"
                          className="point-check-icon"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                        <span>
                          <strong>{b.lead}</strong> {b.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rp-cta-wrap">
                  <Link
                    href={card.ctaHref}
                    className={`btn ${
                      card.ctaVariant === "primary"
                        ? "btn-primary"
                        : "btn-secondary"
                    } rp-cta-btn`}
                  >
                    <span>{card.ctaLabel}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
