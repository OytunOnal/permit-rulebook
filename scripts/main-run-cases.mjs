// @level main
/**
 * The test sweep's `runCases` (docs/roadkeeper/commands.json): one test file
 * run by Vitest keeping only the cases named, each by its full name (its
 * describe names and its own joined by " > "), its JUnit report written at
 * `--out=`.
 *
 * `node scripts/main-run-cases.mjs --out=<report> <test file> --case=<id> ...`
 *
 * Vitest takes one `-t` pattern, a regular expression matched anywhere in a
 * full name, so the ids are escaped and joined into one pattern anchored at
 * both ends: a case whose name only holds a kept one is not kept. Vitest
 * reports a case its pattern left out as skipped; those are dropped from the
 * report, so it lists only what was kept. A case the report shows run or
 * failed stays in it, kept or not. Exits with Vitest's code.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const OUT = "--out=";   // the argument naming the report's path
const CASE = "--case="; // the argument naming one kept case's full name
// a testcase Vitest skipped, its name attribute captured
const SKIPPED_CASE = /<testcase\b[^>]*\bname="([^"]*)"[^>]*>\s*<skipped\/>\s*<\/testcase>\s*/g;
const NAMED = new Map([["lt", "<"], ["gt", ">"], ["amp", "&"], ["quot", "\""], ["apos", "'"]]); // XML's five entities

/** The arguments read: { out, file, keep }. */
function readArguments(argv) {
  const out = argv.find((a) => a.startsWith(OUT))?.slice(OUT.length);
  const keep = argv.filter((a) => a.startsWith(CASE)).map((a) => a.slice(CASE.length));
  const files = argv.filter((a) => !a.startsWith(OUT) && !a.startsWith(CASE));
  const isUsable = Boolean(out) && files.length === 1 && keep.length > 0;
  if (!isUsable) throw new Error(`usage: ${OUT}<report> <test file> ${CASE}<id> ...`);
  return { out, file: files[0], keep };
}

/** One pattern matching exactly the full names `keep`. */
const matchExactly = (keep) => `^(?:${keep.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`;

/** An attribute value decoded of the five named entities and the numeric ones. */
const decodeAttribute = (value) => value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|lt|gt|amp|quot|apos);/g, (_, e) =>
  (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : NAMED.get(e)));

/** The report's text without the skipped cases `keep` does not name. */
const dropLeftOut = (report, keep) =>
  report.replace(SKIPPED_CASE, (whole, name) => (keep.includes(decodeAttribute(name)) ? whole : ""));

const { out, file, keep } = readArguments(process.argv.slice(2));
const vitest = join(dirname(createRequire(join(process.cwd(), "package.json")).resolve("vitest/package.json")), "vitest.mjs");
const ran = spawnSync(process.execPath, [vitest, "run", "--reporter=junit", `--outputFile=${out}`, file, "-t", matchExactly(keep)], { stdio: "inherit" });
try {
  writeFileSync(out, dropLeftOut(readFileSync(out, "utf8"), keep));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
process.exitCode = ran.status ?? 1;
