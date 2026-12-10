// @level presentation
/**
 * The carry's words in the deploy log: what the step says about one run of
 * `carry-assets/carry.mjs`, which decides and hands back data. The command,
 * `carry-assets.mjs`, prints what this returns.
 */
import { DIGESTS_NAME } from "./carry-assets/carry.mjs";
import { oneLine, sentenceOfError } from "./log-wording.mjs";

/**
 * Every line the step prints about one run, in order: whether this build's
 * digest list was published, then the run's outcome.
 *
 * @param {{ digestList: import("./carry-assets/carry.mjs").DigestListPublish, outcomeLines: string[] }} result
 */
export function carryLogLinesOf(result) {
  return [...digestListLinesOf(result.digestList), ...result.outcomeLines];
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
function digestListLinesOf(digestList) {
  switch (digestList.status) {
    case "no build": return [];
    case "dry run": return [`would publish ${DIGESTS_NAME} for the next deploy`];
    case "published": return [`published ${DIGESTS_NAME}: ${digestList.count} asset(s) this build made, for the next deploy to check against`];
    // An annotation, because a plain line here is invisible: on a deploy whose
    // page names are all already built, this run has nothing missing and
    // nothing to say, so a failed publish reads exactly like a healthy deploy
    // — while the NEXT deploy is guaranteed to carry nothing, which is the
    // window this step exists to close.
    default: return [oneLine(`::warning::could not publish ${DIGESTS_NAME} — ${sentenceOfError(digestList.error)}; the next deploy has nothing to check a carried byte against, so it will carry nothing and the window is open on it`)];
  }
}

/**
 * The floor's line: whatever got past the flow and the command, as the one
 * line the step prints before it exits 0. Through `oneLine` like every other
 * print, and this one most of all: it is the single site where a message
 * nobody here wrote arrives, so it is the last place that should be able to
 * start a line of its own.
 *
 * @param {unknown} error
 */
export const giveUpLineOf = (error) => oneLine(`could not carry anything: ${sentenceOfError(error)}`);
