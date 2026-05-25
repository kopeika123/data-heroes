import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { query } from "../../src/infrastructure/db/database.js";

const migrationsDir = path.join(
  process.cwd(),
  "src",
  "infrastructure",
  "db",
  "sql",
);

export async function runMigrations() {
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  await query(`
    create table if not exists schema_migrations (
      version text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  for (const file of files) {
    const alreadyApplied = await query<{ version: string }>(
      "select version from schema_migrations where version = $1",
      [file],
    );

    if (alreadyApplied.rowCount) {
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, file), "utf-8");
    await query("begin");

    try {
      // Каждая миграция фиксируется отдельно, чтобы повторный запуск применял
      // только непройденные файлы и не оставлял БД в частично обновленном состоянии.
      await query(sql);
      await query(
        "insert into schema_migrations (version) values ($1)",
        [file],
      );
      await query("commit");
      console.log(`Applied migration ${file}`);
    } catch (error) {
      await query("rollback");
      throw error;
    }
  }
}
