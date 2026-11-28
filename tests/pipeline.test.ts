import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDatasetVersion, lockedShaOf, parseLock } from "../scripts/data-lock/data-lock.mjs";
import { LF } from "./throwaway-folder.js";
import {
  checkoutRefOf, jobConditionOf, jobNamesOf, jobNeedsOf, jobOf, pagesYaml as pages, readText, stepRunLineOf, stepScriptOf, stepsOf, workflowPaths,
} from "./workflow-text.js";

/** Whether a step's one-line `run:` runs the lock's run module. */
const runsRunModule = (step: string): boolean => /\bscripts\/data-lock-run\/data-lock-run\.mjs\b/.test(stepRunLineOf(step));

/**
 * The pipeline's own security and the data it builds against (Spine
 * steward-40, and the rollback that could not roll back, 2026-09-08).
 *
 * A workflow that says `actions/checkout@v4` runs whatever that tag points at
 * today; a workflow with repository-wide write runs every step with it. And a
 * site whose sibling floats cannot rebuild its own past: re-running the last
 * green deploy tested old site code against new data and failed.
 */

const root = fileURLToPath(new URL("..", import.meta.url));

function expectNoSecretInPlainText(): void {
  for (const file of workflowPaths) {
    const yaml = readText(file);
    // A secret reaches a workflow through `secrets.` and nowhere else.
    for (const line of yaml.split("\n")) {
      if (/^\s*#/.test(line)) continue;
      // A permission scope is not a secret: `id-token: write` names a
      // capability, not a value.
      if (/^\s+(pages|id-token|contents|issues|actions|packages):\s/.test(line)) continue;
      const assigned = /(?:TOKEN|SECRET|KEY|PASSWORD)\s*:\s*"?([^"\s]+)/i.exec(line);
      if (!assigned) continue;
      // A token reaches a workflow from the secret store or from the run's
      // own automatic token, and from nowhere else — never as a literal.
      expect(line, `${file}: ${line.trim()}`).toMatch(/\$\{\{\s*(secrets|github)\./);
    }
    // And no 40-hex string outside a pinned `uses:`, no PAT prefixes.
    expect(yaml, `${file}: a GitHub token prefix`).not.toMatch(/gh[pousr]_[A-Za-z0-9]{16,}/);
  }
}

describe("every action is pinned to a commit, and every job asks for the least it needs", () => {
  it("no `uses:` names a tag or a branch — all of them name a 40-hex commit", () => {
    expect(workflowPaths.length, "no workflows to check").toBeGreaterThan(0);
    for (const file of workflowPaths)
      for (const line of readText(file).split("\n")) {
        const used = /uses:\s*(\S+)/.exec(line);
        if (!used) continue;
        const [, ref] = used;
        expect(ref, `${file}: ${line.trim()}`).toMatch(/^[^@]+@[0-9a-f]{40}$/);
        // And the version it was resolved from, so a person can read it.
        expect(line, `${file}: ${line.trim()} has no version comment`).toMatch(/#\s*v[0-9]+\.[0-9]+\.[0-9]+/);
      }
  });

  it("the workflow's floor is contents: read, and only the jobs that need more raise it", () => {
    for (const file of workflowPaths) {
      const yaml = readText(file);
      const top = yaml.slice(0, yaml.indexOf("jobs:"));
      expect(top, `${file}: no top-level permissions block`).toMatch(/^permissions:\s*$/m);
      expect(top, `${file}: the floor is not contents: read`).toMatch(/^permissions:\s*\n\s+contents: read\s*$/m);
      // Nothing above the jobs may hand out a write scope.
      expect(top, `${file}: a write scope above the jobs`).not.toMatch(/^\s+(pages|id-token|issues): write/m);
      // Every job states its own permissions rather than inheriting silently.
      // Jobs only: the keys under `on:` are triggers, not jobs.
      for (const job of jobNamesOf(yaml))
        expect(jobOf(yaml, job), `${file}: job "${job}" states no permissions`).toMatch(/^\s{4}permissions:/m);
    }
  });

  it("no secret is written into a workflow in plain text", expectNoSecretInPlainText);
});

/** Which data commit the site is built against, and whether it is real. */

// The green's first step itself, `npm run data:check`, run as it runs, so
// the step and the suite never disagree; a red shows what the step printed,
// its sentence and its remedy.
function expectDataCloneHoldsLockedCommit(): void {
  const words = String(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts["data:check"] ?? "").split(" ").filter(Boolean);
  expect(words[0], "package.json's data:check is not a node command").toBe("node");
  const run = spawnSync(process.execPath, words.slice(1), { cwd: root, encoding: "utf8" });
  expect(run.status, `${run.stdout}${run.stderr}`).toBe(0);
}

// Which commit each event and attempt builds, and every refusal, is the run
// module's, run as a process by `tests/data-commit.test.ts`; here, that the
// step runs exactly that and nothing beside it in shell.
function expectChoiceByChooseCommitAlone(): void {
  const choosing = stepsOf(jobOf(pages, "data-commit")).filter((step) => /^ {8}id: data$/m.test(step));
  expect(choosing, "data-commit has no step, or more than one, with id: data").toHaveLength(1);
  expect(stepRunLineOf(choosing[0]!)).toBe("node scripts/data-lock-run/data-lock-run.mjs choose-commit");
  expect(pages).toContain("ref: ${{ needs.data-commit.outputs.sha }}");
  // The payload is a stranger's string: it arrives through the environment,
  // never interpolated into a step's body, and the run module checks it for
  // 40 hex characters before anything is checked out (Security review,
  // 2026-09-08).
  expect(pages.match(/client_payload/g), "the payload is read anywhere but the step's environment")
    .toEqual(["client_payload"]);
  expect(choosing[0]).toContain("PAYLOAD_SHA: ${{ github.event.client_payload.sha }}");
}

// The run module runs on the node the suite runs on, set up by the one
// pinned commit every job uses.
function expectNode22BeforeRunModule(): void {
  const setupNodes = new Set([...pages.matchAll(/uses: (actions\/setup-node@\S+)/g)].map((match) => match[1]));
  expect(setupNodes.size, "the workflow's jobs set up node from more than one pinned commit, or none").toBe(1);
  const runningJobs = jobNamesOf(pages).filter((name) => stepsOf(jobOf(pages, name)).some(runsRunModule));
  expect(runningJobs, "a job that runs the run module is not found running it")
    .toEqual(expect.arrayContaining(["data-commit", "build", "pin", "report"]));
  for (const name of runningJobs) {
    const steps = stepsOf(jobOf(pages, name));
    const setup = steps.findIndex((step) => step.startsWith("uses: actions/setup-node@"));
    expect(setup, `${name} sets up no node`).toBeGreaterThanOrEqual(0);
    expect(steps[setup], `${name} sets up a node other than 22`).toMatch(/^ {8}with: \{ node-version: 22 \}$/m);
    expect(setup, `${name} runs the run module before it sets up node`).toBeLessThan(steps.findIndex(runsRunModule));
  }
}

/**
 * The lock names what was deployed, whichever attempt deployed it (Q478 on
 * #482). A full rerun builds the lock's own commit, because data-commit
 * chooses the newest data on a first attempt only; a rerun of the failed jobs
 * keeps data-commit's and build's outputs from the attempt that built, and
 * deploys what that attempt built. So pin keys on what was built against the
 * lock, never on the attempt.
 */
function expectLockFollowsWhatDeployed(): void {
  // data-commit's choice of the data commit reads the attempt; what it
  // makes of it is the run module's, run by `tests/data-commit.test.ts`.
  expect(pages).toContain("RUN_ATTEMPT: ${{ github.run_attempt }}");
  const job = (name: string) => pages.slice(pages.indexOf(`${LF}  ${name}:`));
  const pin = job("pin").slice(0, job("pin").indexOf(`${LF}  deploy:`));
  expect(pin, "no job writes the lock back").not.toBe("");
  expect(jobConditionOf(pin)).toBe(
    "(github.event_name == 'schedule' || github.event_name == 'repository_dispatch') && needs.build.outputs.built != needs.data-commit.outputs.locked",
  );
  // It is the only job with a write token, and the build has none.
  expect(pin).toContain("permissions:");
  expect(pin).toContain("contents: write");
  const build = job("build").slice(0, job("build").indexOf(`${LF}  pin:`));
  expect(build, "the build job can write to the repository").not.toMatch(/contents: write/);
}

/**
 * The deploy's write of the lock is the run module's `pin-built`, run as a
 * process by `tests/pin-and-report-steps.test.ts`; here, that the step runs
 * that alone, on the build's two outputs, and that the git commit and push
 * after it touch the lock only to add it, with a message read from what the
 * write handed on (Q283 on #359). Nothing runs after the push.
 */
function expectPinByPinBuiltThenCommitInShell(): void {
  const steps = stepsOf(jobOf(pages, "pin"));
  const writes = steps.filter((step) => /^ {8}id: pinned$/m.test(step));
  expect(writes, "the pin job has no step, or more than one, with id: pinned").toHaveLength(1);
  const at = steps.indexOf(writes[0]!);
  expect(stepRunLineOf(steps[at]!)).toBe("node scripts/data-lock-run/data-lock-run.mjs pin-built");
  expect(steps[at]).toContain("BUILT: ${{ needs.build.outputs.built }}");
  expect(steps[at]).toContain("VERSION: ${{ needs.build.outputs.version }}");
  expect(steps.length, "the pin job runs no step, or more than one, after its write").toBe(at + 2);
  const commit = steps[at + 1]!;
  expect(commit).toContain("PINNED_SHA: ${{ steps.pinned.outputs.sha }}");
  expect(commit).toContain("PINNED_VERSION: ${{ steps.pinned.outputs.version }}");
  expect(stepScriptOf(commit).split(LF).filter((line) => !line.startsWith("#"))).toEqual([
    'git config user.name "github-actions[bot]"',
    'git config user.email "41898282+github-actions[bot]@users.noreply.github.com"',
    "git add data.lock",
    'git commit -m "data.lock: built and deployed against $PINNED_SHA ($PINNED_VERSION)"',
    "git push",
  ]);
}

describe("the data commit is pinned, to a commit that exists", () => {
  // The lock's shape is the data-lock module's rule, asked through its entry.
  it("data.lock names a 40-hex sha and the dataset version it carried", () => {
    const lockText = readFileSync(join(root, "data.lock"), "utf8");
    expect(() => lockedShaOf(lockText), "data.lock names no single 40-hex sha").not.toThrow();
    expect(isDatasetVersion(parseLock(lockText).datasetVersion), "data.lock has no YYYY.MM.DD dataset version").toBe(true);
  });

  it("the data clone holds the lock's commit", expectDataCloneHoldsLockedCommit, 60000);

  it("data-commit chooses the data commit with the run module's choose-commit alone", expectChoiceByChooseCommitAlone);

  // Its outputs and refusals are the run module's, run by `tests/data-commit.test.ts`.
  it("build reads the commit and version it built with the run module's read-built-commit alone", () => {
    const built = stepsOf(jobOf(pages, "build")).filter((step) => /^ {8}id: built$/m.test(step));
    expect(built, "build has no step, or more than one, with id: built").toHaveLength(1);
    expect(stepRunLineOf(built[0]!)).toBe("node scripts/data-lock-run/data-lock-run.mjs read-built-commit");
  });

  it("every job that runs the run module sets up node 22 first, at the workflow's one pinned setup-node", expectNode22BeforeRunModule);

  it("the two newest-data triggers advance the lock to what was built, on whichever attempt deployed it", expectLockFollowsWhatDeployed);

  it("the pin job writes the lock with the run module's pin-built alone, then commits and pushes it in shell", expectPinByPinBuiltThenCommitInShell);
});

/**
 * `deploy run failed` (#117, decisions 3 to 5 and 13; site seam 8). A red
 * scheduled or dispatched deploy has nobody at the other end, so the `report`
 * job keeps one issue for it; a push and a hand dispatch have a person
 * watching, and keep nothing. What the run found is `deployFindingOf`'s
 * (`tests/deploy-finding.test.ts`); which runs keep the issue, and with what
 * token, lives only here in the YAML, so it is pinned here.
 */
const report = jobOf(pages, "report");

function expectReportOnlyIssuesWriter(): void {
  const writers = workflowPaths.flatMap((file) => {
    const yaml = readText(file);
    return jobNamesOf(yaml).filter((job) => /^\s+issues:\s*write\s*$/m.test(jobOf(yaml, job))).map((job) => `${basename(file)}: ${job}`);
  });
  expect(writers).toEqual(["pages.yml: report"]);
  // And it writes nowhere else.
  expect(report.match(/^\s+[a-z-]+:\s*write\s*$/gm)?.map((line) => line.trim())).toEqual(["issues: write"]);
}

/**
 * The data commit `data.lock` names has built and deployed once, so a
 * broken data master, or a dispatch naming no data commit at all, cannot
 * silence the report (#117, decision 2).
 */
function expectReportBuildsFromLockedCommit(): void {
  const steps = stepsOf(report);
  const dataCheckout = steps.find((step) => /^\s{10}repository: OytunOnal\/permit-rulebook-data$/m.test(step)) ?? "";
  expect(dataCheckout, "report checks out no data").toMatch(/^(?:name:.*\n\s{8})?uses: actions\/checkout@/);
  expect(checkoutRefOf(dataCheckout)).toBe("${{ steps.lock.outputs.sha }}");
  // The step that gives that sha reads it out of data.lock, through the run
  // module alone; its outputs and refusals are run by
  // `tests/pin-and-report-steps.test.ts`.
  const lockSteps = steps.filter((step) => /^ {8}id: lock$/m.test(step));
  expect(lockSteps, "report has no step, or more than one, with id: lock").toHaveLength(1);
  expect(stepRunLineOf(lockSteps[0]!)).toBe("node scripts/data-lock-run/data-lock-run.mjs read-locked-commit");
  // Never the run's own data checkout, never a dispatch's sha, in any step;
  // the job's `if:` reads the build's commit only to say whether to run.
  expect(steps.join("")).not.toMatch(/client_payload|steps\.data\.outputs|needs\.build\.outputs/);
  // Only the CLI is built, with no install script run beside the write token.
  expect(report).toMatch(/^\s+run: npm ci --ignore-scripts$/m);
  expect(report).toMatch(/^\s+run: npm run build:kept-issue$/m);
  expect(report).not.toMatch(/npm run (build|check)$/m);
}

/**
 * A red deploy reaches the repository's owner, named by the run and never
 * typed here (ruling 3 on #283), through the step's `env:` like every other
 * value, so no `run:` line writes an expression (ruling 11 on #341).
 */
function expectOwnerThroughEnvironment(): void {
  const keptIssueSteps = workflowPaths.flatMap((file) =>
    readText(file).split(/^(?= *- )/m).filter((step) => /^\s+-?\s*run: .*cli-kept-issue\.js /m.test(step)));
  expect(keptIssueSteps, "the deploy keeps one issue, deploy run failed: none is a call this case no longer finds, two or more a call it does not know")
    .toHaveLength(1);
  for (const step of keptIssueSteps) {
    expect(step).toMatch(/^\s+OWNER: \$\{\{ github\.repository_owner \}\}$/m);
    const command = /^\s+-?\s*run: (.*)$/m.exec(step)![1]!;
    expect(command).toContain('--owner "$OWNER"');
    expect(command).not.toContain("${{");
  }
}

describe("a red deploy nobody watches keeps deploy run failed", () => {
  it("report needs every job whose red counts, and hands each one's result to the finding", () => {
    expect(report, "pages.yml has no report job").not.toBe("");
    const needs = jobNeedsOf(report);
    expect([...needs].sort()).toEqual(["audit", "build", "data-check", "data-commit", "deploy", "pin"]);
    for (const job of needs) expect(report).toContain(`"${job}":"\${{ needs.${job}.result }}"`);
  });

  it("report runs whatever their result, on a scheduled or dispatched run's first attempt or an attempt that built other than the lock", () => {
    // `always()`: a red or cancelled job is what the report is there to say.
    // The exact string, since any other way to name an event could widen the
    // set past those two. A full rerun builds against data.lock's old data
    // and has a person watching, so it keeps nothing; a rerun of the failed
    // jobs that deploys the first attempt's newest data closes what that
    // attempt opened (Q480 on #482).
    expect(jobConditionOf(report)).toBe(
      "always() && (github.run_attempt == 1 || needs.build.outputs.built != needs.data-commit.outputs.locked) && (github.event_name == 'schedule' || github.event_name == 'repository_dispatch')",
    );
  });

  it("report is the only job with issues: write", expectReportOnlyIssuesWriter);

  it("report builds the kept-issue CLI from the data commit data.lock names", expectReportBuildsFromLockedCommit);

  it("hands every call that keeps an issue the run's owner through its step's environment", expectOwnerThroughEnvironment);
});

/**
 * The site's address is a literal in the deploy workflow, reviewed like any
 * code. A repository variable is a setting no review reads, and whoever can
 * write one would decide where the carry reads the live site from and which
 * host the canonical links and the sitemap name. So the deploy reads none.
 *
 * The declared set is GitHub's `vars` context, the one way a workflow reads a
 * repository variable. The address's value is not asserted, so a domain change
 * stays a one-line edit.
 */
describe("the site's address is reviewed code", () => {
  const REPOSITORY_VARIABLE_CONTEXTS = ["vars"];

  it("the deploy reads no repository variable", () => {
    for (const context of REPOSITORY_VARIABLE_CONTEXTS) {
      // A property read (`vars.X`, `vars['X']`), which an `if:` may hold with
      // no `${{ }}` around it, or the context named anywhere inside an
      // expression, where `toJSON(vars)` reads every variable at once.
      const contextReadPattern = new RegExp(`\\b${context}\\s*[.[]|\\$\\{\\{(?:(?!\\}\\}).)*\\b${context}\\b`);
      const lines = pages.split(LF).filter((line) => contextReadPattern.test(line)).map((line) => line.trim());
      expect(lines, `pages.yml reads the \`${context}\` context`).toEqual([]);
    }
  });
});
