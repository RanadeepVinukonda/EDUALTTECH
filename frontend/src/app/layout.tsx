import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { siteUrl } from "@/lib/site";
import {
  CORE_KEYWORDS,
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_NAME,
  SOCIAL_PROFILES,
  mergeKeywords,
  safeJsonLd,
} from "@/lib/seo";
import Chrome from "@/components/layout/Chrome";
import AuthProvider from "@/components/app/AuthProvider";
import Toaster from "@/components/ui/Toaster";
import AnalyticsScripts from "@/components/analytics/AnalyticsScripts";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#f7f8f6",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

const sora = localFont({
  src: "./fonts/sora-latin.woff2",
  variable: "--font-sora",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});
const jetbrains = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-jetbrains",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});

export async function generateMetadata(): Promise<Metadata> {
  // metadataBase drives absolute canonical/OG URLs. Prefer the configured
  // APP_BASE_URL; otherwise derive from the request so deployed sites never
  // emit localhost links by accident.
  const metadataBase = new URL(await siteUrl());

  // Search-engine ownership verification. Set these env vars after creating the
  // property in Google Search Console / Bing Webmaster Tools. Unset ⇒ no tag.
  const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
  const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
  const verification: Metadata["verification"] = {};
  if (googleVerification) verification.google = googleVerification;
  if (bingVerification) verification.other = { "msvalidate.01": bingVerification };

  return {
    metadataBase,
    title: { default: "EduAltTech — Best AI Classes in Kakinada & Online | Practical Skill Courses", template: "%s · EduAltTech" },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    keywords: mergeKeywords(CORE_KEYWORDS, [
      "EduTech",
      "Edu Tech",
      "edtech India",
      "learn AI",
      "entrepreneurship courses",
      "tech mentorship",
      "structured roadmaps",
      "career skills",
      "free learning resources",
    ]),
    authors: [{ name: "Setsuzoku" }],
    creator: "Setsuzoku",
    publisher: "Setsuzoku",
    category: "education",
    alternates: { canonical: "/" },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    ...(Object.keys(verification).length ? { verification } : {}),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      url: "/",
      title: "EduAltTech — Best AI Classes in Kakinada & Online | Practical Skill Courses",
      description: SITE_DESCRIPTION,
      images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: "EduAltTech — Practical AI, Tech & Creative Arts Courses" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "EduAltTech — Best AI Classes in Kakinada & Online | Practical Skill Courses",
      description: SITE_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const base = await siteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["EducationalOrganization", "LocalBusiness"],
        "@id": `${base}/#organization`,
        name: SITE_NAME,
        alternateName: ["Edu Alt Tech", "EduTech", "Edu Tech", "EduAltTech Kakinada"],
        url: base,
        logo: `${base}/media/brand/logo.png`,
        image: `${base}${DEFAULT_OG_IMAGE}`,
        description: SITE_DESCRIPTION,
        email: "info@edualttech.com",
        foundingDate: "2024",
        sameAs: [...SOCIAL_PROFILES],
        parentOrganization: {
          "@type": "Organization",
          name: "Setsuzoku",
          url: "https://setsuzoku.in",
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Kakinada",
          addressRegion: "Andhra Pradesh",
          addressCountry: "IN",
        },
        areaServed: [
          { "@type": "City", name: "Kakinada" },
          { "@type": "State", name: "Andhra Pradesh" },
          { "@type": "Country", name: "India" },
          { "@type": "AdministrativeArea", name: "Online Worldwide" },
        ],
        knowsAbout: [
          "Artificial Intelligence",
          "AI Classes in Kakinada",
          "Full-Stack Software Engineering",
          "Edu Startups",
          "EdTech Mentorship",
          "Practical Tech and Creative Skills",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: base,
        name: SITE_NAME,
        inLanguage: "en-IN",
        publisher: { "@id": `${base}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${base}/courses?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning className={`${sora.variable} ${inter.variable} ${jetbrains.variable}`}>
      <head>
        <link rel="preconnect" href="https://api.edualttech.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://edualttech.onrender.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://images.pexels.com" />
        <link rel="dns-prefetch" href="https://api.edualttech.com" />
        <link rel="dns-prefetch" href="https://edualttech.onrender.com" />
        <link rel="dns-prefetch" href="https://images.pexels.com" />
      </head>
      <body suppressHydrationWarning className="flex min-h-dvh flex-col font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
        <AuthProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-ink-900 focus:shadow-elev2"
          >
            Skip to content
          </a>
          <Chrome>{children}</Chrome>
          <Toaster />
          <AnalyticsScripts />
        </AuthProvider>
      </body>
    </html>
  );
}
