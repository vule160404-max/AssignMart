"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
  const priceLabel = initialQuota.isUnlimitedAdmin
    ? "Admin · Miễn phí nội bộ"
    : `${(initialQuota.fullCheckPriceVnd ?? 25_000).toLocaleString("vi-VN")}đ / lần xuất báo cáo PDF`;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#FFFFFF] py-6 sm:py-8">
      <div className="mx-auto w-full max-w-[1220px] px-4 sm:px-6">
        {/* Tight Utilitarian Tool Header — Zero Hero Bloat */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
              Check Turnitin &amp; Văn phong AI
            </h1>
            <p className="mt-1 text-xs text-[#6B7280] sm:text-[13.5px]">
              {memberBadgeLabel} #{cleanCode} · {priceLabel} · Dán nhanh ≤ 250 từ miễn phí
            </p>
          </div>

          <Link
            href="/client/orders/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#F9FAFB]"
          >
            <span>Đăng bài nhờ cố vấn sửa</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#6B7280]" />
          </Link>
        </div>

        <PlagiarismCheckerSection surface="portal" initialQuota={initialQuota} />
      </div>
    </div>
  );
}

export default PortalTurnitinClient;
