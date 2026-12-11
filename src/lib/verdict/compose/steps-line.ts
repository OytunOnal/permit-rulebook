// @level presentation
import { phraseOf } from "permit-rulebook-data";
import { STEPS_LINE_LEAD, sayStepsCountIn, sayStepsThatWouldUnlockMore } from "../../copy/verdict.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import type { ComparedLayout } from "../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../data-package.js";

/** The id a country's steps heading carries, which the Steps line links to. */
export const composeStepsAnchor = (country: string): string => `steps-${country.toLowerCase()}`;

/** A link on the Steps line to one country's steps. */
const drawStepsLink = (country: string, words: string): string =>
  `<a href="#${escapeAttribute(composeStepsAnchor(country))}">${escapeHtml(words)}</a>`;

/**
 * The Steps line, first under the masthead where the layout counts steps
 * (rulings 9 and 10 on #362): on the four-country result its lead, then each
 * country's count, in screen order, a link to that country's steps; on a
 * one-country result the whole line is the one link, to the layout's country.
 * A section holding steps is always open, so no link lands in a collapsed one.
 */
export function drawStepsLine(layout: ComparedLayout<PackageTypes>): string {
  if (layout.kind === "one-country") {
    if (layout.stepsOnLine === null) return "";
    return `<p class="steps-line">${drawStepsLink(layout.country, sayStepsThatWouldUnlockMore(layout.stepsOnLine))}</p>`;
  }
  const holdings = layout.stepsLineHoldings;
  if (!holdings.length) return "";
  const links = holdings.map((holding) => drawStepsLink(holding.country, sayStepsCountIn(holding.steps, phraseOf(holding.country))));
  return `<p class="steps-line">${escapeHtml(STEPS_LINE_LEAD)} ${links.join(" · ")}</p>`;
}
