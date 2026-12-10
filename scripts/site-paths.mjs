// @level infrastructure
/**
 * Where the site's own files sit on disk, said once for every script: its
 * checkout, its build and Astro's CLI. It reads and writes nothing.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The folder holding this code's `package.json`, found from this file's own place, never the working folder, so a run started from any folder names the same site.
export const SITE_ROOT = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
// Where `astro build` writes the site by default, and the folder every check of the built site reads.
export const BUILD_DIRECTORY = join(SITE_ROOT, "dist");
// Astro's own CLI script, run by the caller's node so no `npx` wrapper or daemon stands between.
export const ASTRO_BIN = join(SITE_ROOT, "node_modules", "astro", "bin", "astro.mjs");
