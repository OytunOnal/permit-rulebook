// @level infrastructure
/**
 * Is the site correct under a subpath?
 *
 * GitHub Pages serves a project repository at
 * `https://oytunonal.github.io/permit-rulebook/`, and every root-absolute path
 * the site emits — the route pages, the favicons, the social card, the call to
 * action, the data door — lands outside it. Astro's `base` comes from
 * SITE_URL's own path and every internal URL goes through one helper; this
 * builds the site under a base and checks that nothing escaped it.
 *
 *   npm run check:base
 *
 * `checkBase` returns what it found and prints nothing: the report's lines and
 * exit code are `cli-check-base.mjs`'s, and `main-check-base.mjs` runs the two.
 *
 * It is a script rather than a suite case for a reason worth writing down: a
 * build spawned from inside a Vitest worker ignores SITE_URL and emits a
 * root-based site, with identical argv, cwd and environment to the same command
 * from a shell. Rather than assert against a build the runner had quietly
 * changed, the real check lives here, where it is honest — and CI runs it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { childEnv } from "./child-env.mjs";
import { ASTRO_BIN, SITE_ROOT } from "./site-paths.mjs";

// The subpath the site is built under: any path but the root, so a link that escapes it shows.
const BASE = "/sub";
// The address the build is told it lives at, a host of no one's under BASE, as GitHub Pages serves a project repository.
const SITE = `https://example.org${BASE}/`;
// The fewest pages a whole build holds: it emits 38 today, so a few pages retired pass and a build cut short fails.
const MIN_PAGES = 25;
// The fewest JSON endpoints a whole build holds: it emits 32 today, so a few endpoints retired pass and a build cut short fails.
const MIN_ENDPOINTS = 23;

const listEmittedFiles = (dir) => {
  const out = [];
  (function walk(here) {
    for (const entry of readdirSync(here)) {
      const full = join(here, entry);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(full);
    }
  })(dir);
  return out;
};

const nameOf = (dist, file) => relative(dist, file).split(sep).join("/");
/** Reads `file` and returns each match of `pattern` in it that `isProblem` flags, said as a problem. */
const readProblemsIn = (dist, file, { pattern, isProblem, problemOf }) =>
  [...readFileSync(file, "utf8").matchAll(pattern)]
    .filter(isProblem)
    .map((m) => `${nameOf(dist, file)}: ${problemOf(m)}`);

/** Builds the site into `dist` under SITE, its environment set as a shell's would be. */
function buildUnderBase(dist) {
  execFileSync(process.execPath, [ASTRO_BIN, "build", "--outDir", dist], {
    cwd: SITE_ROOT,
    env: childEnv({ SITE_URL: SITE, ASTRO_TELEMETRY_DISABLED: "1" }),
    stdio: "pipe",
  });
}

/** A build too small to be the site: fewer pages or endpoints than it emits. */
function tooFewProblems(html, json) {
  const problems = [];
  if (html.length < MIN_PAGES) problems.push(`only ${html.length} pages built`);
  if (json.length < MIN_ENDPOINTS) problems.push(`only ${json.length} JSON endpoints built`);
  return problems;
}

/** 1. Nothing points at the site root instead of the base. */
function readRootAbsoluteProblems(dist, files) {
  const rootAbsolute = {
    pattern: /(?:href|src|content)="([/][^"/][^"]*)"/g,
    isProblem: (m) => m[1] !== BASE && !m[1].startsWith(`${BASE}/`),
    problemOf: (m) => `root-absolute ${m[0].slice(0, 90)}`,
  };
  return files.filter((f) => /[.](html|json|js|css)$/.test(f)).flatMap((file) => readProblemsIn(dist, file, rootAbsolute));
}

/** 2. Every internal link resolves to something the build actually emitted. */
function readUnresolvedProblems(dist, html) {
  const resolves = (p) => {
    const clean = p.replace(/[?#].*$/, "").slice(BASE.length);
    const target = join(dist, clean);
    return (existsSync(target) && statSync(target).isFile()) || existsSync(join(target, "index.html"));
  };
  const unresolved = {
    pattern: /(?:href|src)="([^"]+)"/g,
    isProblem: (m) => m[1].startsWith(BASE) && !resolves(m[1]),
    problemOf: (m) => `${m[1]} resolves to nothing built`,
  };
  return html.flatMap((file) => readProblemsIn(dist, file, unresolved));
}

/** 3. The meta a link preview reads carries the base too. */
function readMissingMetaProblems(dist) {
  const home = readFileSync(join(dist, "index.html"), "utf8");
  const route = readFileSync(join(dist, "germany", "eu-blue-card-general", "index.html"), "utf8");
  const expected = [
    [home, `<link rel="canonical" href="https://example.org${BASE}/"`],
    [home, `content="https://example.org${BASE}/social-card.png"`],
    // A page's address ends in a slash — the one the host serves and the one
    // the canonical names (2026-09-08).
    [route, `href="https://example.org${BASE}/germany/eu-blue-card-general/"`],
    [route, `href="${BASE}/germany/eu-blue-card-general.json"`],
    [route, `href="${BASE}/?route=de-blue-card-general"`],
    [route, `href="${BASE}/favicon.svg"`],
  ];
  return expected.filter(([text, needle]) => !text.includes(needle)).map(([, needle]) => `missing from the build: ${needle}`);
}

/** What the build in `dist` holds: its pages and endpoints counted, and each problem found in it. */
function scanBuild(dist) {
  const files = listEmittedFiles(dist);
  const html = files.filter((f) => f.endsWith(".html"));
  const json = files.filter((f) => f.endsWith(".json"));
  const problems = [
    ...tooFewProblems(html, json),
    ...readRootAbsoluteProblems(dist, files),
    ...readUnresolvedProblems(dist, html),
    ...readMissingMetaProblems(dist),
  ];
  return { site: SITE, pageCount: html.length, endpointCount: json.length, problems };
}

/**
 * Builds the site under a subpath into a throwaway folder under `.run/`,
 * scans it, and removes it: the site it was built for, its pages and
 * endpoints counted, and every problem found, an empty list for none.
 */
export function checkBase() {
  // Inside the project, not the OS temp folder: the build moves files from the
  // project into its output with a rename, which cannot cross filesystems, and
  // on GitHub's Ubuntu 26.04 image the temp folder is one of its own (#24).
  mkdirSync(join(SITE_ROOT, ".run"), { recursive: true });
  const dist = mkdtempSync(join(SITE_ROOT, ".run", "base-"));
  try {
    buildUnderBase(dist);
    return scanBuild(dist);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
}
