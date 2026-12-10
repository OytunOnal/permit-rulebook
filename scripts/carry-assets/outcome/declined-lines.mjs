// @level presentation
/**
 * What the log says about a reference the live page named that is not one of
 * this deploy's assets: the sentence for each of `DECLINED`'s reasons.
 *
 * Every value printed is BOUNDED by `short`, never the reference whole: a page
 * names strings of its own choosing, and a log line is the deploy's.
 */
import { DECLINED, MAX_NAME } from "../generation/asset-names.mjs";
import { short } from "../../log-wording.mjs";

/** The reference a declined one is shown as: the file name when that is what was too long, else the reference, cut. */
export function shownReferenceOf(declined) {
  return short(declined.reason === DECLINED.nameTooLong ? declined.name : declined.ref);
}

/** What a declined reference is, after "it", by its reason. */
const WHY_OF = {
  [DECLINED.notAUrl]: () => "is not a URL",
  [DECLINED.foreignOrigin]: ({ origin }) => `names ${short(origin)}, which is not this site`,
  [DECLINED.nameTooLong]: () => `is longer than ${MAX_NAME} characters, so this deploy publishes nothing under it`,
  [DECLINED.notPlainName]: () => "is not a plain file name, so this deploy publishes nothing under it",
  [DECLINED.offPath]: ({ path, target }) => `resolves to ${short(path)}, not to this deploy's ${short(target)}`,
};

/** The line one declined reference gets: what it is shown as, and why it is not carried. */
export function declinedLineOf(declined) {
  return `${shownReferenceOf(declined)}: it ${WHY_OF[declined.reason](declined)}`;
}
