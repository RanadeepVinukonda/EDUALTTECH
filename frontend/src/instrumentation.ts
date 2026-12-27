import * as Sentry from "@sentry/nextjs";

function scrubEvent<T extends { request?: { headers?: Record<string, unknown>; cookies?: unknown }; user?: Record<string, unknown> }>(
  event: T,
): T {
  if (event.request) {
    if (event.request.headers) {
      for (const k of Object.keys(event.request.headers)) {
        if (/auth|cookie|token|secret/i.test(k)) {
          event.request.headers[k] = "[redacted]";
        }
      }
    }
    if ("cookies" in event.request) event.request.cookies = undefined;
  }
  if (event.user) {
    event.user = event.user.id ? { id: String(event.user.id) } : undefined;
  }
  return event;
}

export async function register() {
  const dsn = (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();
  if (!dsn) return;

  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "production",
      tracesSampleRate: 0.05,
      beforeSend(event) {
        return scrubEvent(event as Parameters<typeof scrubEvent>[0]) as typeof event;
      },
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
