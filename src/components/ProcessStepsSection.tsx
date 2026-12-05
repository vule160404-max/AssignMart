"use client";

import { useState } from "react";
import { PROCESS_SCENARIOS } from "@/data/part4-content";

export function ProcessStepsSection() {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const current = PROCESS_SCENARIOS[activeIdx] ?? PROCESS_SCENARIOS[0];

  return (
    <section className="sec sec-alt" id="cach-hoat-dong">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <p className="sec-eyebrow">Quy trình giữ tiền trung gian hai đầu</p>
            <h2>Tiền đi đâu, rõ từng bước</h2>
            <p>
              Minh bạch đường đi của dòng tiền từ lúc đặt giá tối thiểu 200.000đ
              cho tới khi mở khóa nhận bài sạch.
            </p>
          </div>

          <div
            className="case-tabs"
            role="tablist"
            aria-label="Các tình huống bảo vệ dòng tiền"
          >
            {PROCESS_SCENARIOS.map((sc, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={sc.id}
                  id={`process-tab-${sc.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="process-steps-panel"
                  className={`case-btn${isSelected ? " active" : ""}`}
                  onClick={() => setActiveIdx(idx)}
                >
                  {sc.tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="process-steps-panel"
          role="tabpanel"
          aria-labelledby={`process-tab-${current.id}`}
        >
          <div className="margin-ledger">
            {current.steps.map((step) => (
              <article key={step.num} className="ml-step">
                <span className="ml-num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>

          <div className="case-callout">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#12489B"
              strokeWidth="2.1"
              aria-hidden="true"
              className="case-callout-icon"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <div>
              <strong>{current.calloutLead}</strong> {current.calloutBody}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
