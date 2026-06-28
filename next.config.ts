import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent webpack from bundling server-only packages.
  // better-auth ships optional adapters (kysely, prisma, etc.) that cause
  // "not exported" errors when webpack tries to statically analyse them.
  serverExternalPackages: ["kysely", "@better-auth/kysely-adapter"],

  // The Next.js build-time TypeScript worker uses a WASM fallback on this
  // platform (native SWC bindings unavailable) and hits a serde deserialization
  // bug. We run `tsc --noEmit` separately to enforce type correctness, so it
  // is safe to skip the redundant Next.js TS phase here.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
