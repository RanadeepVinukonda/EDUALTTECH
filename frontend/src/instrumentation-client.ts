import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "production",
    tracesSampleRate: 0.05,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeSend(event) {
      if (event.user) {
        event.user = event.user.id ? { id: String(event.user.id) } : undefined;
      }
      if (event.request?.headers) {
        for (const k of Object.keys(event.request.headers)) {
          if (/auth|cookie|token|secret/i.test(k)) {
            event.request.headers[k] = "[redacted]";
          }
        }
      }
      return event;
    },
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
