import { getRuntimeEnv } from "./runtime.js";

function required(name: string): string {
  const value = getRuntimeEnv(name);
  if (!value || value.trim() === "") throw new Error(`Missing required env var: ${name}`);
  return value.trim();
}

function optional(name: string, fallback = ""): string {
  return getRuntimeEnv(name)?.trim() || fallback;
}

function bool(name: string, fallback = false): boolean {
  const v = getRuntimeEnv(name)?.trim().toLowerCase();
  if (v === undefined || v === "") return fallback;
  return v === "true" || v === "1";
}

function num(name: string, fallback: number): number {
  const raw = getRuntimeEnv(name);
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function validateRequiredConfig(): void {
  required("DATABASE_URL");
  required("SUPABASE_URL");
  required("SUPABASE_SERVICE_ROLE_KEY");
  required("SUPABASE_ANON_KEY");
}

export const isProd = typeof process !== "undefined" && (process.env.NODE_ENV ?? "development").trim().toLowerCase() === "production";

export const config = {
  get env() {
    return optional("NODE_ENV", "development").toLowerCase();
  },
  get isProd() {
    return optional("NODE_ENV", "development").toLowerCase() === "production";
  },
  get port() {
    return num("PORT", 5000);
  },
  get appOrigin() {
    return optional("APP_ORIGIN", "http://localhost:3000");
  },
  get appBaseUrl() {
    return optional("APP_BASE_URL", optional("APP_ORIGIN", "http://localhost:3000"));
  },

  db: {
    get url() {
      return optional("HYPERDRIVE_DATABASE_URL") || required("DATABASE_URL");
    },
  },

  razorpay: {
    get keyId() {
      return optional("RAZORPAY_KEY_ID");
    },
    get keySecret() {
      return optional("RAZORPAY_KEY_SECRET");
    },
    get webhookSecret() {
      return optional("RAZORPAY_WEBHOOK_SECRET");
    },
  },

  email: {
    get provider() {
      return optional("EMAIL_PROVIDER", "").toLowerCase();
    },
    get apiKey() {
      return optional("EMAIL_API_KEY");
    },
    get apiEndpoint() {
      return optional("EMAIL_API_ENDPOINT");
    },
    get from() {
      return optional("EMAIL_FROM", "EduAltTech <no-reply@edualttech.com>");
    },
    get replyTo() {
      return optional("EMAIL_REPLY_TO");
    },
  },

  supabase: {
    get url() {
      return required("SUPABASE_URL");
    },
    get serviceRoleKey() {
      return required("SUPABASE_SERVICE_ROLE_KEY");
    },
    get anonKey() {
      return required("SUPABASE_ANON_KEY");
    },
    get publicBucket() {
      return optional("SUPABASE_PUBLIC_BUCKET", "public-assets");
    },
    get privateBucket() {
      return optional("SUPABASE_PRIVATE_BUCKET", "private-assets");
    },
  },

  sentry: {
    get dsn() {
      return optional("SENTRY_DSN");
    },
    get release() {
      return optional("SENTRY_RELEASE");
    },
    get tracesSampleRate() {
      return num("SENTRY_TRACES_SAMPLE_RATE", 0.05);
    },
  },

  limits: {
    get maxUploadBytes() {
      return num("MAX_UPLOAD_BYTES", 5 * 1024 * 1024);
    },
    get quotaPerUserBytes() {
      return num("QUOTA_PER_USER_BYTES", 50 * 1024 * 1024);
    },
  },

  auth: {
    get skipOtp() {
      return bool("AUTH_SKIP_OTP", false);
    },
  },

  get logLevel() {
    return optional("LOG_LEVEL", "info");
  },
} as const;
