"use client";

import { formatAvgTicketLabel } from "@/config/brand";
import { useLiveMetrics } from "@/components/LiveMetricsProvider";

export function LiveExchangeTape() {
  const { state, currentEvent, isSwitching, paused, togglePaused } =
    useLiveMetrics();

  const deltaColorClass = currentEvent.dir === "up" ? "plus" : "minus";

  return (
    <div className="live-tape" role="region" aria-label="Dòng giao dịch trực tiếp">
      <div className="wrap tape-inner">
        <div
          className={`tape-event${isSwitching ? " switching" : ""}`}
          id="live-event-box"
        >
          <span className="pulse-dot" aria-hidden="true" />
          <span className="tape-text-desktop" id="live-event-text">
            {currentEvent.text}
          </span>
          <span className="tape-text-mobile">{currentEvent.shortText}</span>
          <span
            className={`tape-delta ${deltaColorClass}`}
            id="live-event-delta"
          >
            <span className="tape-delta-desktop">
              {currentEvent.deltaLabel}
            </span>
            <span className="tape-delta-mobile">
              {currentEvent.shortDeltaLabel}
            </span>
          </span>
        </div>

        <div className="tape-right">
          <span className="avg-ticket-note" id="avg-ticket-note">
            {formatAvgTicketLabel(state.avgPerOrderVnd)}
          </span>
          <button
            className="pause-mini"
            id="pause-stream-btn"
            type="button"
            onClick={togglePaused}
            aria-pressed={paused}
          >
            {paused ? "Chạy tiếp" : "Tạm dừng"}
          </button>
        </div>
      </div>
    </div>
  );
}
