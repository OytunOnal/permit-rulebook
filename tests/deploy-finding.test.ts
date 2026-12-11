import { describe, expect, it } from "vitest";
import { makeRunFinding } from "../scripts/cli-deploy-finding.mjs";
import { type DeployFinding, makeDeployFinding } from "../scripts/deploy-finding.mjs";
import { listJobNeeds, readJob, pagesYaml as pages } from "./workflow-text.js";

/**
 * The deploy's finding (#117, decision 13; site seam 7): what a scheduled or
 * dispatched run tells `deploy run failed`, from the results of the jobs the
 * report waits on. `makeDeployFinding` decides it as data; `makeRunFinding` words
 * it as the kept-issue CLI's finding.
 */

// A run address shaped like the one the workflow hands over, so each finding's link is checked against it.
const RUN_URL = "https://github.com/OytunOnal/permit-rulebook/actions/runs/123";

/** The report's input: each job's result, as the workflow hands it over. */
const composeResults = (results: Record<string, string>): string => JSON.stringify(results);

// Every job the report waits on, passed: each case changes from here only the jobs it is about.
const ALL_PASSED = {
  "data-commit": "success", "data-check": "success", build: "success", deploy: "success", pin: "success", audit: "success",
};

// The cases below name each job in ALL_PASSED; the workflow decides which
// jobs the report waits on, so the two are held equal.
describe("the cases follow the workflow", () => {
  it("the cases read every job the report waits on, and no other", () => {
    expect(Object.keys(ALL_PASSED).sort()).toEqual(listJobNeeds(readJob(pages, "report")).sort());
  });
});

/** The red finding of these results, or a failure saying the finding was not red. */
function readRedFinding(results: string) {
  const finding = makeDeployFinding(results, RUN_URL);
  if (finding.kind !== "red") expect.fail(`the finding is ${finding.kind}, not red`);
  return finding;
}

/** The jobs a red finding names as not passed, in its order. */
const listJobsNotPassed = (results: string): string[] => readRedFinding(results).jobsNotPassed.map(({ job }) => job);

describe("a green deploy closes the issue", () => {
  it("green when every job passed, linking the run", () => {
    expect(makeDeployFinding(composeResults(ALL_PASSED), RUN_URL)).toEqual({ kind: "green", runUrl: RUN_URL });
  });

  // `pin` is skipped whenever the run built the data commit the lock already names.
  it("green when pin was skipped by design", () => {
    expect(makeDeployFinding(composeResults({ ...ALL_PASSED, pin: "skipped" }), RUN_URL).kind).toBe("green");
  });
});

describe("a red deploy names what went red", () => {
  it.each(Object.keys(ALL_PASSED))("red when %s failed, naming it alone with its result, the run linked", (job) => {
    const finding = readRedFinding(composeResults({ ...ALL_PASSED, [job]: "failure" }));
    expect(finding.jobsNotPassed).toEqual([{ job, result: "failure" }]);
    expect(finding.runUrl).toBe(RUN_URL);
  });

  it("red when a job was cancelled", () => {
    expect(listJobsNotPassed(composeResults({ ...ALL_PASSED, audit: "cancelled" }))).toEqual(["audit"]);
  });

  // A failed build skips the deploy and the pin behind it: the deploy did not
  // run, which the issue says; the pin's skip is its own design.
  it("names every job that did not pass, a deploy skipped behind a red build among them", () => {
    expect(listJobsNotPassed(composeResults({ ...ALL_PASSED, build: "failure", deploy: "skipped", pin: "skipped", audit: "failure" })))
      .toEqual(["build", "deploy", "audit"]);
  });

  // A red choice of the data commit skips every job that reads it.
  it("names a red data-commit and the jobs skipped behind it, in the run's order", () => {
    const skippedBehind = { "data-check": "skipped", build: "skipped", deploy: "skipped", pin: "skipped" };
    expect(listJobsNotPassed(composeResults({ ...ALL_PASSED, "data-commit": "failure", ...skippedBehind })))
      .toEqual(["data-commit", "data-check", "build", "deploy"]);
  });
});

/**
 * The results cross from the workflow into this module, so they are read
 * before they are believed: what cannot be read is never green (#117,
 * decision 13; Security).
 */
describe("results the report cannot read give unread, never green", () => {
  it.each([
    ["not JSON", "{build: success", { code: "notJson" }],
    ["JSON that is not an object", "[\"success\"]", { code: "notAnObject" }],
    ["null", "null", { code: "notAnObject" }],
    ["a job missing", composeResults({ deploy: "success", pin: "success", audit: "success" }), { code: "noKnownResult", job: "data-commit" }],
    ["the data check missing", composeResults(Object.fromEntries(Object.entries(ALL_PASSED).filter(([job]) => job !== "data-check"))),
      { code: "noKnownResult", job: "data-check" }],
    ["an unknown result", composeResults({ ...ALL_PASSED, deploy: "neutral" }), { code: "noKnownResult", job: "deploy" }],
    ["a result that is not text", JSON.stringify({ ...ALL_PASSED, audit: 0 }), { code: "noKnownResult", job: "audit" }],
    ["text far longer than every job's result", composeResults({ ...ALL_PASSED, padding: "x".repeat(10_000) }), { code: "tooLong" }],
  ])("%s", (_case, results, reason) => {
    expect(makeDeployFinding(results, RUN_URL)).toEqual({ kind: "unread", reason, runUrl: RUN_URL });
  });
});

describe("a run the report cannot link gives unread, never a green that links nothing", () => {
  it("an empty run address, though every job passed", () => {
    expect(makeDeployFinding(composeResults(ALL_PASSED), "")).toEqual({ kind: "unread", reason: { code: "noRunUrl" }, runUrl: "" });
  });
});

describe("a red deploy says whether today's page was published, by the deploy job's result", () => {
  it("published when the deploy job passed and another went red", () => {
    expect(readRedFinding(composeResults({ ...ALL_PASSED, audit: "failure" })).published).toBe(true);
    expect(readRedFinding(composeResults({ ...ALL_PASSED, pin: "failure" })).published).toBe(true);
  });

  it.each(["failure", "cancelled", "skipped"])("not published when the deploy job ended %s", (result) => {
    expect(readRedFinding(composeResults({ ...ALL_PASSED, deploy: result })).published).toBe(false);
  });
});

/**
 * The words of `deploy run failed`, from the finding the run made. The
 * expected bodies are written out, so a change to the issue's wording is
 * read here once.
 */
describe("the kept issue's words for a green or a red", () => {
  it("a green closes with the closing line and the run", () => {
    expect(makeRunFinding({ kind: "green", runUrl: RUN_URL })).toEqual({
      kind: "green",
      closing: `Closed by a green scheduled or dispatched deploy. Run: ${RUN_URL}`,
    });
  });

  it("a red names each job with its result, whether today's page was published, and the run", () => {
    const finding: DeployFinding = { kind: "red", jobsNotPassed: [{ job: "build", result: "failure" }, { job: "deploy", result: "skipped" }], published: false, runUrl: RUN_URL };
    expect(makeRunFinding(finding)).toEqual({
      kind: "red",
      body: [
        "A scheduled or dispatched deploy, which nobody watches, did not finish green.",
        "Jobs that did not pass: build (failure), deploy (skipped)",
        "Today's page was not published.",
        `Run: ${RUN_URL}`,
      ].join("\n"),
    });
  });

  it("a red whose deploy passed says today's page was published", () => {
    const finding: DeployFinding = { kind: "red", jobsNotPassed: [{ job: "audit", result: "failure" }], published: true, runUrl: RUN_URL };
    expect(makeRunFinding(finding)).toEqual({
      kind: "red",
      body: [
        "A scheduled or dispatched deploy, which nobody watches, did not finish green.",
        "Jobs that did not pass: audit (failure)",
        "Today's page was published.",
        `Run: ${RUN_URL}`,
      ].join("\n"),
    });
  });
});

describe("the kept issue's words when the run could not be read", () => {
  it.each([
    [{ code: "tooLong" }, "the jobs' results are longer than 1024 characters"],
    [{ code: "notJson" }, "the jobs' results are not JSON"],
    [{ code: "notAnObject" }, "the jobs' results are not an object"],
    [{ code: "noKnownResult", job: "audit" }, "the job audit has no known result"],
  ] as const)("unread %j is red, says why, and links the run", (reason, why) => {
    expect(makeRunFinding({ kind: "unread", reason, runUrl: RUN_URL })).toEqual({
      kind: "red",
      body: [
        "A scheduled or dispatched deploy, which nobody watches, did not finish green.",
        `The report could not read what the run found, so it cannot say the deploy is green: ${why}.`,
        `Run: ${RUN_URL}`,
      ].join("\n"),
    });
  });

  it("a run with no address is red, saying so, with no run line", () => {
    expect(makeRunFinding({ kind: "unread", reason: { code: "noRunUrl" }, runUrl: "" })).toEqual({
      kind: "red",
      body: [
        "A scheduled or dispatched deploy, which nobody watches, did not finish green.",
        "The report could not read what the run found, so it cannot say the deploy is green: the run's address is empty.",
      ].join("\n"),
    });
  });
});
