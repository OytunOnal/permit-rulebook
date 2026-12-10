// @level presentation
/**
 * What the log says about a reference the live page named that is not one of
 * this deploy's assets: the sentence for each of `DECLINED`'s reasons.
 *
 * Every value printed is BOUNDED by `shortenForLog`, never the reference
 * whole: a page names strings of its own choosing, and a log line is the
 * deploy's.
 */
import { DECLINED, MAX_NAME } from "../generation/asset-names.mjs";
import { shortenForLog } from "../../log-wording.mjs";

/** The reference a declined one is shown as: the file name when that is what was too long, else the reference, cut. */
function shownReferenceOf(declined) {
  return shortenForLog(declined.reason === DECLINED.nameTooLong ? declined.name : declined.ref);
}

/** What a declined reference is, after "it", by its reason. */
const WHY_OF = {
  [DECLINED.notAUrl]: () => "is not a URL",
  [DECLINED.foreignOrigin]: ({ origin }) => `names ${shortenForLog(origin)}, which is not this site`,
  [DECLINED.nameTooLong]: () => `is longer than ${MAX_NAME} characters, so this deploy publishes nothing under it`,
  [DECLINED.notPlainName]: () => "is not a plain file name, so this deploy publishes nothing under it",
  [DECLINED.offPath]: ({ path, target }) => `resolves to ${shortenForLog(path)}, not to this deploy's ${shortenForLog(target)}`,
};

/** The line one declined reference gets: what it is shown as, and why it is not carried. */
function declinedLineOf(declined) {
  return `${shownReferenceOf(declined)}: it ${WHY_OF[declined.reason](declined)}`;
}

/**
 * The run's record and outcome as `scripts/cli-carry-assets.mjs`'s
 * `logLinesOf` reads them: each declined reference as its line and each
 * unserved one as it is shown, worded inside the carry because their reason
 * codes are the carry's own.
 */
export function wordedForLogOf(record, outcome) {
  const wordedRecord = { ...record, declined: record.declined.map(declinedLineOf) };
  if (outcome.kind !== "still missing") return { record: wordedRecord, outcome };
  return { record: wordedRecord, outcome: { ...outcome, unserved: outcome.unserved.map(shownReferenceOf) } };
}
