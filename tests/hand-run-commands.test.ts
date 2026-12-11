import { describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { findChromePath } from "../scripts/browser/browser.mjs";
import { findDataClonePath, parseLock, PIN_REFUSALS, pinLockText } from "../scripts/data-lock/data-lock.mjs";
import { wordReason } from "../scripts/data-lock-run/data-lock-run.mjs";
import { runGit } from "../scripts/run-git.mjs";
import { skipReason, warnNotWalked } from "./browser-walk.js";
import { type CommandRun, runNode, readScriptArguments } from "./script-run.js";
import { commitInThrowaway, initThrowawayRepository, runInThrowawayFolder, LF } from "./throwaway-folder.js";

/**
 * The commands a person runs by hand, run the way they run them: `data:pin`,
 * `data:check` (the green's first step), the assets' render, the README's
 * picture and the smoke command. No other case runs them, so these pin what
 * each does from outside: what it writes, prints and exits with.
 * `data:check`'s cases read its decision (the exit code, the remedy, the
 * branch), never its sentence's wording; its throwaway clones are built in
 * the OS temp folder with `git init` and empty commits.
 *
 * Each runs the command line `package.json` gives its script, so a script
 * whose file moves keeps these cases as they are; `shot` has no script and is
 * run by its file. What a command writes goes into a throwaway folder
 * of the OS temp folder, removed after, never into `public/`, `data.lock` or
 * `docs/media/`, and each case asserts the site's own copy was not touched.
 */

const root = fileURLToPath(new URL("..", import.meta.url));

/** The data clone beside the site's main checkout, where `package.json`'s `file:` link points from there. */
const dataClone = findDataClonePath();

/** Why the commands that walk the built site cannot run here: no Chrome, or no build. Null when they can. */
const walkSkipReason = skipReason();
if (walkSkipReason) warnNotWalked("THE PICTURE AND THE SMOKE COMMAND", walkSkipReason);

/** Why the assets' render cannot draw here: it needs Chrome alone, no build. Null when it can. */
function sayWhyChromeIsMissing(): string | null {
  try {
    findChromePath();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
const renderSkipReason = sayWhyChromeIsMissing();
if (renderSkipReason) warnNotWalked("THE ASSETS' RENDER", renderSkipReason);

/** When each file of the site's `folder` was last written, so a case can say none was. */
const readWrittenTimes = (folder: string): Record<string, number> =>
  Object.fromEntries(readdirSync(join(root, folder)).map((name) => [name, statSync(join(root, folder, name)).mtimeMs]));

/** A PNG's width and height, from its header. */
function readPngSize(file: string): string {
  const png = readFileSync(file);
  expect(png.subarray(1, 4).toString("latin1"), `${file} is not a PNG`).toBe("PNG");
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

/** The site's own lock's text, which every throwaway lock copies. */
const siteLockText = readFileSync(join(root, "data.lock"), "utf8");

/** `body` run, then the site's own `data.lock` asserted unwritten by it. */
async function expectSiteLockUnwrittenBy(body: () => Promise<void>): Promise<void> {
  const siteLock = statSync(join(root, "data.lock")).mtimeMs;
  await body();
  expect(statSync(join(root, "data.lock")).mtimeMs, "the site's data.lock was written").toBe(siteLock);
}

/** A well-formed sha no commit of the data clone or a throwaway clone has. */
const NO_COMMIT_SHA = "1".repeat(40);

/** The site's lock copied into `folder`, pinned off every clone's commit and dataset version so a write shows; its path and text. */
function writeUnpinnedLock(folder: string): { lock: string; lockText: string } {
  const lock = join(folder, "data.lock");
  const lockText = pinLockText(siteLockText, { sha: NO_COMMIT_SHA, datasetVersion: "2000.01.01" });
  writeFileSync(lock, lockText);
  return { lock, lockText };
}

describe("npm run data:pin", () => {
  it("writes the data clone's HEAD and its dataset version into the lock it is given", async () => {
    const head = runGit(dataClone, "rev-parse", "HEAD");
    const version = JSON.parse(readFileSync(join(dataClone, "data", "dataset.json"), "utf8")).dataset_version;
    await expectSiteLockUnwrittenBy(() => runInThrowawayFolder(async (folder) => {
      const { lock } = writeUnpinnedLock(folder);
      const run = await runNode([...readScriptArguments("data:pin"), "--lock", lock]);
      expect(run.status, run.out).toBe(0);
      expect(parseLock(readFileSync(lock, "utf8"))).toEqual({ sha: head, datasetVersion: version });
    }));
  }, 60000);

  it("writes the HEAD and dataset version of the data clone --clone names", async () => {
    await expectSiteLockUnwrittenBy(() => runInThrowawayFolder(async (folder) => {
      const head = makeCloneCarryingVersion(join(folder, "permit-rulebook-data"), "2001.02.03");
      const { lock } = writeUnpinnedLock(folder);
      const run = await runNode([...readScriptArguments("data:pin"), "--lock", lock, "--clone", join(folder, "permit-rulebook-data")]);
      expect(run.status, run.out).toBe(0);
      expect(parseLock(readFileSync(lock, "utf8"))).toEqual({ sha: head, datasetVersion: "2001.02.03" });
    }));
  }, 60000);

  it("refuses a data clone whose dataset version is not YYYY.MM.DD: exits non-zero, says why without the value, leaves the lock as it was", async () => {
    await expectSiteLockUnwrittenBy(() => runInThrowawayFolder(async (folder) => {
      const malformed = "2001-02-03";
      makeCloneCarryingVersion(join(folder, "permit-rulebook-data"), malformed);
      const { lock, lockText } = writeUnpinnedLock(folder);
      const run = await runNode([...readScriptArguments("data:pin"), "--lock", lock, "--clone", join(folder, "permit-rulebook-data")]);
      expect(run.status, run.out).not.toBe(0);
      expect(run.out, "the refusal does not say why").toContain(wordReason(PIN_REFUSALS.datasetVersion));
      expect(run.out, "the refusal prints the value it refused").not.toContain(malformed);
      expect(readFileSync(lock, "utf8"), "the given lock was written").toBe(lockText);
    }));
  }, 60000);
});

/**
 * A throwaway data clone at `clone` whose one commit carries the real data
 * clone's `data/dataset.json` with its dataset version set to `version`; its
 * HEAD.
 */
function makeCloneCarryingVersion(clone: string, version: string): string {
  const dataset = JSON.parse(readFileSync(join(dataClone, "data", "dataset.json"), "utf8"));
  initThrowawayRepository(clone);
  mkdirSync(join(clone, "data"));
  writeFileSync(join(clone, "data", "dataset.json"), JSON.stringify({ ...dataset, dataset_version: version }));
  runGit(clone, "add", "data");
  commitInThrowaway(clone, "-m", `dataset version ${version}`);
  return runGit(clone, "rev-parse", "HEAD");
}

describe("the lock's run entry refuses a subcommand it does not name", () => {
  // The entry data:pin and data:check both run, without their subcommand.
  const readEntry = () => readScriptArguments("data:pin")[0]!;

  /**
   * The subcommands the entry is run with: `package.json`'s `data:pin` and
   * `data:check`, and the run lines of `.github/workflows/pages.yml`'s
   * data-commit, build, pin and report steps.
   */
  const subcommandNames = ["pin", "check", "choose-commit", "read-built-commit", "pin-built", "read-locked-commit"];

  /** A refusal's run asserted: a non-zero exit, and every subcommand the entry is run with named as a word of what it printed. */
  function expectRefusalNamingEverySubcommand(run: CommandRun): void {
    expect(run.status, run.out).not.toBe(0);
    // A subcommand's name may hold a hyphen (`choose-commit`), so a word may too.
    const printedWords = run.out.split(/[^\w-]+/);
    for (const name of subcommandNames) expect(printedWords, `the refusal does not name ${name}: ${run.out}`).toContain(name);
  }

  it("with no arguments at all: exits non-zero, names every subcommand, writes no lock", async () => {
    await expectSiteLockUnwrittenBy(async () => {
      expectRefusalNamingEverySubcommand(await runNode([readEntry()]));
    });
  }, 60000);

  it.each([["a missing", []], ["an unknown", ["unpin"]]])("%s subcommand: exits non-zero, names every subcommand, writes no lock", async (_what, words) => {
    await expectSiteLockUnwrittenBy(() => runInThrowawayFolder(async (folder) => {
      const { lock, lockText } = writeUnpinnedLock(folder);
      expectRefusalNamingEverySubcommand(await runNode([readEntry(), ...words, "--lock", lock]));
      expect(readFileSync(lock, "utf8"), "the given lock was written").toBe(lockText);
    }));
  }, 60000);
});

/** A throwaway data clone at `clone` on master, with `count` empty commits; their shas, oldest first. */
function makeCloneWithCommits(clone: string, count: number): string[] {
  initThrowawayRepository(clone);
  return Array.from({ length: count }, (_, n) => {
    commitInThrowaway(clone, "--allow-empty", "-m", `commit ${n + 1}`);
    return runGit(clone, "rev-parse", "HEAD");
  });
}

/** The site's lock copied into `folder`, naming `sha`; its path. */
function writeLockNaming(folder: string, sha: string): string {
  const lock = join(folder, "data.lock");
  writeFileSync(lock, pinLockText(siteLockText, { sha, datasetVersion: parseLock(siteLockText).datasetVersion }));
  return lock;
}

type CheckReport = { level: string; remedy?: string; branch?: string };
type CheckRun = { status: number; report: CheckReport; out: string };

/** `npm run data:check` run with its words after it, its exit code and the report line it printed. */
async function runDataCheck(...args: string[]): Promise<CheckRun> {
  const run = await runNode([...readScriptArguments("data:check"), ...args]);
  const reportLine = run.out.split(LF).filter((line) => line.startsWith("{")).at(-1);
  expect(reportLine, `data:check printed no report line: ${run.out}`).toBeDefined();
  return { status: run.status, report: JSON.parse(reportLine!), out: run.out };
}

/**
 * `body` run on a throwaway data clone with `count` commits, its path and
 * shas; the site's own lock is asserted unwritten after.
 */
async function runOnThrowawayClone(count: number, body: (clone: string, shas: string[]) => Promise<void>): Promise<void> {
  await expectSiteLockUnwrittenBy(() => runInThrowawayFolder(async (folder) => {
    const clone = join(folder, "permit-rulebook-data");
    await body(clone, makeCloneWithCommits(clone, count));
  }));
}

/** The exit code and report of data:check on the clone at `checkedPath`, against a lock beside `clone` naming `lockSha`. */
const checkAgainst = (clone: string, lockSha: string, checkedPath = clone) =>
  runDataCheck("--lock", writeLockNaming(dirname(clone), lockSha), "--clone", checkedPath);

/** The report of a data:check run that must stop, its exit code asserted 1. */
async function readStoppedReport(run: Promise<CheckRun>): Promise<CheckReport> {
  const { status, report, out } = await run;
  expect(status, out).toBe(1);
  return report;
}

describe("npm run data:check passes", () => {
  it("when the clone's HEAD is the lock's commit", async () => {
    await runOnThrowawayClone(2, async (clone, [, second]) => {
      const run = await checkAgainst(clone, second!);
      expect([run.status, run.report.level], run.out).toEqual([0, "info"]);
    });
  }, 60000);

  it("when the clone is ahead of the lock", async () => {
    await runOnThrowawayClone(2, async (clone, [first]) => {
      const run = await checkAgainst(clone, first!);
      expect([run.status, run.report.level], run.out).toEqual([0, "info"]);
    });
  }, 60000);

  it("on the real data clone against the site's own lock", async () => {
    await expectSiteLockUnwrittenBy(async () => {
      const run = await runDataCheck();
      expect([run.status, run.report.level], run.out).toEqual([0, "info"]);
    });
  }, 60000);
});

describe("npm run data:check stops, naming one remedy", () => {
  it("behind the lock on master: pull", async () => {
    await runOnThrowawayClone(2, async (clone, [, second]) => {
      runGit(clone, "reset", "--quiet", "--hard", "HEAD~1");
      expect((await readStoppedReport(checkAgainst(clone, second!))).remedy).toBe("pull");
    });
  }, 60000);

  it("behind the lock on a data branch: merge the data master into that branch", async () => {
    await runOnThrowawayClone(2, async (clone, [first, second]) => {
      runGit(clone, "switch", "--quiet", "--create", "data-slice", first!);
      expect(await readStoppedReport(checkAgainst(clone, second!))).toMatchObject({ remedy: "merge-master", branch: "data-slice" });
    });
  }, 60000);

  it("without the lock's commit, on master: pull", async () => {
    await runOnThrowawayClone(2, async (clone) => {
      expect((await readStoppedReport(checkAgainst(clone, NO_COMMIT_SHA))).remedy).toBe("pull");
    });
  }, 60000);

  it("with no clone at the path: clone it", async () => {
    await runOnThrowawayClone(1, async (clone, [first]) => {
      expect((await readStoppedReport(checkAgainst(clone, first!, join(dirname(clone), "no-clone-here")))).remedy).toBe("clone");
    });
  }, 60000);

  it("on no branch, behind the lock: switch to master", async () => {
    await runOnThrowawayClone(2, async (clone, [first, second]) => {
      runGit(clone, "switch", "--quiet", "--detach", first!);
      expect((await readStoppedReport(checkAgainst(clone, second!))).remedy).toBe("switch-to-master");
    });
  }, 60000);
});

describe("npm run data:check stops on a clone with no commit yet, or diverged, naming one remedy", () => {
  it("with no commit yet, on master: pull", async () => {
    await runOnThrowawayClone(0, async (clone) => {
      expect(await readStoppedReport(checkAgainst(clone, NO_COMMIT_SHA))).toMatchObject({ remedy: "pull", branch: "master" });
    });
  }, 60000);

  it("diverged from the lock's commit on master, neither ahead of it nor behind it: merge the data master", async () => {
    await runOnThrowawayClone(2, async (clone, [first, second]) => {
      runGit(clone, "reset", "--quiet", "--hard", first!);
      commitInThrowaway(clone, "--allow-empty", "-m", "a commit of its own");
      expect(await readStoppedReport(checkAgainst(clone, second!))).toMatchObject({ remedy: "merge-master", branch: "master" });
    });
  }, 60000);

  it("without the lock's commit, on a master holding a commit its origin/master lacks: merge the data master", async () => {
    await runOnThrowawayClone(2, async (clone, [first]) => {
      // A paired slice's data master merged locally, its push refused: origin/master, read offline, is one commit behind.
      runGit(clone, "update-ref", "refs/remotes/origin/master", first!);
      expect(await readStoppedReport(checkAgainst(clone, NO_COMMIT_SHA))).toMatchObject({ remedy: "merge-master", branch: "master" });
    });
  }, 60000);
});

/** The files the assets' render writes, sorted. */
const RENDERED_ASSETS = [
  "favicon-16.png", "favicon-180.png", "favicon-32.png", "favicon-64.png", "favicon-96.png",
  "favicon.ico", "social-card.json", "social-card.png",
];

describe.skipIf(renderSkipReason !== null)("npm run assets", () => {
  it("writes the icons, the .ico, the social card at 1200x630 and its sidecar", async () => {
    const before = readWrittenTimes("public");
    await runInThrowawayFolder(async (folder) => {
      const run = await runNode([...readScriptArguments("assets"), "--out", folder]);
      expect(run.status, run.out).toBe(0);
      expect(readdirSync(folder).sort()).toEqual(RENDERED_ASSETS);
      for (const size of [16, 32, 64, 96, 180]) expect(readPngSize(join(folder, `favicon-${size}.png`))).toBe(`${size}x${size}`);
      // An .ico's header: reserved 0, type 1 (an icon), then how many images it holds; the tab's three.
      const ico = readFileSync(join(folder, "favicon.ico"));
      expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
      expect(readPngSize(join(folder, "social-card.png"))).toBe("1200x630");
      const sidecar = JSON.parse(readFileSync(join(folder, "social-card.json"), "utf8"));
      expect(Object.keys(sidecar).sort()).toEqual(["countries", "headline", "product", "read", "routesLine", "tagline"]);
    });
    expect(readWrittenTimes("public"), "a file of public/ was written").toEqual(before);
  }, 180000);

  it("renders into a folder given relative to the folder it runs in", async () => {
    const before = readWrittenTimes("public");
    await runInThrowawayFolder(async (folder) => {
      const run = await runNode([...readScriptArguments("assets"), "--out", relative(root, folder)]);
      expect(run.status, run.out).toBe(0);
      expect(readdirSync(folder).sort()).toEqual(RENDERED_ASSETS);
    });
    expect(readWrittenTimes("public"), "a file of public/ was written").toEqual(before);
  }, 180000);
});

describe.skipIf(walkSkipReason !== null)("node scripts/main-shot.mjs <out.png>", () => {
  it("writes a PNG of the frame's size where it is told", async () => {
    const before = readWrittenTimes(join("docs", "media"));
    await runInThrowawayFolder(async (folder) => {
      const out = join(folder, "results.png");
      const run = await runNode([join("scripts", "main-shot.mjs"), out]);
      expect(run.status, run.out).toBe(0);
      // The frame is 1100x1400 CSS pixels, drawn at the harness's device scale of 2.
      expect(readPngSize(out)).toBe("2200x2800");
    });
    expect(readWrittenTimes(join("docs", "media")), "a file of docs/media/ was written").toEqual(before);
  }, 120000);
});

/** The surfaces a smoke run's output names, each once, in the order it walked them. */
const listSurfacesNamed = (out: string): string[] => [...new Set([...out.matchAll(/\[(dev|dist)\]/g)].map((m) => m[1]!))];

describe.skipIf(walkSkipReason !== null)("npm run smoke", () => {
  it("walks dist/ alone under --dist, exits 0 on the healthy build and non-zero on a broken page", async () => {
    const healthy = await runNode([...readScriptArguments("smoke"), "--dist"]);
    expect(healthy.status, healthy.out).toBe(0);
    expect(listSurfacesNamed(healthy.out)).toEqual(["dist"]);
    // The build walked under a base it was not built for: a route page's call
    // to action then leads out of the site, a broken page by the walk's own
    // checks, with nothing written into dist/.
    const broken = await runNode([...readScriptArguments("smoke"), "--dist"],
      { ...process.env, SITE_URL: "https://example.org/a-base-the-build-never-saw/" });
    expect(listSurfacesNamed(broken.out), broken.out).toEqual(["dist"]);
    expect(broken.status, broken.out).not.toBe(0);
  }, 180000);

  // The dev surface is a local developer check (human ruling, 2026-09-08), so
  // CI, which walks the deployable dist/, does not start a dev server here either.
  it.skipIf(Boolean(process.env.CI))("walks the dev server alone under smoke:dev", async () => {
    const dev = await runNode(readScriptArguments("smoke:dev"));
    expect(dev.status, dev.out).toBe(0);
    expect(listSurfacesNamed(dev.out)).toEqual(["dev"]);
  }, 180000);
});
