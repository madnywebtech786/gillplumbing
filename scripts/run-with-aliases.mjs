// Runs a script that imports the app's real "@/..." modules (see
// alias-loader.mjs for why that needs a loader hook at all).
//
// Usage: node scripts/run-with-aliases.mjs <path-to-script> [...args]
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

register("./lib/alias-loader.mjs", import.meta.url);

const [, , scriptPath, ...args] = process.argv;
if (!scriptPath) {
  console.error("Usage: node scripts/run-with-aliases.mjs <path-to-script> [...args]");
  process.exit(1);
}

process.argv = [process.argv[0], scriptPath, ...args];
await import(pathToFileURL(path.resolve(scriptPath)).href);
