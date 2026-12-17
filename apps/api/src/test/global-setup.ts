import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

/**
 * Recreates the test schema from the real migrations before the suite runs.
 * USE_PRISMA_MIGRATE=1 (used in CI) runs `prisma migrate deploy`; otherwise the
 * same migration.sql files are applied directly, which needs no Prisma engines.
 */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://flowdesk:flowdesk_dev_password@localhost:5432/flowdesk_test";
  if (!/_test(\?|$)/.test(url)) throw new Error(`Refusing to reset a non-test database: ${url}`);

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");

  if (process.env.USE_PRISMA_MIGRATE === "1") {
    await client.end();
    execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
    return;
  }

  const dir = join(__dirname, "../../prisma/migrations");
  for (const name of readdirSync(dir).filter((n) => /^\d/.test(n)).sort()) {
    await client.query(readFileSync(join(dir, name, "migration.sql"), "utf8"));
  }
  await client.end();
}
