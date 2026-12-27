export type AnalyticsEventName =
  | "sign_up"
  | "login"
  | "course_view"
  | "mentor_view"
  | "application_start"
  | "application_submit"
  | "begin_checkout"
  | "purchase"
  | "poll_vote";

export const ANALYTICS_CONSENT_KEY = "edualttech_analytics_consent";

const PII_KEYS = new Set([
  "email",
  "phone",
  "mobile",
  "name",
  "firstName",
  "lastName",
  "token",
  "password",
  "address",
]);

export function sanitizeAnalyticsParams(
  params?: Record<string, string | number | boolean | undefined>,
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!params) return clean;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || PII_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

export function getStoredAnalyticsConsent(): "granted" | "denied" | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return val === "granted" || val === "denied" ? val : null;
  } catch {
    return null;
  }
}

export function setStoredAnalyticsConsent(granted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, granted ? "granted" : "denied");
    window.dispatchEvent(new CustomEvent("edu:analytics-consent", { detail: { granted } }));
  } catch {
    // Storage unavailable
  }
}

type GtagFn = (command: string, ...args: unknown[]) => void;

function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { gtag?: GtagFn };
  return typeof w.gtag === "function" ? w.gtag : null;
}

export function trackPageView(path: string, title?: string): void {
  if (getStoredAnalyticsConsent() !== "granted") return;
  const gtag = getGtag();
  if (!gtag) return;
  gtag("event", "page_view", {
    page_path: path,
    ...(title ? { page_title: title } : {}),
  });
}

const BACKEND_TRACKED_EVENTS = new Set<AnalyticsEventName>([
  "course_view",
  "mentor_view",
  "application_start",
  "begin_checkout",
  "poll_vote",
]);

export function trackEvent(
  eventName: AnalyticsEventName,
  params?: Record<string, string | number | boolean | undefined>,
): void {
  const safe = sanitizeAnalyticsParams(params);
  if (getStoredAnalyticsConsent() === "granted") {
    const gtag = getGtag();
    if (gtag) gtag("event", eventName, safe);
  }

  if (typeof window !== "undefined" && BACKEND_TRACKED_EVENTS.has(eventName)) {
    const base =
      process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ??
      (process.env.NODE_ENV === "production" ? "https://edualttech.onrender.com/api" : "/backend");
    const payload = JSON.stringify({
      eventName,
      ...(typeof safe.course_id === "string" ? { courseId: safe.course_id } : {}),
      ...(typeof safe.mentor_id === "string" ? { mentorId: safe.mentor_id } : {}),
      meta: safe,
    });
    try {
      fetch(`${base}/analytics/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Ignore network telemetry errors
    }
  }
}
