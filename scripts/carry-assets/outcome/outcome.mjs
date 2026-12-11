// @level domain
/**
 * Which of the three outcomes one run ended in, as data; the words for each
 * are `scripts/cli-carry-assets.mjs`'s.
 *
 * WHEN THIS STEP ENDS QUIET — the rule, in the one place it is decided.
 * Nothing downstream reads this step's output, so the run summary is where a
 * reader's broken page is predicted or nowhere.
 *
 * THREE OUTCOMES, and they are the whole of what this step says about the page
 * a reader is holding: nothing to do · could not look · looked and something
 * is still missing. It ends quiet only on the first. The third has three
 * shapes, each its own field because each is a different thing that page needs
 * and does not have — a file this build lacks, a URL this deploy does not
 * publish, or any evidence at all that what answered was a page this site
 * published. Three shapes, one outcome; a page can be wrong in more than one of
 * these ways at once and each is worth saying.
 *
 * The failed digest publish is not one of these three because it is not about
 * this page at all — its subject is the NEXT deploy, which without a list has
 * nothing to check a carried byte against.
 *
 * @typedef {{ kind: "nothing to do" }
 *   | { kind: "could not look", why: string | { reason: string } | undefined }
 *   | { kind: "still missing", noReferenceMatched: boolean, lacking: string[], unserved: { reason: string, ref: string }[] }} CarryOutcome
 */

/**
 * The outcome of the run `record` describes: `why` is the run's last problem
 * when it could not look; when something is still missing, `noReferenceMatched`
 * says the page referenced none of this deploy's assets, `lacking` names what
 * the page references and this build does not have, and `unserved` the
 * references this deploy does not serve, each with its reason code as
 * `readAssetNames` hands it back.
 *
 * @returns {CarryOutcome}
 */
export function classifyOutcome(record) {
  if (!record.looked) return { kind: "could not look", why: record.problems.at(-1) };
  const lacking = record.needed.filter((name) => !record.carried.some((asset) => asset.name === name));
  const unserved = record.unserved;
  // A page whose every reference is unserved is both no reference matching and
  // an unserved one, and that is the intended reading of two true things
  // rather than one predicate being loose. Counting `unserved` in with
  // `alreadyBuilt` and `needed` would still catch a proxy notice, because a
  // page referencing nothing has no unserved reference either; what it would
  // cost is this page, which would then report only that one URL 404s and
  // withhold the other half, that NOTHING on it matched this deploy, which is
  // the evidence that the page answering may not be ours at all. Two
  // questions, two answers, and neither answers the other.
  const noReferenceMatched = record.alreadyBuilt.length + record.needed.length === 0;
  const allFound = !noReferenceMatched && lacking.length === 0 && unserved.length === 0;
  if (allFound) return { kind: "nothing to do" };
  return { kind: "still missing", noReferenceMatched, lacking, unserved };
}
