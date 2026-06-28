import { drizzle } from "drizzle-orm/sqlite-proxy";
import { DatabaseSync } from "node:sqlite";
import * as schema from "./schema";

// node:sqlite is built into Node.js v22.5+ — zero external dependencies needed
const sqlite = new DatabaseSync(process.env.DATABASE_URL ?? "sqlite.db");

type SqliteProxyRow = (string | number | boolean | null | Uint8Array)[];

export const db = drizzle(
  async (
    sql: string,
    params: unknown[],
    method: "run" | "all" | "values" | "get"
  ) => {
    const stmt = sqlite.prepare(sql);

    if (method === "run") {
      stmt.run(...(params as SqliteProxyRow));
      return { rows: [] as SqliteProxyRow[] };
    }

    if (method === "get") {
      const row = stmt.get(...(params as SqliteProxyRow)) as
        | Record<string, unknown>
        | undefined;
      return {
        rows: (row ? [Object.values(row)] : []) as SqliteProxyRow[],
      };
    }

    // method === "all" | "values"
    const rows = stmt.all(...(params as SqliteProxyRow)) as Record<
      string,
      unknown
    >[];
    return {
      rows: rows.map((r) => Object.values(r)) as SqliteProxyRow[],
    };
  },
  { schema }
);
