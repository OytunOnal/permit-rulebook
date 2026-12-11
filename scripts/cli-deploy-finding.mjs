// @level presentation
/**
 * The words of `deploy run failed` (#117, decision 13): turns the deploy's
 * finding, `deploy-finding.mjs`'s, into the data package's `RunFinding`,
 * which `main-deploy-finding.mjs` prints for the kept-issue CLI. The words
 * are the deploy's own, so they live in the site. It reads, runs and prints
 * nothing.
 *
 * @typedef {import("permit-rulebook-data/kept-issue").RunFinding} RunFinding
 * @typedef {import("./deploy-finding.mjs").DeployFinding} DeployFinding
 * @typedef {import("./deploy-finding.mjs").UnreadReason} UnreadReason
 */
import { JOB_RESULTS_LIMIT } from "./deploy-finding.mjs";

/** The issue's words. `jobsNotPassed` leads the one line that names the jobs. */
export const DEPLOY_FINDING_WORDS = {
  red: "A scheduled or dispatched deploy, which nobody watches, did not finish green.",
  jobsNotPassed: "Jobs that did not pass: ",
  published: "Today's page was published.",
  notPublished: "Today's page was not published.",
  unread: "The report could not read what the run found, so it cannot say the deploy is green: ",
  /** Why the report could not read the run, each ending the `unread` line. */
  unreadReasons: {
    tooLong: `the jobs' results are longer than ${JOB_RESULTS_LIMIT} characters`,
    notJson: "the jobs' results are not JSON",
    notAnObject: "the jobs' results are not an object",
    /** @param {string} job */
    noKnownResult: (job) => `the job ${job} has no known result`,
    noRunUrl: "the run's address is empty",
  },
  closing: "Closed by a green scheduled or dispatched deploy.",
  run: "Run: ",
};

/**
 * The kept-issue CLI's finding: a green's closing line linking the run, or a
 * red's body. What could not be read is red too, saying why, and links the
 * run when there is one.
 *
 * @param {DeployFinding} finding
 * @returns {RunFinding}
 */
export function makeRunFinding(finding) {
  const runLine = `${DEPLOY_FINDING_WORDS.run}${finding.runUrl}`;
  if (finding.kind === "green") return { kind: "green", closing: `${DEPLOY_FINDING_WORDS.closing} ${runLine}` };
  if (finding.kind === "unread") {
    const unreadLine = `${DEPLOY_FINDING_WORDS.unread}${wordUnreadReason(finding.reason)}.`;
    return makeRedBody(finding.reason.code === "noRunUrl" ? [unreadLine] : [unreadLine, runLine]);
  }
  const jobsAndResultsText = finding.jobsNotPassed.map(({ job, result }) => `${job} (${result})`).join(", ");
  const publishedLine = finding.published ? DEPLOY_FINDING_WORDS.published : DEPLOY_FINDING_WORDS.notPublished;
  return makeRedBody([`${DEPLOY_FINDING_WORDS.jobsNotPassed}${jobsAndResultsText}`, publishedLine, runLine]);
}

/**
 * A red finding whose body is the red lead, then `lines`.
 *
 * @param {string[]} lines
 * @returns {RunFinding}
 */
const makeRedBody = (lines) => ({ kind: "red", body: [DEPLOY_FINDING_WORDS.red, ...lines].join("\n") });

/**
 * @param {UnreadReason} reason
 * @returns {string}
 */
const wordUnreadReason = (reason) =>
  reason.code === "noKnownResult" ? DEPLOY_FINDING_WORDS.unreadReasons.noKnownResult(reason.job) : DEPLOY_FINDING_WORDS.unreadReasons[reason.code];
