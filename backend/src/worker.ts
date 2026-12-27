import { httpServerHandler } from "cloudflare:node";
import { env as workerBindings } from "cloudflare:workers";
import { PrismaClient as WorkerPrismaClient } from "@prisma/client/wasm";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import * as Sentry from "@sentry/cloudflare";
import { createApp } from "./app.js";
import { registerWorkerPrismaFactory } from "./lib/prisma.js";
import { registerSentryReporter, scrubSentryEvent } from "./lib/sentry.js";
import { runWithRuntimeContext, type QueueBinding, type RuntimeContextStore } from "./config/runtime.js";
import {
  processNotificationQueueBatch,
  runScheduledNotificationJobs,
} from "./services/notifications.service.js";
import { logger } from "./utils/logger.js";

function extractEnvStrings(bindings: Record<string, unknown>): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(bindings)) {
    if (typeof v === "string") result[k] = v;
  }
  const hyperdrive = bindings.HYPERDRIVE as { connectionString?: string } | undefined;
  if (hyperdrive?.connectionString) {
    result.HYPERDRIVE_DATABASE_URL = hyperdrive.connectionString;
    if (!result.DATABASE_URL) {
      result.DATABASE_URL = hyperdrive.connectionString;
    }
  }
  return result;
}

// Register Hyperdrive + Prisma WASM pg driver adapter factory once on isolate boot
registerWorkerPrismaFactory((connectionString: string) => {
  const pool = new Pool({
    connectionString,
    max: 5,
  });
  const adapter = new PrismaPg(pool);
  const client = new WorkerPrismaClient({ adapter }) as unknown as import("@prisma/client").PrismaClient;

  return {
    client,
    close: async () => {
      await pool.end().catch(() => undefined);
    },
  };
});

function buildRuntimeStore(
  env: Record<string, unknown>,
  ctx?: { waitUntil(promise: Promise<unknown>): void },
): RuntimeContextStore {
  const activeBindings = (env && Object.keys(env).length > 0 ? env : workerBindings) ?? {};
  const hyperdrive = activeBindings.HYPERDRIVE as { connectionString?: string } | undefined;
  const notificationQueue = activeBindings.NOTIFICATION_QUEUE as QueueBinding | undefined;
  const envStrings = extractEnvStrings(activeBindings);
  const dbConnectionString =
    hyperdrive?.connectionString || envStrings.HYPERDRIVE_DATABASE_URL || envStrings.DATABASE_URL;

  return {
    env: envStrings,
    isWorker: true,
    hyperdriveConnectionString: dbConnectionString,
    notificationQueue,
    executionCtx: ctx,
  };
}

const app = createApp({ isWorker: true });
const WORKER_HTTP_PORT = 8787;
app.listen(WORKER_HTTP_PORT);
const nodeHandler = httpServerHandler({ port: WORKER_HTTP_PORT });

registerSentryReporter((err, context) => {
  Sentry.withScope((scope) => {
    if (context) scope.setExtras(context);
    Sentry.captureException(err);
  });
});

const workerHandler = {
  async fetch(
    request: Request,
    env: Record<string, unknown>,
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<Response> {
    const activeBindings = (env && Object.keys(env).length > 0 ? env : workerBindings) ?? {};
    const store = buildRuntimeStore(activeBindings, ctx);

    try {
      return await runWithRuntimeContext(store, () => nodeHandler.fetch(request, activeBindings, ctx));
    } finally {
      if (store.close) {
        ctx.waitUntil(store.close());
      }
    }
  },

  async queue(
    batch: { messages: Array<{ body: unknown; ack(): void; retry(): void }> },
    env: Record<string, unknown>,
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<void> {
    const activeBindings = (env && Object.keys(env).length > 0 ? env : workerBindings) ?? {};
    const store = buildRuntimeStore(activeBindings, ctx);
    try {
      await runWithRuntimeContext(store, () => processNotificationQueueBatch(batch.messages));
    } catch (err) {
      logger.error("worker queue consumer failed", { err: String(err) });
      Sentry.captureException(err);
      throw err;
    } finally {
      if (store.close) {
        ctx.waitUntil(store.close());
      }
    }
  },

  async scheduled(
    _controller: { cron: string; scheduledTime: number },
    env: Record<string, unknown>,
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<void> {
    const activeBindings = (env && Object.keys(env).length > 0 ? env : workerBindings) ?? {};
    const store = buildRuntimeStore(activeBindings, ctx);
    try {
      await runWithRuntimeContext(store, () => runScheduledNotificationJobs());
    } catch (err) {
      logger.error("worker cron scheduled job failed", { err: String(err) });
      Sentry.captureException(err);
      throw err;
    } finally {
      if (store.close) {
        ctx.waitUntil(store.close());
      }
    }
  },
};

export default Sentry.withSentry(
  (env: Record<string, unknown>) => {
    const dsn = typeof env.SENTRY_DSN === "string" ? env.SENTRY_DSN.trim() : "";
    if (!dsn) return undefined;
    const rateRaw = typeof env.SENTRY_TRACES_SAMPLE_RATE === "string" ? Number(env.SENTRY_TRACES_SAMPLE_RATE) : 0.05;
    return {
      dsn,
      environment: typeof env.NODE_ENV === "string" ? env.NODE_ENV : "production",
      release: typeof env.SENTRY_RELEASE === "string" ? env.SENTRY_RELEASE : undefined,
      tracesSampleRate: Number.isFinite(rateRaw) ? rateRaw : 0.05,
      beforeSend(event) {
        return scrubSentryEvent(event as Parameters<typeof scrubSentryEvent>[0]) as typeof event;
      },
    };
  },
  workerHandler,
);
