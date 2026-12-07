"use client";

import Link from "next/link";
import "@/styles/v4-home.css";
import { PortalPage } from "./PortalHero";
import {
  PlagiarismCheckerSection,
  type QuotaApiResponse,
} from "@/components/v4-home/PlagiarismCheckerSection";

export function PortalTurnitinClient({
  memberBadgeLabel,
  publicCode,
  initialQuota,
}: {
  memberBadgeLabel: string;
  publicCode: string;
  initialQuota: QuotaApiResponse;
}) {
  const cleanCode = publicCode.replace(/^#+/, "");
  const quotaEyebrow = initialQuota.isUnlimitedAdmin
    ? "Quản trị · Không giới hạn lượt xuất PDF"
    : initialQuota.remainingFreeFullChecks > 0
      ? `Còn ${initialQuota.remainingFreeFullChecks}/${initialQuota.freeChecksLimit} lượt quét toàn bài & xuất PDF miễn phí`
      : "Đã dùng 1/1 lượt PDF miễn phí · Vẫn check dán chữ thoải mái";

  return (
    <PortalPage
      hero={{
        crumbs: [{ label: "Check Turnitin" }],
        eyebrow: `${memberBadgeLabel} · #${cleanCode} · ${quotaEyebrow}`,
        title: "Check Turnitin & AI,",
        accent: "tải tệp toàn bài & xuất báo cáo PDF.",
        description:
          "Tải tệp .docx, .pdf, .txt hoặc .md quét đạo văn nguồn mở và xuất báo cáo PDF trực tiếp trên trình duyệt (tệp tiếng Anh xuất đủ 2 PDF Đạo văn + AI; tệp tiếng Việt xuất PDF Đạo văn, không chạy AI cho tệp tải lên). Tab Dán văn bản hỗ trợ kiểm tra AI cả tiếng Việt và tiếng Anh.",
        actions: (
          <Link href="/client/orders/new" className="v4-btn-outline v4-btn-sm">
            <span>Đăng bài nhờ cố vấn sửa →</span>
          </Link>
        ),
      }}
    >
      <div className="v4-home-root">
        <PlagiarismCheckerSection
          surface="portal"
          initialQuota={initialQuota}
        />
      </div>
    </PortalPage>
  );
}

export default PortalTurnitinClient;
