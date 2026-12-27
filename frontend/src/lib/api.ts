import { getSupabase } from "./supabase";

let cachedToken: string | null | undefined = undefined;
let sessionSubscribed = false;

function ensureSessionWatcher() {
  if (sessionSubscribed || typeof window === "undefined") return;
  sessionSubscribed = true;
  getSupabase().auth.onAuthStateChange((_event, session) => {
    cachedToken = session?.access_token ?? null;
  });
}

// Browser-side base for the backend API. NEXT_PUBLIC_API_BASE is inlined at
// build time; when it's missing we fall back to the deployed backend in
// production so the site works even if the env var is misconfigured, and to
// the dev-only /backend proxy in development.
const BASE =
  process.env.NEXT_PUBLIC_API_BASE ??
  (process.env.NODE_ENV === "production" ? "https://edualttech.onrender.com/api" : "/backend");

/** Fired when the backend rejects a request as unauthenticated. Consumed once by the session watcher. */
export const SESSION_EXPIRED_EVENT = "edu:session-expired";

function signalSessionExpired(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

/** Fired when the notification read-state changes, so shell badges refresh without a full reload. */
export const NOTIFICATIONS_CHANGED_EVENT = "edu:notifications-changed";

export function signalNotificationsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export interface ApiErrorShape {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  requestId?: string;

  constructor(status: number, error: ApiErrorShape) {
    super(error.message || "Request failed");
    this.name = "ApiError";
    this.status = status;
    this.code = error.code;
    this.details = error.details;
    this.requestId = error.requestId;
  }
}

type Envelope<T> = { success: true; data: T } | { success: false; error: ApiErrorShape };

export interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
}

function withQuery(path: string, query?: ApiOptions["query"]): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let sentAuthToken = false;
  if (opts.auth !== false) {
    ensureSessionWatcher();
    let token = cachedToken;
    if (token === undefined) {
      const { data } = await getSupabase().auth.getSession();
      token = data.session?.access_token ?? null;
      cachedToken = token;
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
      sentAuthToken = true;
    }
  }

  const method = (opts.method ?? "GET").toUpperCase();
  let res: Response;
  try {
    res = await fetch(`${BASE}${withQuery(path, opts.query)}`, {
      ...opts,
      cache: opts.cache ?? (method === "GET" ? "no-store" : undefined),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch (err) {
    // Transport failure / offline / aborted - not an authoritative backend response.
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, { code: "NETWORK", message: "Could not reach the server." });
  }

  const payload = (await res.json().catch(() => null)) as Envelope<T> | null;

  if (!payload) {
    throw new ApiError(res.status, { code: "INVALID_RESPONSE", message: `Unexpected response (${res.status})` });
  }
  if (!payload.success) {
    // Only signal session expiry if the request was authenticated, a token was sent,
    // and the backend explicitly rejected it with 401 Unauthorized.
    // Also skip on auth routes (/login, /signup, etc.) to prevent redirect loops.
    if (
      opts.auth !== false &&
      sentAuthToken &&
      (res.status === 401 || payload.error.code === "UNAUTHORIZED")
    ) {
      const isAuthPage =
        typeof window !== "undefined" &&
        (window.location.pathname.startsWith("/login") ||
          window.location.pathname.startsWith("/signup") ||
          window.location.pathname.startsWith("/verify-email") ||
          window.location.pathname.startsWith("/reset-password"));
      if (!isAuthPage) {
        signalSessionExpired();
      }
    }
    throw new ApiError(res.status, payload.error);
  }
  return payload.data;
}

export const apiGet = <T = unknown>(path: string, query?: ApiOptions["query"]) => api<T>(path, { method: "GET", query });
export const apiPost = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "POST", body });
export const apiPut = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "PUT", body });
export const apiPatch = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "PATCH", body });
export const apiDelete = <T = unknown>(path: string, opts: ApiOptions = {}) => api<T>(path, { ...opts, method: "DELETE" });
