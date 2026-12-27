import "dotenv/config";
import { config, validateRequiredConfig } from "./config/env.js";
import { createApp, logStartupFailure } from "./app.js";
import { disconnectNodePrisma } from "./lib/prisma.js";
import { logger } from "./utils/logger.js";

async function main() {
  validateRequiredConfig();

  if (config.supabase.serviceRoleKey === config.supabase.anonKey) {
    logger.warn(
      "SUPABASE_SERVICE_ROLE_KEY matches SUPABASE_ANON_KEY - server-side Supabase Storage uploads will fail RLS. Paste the service_role key from Supabase Dashboard → Project Settings → API.",
    );
  }

  const app = createApp({ isWorker: false });
  const server = app.listen(config.port, () => {
    logger.info("backend listening", { port: config.port, env: config.env });
  });

  const shutdown = (signal: string) => {
    logger.info("shutting down", { signal });
    server.close(() => {
      disconnectNodePrisma().finally(() => process.exit(0));
    });
    // Force exit if connections hang beyond grace window.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logStartupFailure(err);
  process.exit(1);
});
