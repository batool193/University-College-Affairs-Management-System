import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent webpack from bundling server-only packages.
  // better-auth ships optional adapters (kysely, prisma, etc.) that cause
  // "not exported" errors when webpack tries to statically analyse them.
  // This project only ever imports better-auth/adapters/drizzle — the kysely
  // adapter is dead weight pulled in purely by better-auth's own package
  // structure, never referenced by our code.
  //
  // NOTE: this does NOT fix the equivalent Turbopack production-build
  // failure (`next build --turbopack` / `build:turbopack`) — Turbopack's
  // build-time output-file tracer still statically resolves named exports
  // for externals (webpack's tracer does not), and @better-auth/kysely-adapter
  // 1.6.14 imports DEFAULT_MIGRATION_TABLE / DEFAULT_MIGRATION_LOCK_TABLE from
  // kysely, which no longer exports them as of kysely 0.29.2 even though
  // 0.29.x is within kysely-adapter's declared peer range. This is an upstream
  // version-compatibility bug in a package we don't use at all, not something
  // fixable from this project. `next dev` (Turbopack, default) is unaffected —
  // only the production build tracer hits it — so `npm run build` intentionally
  // stays on webpack (`--webpack`) until upstream fixes this; re-test with
  // `npm run build:turbopack` after upgrading better-auth.
  serverExternalPackages: ["kysely", "@better-auth/kysely-adapter"],

  // Uploaded files are served as static assets from /public/uploads — the
  // upload route restricts content to a closed, sniffed allow-list (see
  // lib/uploads.ts) so nothing executable ever lands there, but nosniff is
  // cheap defense in depth against a browser MIME-sniffing a served file
  // into something more dangerous than its declared type (e.g. sniffing a
  // .txt into HTML and executing an embedded script).
  async headers() {
    return [
      {
        source: "/uploads/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
    ];
  },
};

export default nextConfig;
