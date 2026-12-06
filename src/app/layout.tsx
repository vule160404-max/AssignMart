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

const SITE_BASE_URL = (
  process.env.APP_BASE_URL?.trim() || "https://assignmart.forum"
).replace(/\/+$/, "");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#06162D",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_BASE_URL),
  title: {
    default: `${BRAND_CONFIG.name}: ${BRAND_CONFIG.tagline} (Chỉ từ 200k)`,
    template: `%s | ${BRAND_CONFIG.name}`,
  },
  description: BRAND_CONFIG.heroSubtitle,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/brand-logo.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
    ],
  },
  openGraph: {
    title: `${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`,
    description: BRAND_CONFIG.heroSubtitle,
    url: SITE_BASE_URL,
    siteName: BRAND_CONFIG.name,
    locale: "vi_VN",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: `${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_CONFIG.name} — ${BRAND_CONFIG.tagline}`,
    description: BRAND_CONFIG.heroSubtitle,
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "bmxMO6ufiwPskI5nsHBSc7oN4j3YR7-FppFySCattOk",
  },
};

const STRUCTURED_DATA_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_BASE_URL}/#organization`,
      name: BRAND_CONFIG.name,
      url: SITE_BASE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_BASE_URL}/brand-logo.png`,
        width: 512,
        height: 512,
      },
      image: `${SITE_BASE_URL}/og-image.png`,
      description: BRAND_CONFIG.heroSubtitle,
      email: BRAND_CONFIG.contactEmail,
      telephone: BRAND_CONFIG.contactPhonesE164[0],
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: BRAND_CONFIG.contactPhonesE164[0],
          contactType: "customer service",
          areaServed: "VN",
          availableLanguage: ["Vietnamese", "English"],
        },
        {
          "@type": "ContactPoint",
          telephone: BRAND_CONFIG.contactPhonesE164[1],
          contactType: "customer service",
          areaServed: "VN",
          availableLanguage: ["Vietnamese", "English"],
        },
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_BASE_URL}/#website`,
      url: SITE_BASE_URL,
      name: BRAND_CONFIG.name,
      description: BRAND_CONFIG.tagline,
      inLanguage: "vi-VN",
      publisher: {
        "@id": `${SITE_BASE_URL}/#organization`,
      },
    },
  ],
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(STRUCTURED_DATA_JSON_LD).replace(/</g, "\\u003c"),
          }}
        />
        <LanguageProvider>
          {children}
          <CornerLanguageSwitcher />
        </LanguageProvider>
      </body>
    </html>
  );
}
