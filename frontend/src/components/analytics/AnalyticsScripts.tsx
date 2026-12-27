"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import {
  getStoredAnalyticsConsent,
  setStoredAnalyticsConsent,
  trackPageView,
} from "@/lib/analytics";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";
const CF_TOKEN = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN?.trim() || "";

function GaRouteTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams?.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    trackPageView(url, typeof document !== "undefined" ? document.title : undefined);
  }, [pathname, searchParams]);

  return null;
}

export default function AnalyticsScripts() {
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setConsent(getStoredAnalyticsConsent());

    function onConsent(e: Event) {
      const detail = (e as CustomEvent<{ granted: boolean }>).detail;
      setConsent(detail?.granted ? "granted" : "denied");
    }
    window.addEventListener("edu:analytics-consent", onConsent);
    return () => window.removeEventListener("edu:analytics-consent", onConsent);
  }, []);

  const gaEnabled = Boolean(GA_ID) && consent === "granted";
  const showConsentBanner = mounted && Boolean(GA_ID) && consent === null;

  return (
    <>
      {gaEnabled && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="edualttech-ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${GA_ID.replace(/[^a-zA-Z0-9_-]/g, "")}', { send_page_view: false, anonymize_ip: true });`}
          </Script>
          <Suspense fallback={null}>
            <GaRouteTracker />
          </Suspense>
        </>
      )}

      {Boolean(CF_TOKEN) && (
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: CF_TOKEN })}
          strategy="afterInteractive"
        />
      )}

      {showConsentBanner && (
        <aside
          aria-label="Analytics consent"
          className="fixed bottom-4 left-4 z-40 max-w-sm rounded-xl border border-rule bg-paper p-4 shadow-elev2"
        >
          <p className="text-xs leading-relaxed text-ink-2">
            We use privacy-friendly analytics to improve course discovery. Essential login storage stays active either way.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStoredAnalyticsConsent(true);
                setConsent("granted");
              }}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-brand-700"
            >
              Accept analytics
            </button>
            <button
              type="button"
              onClick={() => {
                setStoredAnalyticsConsent(false);
                setConsent("denied");
              }}
              className="rounded-lg border border-rule px-3 py-1.5 text-xs font-medium text-ink-2 hover:bg-paper-2"
            >
              Essential only
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
