import "dotenv/config";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema/index.js";

export function databaseUrl(): string {
  const value =
    process.env.NODE_ENV === "test"
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL;
  if (!value) throw new Error("Database URL is required");
  if (process.env.NODE_ENV === "test") {
    const test = new URL(value);
    if (!test.pathname.endsWith("_test"))
      throw new Error("Test database name must end in _test");
    if (
      process.env.DATABASE_URL &&
      new URL(process.env.DATABASE_URL).pathname === test.pathname
    ) {
      throw new Error("Test database must be separate");
    }
  }
  return value;
}
export const pool = new pg.Pool({ connectionString: databaseUrl() });
export const db = drizzle(pool, { schema });
