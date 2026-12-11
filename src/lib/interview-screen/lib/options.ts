// @level presentation
import { optionMeans, type Question } from "permit-rulebook-data";
import { READ_IT_HERE, sayNotCheckedLine, sayNotCheckedQuotedLine } from "../../copy/interview.js";
import { drawCountrySearch } from "../../country-search/country-search.js";
import type { Glossary } from "../../gloss.js";
import { escapeHtml, escapeAttribute, drawSentenceWithLink } from "../../escape-html.js";
import { resolveSiteUrl } from "../../site.js";
import { composeRoutePath } from "../../slug.js";
// Which situation answers a country's scored routes take, and the quoted
// route that would have asked otherwise — derived, never typed; keyed by the
// situation under a declared country, or by the country under a declared
// situation.
import { type WrittenStateMark, findMarkUnder } from "../../situations.js";
import { situationReads, type PackageTypes } from "../../data-package.js";
import type { QuestionScreen } from "./question-screen.js";

/** Above a dozen options the question becomes a filter over a list
 * instead of a wall of buttons; at or below a dozen, nothing changes. */
export const LONG_LIST_ABOVE = 12;

/** Whether this question is asked as a search rather than as buttons. */
export const isLongList = (question: Question): boolean => question.options.length > LONG_LIST_ABOVE;

/** The answers: a search over a long list, or a button each. */
export function drawOptions(screen: QuestionScreen & { glossary: Glossary }): string {
  const { dataset, question, answers, glossary } = screen;
  if (isLongList(question)) {
    return drawCountrySearch(question, question.options.find((option) => option.value === answers[question.field]));
  }
  return `<div class="opts">
            ${question.options.map((option) => {
              const chosen = answers[question.field] === option.value;
              // An answer's words alone can be misread as a reader's situation.
              // Where an answer says what it means, it says it here — under the
              // answer, not in a hint at the foot of the question nobody reads
              // before choosing.
              const means = optionMeans(option, dataset, answers);
              // A situation no scored route in the declared country takes
              // says so under the answer, before it is picked, so "Nothing
              // open" is never read for a route that is merely absent — and, on
              // the four-country path, under the country whose scored routes do
              // not take the declared situation. It follows the button rather
              // than sitting inside it — the last words are a link to the quoted
              // route's page, and a link inside a button is not one. The button
              // is described by it, so a reader who Tabs to the answer hears the
              // mark too, not only the one who sees it.
              const mark = findMarkUnder(situationReads, dataset, { option: { field: question.field, value: option.value }, answers });
              return `<button class="opt${chosen ? " sel" : ""}" data-value="${escapeAttribute(option.value)}"${
                chosen ? ` aria-pressed="true"` : ""}${mark ? ` aria-describedby="mark-${escapeAttribute(option.value)}"` : ""}><span class="opt-label">${escapeHtml(option.label)}${
                chosen ? `<span class="tick" aria-hidden="true">✓</span>` : ""}</span>${
                means ? `<small class="opt-means">${escapeHtml(glossary.prose(means))}</small>` : ""}</button>${
                mark ? `<small class="opt-mark" id="mark-${escapeAttribute(option.value)}" data-for="${escapeAttribute(option.value)}">${drawWrittenStateMark(mark)}</small>` : ""}`;
            }).join("")}
          </div>`;
}

/** The mark as the question screen draws it: the copy's line, with the door
 * on the last three words where there is a page to open. */
export function drawWrittenStateMark(mark: WrittenStateMark<PackageTypes>): string {
  if (!mark.quoted) return escapeHtml(sayNotCheckedLine(mark.country));
  const { country, route } = mark.quoted;
  return drawSentenceWithLink(sayNotCheckedQuotedLine(mark.country, route.name), READ_IT_HERE, resolveSiteUrl(composeRoutePath(country, route)));
}
