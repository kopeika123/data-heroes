import { readFile } from "node:fs/promises";
import path from "node:path";
import { query } from "../../src/infrastructure/db/database.js";

const seedFile = path.join(
  process.cwd(),
  "src",
  "infrastructure",
  "db",
  "seed",
  "defaults.sql",
);

export async function runSeed() {
  const sql = await readFile(seedFile, "utf-8");
  await query(sql);
  console.log("Seed completed");
}
