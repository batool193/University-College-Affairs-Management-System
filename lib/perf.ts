/**
 * Opt-in, development-only request timing. Disabled by default and always a
 * no-op in production — set DEBUG_PERF=1 to see per-request timing/query
 * counts in the dev server console while profiling a specific route.
 *
 * Usage in a route handler or server component:
 *   return withPerf("GET /api/student/dashboard", async () => { ...; return NextResponse.json(data); });
 */
import { dbStats } from "@/lib/db";

const ENABLED = process.env.NODE_ENV !== "production" && process.env.DEBUG_PERF === "1";

export async function withPerf<T>(label: string, fn: () => Promise<T>): Promise<T> {
  if (!ENABLED) return fn();

  const startQueries = dbStats.queryCount;
  const startDbMs = dbStats.totalMs;
  const start = performance.now();
  try {
    return await fn();
  } finally {
    const wallMs = performance.now() - start;
    const queries = dbStats.queryCount - startQueries;
    const dbMs = dbStats.totalMs - startDbMs;
    console.log(
      `[perf] ${label}: ${wallMs.toFixed(1)}ms total, ${queries} quer${queries === 1 ? "y" : "ies"} (${dbMs.toFixed(1)}ms db)`
    );
  }
}
