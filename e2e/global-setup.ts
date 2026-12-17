import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

/** Fresh schema from the real migrations before every E2E run. Refuses anything not named *_e2e. */
export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL ?? "postgresql://flowdesk:flowdesk_dev_password@localhost:5432/flowdesk_e2e";
  if (!/_e2e(\?|$)/.test(url)) throw new Error(`Refusing to reset a database that is not named *_e2e: ${url}`);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  const dir = join(__dirname, "../apps/api/prisma/migrations");
  for (const name of readdirSync(dir).filter((n) => /^\d/.test(n)).sort()) {
    await client.query(readFileSync(join(dir, name, "migration.sql"), "utf8"));
  }
  await client.end();
}
