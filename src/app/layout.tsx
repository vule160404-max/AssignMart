import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Newsreader } from "next/font/google";
import { BRAND_CONFIG } from "@/config/brand";
import { LanguageProvider } from "@/components/LanguageProvider";
import { CornerLanguageSwitcher } from "@/components/CornerLanguageSwitcher";
import "./globals.css";
import "@/styles/v4-home.css";
import "@/styles/v4-subpages.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#06162D",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.APP_BASE_URL?.trim() || "https://assignmart.forum"
  ),
  title: {
    default: `${BRAND_CONFIG.name}: ${BRAND_CONFIG.tagline} (Nhận bài từ 200k)`,
    template: `%s | ${BRAND_CONFIG.name}`,
  },
  description:
    "Nền tảng định hướng phương pháp & hướng dẫn chi tiết học thuật khóa cọc hai đầu từ 200k (200.000đ). Người học gửi tiền sàn giữ, kiểm tra kỹ tài liệu hướng dẫn mới trả. Cố vấn đặt cọc 15% cam kết đúng hẹn.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: `${BRAND_CONFIG.name}: ${BRAND_CONFIG.tagline}`,
    description:
      "Nhận bài từ 200k với cơ chế khóa cọc 2 đầu: khách gửi tiền sàn giữ đọc ưng bài mới trả, người nhận đặt cọc 15% cam kết đúng hạn.",
    url: "/",
    siteName: BRAND_CONFIG.name,
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_CONFIG.name}: ${BRAND_CONFIG.tagline}`,
    description:
      "Định hướng phương pháp & hướng dẫn chi tiết học thuật từ 200k với cơ chế khóa cọc 2 đầu: xem bản hướng dẫn đóng dấu mờ đạt yêu cầu mới mở khóa trả tiền, bảo mật ẩn danh #K-xxxx và #M-xxxx.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <LanguageProvider>
          {children}
          <CornerLanguageSwitcher />
        </LanguageProvider>
      </body>
    </html>
  );
}
