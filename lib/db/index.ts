import { drizzle } from "drizzle-orm/sqlite-proxy";
import { DatabaseSync } from "node:sqlite";
import * as schema from "./schema";

type SqliteProxyRow = (string | number | boolean | null | Uint8Array)[];

// @types/node doesn't yet declare StatementSync.setReturnArrays even though
// the runtime (Node 22.14+) supports it.
interface StatementSyncWithArrayMode {
  setReturnArrays(value: boolean): void;
}

// ─── Connection singleton ───────────────────────────────────────────────────
// `next dev` reloads this module on every edit (Fast Refresh / route
// recompilation), which would otherwise open a fresh DatabaseSync handle to
// the same file each time — each one holds its own file lock and WAL state,
// which is how you get spurious "database is locked" errors purely from
// editing code. Stash the connection on `globalThis` in development so the
// *process* (not the module) owns exactly one handle across reloads. In
// production there is no HMR, so a plain module-level singleton is already
// exactly one connection for the process's lifetime.
const globalForDb = globalThis as unknown as { __sqlite?: DatabaseSync };

function createConnection(): DatabaseSync {
  const sqlite = new DatabaseSync(process.env.DATABASE_URL ?? "sqlite.db");

  // Trade-offs, applied once per connection:
  //  - foreign_keys=ON: enforce the FK constraints already declared in the
  //    schema (SQLite ignores them by default unless this is set per
  //    connection) — catches orphaned-row bugs instead of silently allowing them.
  //  - busy_timeout=5000: a writer briefly blocks readers/other writers
  //    instead of failing instantly with SQLITE_BUSY under normal concurrent
  //    load (e.g. two requests hitting the same row at once); 5s is well
  //    above any single query in this app, so a real deadlock still surfaces
  //    as an error rather than hanging forever.
  //  - journal_mode=WAL: readers no longer block writers (and vice versa),
  //    which matters once more than one request can be in flight at a time.
  //    Verified working on this deployment's filesystem (Windows/NTFS) —
  //    WAL requires a filesystem that supports shared memory mapping, which
  //    is NOT guaranteed on some network/remote filesystems. If this ever
  //    moves to such a filesystem, this must be re-verified or reverted to
  //    the default "delete" journal mode.
  //  - synchronous=NORMAL: safe to pair with WAL (the WAL itself is
  //    fsync'd at checkpoint boundaries) and meaningfully faster than FULL;
  //    only real risk is losing the last few commits on an OS crash/power
  //    loss, not on an application crash — acceptable for this deployment.
  sqlite.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
  `);

  return sqlite;
}

const sqlite: DatabaseSync =
  process.env.NODE_ENV === "production"
    ? createConnection()
    : (globalForDb.__sqlite ??= createConnection());

// ─── Dev-only query counting/timing ─────────────────────────────────────────
// Cheap counters (no console output by default — never noisy in production
// or by default in development). A route handler can read/reset these
// around its own work to report "N queries in M ms" while profiling; see
// lib/perf.ts for the wrapper used during the performance audit.
export const dbStats = { queryCount: 0, totalMs: 0 };
const countQueries = process.env.NODE_ENV !== "production";

export const db = drizzle(
  async (
    sql: string,
    params: unknown[],
    method: "run" | "all" | "values" | "get"
  ) => {
    const start = countQueries ? performance.now() : 0;
    const stmt = sqlite.prepare(sql);

    if (method === "run") {
      stmt.run(...(params as SqliteProxyRow));
      if (countQueries) {
        dbStats.queryCount++;
        dbStats.totalMs += performance.now() - start;
      }
      return { rows: [] as SqliteProxyRow[] };
    }

    // Return rows as plain positional arrays rather than keyed objects.
    // node:sqlite's object mode collapses two same-named output columns
    // (e.g. joining two tables that each expose a `name` column, even when
    // each is given a distinct alias in the query) into a single key,
    // silently discarding one value — array mode preserves every column by
    // position instead, which is what drizzle-orm's sqlite-proxy driver
    // actually expects here.
    (stmt as unknown as StatementSyncWithArrayMode).setReturnArrays(true);

    if (method === "get") {
      const row = stmt.get(...(params as SqliteProxyRow)) as unknown as SqliteProxyRow | undefined;
      if (countQueries) {
        dbStats.queryCount++;
        dbStats.totalMs += performance.now() - start;
      }
      return {
        rows: row ? [row] : [],
      };
    }

    // method === "all" | "values"
    const rows = stmt.all(...(params as SqliteProxyRow)) as unknown as SqliteProxyRow[];
    if (countQueries) {
      dbStats.queryCount++;
      dbStats.totalMs += performance.now() - start;
    }
    return {
      rows,
    };
  },
  { schema }
);
