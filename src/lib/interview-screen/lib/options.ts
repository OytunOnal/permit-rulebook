// @level presentation
import { optionMeans, type Question } from "permit-rulebook-data";
import { READ_IT_HERE, notCheckedLine, notCheckedQuotedLine } from "../../copy/interview.js";
import { countrySearchHtml } from "../../country-search/country-search.js";
import { type Glossary, glossed } from "../../gloss.js";
import { escapeHtml, escapeAttribute, sentenceWithLinkHtml } from "../../escape-html.js";
import { url } from "../../site.js";
import { routePath } from "../../slug.js";
// Which situation answers a country's scored routes take, and the quoted
// route that would have asked otherwise — derived, never typed (s19); keyed
// by the situation under a declared country, or by the country under a
// declared situation (s21).
import { type WrittenStateMark, markUnder } from "../../situations.js";
import type { QuestionScreen } from "./question-screen.js";

/** s5c: above a dozen options the question becomes a filter over a list
 * instead of a wall of buttons; at or below a dozen, nothing changes. */
export const LONG_LIST_ABOVE = 12;

/** Whether this question is asked as a search rather than as buttons. */
export const isLongList = (question: Question): boolean => question.options.length > LONG_LIST_ABOVE;

/** The answers: a search over a long list, or a button each. */
export function optionsHtml(screen: QuestionScreen & { glossary: Glossary }): string {
  const { dataset, question, answers, glossary } = screen;
  if (isLongList(question)) {
    return countrySearchHtml(question, question.options.find((option) => option.value === answers[question.field]));
  }
  return `<div class="opts">
            ${question.options.map((option) => {
              const chosen = answers[question.field] === option.value;
              // A reader whose employer was moving them to a branch abroad read
              // "a job offer there" as their situation and took a route as open
              // that is not (human walk, 2026-09-08). Where an answer says what
              // it means, it says it here — under the answer, not in a hint at
              // the foot of the question nobody reads before choosing.
              const means = optionMeans(option, dataset, answers);
              // A situation no scored route in the declared country takes
              // says so under the answer, before it is picked: the reader who
              // took it read "Nothing open" for a route that was merely absent
              // (v1.1 gate critique B1, s19) — and, on the four-country path,
              // under the country whose scored routes do not take the declared
              // situation (N1, s21). It follows the button rather than sitting
              // inside it — the last words are a link to the quoted route's
              // page, and a link inside a button is not one. The button is
              // described by it, so a reader who Tabs to the answer hears the
              // mark too, not only the one who sees it (re-score polish).
              const mark = markUnder(dataset, { field: question.field, value: option.value }, answers);
              return `<button class="opt${chosen ? " sel" : ""}" data-value="${escapeAttribute(option.value)}"${
                chosen ? ` aria-pressed="true"` : ""}${mark ? ` aria-describedby="mark-${escapeAttribute(option.value)}"` : ""}><span class="opt-label">${escapeHtml(option.label)}${
                chosen ? `<span class="tick" aria-hidden="true">✓</span>` : ""}</span>${
                means ? `<small class="opt-means">${escapeHtml(glossed(means, glossary))}</small>` : ""}</button>${
                mark ? `<small class="opt-mark" id="mark-${escapeAttribute(option.value)}" data-for="${escapeAttribute(option.value)}">${writtenStateMarkHtml(mark)}</small>` : ""}`;
            }).join("")}
          </div>`;
}

/** The mark as the question screen draws it: the copy's line, with the door
 * on the last three words where there is a page to open. */
export function writtenStateMarkHtml(mark: WrittenStateMark): string {
  if (!mark.quoted) return escapeHtml(notCheckedLine(mark.country));
  const { country, route } = mark.quoted;
  return sentenceWithLinkHtml(notCheckedQuotedLine(mark.country, route.name), READ_IT_HERE, url(routePath(country, route)));
}
