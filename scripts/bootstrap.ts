import "dotenv/config";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { pool } from "../src/infrastructure/db/database.js";
import { runMigrations } from "./lib/migrations.js";
import { runSeed } from "./lib/seed.js";

const execFileAsync = promisify(execFile);
const maxAttempts = Number(process.env.DB_BOOTSTRAP_MAX_ATTEMPTS ?? 10);
const retryDelayMs = Number(process.env.DB_BOOTSTRAP_RETRY_DELAY_MS ?? 2000);
const autoStartDocker = process.env.DB_AUTO_START_DOCKER !== "false";

async function main() {
  // Bootstrap выполняется перед стартом сервиса и должен привести БД
  // в рабочее состояние без ручного запуска миграций/сида.
  await waitForDatabase();
  await runMigrations();
  await runSeed();
  console.log("Bootstrap completed");
}

main()
  .catch((error) => {
    if (isConnectionError(error)) {
      console.error("PostgreSQL is not available. Start the database first, for example with `docker compose up -d`.");
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

function isConnectionError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND")
  );
}

async function waitForDatabase() {
  let dockerStarted = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await pool.query("select 1");
      return;
    } catch (error) {
      if (!isConnectionError(error)) {
        throw error;
      }

      if (attempt === maxAttempts) {
        throw error;
      }

      if (!dockerStarted && autoStartDocker) {
        // На первом connection refused пробуем поднять локальный docker-compose,
        // дальше только ждем, пока PostgreSQL начнет принимать подключения.
        dockerStarted = await tryStartDockerCompose();
      }

      console.log(`Waiting for PostgreSQL... attempt ${attempt}/${maxAttempts}`);
      await delay(retryDelayMs);
    }
  }
}

async function tryStartDockerCompose() {
  try {
    console.log("PostgreSQL is not available. Trying `docker compose up -d`...");
    await execFileAsync("docker", ["compose", "up", "-d"], {
      cwd: process.cwd(),
    });
    console.log("Docker Compose started");
    return true;
  } catch (error) {
    console.error("Automatic `docker compose up -d` failed. Start PostgreSQL manually if needed.");
    return false;
  }
}
