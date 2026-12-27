import { getSupabase } from "./supabase";

let cachedToken: string | null | undefined = undefined;
let sessionSubscribed = false;

interface CachedGetEntry {
  data: unknown;
  storedAt: number;
}

const MAX_CACHE_ENTRIES = 250;
const DEFAULT_CACHE_TTL_MS = 120_000;
const GET_CACHE = new Map<string, CachedGetEntry>();
const IN_FLIGHT = new Map<string, Promise<unknown>>();

function ensureSessionWatcher() {
  if (sessionSubscribed || typeof window === "undefined") return;
  sessionSubscribed = true;
  getSupabase().auth.onAuthStateChange((event, session) => {
    const nextToken = session?.access_token ?? null;
    if (event === "SIGNED_OUT" || (cachedToken && !nextToken)) {
      clearApiCache();
    }
    cachedToken = nextToken;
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

function scopeOf(auth?: boolean): "pub" | "auth" {
  return auth === false ? "pub" : "auth";
}

function buildCacheKey(path: string, query?: ApiOptions["query"], auth?: boolean): string {
  return `${scopeOf(auth)}:${withQuery(path, query)}`;
}

function writeCacheEntry(key: string, data: unknown): void {
  if (GET_CACHE.size >= MAX_CACHE_ENTRIES) {
    const firstKey = GET_CACHE.keys().next().value;
    if (firstKey !== undefined) GET_CACHE.delete(firstKey);
  }
  GET_CACHE.set(key, { data, storedAt: Date.now() });
}

export function clearApiCache(): void {
  GET_CACHE.clear();
  IN_FLIGHT.clear();
}

export function peekApiCache<T = unknown>(
  path: string,
  query?: ApiOptions["query"],
  opts: { auth?: boolean; maxAgeMs?: number } = {},
): T | undefined {
  const maxAgeMs = opts.maxAgeMs ?? DEFAULT_CACHE_TTL_MS;
  const entry = GET_CACHE.get(buildCacheKey(path, query, opts.auth));
  if (!entry) return undefined;
  if (Date.now() - entry.storedAt > maxAgeMs) return undefined;
  return entry.data as T;
}

export function setApiCache<T = unknown>(
  path: string,
  data: T,
  query?: ApiOptions["query"],
  auth?: boolean,
): void {
  writeCacheEntry(buildCacheKey(path, query, auth), data);
}

export function updateApiCache<T = unknown>(
  matcher: string | ((fullPath: string) => boolean),
  updater: (prev: T) => T,
): void {
  const match =
    typeof matcher === "string"
      ? (p: string) => p === matcher || p.startsWith(`${matcher}?`)
      : matcher;
  for (const [key, entry] of GET_CACHE.entries()) {
    const colon = key.indexOf(":");
    const fullPath = colon >= 0 ? key.slice(colon + 1) : key;
    if (match(fullPath)) {
      GET_CACHE.set(key, { data: updater(entry.data as T), storedAt: Date.now() });
    }
  }
}

export function invalidateApiCache(prefixes?: string[]): void {
  if (!prefixes || prefixes.length === 0) {
    GET_CACHE.clear();
    return;
  }
  for (const key of [...GET_CACHE.keys()]) {
    const colon = key.indexOf(":");
    const fullPath = colon >= 0 ? key.slice(colon + 1) : key;
    if (prefixes.some((prefix) => fullPath.startsWith(prefix))) {
      GET_CACHE.delete(key);
    }
  }
}

function invalidationPrefixesForMutation(path: string): string[] {
  if (path.startsWith("/courses")) return ["/courses", "/dashboard", "/admin", "/wishlist"];
  if (path.startsWith("/cms")) return ["/cms", "/courses"];
  if (path.startsWith("/resources")) return ["/resources", "/courses", "/dashboard"];
  if (path.startsWith("/wishlist")) return ["/wishlist", "/courses"];
  if (path.startsWith("/polls")) return ["/polls", "/admin"];
  if (path.startsWith("/applications")) return ["/applications", "/admin", "/dashboard", "/courses"];
  if (path.startsWith("/payments")) return ["/payments", "/courses", "/dashboard", "/admin"];
  if (path.startsWith("/notifications")) return ["/notifications", "/dashboard"];
  if (path.startsWith("/chat")) return ["/chat", "/dashboard"];
  if (path.startsWith("/auth")) return ["/auth", "/dashboard"];
  if (path.startsWith("/admin")) return ["/admin", "/courses", "/applications", "/cms"];
  if (path.includes("/meetings") || path.includes("/announcements")) {
    return ["/meetings", "/courses", "/dashboard"];
  }
  return ["/"];
}

async function executeRequest<T>(path: string, opts: ApiOptions): Promise<T> {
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
  const fullPath = withQuery(path, opts.query);
  let res: Response;
  try {
    res = await fetch(`${BASE}${fullPath}`, {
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

  if (method === "GET") {
    writeCacheEntry(buildCacheKey(path, opts.query, opts.auth), payload.data);
  } else {
    invalidateApiCache(invalidationPrefixesForMutation(path));
  }

  return payload.data;
}

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const method = (opts.method ?? "GET").toUpperCase();
  if (method !== "GET" || opts.signal) {
    return executeRequest<T>(path, opts);
  }
  const key = buildCacheKey(path, opts.query, opts.auth);
  const active = IN_FLIGHT.get(key) as Promise<T> | undefined;
  if (active) return active;

  const promise = executeRequest<T>(path, opts).finally(() => {
    IN_FLIGHT.delete(key);
  });
  IN_FLIGHT.set(key, promise);
  return promise;
}

export const apiGet = <T = unknown>(path: string, query?: ApiOptions["query"]) => api<T>(path, { method: "GET", query });
export const apiPost = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "POST", body });
export const apiPut = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "PUT", body });
export const apiPatch = <T = unknown>(path: string, body?: unknown, opts: ApiOptions = {}) =>
  api<T>(path, { ...opts, method: "PATCH", body });
export const apiDelete = <T = unknown>(path: string, opts: ApiOptions = {}) => api<T>(path, { ...opts, method: "DELETE" });
