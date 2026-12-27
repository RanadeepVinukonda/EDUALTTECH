import type { Request } from "express";
import rateLimit, { ipKeyGenerator, type ClientRateLimitInfo, type Store } from "express-rate-limit";

/**
 * Timerless in-memory rate limit store safe for Cloudflare Workers global scope
 * (avoids MemoryStore's top-level `setInterval`), while preserving identical
 * per-window enforcement for local dev and Node servers.
 */
class TimerlessWindowStore implements Store {
  private windowMs = 60_000;
  private hits = new Map<string, { totalHits: number; resetTime: number }>();

  init(options: { windowMs: number }): void {
    this.windowMs = options.windowMs;
  }

  private pruneIfNeeded(now: number): void {
    if (this.hits.size < 2000) return;
    for (const [k, v] of this.hits) {
      if (v.resetTime <= now) this.hits.delete(k);
    }
  }

  increment(key: string): ClientRateLimitInfo {
    const now = Date.now();
    this.pruneIfNeeded(now);

    const existing = this.hits.get(key);
    if (!existing || existing.resetTime <= now) {
      const resetTime = now + this.windowMs;
      this.hits.set(key, { totalHits: 1, resetTime });
      return { totalHits: 1, resetTime: new Date(resetTime) };
    }

    existing.totalHits += 1;
    return { totalHits: existing.totalHits, resetTime: new Date(existing.resetTime) };
  }

  decrement(key: string): void {
    const entry = this.hits.get(key);
    if (!entry) return;
    entry.totalHits = Math.max(0, entry.totalHits - 1);
  }

  resetKey(key: string): void {
    this.hits.delete(key);
  }
}

/**
 * Resolves a guaranteed non-empty client IP key for both Cloudflare Workers
 * (`cloudflare:node` leaves `req.socket.remoteAddress` undefined when proxy
 * headers are absent) and standard Node HTTP servers.
 */
export function resolveRateLimitKey(req: Request): string {
  const cfIp = req.headers["cf-connecting-ip"];
  const rawCf = Array.isArray(cfIp) ? cfIp[0] : cfIp;
  if (rawCf && rawCf.trim()) return ipKeyGenerator(rawCf.trim());

  const xff = req.headers["x-forwarded-for"];
  const rawXff = Array.isArray(xff) ? xff[0] : xff;
  const firstXff = rawXff?.split(",")[0]?.trim();
  if (firstXff) return ipKeyGenerator(firstXff);

  const nodeIp = (req.ip || req.socket?.remoteAddress || "").trim();
  if (nodeIp) return ipKeyGenerator(nodeIp);

  return "127.0.0.1";
}

function makeLimiter(opts: {
  limit: number;
  messageText: string;
  skip?: (req: Request) => boolean;
}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: opts.limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    store: new TimerlessWindowStore(),
    keyGenerator: (req) => resolveRateLimitKey(req),
    validate: { keyGeneratorIpFallback: false, ip: false },
    message: { success: false, error: { code: "RATE_LIMITED", message: opts.messageText } },
    ...(opts.skip ? { skip: opts.skip } : {}),
  });
}

/** General API limiter - generous; sensitive endpoints get their own buckets. */
export const apiLimiter = makeLimiter({
  limit: 600,
  messageText: "Too many requests, please slow down.",
  skip: (req) => req.originalUrl.startsWith("/api/payments/webhook"),
});

/** Auth endpoints - 30/15m limiter separate from code issuance and password resets. */
export const authLimiter = makeLimiter({
  limit: 30,
  messageText: "Too many attempts. Please wait and try again.",
});

/** Password-reset issuance - own bucket so reset spam can't exhaust login. */
export const passwordResetLimiter = makeLimiter({
  limit: 5,
  messageText: "Too many reset requests. Please wait a few minutes.",
});

/** Tight bucket for code issuance - throttles resend spam per IP. */
export const codeLimiter = makeLimiter({
  limit: 8,
  messageText: "Too many code requests. Please wait a few minutes.",
});

/** Course-poll suggestions create rows, so they get their own bucket. */
export const pollSuggestLimiter = makeLimiter({
  limit: 6,
  messageText: "Too many course suggestions. Please try again later.",
});
