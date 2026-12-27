import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

export interface RazorpayOrderCreateParams {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status?: string;
}

export interface RazorpayClient {
  orders: {
    create(params: RazorpayOrderCreateParams): Promise<RazorpayOrderResponse>;
  };
}

function encodeBasicAuth(keyId: string, keySecret: string): string {
  const raw = `${keyId}:${keySecret}`;
  if (typeof btoa === "function") {
    return btoa(raw);
  }
  return Buffer.from(raw, "utf8").toString("base64");
}

/**
 * Fetch-based Razorpay REST client (zero Node-specific HTTP SDK dependency),
 * compatible with both Cloudflare Workers and Node.js.
 */
export function razorpay(): RazorpayClient {
  const { keyId, keySecret } = config.razorpay;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  }

  return {
    orders: {
      async create(params: RazorpayOrderCreateParams): Promise<RazorpayOrderResponse> {
        const res = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            Authorization: `Basic ${encodeBasicAuth(keyId, keySecret)}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(params),
        });

        const payload = (await res.json().catch(() => null)) as
          | (RazorpayOrderResponse & { error?: { description?: string; code?: string } })
          | null;

        if (!res.ok || !payload?.id) {
          const message = payload?.error?.description || `Razorpay order creation failed (${res.status})`;
          throw new ApiError(res.status >= 500 ? 502 : 400, "PAYMENT_PROVIDER_ERROR", message);
        }

        return payload;
      },
    },
  };
}

export function razorpayConfigured(): boolean {
  return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
}

/** HMAC-SHA256 signature check, constant-time. */
export function verifyHmac(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  if (expected.length !== signature.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function verifyCheckoutSignature(opts: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (!config.razorpay.keySecret) return false;
  const expected = createHmac("sha256", config.razorpay.keySecret)
    .update(`${opts.orderId}|${opts.paymentId}`)
    .digest("hex");
  if (expected.length !== opts.signature.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(opts.signature));
}

/**
 * Razorpay sends the unique event id in the `x-razorpay-event-id` HTTP header;
 * the JSON body typically contains `event` + nested `payload` without a top-level `id`.
 */
export function resolveWebhookEventId(opts: {
  headerEventId?: string | string[] | null;
  bodyEventId?: unknown;
  eventName?: unknown;
  entityId?: unknown;
  rawBody: string;
}): string {
  const fromHeader = typeof opts.headerEventId === "string" ? opts.headerEventId.trim() : "";
  if (fromHeader) return fromHeader;

  const fromBody = typeof opts.bodyEventId === "string" ? opts.bodyEventId.trim() : "";
  if (fromBody) return fromBody;

  const eventName = typeof opts.eventName === "string" ? opts.eventName.trim() : "";
  if (!eventName) return "";

  const entity = typeof opts.entityId === "string" && opts.entityId.trim() ? opts.entityId.trim() : null;
  const suffix = entity ?? createHash("sha256").update(opts.rawBody).digest("hex").slice(0, 16);
  return `${eventName}:${suffix}`;
}
