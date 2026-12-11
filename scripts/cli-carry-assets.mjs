// @level presentation
/**
 * The carry's words in the deploy log: what the step says about one run of
 * `carry-assets/carry.mjs`, which decides and hands back data. The command,
 * `carry-assets.mjs`, prints what this returns.
 */
import { ATTESTED_REASONS, DECLINED, DIGESTS_NAME, LIVE_PAGE_REASONS, MAX_NAME } from "./carry-assets/carry.mjs";
import { wordBoundedList, flattenToOneLine, wordError, shortenForLog, pickWordForCount } from "./log-wording.mjs";

/**
 * Every line the step prints about one run, in order: whether this build's
 * digest list was published, then what the run carried and left behind, and
 * its outcome.
 */
export function makeCarryLogLines(result, { dryRun }) {
  return [...makeDigestListLines(result.digestList), ...makeRunLogLines(result, result.outcome, { dryRun })];
}

/**
 * The lines that say whether this build's digest list was published.
 *
 * There is nothing to say when there is no build: the carry refuses the same
 * absence by name and its line is the whole of what happened. A directory
 * that is real and cannot be written into is a different thing, and keeps the
 * publish's own failure line.
 *
 * @param {import("./carry-assets/carry.mjs").DigestListPublish} digestList
 */
function makeDigestListLines(digestList) {
  switch (digestList.status) {
    case "no build": return [];
    case "dry run": return [`would publish ${DIGESTS_NAME} for the next deploy`];
    case "published": return [`published ${DIGESTS_NAME}: ${digestList.count} asset(s) this build made, for the next deploy to check against`];
    // An annotation, because a plain line here is invisible: on a deploy whose
    // page names are all already built, this run has nothing missing and
    // nothing to say, so a failed publish reads exactly like a healthy deploy
    // — while the NEXT deploy is guaranteed to carry nothing, which is the
    // window this step exists to close.
    default: return [flattenToOneLine(`::warning::could not publish ${DIGESTS_NAME} — ${wordError(digestList.error)}; the next deploy has nothing to check a carried byte against, so it will carry nothing and the window is open on it`)];
  }
}

/**
 * What the step says about one run, each line through `flattenToOneLine`: what it
 * carried, what it could not, the counted line, and the verdict on `outcome`
 * (`carry-assets/outcome/outcome.mjs`'s, where when it ends quiet is decided).
 *
 * Anything but nothing to do is a `::warning::` on the run summary, as the
 * IndexNow step already uses for "nothing sent", and each says which it is.
 * The failed digest publish is annotated where it is worded, in
 * `makeDigestListLines`.
 */
function makeRunLogLines(record, outcome, { dryRun }) {
  const lines = [];
  for (const { name, bytes, sha256 } of record.carried) {
    lines.push(flattenToOneLine(`${dryRun ? "would carry" : "carried"} ${name}  ${bytes} bytes  sha256:${sha256}`));
  }
  for (const declined of record.declined) lines.push(flattenToOneLine(`could not carry ${makeDeclinedLine(declined)}`));
  for (const problem of record.problems) lines.push(flattenToOneLine(`could not carry ${wordProblem(problem)}`));
  // Where the page came from, and only ever the parse: `where` is `from` — set
  // the moment `new URL` succeeds — whenever there is one, so this names a host
  // exactly when a request was built for one. With no parse there is no
  // address to report, so what is printed is the phrase the bail that ended
  // the run chose for itself; the lines above have already said why.
  lines.push(flattenToOneLine(
    `${record.carried.length} asset(s) ${dryRun ? "would be carried" : "carried"} `
    + `from ${record.where}, `
    + `${record.alreadyBuilt.length} already in this build, ${record.declined.length + record.problems.length} left behind`,
  ));
  return [...lines, ...makeVerdictLines(outcome)];
}

/**
 * The reference a declined one is shown as: the file name when that is what
 * was too long, else the reference. Every value a declined reference's line
 * prints is BOUNDED by `shortenForLog`, never whole: a page names strings of
 * its own choosing, and a log line is the deploy's.
 */
function shortenReference(declined) {
  return shortenForLog(declined.reason === DECLINED.nameTooLong ? declined.name : declined.ref);
}

/** What a declined reference is, after "it", by its reason code. */
const WHY_DECLINED = {
  [DECLINED.notAUrl]: () => "is not a URL",
  [DECLINED.foreignOrigin]: ({ origin }) => `names ${shortenForLog(origin)}, which is not this site`,
  [DECLINED.nameTooLong]: () => `is longer than ${MAX_NAME} characters, so this deploy publishes nothing under it`,
  [DECLINED.notPlainName]: () => "is not a plain file name, so this deploy publishes nothing under it",
  [DECLINED.offPath]: ({ path, target }) => `resolves to ${shortenForLog(path)}, not to this deploy's ${shortenForLog(target)}`,
};

/** The line one declined reference gets: what it is shown as, and why it is not carried. */
function makeDeclinedLine(declined) {
  return `${shortenReference(declined)}: it ${WHY_DECLINED[declined.reason](declined)}`;
}

/** Each of the live page's reasons as a sentence, made from the values its problem carries. */
const LIVE_PAGE_SENTENCES = new Map([
  [LIVE_PAGE_REASONS.pageUnanswered, ({ pageUrl, why }) => `the live page ${pageUrl}: ${why}`],
  [LIVE_PAGE_REASONS.pageNotOk, ({ pageUrl, status }) => `the live page ${pageUrl}: answered ${status}`],
  [LIVE_PAGE_REASONS.pageBodyUnread, ({ pageUrl, why }) => `the live page ${pageUrl}: its body ${why}`],
  [LIVE_PAGE_REASONS.referencesPastCeiling, ({ count }) => `the ${count} further reference(s) this page named: each refused unread`],
]);

/**
 * Each of the carry's reasons for leaving an asset behind as a sentence, made
 * from the values its problem carries.
 *
 * `shortenForLog` on the type for the same reason as on every reference, one
 * population over: a `content-type` is a string the ORIGIN chose and this
 * step did not write, bounded by nothing but Node's header limit and reachable
 * once per asset, twenty times a run. `flattenToOneLine` already means it cannot start
 * a line of its own, so what `shortenForLog` saves is a deploy log somebody can read.
 */
const ATTESTED_SENTENCES = new Map([
  [ATTESTED_REASONS.unanswered, ({ name, why }) => `${name}: ${why}`],
  [ATTESTED_REASONS.notOk, ({ name, status }) => `${name}: answered ${status}`],
  [ATTESTED_REASONS.notCarriable, ({ name, contentType }) => `${name}: answered 200 as ${contentType ? shortenForLog(contentType) : "no content type"}`],
  [ATTESTED_REASONS.bodyUnread, ({ name, why }) => `${name}: its body ${why}`],
  [ATTESTED_REASONS.emptyBody, ({ name }) => `${name}: answered 200 with an empty body`],
  [ATTESTED_REASONS.digestMismatch, ({ name, byteCount, digest, recordedDigest }) =>
    `${name}: its ${byteCount} bytes are sha256:${digest}, not the sha256:${recordedDigest} the build that published this page recorded`],
  [ATTESTED_REASONS.unwritable, ({ name, error }) => `${name}: it could not be written — ${wordError(error)}`],
  [ATTESTED_REASONS.pastCeiling, ({ names, ceiling }) => `${wordBoundedList(names)}: this run had already asked the origin for its ceiling of ${ceiling} assets`],
  [ATTESTED_REASONS.pastBudget, ({ names, budgetMs }) => `${wordBoundedList(names)}: the run's ${budgetMs} ms budget was spent`],
]);

/**
 * One problem of the record as the words after "could not carry". The live
 * page's and the carry's are reason codes, worded here; the other phases still
 * hand over their sentences. A reason with no words here is named rather than
 * thrown on, because this step may not fail the deploy.
 */
function wordProblem(problem) {
  if (typeof problem === "string") return problem;
  const sentence = LIVE_PAGE_SENTENCES.get(problem.reason) ?? ATTESTED_SENTENCES.get(problem.reason);
  return sentence ? sentence(problem) : `anything: the reason "${problem.reason}" has no words in cli-carry-assets.mjs`;
}

/** The annotations that say which of the three outcomes happened; none on the quiet one. */
function makeVerdictLines(outcome) {
  if (outcome.kind === "nothing to do") return [];
  if (outcome.kind === "could not look") {
    return [flattenToOneLine(
      "::warning::could not read the live page, so this deploy does not know whether a reader holding it"
      + ` still finds its assets: ${outcome.why === undefined ? "no reason was given" : wordProblem(outcome.why)}`,
    )];
  }
  const { noReferenceMatched, lacking, unserved } = outcome;
  const lines = [];
  if (noReferenceMatched) {
    lines.push(flattenToOneLine(
      "::warning::the live page answered 200 and references none of this deploy's assets"
      + " — every page of ours that is cached names them, so nothing here was checked against a page this site published",
    ));
  }
  if (lacking.length) {
    lines.push(flattenToOneLine(
      `::warning::the live page references ${wordBoundedList(lacking)}, which this build does not have`
      + ` — a reader holding that page asks for ${pickWordForCount(lacking.length, "it", "them")} and gets a 404`,
    ));
  }
  if (unserved.length) {
    const count = unserved.length;
    lines.push(flattenToOneLine(
      `::warning::the live page references ${wordBoundedList(unserved.map(shortenReference))}, which ${pickWordForCount(count, "does", "do")} not resolve to this deploy's assets`
      + ` — a reader holding that page asks for ${pickWordForCount(count, "that URL", "those URLs")} and gets a 404, and this step does not carry ${pickWordForCount(count, "it", "them")}`,
    ));
  }
  return lines;
}

/**
 * The floor's line: whatever got past the flow and the command, as the one
 * line the step prints before it exits 0. Through `flattenToOneLine` like every other
 * print, and this one most of all: it is the single site where a message
 * nobody here wrote arrives, so it is the last place that should be able to
 * start a line of its own.
 *
 * @param {unknown} error
 */
export const makeGiveUpLine = (error) => flattenToOneLine(`could not carry anything: ${wordError(error)}`);
