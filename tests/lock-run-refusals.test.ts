import { describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHOOSE_COMMIT_REFUSALS, PIN_REFUSALS } from "../scripts/data-lock/data-lock.mjs";
import { wordReason, RUN_REFUSALS } from "../scripts/data-lock-run/data-lock-run.mjs";
import { runGit } from "../scripts/run-git.mjs";
import { CUT_SHA_LENGTH, composeGoodLockText, dropLine, addSecondLine, cutShaShort } from "./broken-lock.js";
import { type CommandRun, runNode, readScriptArguments } from "./script-run.js";
import { commitInThrowaway, initThrowawayRepository, runInThrowawayFolder, LF } from "./throwaway-folder.js";

/**
 * The hand runs' declared refusals of a malformed command line or lock, run
 * as `npm run data:pin` and `data:check` run them: each prints one JSON
 * error line saying its reason, no stack, and exits 1 (Q306, Q317 on #446).
 * Outside Actions, so no annotation is printed even on CI.
 */

const root = fileURLToPath(new URL("..", import.meta.url));

/** node run on `args` from the site's root, outside Actions. */
const runOutsideActions = (args: string[]): Promise<CommandRun> => runNode(args, { ...process.env, GITHUB_ACTIONS: "" });

/** `npm run <script>` with `args` after it, run as `runOutsideActions` runs it. */
const runScript = (script: string, ...args: string[]): Promise<CommandRun> => runOutsideActions([...readScriptArguments(script), ...args]);

/** A refusal asserted: exit 1, and all it printed one JSON error line saying the words of `reason`, a reason code. */
function expectOneRefusalLine(run: CommandRun, reason: string): void {
  expect(run.status, run.out).toBe(1);
  const lines = run.out.split(LF).map((line) => line.trimEnd()).filter((line) => line !== "");
  expect(lines, "the refusal printed more than its one line").toHaveLength(1);
  const line = JSON.parse(lines[0]!) as { level: string; msg: string };
  expect(line.level).toBe("error");
  expect(line.msg).toContain(wordReason(reason));
}

/** The site's own data.lock's last write, so a case can say it was not written. */
const readSiteLockWritten = (): number => statSync(join(root, "data.lock")).mtimeMs;

// The argument is a stranger's text: the refusal names the rule and the subcommands, never it (Q307).
describe("the run entry refuses a subcommand it does not name in one line", () => {
  it("an unknown subcommand, saying why without the argument", async () => {
    const refused = "no-such-subcommand";
    // The entry data:pin runs, without its subcommand.
    const run = await runOutsideActions([readScriptArguments("data:pin")[0]!, refused]);
    expect(run.out, "the refusal prints the argument it refused").not.toContain(refused);
    expectOneRefusalLine(run, RUN_REFUSALS.subcommand);
  });
});

describe("the hand runs refuse a malformed command line or lock in one line", () => {
  it.each([
    ["data:pin", "--lock", "lockPath"], ["data:check", "--lock", "lockPath"],
    ["data:pin", "--clone", "clonePath"], ["data:check", "--clone", "clonePath"],
  ] as const)("npm run %s -- %s with no path", async (script, option, refusal) => {
    const before = readSiteLockWritten();
    expectOneRefusalLine(await runScript(script, option), RUN_REFUSALS[refusal]);
    expect(readSiteLockWritten(), "the site's data.lock was written").toBe(before);
  });

  // Each row: how a good lock naming the clone's HEAD is broken, and the value the refusal must not print.
  it.each([
    ["whose sha is not 40 hex", cutShaShort, (head: string) => head.slice(0, CUT_SHA_LENGTH)],
    // The clone holds the first sha's commit, so only the second line refuses it (Q319).
    ["with a second sha= line", (lockText: string) => addSecondLine(lockText, "sha", "second-line"), () => "second-line"],
  ] as const)("npm run data:check on a lock %s, saying why without the value", async (_what, breakLock, refusedValueOf) => {
    await runInThrowawayFolder(async (folder) => {
      const clone = join(folder, "permit-rulebook-data");
      const head = makeCloneWithOneCommit(clone);
      const lock = join(folder, "data.lock");
      writeFileSync(lock, breakLock(composeGoodLockText({ sha: head, datasetVersion: "2026.11.17" })));
      const run = await runScript("data:check", "--lock", lock, "--clone", clone);
      expectOneRefusalLine(run, CHOOSE_COMMIT_REFUSALS.lock);
      expect(run.out, "the refusal prints the value it refused").not.toContain(refusedValueOf(head));
    });
  });
});

/** A throwaway data clone at `clone` with one empty commit; its HEAD. */
function makeCloneWithOneCommit(clone: string): string {
  initThrowawayRepository(clone);
  commitInThrowaway(clone, "--allow-empty", "-m", "the data");
  return runGit(clone, "rev-parse", "HEAD");
}

/** A throwaway data clone at `clone` whose one commit carries a YYYY.MM.DD dataset version, so only the lock can refuse pinning from it. */
function makeCloneWithGoodVersion(clone: string): void {
  initThrowawayRepository(clone);
  mkdirSync(join(clone, "data"));
  writeFileSync(join(clone, "data", "dataset.json"), JSON.stringify({ dataset_version: "2026.11.24" }));
  runGit(clone, "add", "data");
  commitInThrowaway(clone, "-m", "the data");
}

/** A good lock for `data:pin` to write over, which each malformed one below breaks by a named step. */
const goodLock = composeGoodLockText({ sha: "0123456789abcdef0123456789abcdef01234567", datasetVersion: "2000.01.01" });

describe("pinning by hand refuses a lock it cannot write in one line", () => {
  // Each row: how the good lock is broken, and the lock it leaves.
  it.each([
    // A line pinning cannot find is a line it cannot write (Q326).
    ["missing its", "sha", dropLine(goodLock, "sha")],
    ["missing its", "dataset_version", dropLine(goodLock, "dataset_version")],
    // A second line would keep its old value beside the written one (Q327).
    ["with a second", "sha", addSecondLine(goodLock, "sha", "0123456789abcdef0123456789abcdef01234567")],
    ["with a second", "dataset_version", addSecondLine(goodLock, "dataset_version", "2000.01.01")],
  ] as const)("npm run data:pin on a lock %s %s= line, leaving the lock as it was", async (_what, _key, lockText) => {
    await runInThrowawayFolder(async (folder) => {
      const clone = join(folder, "permit-rulebook-data");
      makeCloneWithGoodVersion(clone);
      const lock = join(folder, "data.lock");
      writeFileSync(lock, lockText);
      expectOneRefusalLine(await runScript("data:pin", "--lock", lock, "--clone", clone), PIN_REFUSALS.lock);
      expect(readFileSync(lock, "utf8"), "the given lock was written").toBe(lockText);
    });
  });
});
