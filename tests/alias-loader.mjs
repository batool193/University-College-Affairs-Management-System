/**
 * Test-only ESM loader hook that resolves the app's "@/" path alias
 * (defined in tsconfig.json, understood by Next.js/webpack at build time)
 * so route/lib modules can be imported directly by `node --test`.
 * Registered via tests/register-alias-loader.mjs.
 */
import { statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const CANDIDATE_SUFFIXES = [".ts", ".tsx", ".mts", "/index.ts", "/index.tsx"];

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function resolveExtensionless(basePath) {
  if (isFile(basePath)) return basePath;
  for (const suffix of CANDIDATE_SUFFIXES) {
    const candidate = basePath + suffix;
    if (isFile(candidate)) return candidate;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  // The app's "@/" path alias (tsconfig.json), understood by Next.js/webpack
  // at build time but meaningless to plain Node ESM resolution.
  if (specifier.startsWith("@/")) {
    const resolved = resolveExtensionless(join(rootDir, specifier.slice(2)));
    if (resolved) return nextResolve(pathToFileURL(resolved).href, context);
  } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    // Extensionless relative imports (e.g. `./schema`) — valid under
    // bundler-style moduleResolution but Node's ESM loader requires an
    // explicit extension.
    const parentPath = fileURLToPath(context.parentURL);
    const basePath = join(dirname(parentPath), specifier);
    const resolved = resolveExtensionless(basePath);
    if (resolved) return nextResolve(pathToFileURL(resolved).href, context);
  }
  return nextResolve(specifier, context);
}
