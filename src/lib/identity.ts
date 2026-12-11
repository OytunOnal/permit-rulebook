// @level presentation
import { PRODUCT_NAME, RULES_READ, SEAL_LETTERS } from "./copy/frame.js";
import { escapeHtml, escapeAttribute } from "./escape-html.js";

/**
 * The product's identity, in markup, said once.
 *
 * The seal before the wordmark, the tilted pair in the corner and the three
 * icon links appear on the route page, the country page, the 404 and the
 * interview. `identity.css` holds the one set of rules that places them; this
 * holds the one set of elements those rules place, so the four cannot drift.
 *
 * The interview's pair is the exception it declares: its stamp changes state as
 * the reader moves, so its markup carries the ids the interview writes into. It
 * still takes its geometry and its letters from here.
 */

/** The ids the interview's live pair carries, which the interview writes into and its first paint covers. */
export const STAMP_IDS = {
  pair: "stamp",
  label: "stamp-label",
  date: "stamp-date",
  time: "stamp-time",
} as const;

/** The seal, before the wordmark or on its own. */
export function drawSeal(): string {
  return `<span class="seal" title="${escapeAttribute(PRODUCT_NAME)}" aria-hidden="true">${SEAL_LETTERS}</span>`;
}

/**
 * The pair: the mark, and the stamp beside it.
 *
 * Every page that shows a date shows it here, in these words. A page with
 * quotes on it stamps the day those were read; a page with none stamps the day
 * the dataset itself was last read (decision 12): the interview's question
 * screens, the country pages and the 404 alike.
 */
export function drawStampPair(label: string, date: string, options: { live?: boolean } = {}): string {
  const mark = `<span class="mark"${options.live ? "" : ' role="img"'} title="${escapeAttribute(PRODUCT_NAME)}"${
    options.live ? "" : ` aria-label="${escapeAttribute(PRODUCT_NAME)}"`}>${SEAL_LETTERS}</span>`;
  // The interview repaints its pair in place: the words and the date change
  // state as the reader moves, so that one carries the ids the interview
  // writes into, and the box itself must not move between them.
  const inside = options.live
    ? `<time id="${escapeAttribute(STAMP_IDS.time)}" datetime="${escapeAttribute(date)}"><span id="${escapeAttribute(STAMP_IDS.label)}">${
      escapeHtml(label)}</span><br><span id="${escapeAttribute(STAMP_IDS.date)}">${escapeHtml(date)}</span></time>`
    : `<time datetime="${escapeAttribute(date)}">${escapeHtml(label)}<br>${escapeHtml(date)}</time>`;
  return `<div class="stamps"${options.live ? ` aria-hidden="true" id="${escapeAttribute(STAMP_IDS.pair)}"` : ""}>${
    mark}<div class="stamp">${inside}</div></div>`;
}

/** The pair a page shows when its own content is quoted from a source. */
export const drawRulesReadStampPair = (date: string): string => drawStampPair(RULES_READ, date);
