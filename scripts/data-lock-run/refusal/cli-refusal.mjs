// @level presentation
/**
 * A refused run's words: one JSON error line, as `data:check`'s red prints,
 * and under GitHub Actions also an `::error::` line with the same reason, so
 * the refusal shows on the run's page. Every word of a refusal is here: the
 * sentence of each declared reason code, the `data-lock` module's and the run
 * module's, the command that remedies it where one does, and the words of
 * each act refused. It reads, runs and prints nothing; the run entry prints
 * what it makes.
 */

/**
 * Each declared reason's sentence, by its code; a code is the text its set
 * declares (`data-lock`'s rules and `run-refusals.mjs`), keyed here as it
 * stands since this level reaches neither file.
 */
const REASON_WORDS = new Map([
  ["clone-head-not-a-sha", "the data clone's HEAD is not a commit of 40 lower-case hex characters"],
  ["lock-names-no-single-sha", "the lock names no single 40-hex sha (run npm run data:pin and commit it)"],
  ["pinned-commit-not-a-sha", "the commit is not 40 lower-case hex characters"],
  ["pinned-version-not-a-dataset-version", "the dataset version is not YYYY.MM.DD"],
  ["lock-lines-not-one-each", "the lock has not exactly one sha= line and one dataset_version= line to write"],
  ["data-folder-not-plain", "the manifest names no plain folder for the data"],
  ["chosen-commit-not-a-sha", "the run chose no 40-hex data commit"],
  ["no-subcommand", "the first argument names no subcommand"],
  ["lock-option-no-path", "--lock names no path (--lock <path>)"],
  ["clone-option-no-path", "--clone names no path (--clone <path>)"],
  ["no-step-outputs-file", "GITHUB_OUTPUT names no file, so the step's outputs have nowhere to go"],
  ["no-data-dir", "DATA_DIR names no folder, so the data clone the build checked out cannot be read"],
  ["data-names-no-dataset-version", "the data names no YYYY.MM.DD dataset version"],
]);

/** The words a refusal opens with, by the code of the act refused. */
const CONTEXT_WORDS = new Map([
  ["chosen-commit", "no data commit is chosen"],
  ["built-commit", "a built commit is refused"],
  ["locked-commit", "a locked commit is refused"],
  ["pinned-lock", "a pinned lock is refused"],
  ["command-line", "the command line is refused"],
  ["step-outputs", "the step's outputs are refused"],
  ["build-read", "the build's data commit is refused"],
]);

/** The words `code` has in `words`; a code with none is a bug, so it throws naming the code. */
function lookUpWords(words, code) {
  const found = words.get(code);
  if (found === undefined) throw new Error(`no words for the refusal code ${code}`);
  return found;
}

/** The sentence of the declared reason `reason`, a reason code. */
export const wordReason = (reason) => lookUpWords(REASON_WORDS, reason);

/** The words of a `LockRefusal`, from its codes: what was refused, then why. */
export function wordLockRefusal({ reason, context }) {
  const why = wordReason(reason);
  return context === undefined ? why : `${lookUpWords(CONTEXT_WORDS, context)}: ${why}`;
}

/** `text` as a workflow command's data: GitHub's own escapes, so a line break cannot start a command of its own. */
const escapeAnnotationData = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");

/** The report of a run refused with `words`, exit code 1; `isUnderActions` adds the annotation line. */
export function makeRefusalReport(words, { isUnderActions }) {
  return {
    err: [JSON.stringify({ level: "error", msg: words })],
    out: isUnderActions ? [`::error::${escapeAnnotationData(words)}`] : [],
    exitCode: 1,
  };
}
