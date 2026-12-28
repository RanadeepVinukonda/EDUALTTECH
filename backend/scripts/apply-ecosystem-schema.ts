import "dotenv/config";
import fs from "node:fs";
import pg from "pg";

async function main(): Promise<void> {
  const raw = fs.readFileSync("/tmp/edualttech_migration.sql", "utf8");
  const lines = raw.split("\n");

  const filtered: string[] = [];
  let skipBlock = false;
  for (const line of lines) {
    if (
      line.startsWith('DROP INDEX "PollVote_') ||
      line.startsWith('ALTER TABLE "CoursePoll" DROP COLUMN') ||
      line.startsWith('ALTER TABLE "NotificationDelivery" ALTER COLUMN') ||
      line.startsWith('ALTER TABLE "NotificationPreference" ALTER COLUMN') ||
      line.startsWith('ALTER TABLE "SettlementRecord" ALTER COLUMN') ||
      line.startsWith('ALTER TABLE "User" DROP COLUMN')
    ) {
      if (!line.trim().endsWith(";")) skipBlock = true;
      continue;
    }
    if (skipBlock) {
      if (line.trim().endsWith(";")) skipBlock = false;
      continue;
    }
    filtered.push(
      line
        .replace(/^CREATE INDEX "/, 'CREATE INDEX IF NOT EXISTS "')
        .replace(/^CREATE UNIQUE INDEX "/, 'CREATE UNIQUE INDEX IF NOT EXISTS "'),
    );
  }

  const sql = filtered.join("\n");
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL / DIRECT_URL not set");

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("[schema] Additive Course Ecosystem migration applied successfully.");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[schema] Migration failed:", err);
  process.exit(1);
});
