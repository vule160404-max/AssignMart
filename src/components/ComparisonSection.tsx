import { COMPARISON_CRITERIA } from "@/data/part4-content";

export function ComparisonSection() {
  return (
    <section className="sec" id="so-sanh">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-eyebrow">Đặt lên bàn cân đời thật</p>
            <h2>Khác hẳn thuê liều qua nhóm chat</h2>
            <p>
              Đối chiếu trực diện 5 rủi ro sát sườn giữa giao dịch tự phát trên
              mạng xã hội và cơ chế khóa cọc hai đầu tại AssignMart.
            </p>
          </div>
        </div>

        <div
          className="compare-card"
          role="region"
          aria-label="Bảng so sánh giữa tự thuê qua nhóm chat và giao dịch tại AssignMart"
        >
          <div className="cmp-row cmp-head" aria-hidden="true">
            <div className="cmp-cell cmp-col-title">Tiêu chí thực tế</div>
            <div className="cmp-cell cmp-col-bad">
              Tự thuê qua nhóm Facebook / Zalo
            </div>
            <div className="cmp-cell cmp-col-good">
              Giao dịch khóa cọc tại AssignMart
            </div>
          </div>

          {COMPARISON_CRITERIA.map((row) => (
            <div key={row.id} className="cmp-row">
              <div className="cmp-cell cmp-col-title">
                <strong>{row.criterion}</strong>
              </div>

              <div className="cmp-cell cmp-col-bad">
                <span className="cmp-mobile-label">
                  Tự thuê qua nhóm Facebook / Zalo
                </span>
                <div className="cmp-line-content">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#DC2626"
                    strokeWidth="2.1"
                    aria-hidden="true"
                    className="cmp-icon"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                  <span>{row.chatGroupRisk}</span>
                </div>
              </div>

              <div className="cmp-cell cmp-col-good">
                <span className="cmp-mobile-label cmp-mobile-label-good">
                  Giao dịch khóa cọc tại AssignMart
                </span>
                <div className="cmp-line-content">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2.2"
                    aria-hidden="true"
                    className="cmp-icon"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  <span>{row.assignMartProtection}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
