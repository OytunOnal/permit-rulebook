// @level domain
/**
 * What a scheduled or dispatched deploy found, as data (#117, decision 13):
 * green, red with the jobs that did not pass, or unread with why. Its words
 * for `deploy run failed` are `cli-deploy-finding.mjs`'s.
 *
 * @typedef {{ code: "tooLong" | "notJson" | "notAnObject" | "noRunUrl" } | { code: "noKnownResult", job: string }} UnreadReason
 * @typedef {{ job: string, result: string }} JobNotPassed
 * @typedef {{ kind: "green", runUrl: string }
 *   | { kind: "red", jobsNotPassed: JobNotPassed[], published: boolean, runUrl: string }
 *   | { kind: "unread", reason: UnreadReason, runUrl: string }} DeployFinding
 */

/** The jobs whose red counts, in the run's order. IndexNow never reddens the run. */
const DEPLOY_JOBS = ["data-commit", "data-check", "build", "deploy", "pin", "audit"];

/** `pin` is skipped whenever the run built the data commit the lock already names. */
const SKIPPED_BY_DESIGN = ["pin"];

/** Every result GitHub gives a job; anything else is results not read. */
const GITHUB_JOB_RESULT_WORDS = ["success", "failure", "cancelled", "skipped"];

/** Six job names and their results are well under this; longer text is not theirs. */
export const JOB_RESULTS_LIMIT = 1024;

/**
 * The deploy's finding for its jobs' results: green only when each passed
 * or was skipped by design; red naming the others with their results, and
 * whether today's page was published; unread when the results cannot be
 * read, or the run has no address, since a green must link the run that
 * closed the issue.
 *
 * @param {string} jobResults JSON: each job's name to its result
 * @param {string} runUrl the run the finding links
 * @returns {DeployFinding}
 */
export function makeDeployFinding(jobResults, runUrl) {
  if (runUrl === "") return { kind: "unread", reason: { code: "noRunUrl" }, runUrl };
  const reading = readJobResults(jobResults);
  if (reading.kind === "unread") return { kind: "unread", reason: reading.reason, runUrl };
  const { results } = reading;
  const jobsNotPassed = DEPLOY_JOBS.filter((job) => !hasPassed(job, results[job])).map((job) => ({ job, result: results[job] }));
  if (jobsNotPassed.length === 0) return { kind: "green", runUrl };
  return { kind: "red", jobsNotPassed, published: results.deploy === "success", runUrl };
}

/**
 * @param {string} job
 * @param {string} result
 */
const hasPassed = (job, result) => result === "success" || (result === "skipped" && SKIPPED_BY_DESIGN.includes(job));

/**
 * Whether parsed JSON is an object of named values: not null, not an array.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
const isJsonObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Each deploy job's result, or why the text does not hold them.
 *
 * @param {string} text
 * @returns {{ kind: "read", results: Record<string, string> } | { kind: "unread", reason: UnreadReason }}
 */
function readJobResults(text) {
  if (text.length > JOB_RESULTS_LIMIT) return { kind: "unread", reason: { code: "tooLong" } };
  let results;
  try {
    results = JSON.parse(text);
  } catch {
    return { kind: "unread", reason: { code: "notJson" } };
  }
  if (!isJsonObject(results)) return { kind: "unread", reason: { code: "notAnObject" } };
  const jobWithNoKnownResult = DEPLOY_JOBS.find((job) => !GITHUB_JOB_RESULT_WORDS.includes(results[job]));
  if (jobWithNoKnownResult) return { kind: "unread", reason: { code: "noKnownResult", job: jobWithNoKnownResult } };
  return { kind: "read", results };
}
