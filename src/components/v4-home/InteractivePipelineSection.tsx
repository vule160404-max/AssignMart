"use client";

import Link from "next/link";
import { useState } from "react";
import { BRAND_CONFIG, formatVnd } from "@/config/brand";
import { V4Icon } from "./v4-icons";

export interface PipelineSampleOrder {
  code: string;
  displayCode: string;
  categoryTag: string;
  title: string;
  priceVnd: number;
}

export interface PipelineVerificationStep {
  stepCode: string;
  badge: string;
  summary: string;
}

export interface PipelineOrderComputed {
  order: PipelineSampleOrder;
  buyerDepositVnd: number;
  workerStakeVnd: number;
  workerTotalPayoutVnd: number;
  buyerLateCompensationVnd: number;
  steps: readonly [
    PipelineVerificationStep,
    PipelineVerificationStep,
    PipelineVerificationStep,
    PipelineVerificationStep,
  ];
}

export const PIPELINE_SAMPLE_ORDERS: readonly PipelineSampleOrder[] = [
  {
    code: "AM-8524",
    displayCode: "#AM-8524",
    categoryTag: "Slide & Bài lẻ",
    title: "Căn chỉnh 14 trang Slide thuyết trình nhóm",
    priceVnd: 200_000,
  },
  {
    code: "AM-8518",
    displayCode: "#AM-8518",
    categoryTag: "Tiểu luận học phần",
    title: "Tiểu luận Kinh tế vĩ mô 2.200 từ chuẩn APA",
    priceVnd: 550_000,
  },
  {
    code: "AM-8512",
    displayCode: "#AM-8512",
    categoryTag: "SPSS & Mã nguồn",
    title: "Chạy mô hình SPSS 240 mẫu khảo sát",
    priceVnd: 1_200_000,
  },
] as const;

export function computePipelineForOrder(
  order: PipelineSampleOrder
): PipelineOrderComputed {
  const buyerDepositVnd = order.priceVnd;
  const workerStakeVnd = Math.round(
    order.priceVnd * BRAND_CONFIG.workerStakeRate
  );
  const platformFeeVnd = Math.round(
    order.priceVnd * BRAND_CONFIG.platformFeeRate
  );
  const workerNetVnd = order.priceVnd - platformFeeVnd;
  const workerTotalPayoutVnd = workerNetVnd + workerStakeVnd;
  const buyerLateCompensationVnd = buyerDepositVnd + workerStakeVnd;

  return {
    order,
    buyerDepositVnd,
    workerStakeVnd,
    workerTotalPayoutVnd,
    buyerLateCompensationVnd,
    steps: [
      {
        stepCode: "BƯỚC 01 · GIỮ NGÂN SÁCH (100%)",
        badge: "ĐÃ GIỮ AN TOÀN",
        summary: `Giữ nguyên vẹn ${formatVnd(buyerDepositVnd)} tại sàn (Phí đặt bài: 0đ)`,
      },
      {
        stepCode: "BƯỚC 02 · BẢO CHỨNG TIẾN ĐỘ (15%)",
        badge: "CAM KẾT ĐÚNG HẸN",
        summary: `Người nhận khóa ${formatVnd(workerStakeVnd)} cam kết bàn giao đúng giờ`,
      },
      {
        stepCode: "BƯỚC 03 · PHÒNG HỢP TÁC KÍN",
        badge: "ẨN DANH HAI ĐẦU",
        summary:
          "Làm việc qua bí danh #K-xxxx và #M-xxxx, tự ẩn liên hệ cá nhân",
      },
      {
        stepCode: "BƯỚC 04 · XEM TRƯỚC & MỞ KHÓA",
        badge: "GIẢI NGÂN TỰ ĐỘNG",
        summary: `Ưng bản thảo mở khóa → Người làm nhận về ${formatVnd(workerTotalPayoutVnd)}`,
      },
    ],
  };
}

export interface InteractivePipelineSectionProps {
  defaultOrderCode?: string;
  selectedCode?: string;
  onSelectOrder?: (code: string) => void;
}

export function InteractivePipelineSection({
  defaultOrderCode = PIPELINE_SAMPLE_ORDERS[0].code,
  selectedCode,
  onSelectOrder,
}: InteractivePipelineSectionProps) {
  const [internalCode, setInternalCode] = useState<string>(defaultOrderCode);
  const activeCode = selectedCode ?? internalCode;

  const currentOrder =
    PIPELINE_SAMPLE_ORDERS.find((item) => item.code === activeCode) ??
    PIPELINE_SAMPLE_ORDERS[0];

  const computed = computePipelineForOrder(currentOrder);

  const handleSelect = (code: string) => {
    if (selectedCode === undefined) {
      setInternalCode(code);
    }
    onSelectOrder?.(code);
  };

  return (
    <section
      className="v4-sec-white"
      id="luong-doi-soat"
      aria-labelledby="v4-pipeline-heading"
    >
      <div className="v4-wrap v4-split-45-55">
        <div>
          <p className="v4-eyebrow">TÍNH NĂNG CỐT LÕI</p>
          <h2 className="v4-sec-h2" id="v4-pipeline-heading">
            Tiền bạc và tiến độ được kiểm soát chặt qua 4 bước rõ ràng.
          </h2>
          <p className="v4-sec-lead">
            Chọn thử một đơn mẫu bên cạnh để xem cách sàn giữ tiền hộ khách hàng,
            khóa cọc cam kết 15% của cộng tác viên và mở bản xem trước trước khi
            trả thù lao.
          </p>
          <div className="v4-pipe-cta-row">
            <Link href="/khoa-coc-hai-dau" className="v4-btn-solid">
              <span>Tính thử tiền giữ hộ &amp; cọc</span>
              <V4Icon name="arrow-right" className="v4-btn-arrow" />
            </Link>
            <Link href="/sanh-don" className="v4-btn-outline">
              <span>Xem sảnh đơn mẫu</span>
            </Link>
          </div>
        </div>

        <div className="v4-double-bezel-window">
          <div className="v4-pipe-win-head">
            <span>Luồng đối soát hai chiều trực tiếp</span>
            <span className="v4-pipe-win-note">
              <V4Icon name="auto-release" />
              <span>
                Tự mở khóa sau {BRAND_CONFIG.autoReleaseHours}h nếu quên bấm
                duyệt
              </span>
            </span>
          </div>

          <div className="v4-pipe-win-body">
            <div
              className="v4-incoming-col"
              role="group"
              aria-label="Chọn đơn mẫu đầu vào"
            >
              <span className="v4-incoming-label">Chọn đơn mẫu đầu vào</span>
              {PIPELINE_SAMPLE_ORDERS.map((item) => {
                const isSelected = item.code === currentOrder.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    className={`v4-incoming-order-btn${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelect(item.code)}
                  >
                    <div className="v4-inc-code">
                      {item.displayCode} · {item.categoryTag}
                    </div>
                    <div className="v4-inc-title">{item.title}</div>
                    <div className="v4-inc-price">
                      Ngân sách đặt bài:{" "}
                      <strong>{formatVnd(item.priceVnd)}</strong>
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              key={currentOrder.code}
              className="v4-steps-rail-col animate-panel-swap"
              aria-live="polite"
            >
              {computed.steps.map((step) => (
                <div key={step.stepCode} className="v4-pipe-step-card">
                  <div className="v4-pipe-step-top">
                    <span>{step.stepCode}</span>
                    <span className="v4-status-micro-chip">{step.badge}</span>
                  </div>
                  <div className="v4-pipe-step-val">{step.summary}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="v4-pipe-win-foot">
            <span className="v4-min-ic v4-sz-xs" aria-hidden="true">
              <V4Icon name="clock-guard" />
            </span>
            <span>
              Nếu trễ hạn cam kết: Hoàn ngay{" "}
              <strong>{formatVnd(computed.buyerLateCompensationVnd)}</strong>{" "}
              (100% ngân sách + 15% đền bù) về ví người đặt bài.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default InteractivePipelineSection;
