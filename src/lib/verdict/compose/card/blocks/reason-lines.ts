// @level presentation
import { reasonFor, type Dataset, type Profile, type RouteResult } from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "../../../../escape-html.js";

/**
 * The reason column, rendered: the line a card leads with, and the rows a
 * not-yet row unfolds into.
 *
 * Every word here comes from `permit-rulebook-data`, which is where the promise "the
 * reason column is prose, never engine output" has its property test. What
 * this file adds is the only step left between that prose and a person: the
 * markup. It lives in the card's markup rather than the page's so the rendered
 * result can be read by a test, through the verdict the page draws — the
 * check the page had before asserted on its own SOURCE text, and renaming a
 * table silenced it while the blocker came back intact (review S4).
 */

/** The one line a card leads with. */
export function whyHtml(dataset: Dataset, r: RouteResult, profile: Profile): string {
  return escapeHtml(reasonFor(dataset, r, profile).line);
}

/** The first sentence of that line, without its full stop: what a not-yet
 * row's summary says. Cut from the reason's prose, before it is markup. */
export function firstReasonHtml(dataset: Dataset, routeResult: RouteResult, profile: Profile): string {
  return escapeHtml(reasonFor(dataset, routeResult, profile).line.split(". ")[0].replace(/\.$/, ""));
}

/** The same reason unfolded: one sentence per criterion, so a one-line reason
 * always opens into something concrete. The row's class is the engine's own
 * `kind` — the page names no verdict of its own. */
export function failDetailHtml(dataset: Dataset, r: RouteResult, profile: Profile): string {
  const rows = reasonFor(dataset, r, profile).rows.map((row) => `<li class="${escapeAttribute(row.kind)}">${escapeHtml(row.text)}</li>`);
  return rows.length ? `<ul class="fail-detail">${rows.join("")}</ul>` : "";
}
