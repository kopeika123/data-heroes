import "dotenv/config";
import {Pool, type QueryResultRow} from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is required");
}

export const pool = new Pool({connectionString});

export async function query<T extends QueryResultRow>(
    text: string,
    values?: unknown[],
) {
    return pool.query<T>(text, values);
}
