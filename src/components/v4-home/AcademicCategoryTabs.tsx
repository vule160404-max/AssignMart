"use client";

import Link from "next/link";
import { useState } from "react";
import { formatVnd } from "@/config/brand";
import { V4Icon, type V4IconName } from "./v4-icons";

export type AcademicCategoryId =
  | "slide"
  | "tieu-luan"
  | "spss-code"
  | "do-an-luan-van";

export interface CategorySampleReceipt {
  codeParam: string;
  displayCode: string;
  title: string;
  priceVnd: number;
  stakeVnd: number;
  dueNote: string;
}

export interface AcademicCategorySpec {
  id: AcademicCategoryId;
  nhomParam: string;
  tabLabel: string;
  tabSub: string;
  icon: V4IconName;
  badge: string;
  headline: string;
  description: string;
  ctaLabel: string;
  boardHref: string;
  samples: readonly [CategorySampleReceipt, CategorySampleReceipt];
}

export const ACADEMIC_CATEGORIES: readonly AcademicCategorySpec[] = [
  {
    id: "slide",
    nhomParam: "slide",
    tabLabel: "Slide & Bài lẻ",
    tabSub: "Từ 200.000đ",
    icon: "slide-200k",
    badge: "Slide & Bài lẻ · Từ 200.000đ",
    headline:
      "Hoàn thiện Slide thuyết trình và bài tập lẻ chỉn chu trong 24 giờ",
    description:
      "Phù hợp cho bài thuyết trình nhóm, căn chỉnh bố cục PowerPoint, lập bảng tính dòng tiền Excel với ngân sách nhẹ nhàng chỉ từ 200.000đ và giữ tiền an toàn hai chiều.",
    ctaLabel: "Xem đơn nhóm Slide & Bài lẻ",
    boardHref: "/sanh-don?nhom=slide",
    samples: [
      {
        codeParam: "AM-8524",
        displayCode: "#AM-8524",
        title: "Căn chỉnh bố cục 14 trang Slide thuyết trình nhóm",
        priceVnd: 200_000,
        stakeVnd: 30_000,
        dueNote: "Hạn giao còn 2 ngày",
      },
      {
        codeParam: "AM-8521",
        displayCode: "#AM-8521",
        title: "Giải bài tập Excel dòng tiền NPV và IRR kèm công thức",
        priceVnd: 280_000,
        stakeVnd: 42_000,
        dueNote: "Hạn giao còn 3 ngày",
      },
    ],
  },
  {
    id: "tieu-luan",
    nhomParam: "tieu-luan",
    tabLabel: "Tiểu luận học phần",
    tabSub: "Từ 450.000đ",
    icon: "essay-apa",
    badge: "Tiểu luận học phần · Chuẩn trích dẫn APA / Harvard",
    headline:
      "Bài viết lập luận chặt chẽ, xem trước toàn văn bản thảo rồi mới duyệt",
    description:
      "Đọc kiểm tra toàn bộ lập luận, danh mục tài liệu tham khảo và số liệu thực tế trên bản xem trước phủ dấu mờ để chắc chắn bài làm bám sát đề cương yêu cầu.",
    ctaLabel: "Xem đơn nhóm Tiểu luận học phần",
    boardHref: "/sanh-don?nhom=tieu-luan",
    samples: [
      {
        codeParam: "AM-8518",
        displayCode: "#AM-8518",
        title: "Tiểu luận Kinh tế vĩ mô 2.200 từ về chính sách tiền tệ",
        priceVnd: 550_000,
        stakeVnd: 82_500,
        dueNote: "Hạn giao còn 4 ngày",
      },
      {
        codeParam: "AM-8509",
        displayCode: "#AM-8509",
        title: "Báo cáo phân tích chiến lược Marketing chuỗi bán lẻ",
        priceVnd: 750_000,
        stakeVnd: 112_500,
        dueNote: "Hạn giao còn 5 ngày",
      },
    ],
  },
  {
    id: "spss-code",
    nhomParam: "spss-code",
    tabLabel: "SPSS & Mã nguồn",
    tabSub: "Từ 800.000đ",
    icon: "data-code",
    badge: "SPSS & Mã nguồn · Kèm bộ dữ liệu và kịch bản chạy sạch",
    headline:
      "Chạy mô hình SPSS, Stata, R, Python có giải thích chi tiết từng bảng",
    description:
      "Đối chiếu trực tiếp bảng kiểm định độ tin cậy, hồi quy đa biến và kịch bản chạy chương trình trên trình duyệt trước khi bấm nghiệm thu nhận trọn bộ tệp gốc.",
    ctaLabel: "Xem đơn nhóm SPSS & Mã nguồn",
    boardHref: "/sanh-don?nhom=spss-code",
    samples: [
      {
        codeParam: "AM-8512",
        displayCode: "#AM-8512",
        title: "Chạy hồi quy SPSS và nhận xét 240 mẫu khảo sát",
        priceVnd: 1_200_000,
        stakeVnd: 180_000,
        dueNote: "Hạn giao còn 4 ngày",
      },
      {
        codeParam: "AM-8504",
        displayCode: "#AM-8504",
        title: "Xử lý dữ liệu bảng trên Stata 18 kèm tệp lệnh sạch",
        priceVnd: 1_800_000,
        stakeVnd: 270_000,
        dueNote: "Hạn giao còn 5 ngày",
      },
    ],
  },
  {
    id: "do-an-luan-van",
    nhomParam: "do-an-luan-van",
    tabLabel: "Đồ án & Luận văn",
    tabSub: "Chia mốc an toàn",
    icon: "thesis-cap",
    badge: "Đồ án & Luận văn · Đồng hành dài hạn kín đáo",
    headline:
      "Bảo mật tuyệt đối tên đề tài và thông tin trường lớp xuyên suốt kỳ học",
    description:
      "Trao đổi riêng tư qua phòng hợp tác ẩn danh, làm sạch thông tin người soạn thảo ẩn bên trong tài liệu và đảm bảo tiến độ bàn giao từng chương đúng hẹn.",
    ctaLabel: "Xem đơn nhóm Đồ án & Luận văn",
    boardHref: "/sanh-don?nhom=do-an-luan-van",
    samples: [
      {
        codeParam: "AM-8503",
        displayCode: "#AM-8503",
        title: "Đồ án Python phân tích dữ liệu bán lẻ kèm biểu đồ trực quan",
        priceVnd: 2_400_000,
        stakeVnd: 360_000,
        dueNote: "Hạn giao còn 6 ngày",
      },
      {
        codeParam: "AM-8498",
        displayCode: "#AM-8498",
        title: "Hoàn thiện phân tích định lượng luận văn Thạc sĩ Tài chính",
        priceVnd: 3_200_000,
        stakeVnd: 480_000,
        dueNote: "Chia mốc theo chương",
      },
    ],
  },
] as const;

export interface AcademicCategoryTabsProps {
  defaultCategory?: AcademicCategoryId;
  activeCategory?: AcademicCategoryId;
  onSelectCategory?: (id: AcademicCategoryId) => void;
}

export function AcademicCategoryTabs({
  defaultCategory = "slide",
  activeCategory,
  onSelectCategory,
}: AcademicCategoryTabsProps) {
  const [internalCat, setInternalCat] =
    useState<AcademicCategoryId>(defaultCategory);
  const currentId = activeCategory ?? internalCat;

  const currentSpec =
    ACADEMIC_CATEGORIES.find((item) => item.id === currentId) ??
    ACADEMIC_CATEGORIES[0];

  const handleSelect = (id: AcademicCategoryId) => {
    if (activeCategory === undefined) {
      setInternalCat(id);
    }
    onSelectCategory?.(id);
  };

  return (
    <section
      className="v4-sec-soft"
      id="nhom-hoc-phan"
      aria-labelledby="v4-categories-heading"
    >
      <div className="v4-wrap">
        <p className="v4-eyebrow">ĐÁP ỨNG MỌI HỌC PHẦN</p>
        <h2 className="v4-sec-h2" id="v4-categories-heading">
          Nhận từ bài lẻ 200.000đ tới đồ án và luận văn tốt nghiệp.
        </h2>

        <div
          className="v4-tabs-4-grid"
          role="tablist"
          aria-label="4 nhóm học phần tiêu biểu"
        >
          {ACADEMIC_CATEGORIES.map((cat) => {
            const selected = cat.id === currentSpec.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                id={`v4-tab-${cat.id}`}
                aria-selected={selected}
                aria-controls={`v4-panel-${cat.id}`}
                className={`v4-cat-tab${selected ? " is-active" : ""}`}
                onClick={() => handleSelect(cat.id)}
              >
                <span className="v4-cat-tab-icon" aria-hidden="true">
                  <V4Icon name={cat.icon} />
                </span>
                <span className="v4-cat-tab-meta">
                  <span className="v4-cat-tab-name">{cat.tabLabel}</span>
                  <span className="v4-cat-tab-sub">{cat.tabSub}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          key={currentSpec.id}
          className="v4-cat-showcase-frame animate-panel-swap"
          role="tabpanel"
          id={`v4-panel-${currentSpec.id}`}
          aria-labelledby={`v4-tab-${currentSpec.id}`}
        >
          <div>
            <span className="v4-cat-badge">{currentSpec.badge}</span>
            <h3 className="v4-cat-title">{currentSpec.headline}</h3>
            <p className="v4-cat-desc">{currentSpec.description}</p>
            <div className="v4-cat-cta-wrap">
              <Link href={currentSpec.boardHref} className="v4-btn-outline">
                <span>{currentSpec.ctaLabel}</span>
                <V4Icon name="arrow-right" className="v4-btn-arrow" />
              </Link>
            </div>
          </div>

          <div className="v4-cat-visual-stack">
            {currentSpec.samples.map((receipt) => (
              <article key={receipt.codeParam} className="v4-receipt-card">
                <div className="v4-receipt-left">
                  <div className="v4-receipt-code">
                    {receipt.displayCode} · Đã xác thực ngân sách
                  </div>
                  <div className="v4-receipt-title">{receipt.title}</div>
                  <div className="v4-receipt-sub">
                    Bảo chứng 15%: {formatVnd(receipt.stakeVnd)} ·{" "}
                    {receipt.dueNote}
                  </div>
                </div>

                <div className="v4-receipt-right">
                  <span className="v4-receipt-price">
                    {formatVnd(receipt.priceVnd)}
                  </span>
                  <Link
                    href={`/login?vai-tro=nguoi-lam&ma-don=${receipt.codeParam}`}
                    className="v4-btn-solid v4-btn-sm"
                  >
                    <span>Nhận đơn</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default AcademicCategoryTabs;
