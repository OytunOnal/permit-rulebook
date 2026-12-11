import { realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { dist } from "./browser-walk.js";
import { readBuiltPages } from "./reader-pages.js";
import { readText } from "./read-text.js";

/**
 * The built site read as text: every page under `dist/`, and the stylesheets
 * each page carries as the browser receives them. Reads files under the
 * repository's root only.
 */

/** A path from the repository's root, as this machine names it. */
export const resolveFromRoot = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

/** A file under the repository's root, its line ends read as LF. */
export const read = (p: string) => readText(resolveFromRoot(p));

/** Every built page under `dist/`, by its path from the root. Throws where there is no build. */
export function listBuiltPagePaths(): string[] {
  return readBuiltPages().map((page) => `dist${page.where}`);
}

/** The text of every `<style>` element in a page's HTML, in order. */
export const listInlineSheets = (html: string): string[] =>
  [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]!);

/** A built page's stylesheets as the browser receives them: the inline ones and the ones it links. */
export function readBuiltSheets(page: string): string {
  const html = read(page);
  const inline = listInlineSheets(html);
  const linked = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)]
    .map((m) => readLinkedSheet(m[1]!));
  return [...inline, ...linked].join("\n");
}

/** The sheet a page links at `href`, read from `dist/`, its line ends read as
 * LF. Throws unless its real path, every link followed, stays inside `dist/`'s
 * and names a plain file: the path is built from page text. */
function readLinkedSheet(href: string): string {
  const realDist = realpathSync(dist);
  const named = resolve(realDist, `./${decodeURIComponent(href.replace(/^.*\/_astro\//, "_astro/"))}`);
  let real: string;
  try {
    real = realpathSync(named);
  } catch {
    throw new Error(`a built page links a sheet at ${href}, which names no file under dist/`);
  }
  const fromDist = relative(realDist, real);
  const leavesDist = fromDist === "" || fromDist === ".." || fromDist.startsWith(`..${sep}`) || isAbsolute(fromDist);
  if (leavesDist) throw new Error(`a built page links a sheet at ${href}, which leaves dist/`);
  if (!statSync(real).isFile()) throw new Error(`a built page links a sheet at ${href}, which is no plain file`);
  return readText(real);
}
