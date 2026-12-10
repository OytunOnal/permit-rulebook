// @level infrastructure
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Every file under `dir`, at any depth, as a full path, in the order the folders list them. */
export function listFilesUnder(dir) {
  const files = [];
  (function walk(here) {
    for (const entry of readdirSync(here)) {
      const full = join(here, entry);
      if (statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  })(dir);
  return files;
}
