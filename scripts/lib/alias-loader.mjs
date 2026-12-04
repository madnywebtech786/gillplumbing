// Minimal ESM loader hook so plain `node` scripts can import the app's real
// "@/..." modules (e.g. @/models/Customer, @/server/services/ledgerService)
// without a bundler - the same two rules vitest.config.js already applies
// for the test suite via vite-tsconfig-paths, reimplemented with Node's
// native loader API (stable since Node 20.6/22) instead of pulling in Vite
// for a one-off script:
//   1. "@/x" -> "<repo root>/src/x"
//   2. "server-only" -> a no-op (the real package unconditionally throws
//      outside Next's bundler, which strips it from server-only code at
//      build time)
//
// Registered via scripts/run-with-aliases.mjs; not used by Next.js itself
// or by the Vitest suite, which already solve this their own way.
import { pathToFileURL } from "node:url";
import path from "node:path";

const SRC_ROOT = pathToFileURL(path.join(process.cwd(), "src") + "/").href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return { url: new URL("./server-only-shim.mjs", import.meta.url).href, shortCircuit: true };
  }
  if (specifier.startsWith("@/")) {
    const target = SRC_ROOT + specifier.slice(2);
    // Source files import "@/x" with no extension (Next's bundler infers
    // it); Node's native ESM resolver requires one, so try the bare path
    // first (covers "@/x/index.js"-style directory imports, not used here
    // but harmless to support) and fall back to appending ".js".
    try {
      return await nextResolve(target, context);
    } catch (error) {
      if (error.code !== "ERR_MODULE_NOT_FOUND") {
        throw error;
      }
      return nextResolve(target + ".js", context);
    }
  }
  return nextResolve(specifier, context);
}
