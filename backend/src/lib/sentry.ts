import { config } from "../config/env.js";

const SENSITIVE_KEYS = /passw|token|secret|authorization|cookie|signature|resume|api_?key|email/i;

export function scrubRecord(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]");
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => scrubRecord(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.test(k)) {
        out[k] = "[redacted]";
      } else {
        out[k] = scrubRecord(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function scrubSentryEvent<T extends {
  request?: { headers?: Record<string, unknown>; cookies?: unknown; data?: unknown };
  user?: Record<string, unknown>;
  extra?: Record<string, unknown>;
}>(event: T): T {
  if (event.request) {
    if (event.request.headers) {
      event.request.headers = scrubRecord(event.request.headers) as Record<string, unknown>;
    }
    if ("cookies" in event.request) {
      event.request.cookies = undefined;
    }
    if ("data" in event.request) {
      event.request.data = scrubRecord(event.request.data);
    }
  }
  if (event.user) {
    event.user = {
      ...(event.user.id ? { id: String(event.user.id) } : {}),
    };
  }
  if (event.extra) {
    event.extra = scrubRecord(event.extra) as Record<string, unknown>;
  }
  return event;
}

type ErrorReporter = (err: unknown, context?: Record<string, unknown>) => void;
let reporter: ErrorReporter | null = null;

export function registerSentryReporter(fn: ErrorReporter | null): void {
  reporter = fn;
}

export function captureBackendException(err: unknown, context?: Record<string, unknown>): void {
  if (!config.sentry.dsn || !reporter) return;
  reporter(err, context ? (scrubRecord(context) as Record<string, unknown>) : undefined);
}
