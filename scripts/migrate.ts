import "dotenv/config";
import { pool } from "../src/infrastructure/db/database.js";
import { runMigrations } from "./lib/migrations.js";

async function main() {
  await runMigrations();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
