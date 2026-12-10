// @level main
/**
 * The deploy's command for the carry: it reads its inputs, hands the flow the
 * live site over HTTP, the build directory on disk, the clock and the sha256
 * hash, prints the lines `cli-carry-assets.mjs` words from what the flow
 * hands back, and exits 0 on every path.
 * Why the carry exists, and what it carries and refuses, are
 * `carry-assets/carry.mjs`'s.
 *
 * It cannot fail the build: the flow throws nothing, the two handlers below
 * catch whatever nothing else did, and the process exits 0 on every path,
 * because a deploy that failed over a rescue of the previous generation would
 * be worse than the window it was rescuing.
 *
 * ## Where the address comes from
 *
 * From `CARRY_ORIGIN`, which the deploy sets from the reviewed address line in
 * `pages.yml`, and from nowhere else. It is an environment value and never a
 * flag, because the command line is read for whatever options are on it: a
 * value that became one could be `--dry-run` or `--dist <somewhere else>`,
 * which ships an artifact with no `asset-digests.txt` in it and leaves every
 * later deploy nothing to check a carried byte against — this step off, every
 * deploy green. A value cannot become a flag. `--dist` and `--dry-run` are the
 * surface a test and a person at a terminal drive this by, and the deploy
 * passes no argv at all, which `tests/carry-assets/carry-step.test.ts` pins
 * along with the rest of the step's block.
 *
 * There is no built-in fallback address: an origin this was not given is an
 * origin it does not have, and it says so and carries nothing rather than
 * quietly reaching for production from somebody else's build.
 *
 *   CARRY_ORIGIN=<url> node scripts/carry-assets.mjs  # the live site into ./dist
 *   node scripts/carry-assets.mjs --dist <dir>        # which build to fill
 *   node scripts/carry-assets.mjs --dry-run           # fetch and report, write nothing
 */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openBuildDirectoryOnDisk } from "./build-directory-on-disk.mjs";
import { ORIGIN_VAR, carryAssets } from "./carry-assets/carry.mjs";
import { carryLogLinesOf, giveUpLineOf } from "./cli-carry-assets.mjs";
import { OptionMissing, findOptionValue } from "./find-option-value.mjs";
import { fetchLiveAnswerOverHttp } from "./live-site-over-http.mjs";
import { sha256HexOf } from "./sha256-digest.mjs";

/**
 * The build directory `--dist` names, `./dist` without one, and a blank path
 * for a `--dist` given nothing: the flow refuses a blank one with a line of
 * its own, rather than this guessing at a build nobody named.
 */
function findBuildPath(argv) {
  try {
    return findOptionValue(argv, "--dist") ?? join(root, "dist");
  } catch (error) {
    if (error instanceof OptionMissing) return "";
    throw error;
  }
}

// The floor under everything below: whatever gets this far is a printed line,
// worded by `giveUpLineOf`, and a zero exit.
const giveUp = (e) => { console.log(giveUpLineOf(e)); process.exit(0); };
process.on("uncaughtException", giveUp);
process.on("unhandledRejection", giveUp);

const root = fileURLToPath(new URL("..", import.meta.url));
const argv = process.argv.slice(2);
const dryRun = argv.includes("--dry-run");
const dist = findBuildPath(argv);
// A value in the environment and never a flag: the header's "Where the
// address comes from". `?? ""` rather than a fallback address, because an
// origin this was not given is refused by the flow. No flag moves the run's
// budget either: `--budget-ms 1` would make the step a no-op that exits 0.
const origin = process.env[ORIGIN_VAR] ?? "";

const result = await carryAssets({
  origin,
  buildDirectory: openBuildDirectoryOnDisk(dist),
  liveAnswerFor: fetchLiveAnswerOverHttp,
  now: Date.now,
  digestOf: sha256HexOf,
  dryRun,
});
for (const line of carryLogLinesOf(result, { dryRun })) console.log(line);
process.exit(0);
