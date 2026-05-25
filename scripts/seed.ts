import "dotenv/config";
import { pool } from "../src/infrastructure/db/database.js";
import { runSeed } from "./lib/seed.js";

async function main() {
  await runSeed();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
