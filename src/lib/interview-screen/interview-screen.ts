// @level presentation
import {
  phraseOf, deriveQuestions, joinAnd, learnLinkOf, optionMeans, reckonAskingRoutes, shortLabelOf,
  type Dataset, type OpenRoute, type Profile, type Question,
} from "permit-rulebook-data";
import {
  ASKED_FOR, ASKED_FOR_COUNTS_JOIN, CHANGE_THIS_ANSWER, EDIT_LINE, INTRO_HEADLINE, NOT_SURE, INTRO_SUBLINE, LINK_ARRIVAL_LINE, NO_SCRIPT_LINE,
  READ_IT_HERE, RETURNING_LINE, SHORT_SUBLINE, askedForFirstCount, askedForNextCount, askedForRouteHtml, backToLine,
  justRecordedLineHtml, keepNextLine, keepToResultLine, notCheckedLine, notCheckedQuotedLine, questionCounter,
  resumedLine, setAsideLead, setAsideLineHtml,
} from "../copy/interview.js";
import { countryOf } from "../countries.js";
import { COVERS } from "../first-paint.js";
import { type Glossary, glossSection, glossed } from "../gloss.js";
import { esc, escAttr, sentenceWithLinkHtml } from "../reason.js";
import { glossedLearnLinkText } from "../quote.js";
import { countrySearchHtml } from "../country-search/country-search.js";
import type { Masthead, Screen } from "../screen.js";
import { url } from "../site.js";
import { routePath } from "../slug.js";
// Which situation answers a country's scored routes take, and the quoted
// route that would have asked otherwise — derived, never typed (s19); keyed
// by the situation under a declared country, or by the country under a
// declared situation (s21).
import { type NotScoredMark, markUnder } from "../situations.js";

/**
 * The interview's question screen, rendered — the one copy of that markup.
 *
 * It lived inside `index.astro`'s module and nowhere else, so the page shipped
 * `<main id="main"></main>` empty and the first question appeared only once
 * 220 KB of script had arrived. On a phone the HTML paints first: the reader
 * met an empty box, and then the declaration panel and the footer moved down
 * to make room for a question. The counter put CLS poor for 23% of samples,
 * naming `#app` and the footer (Cloudflare, read 2026-09-10).
 *
 * So the build draws the first screen from here and the module draws every
 * screen after it from here, and the two cannot drift: there is no second copy
 * of the markup to drift from. The module's first render finds the screen it
 * would have drawn already on the page and leaves it alone (s10, 2026-09-15).
 */

/**
 * A question screen's masthead: the standing tagline, and the promise — the
 * long form until the interview is under way, the short one after. It claims
 * no comparison: nothing has been compared yet (B4).
 */
export const questionMastheadOf = (screen: Extract<Screen, { kind: "question" }>): Masthead =>
  ({ headline: INTRO_HEADLINE, subline: screen.started ? SHORT_SUBLINE : INTRO_SUBLINE });

/** s5c: above a dozen options the question becomes a filter over a list
 * instead of a wall of buttons; at or below a dozen, nothing changes. */
export const LONG_LIST_ABOVE = 12;

/** Whether this question is asked as a search rather than as buttons. */
export const isLongList = (question: Question): boolean => question.options.length > LONG_LIST_ABOVE;

/** Everything the question screen is a function of. */
export interface QuestionScreen {
  dataset: Dataset;
  /** The question on the table. */
  question: Question;
  /** Every answer on the record. */
  answers: Profile;
  /** Answered fields, in the order they were asked. */
  asked: string[];
  /** The answered field being reconsidered, from the ledger or from Back. */
  editing: string | null;
  /** How many questions this interview can still ask, this one included. */
  total: number;
  /** What the arrival said, already markup; nothing when nobody arrived. */
  arrival?: string;
  /** What the country picker just committed, said in words on the next screen. */
  justRecorded?: { field: string; label: string } | null;
  /** How many answers a returning reader's first paint brought back, when the
   * screen is the one they resume on; absent on every other screen (s20). The
   * line it draws is the sentence alone — the interview moves the ledger's "Start over"
   * in after it, so the control is the ledger's and there is never a second. */
  resumed?: number;
  /** Where the card's exits go; absent where it has neither, as on the
   * build's first paint, where nothing is behind and nothing is being edited. */
  exits?: QuestionExits;
  /** The screen's memory of what it has already explained; the card's words
   * and the asked-for line's route names spend from it like every route name
   * on the page. Absent on the build's first paint, where the card starts
   * one of its own. */
  glossary?: Glossary;
}

/** Where the question card's two exits go (#56, ruling 6). */
export interface QuestionExits {
  /** The question "← Back" goes to; null where none is behind, and no Back is drawn. */
  backTo: string | null;
  /** Where "Keep this answer" lands: a question, or the verdict; null off an
   * edit screen, and no Keep is drawn. */
  keepTo: { kind: "question"; field: string } | { kind: "verdict" } | null;
}

/** Up to this many routes the asked-for line names; above it, it counts. */
const NAMED_UP_TO = 2;

/**
 * The asked-for line (#139; GLOSSARY.md): the routes the question is asked
 * for, drawn when they are fewer than the open routes.
 *
 * Both lists are the engine's own asking reckoning, so the line can never
 * name a route that does not read the answer; this only compares them and
 * draws names or counts. The question is reckoned without its own answer, so
 * a question reopened with the pencil names what it would be asked for had
 * it not been answered (spec #133, decision 7).
 */
function askedForLineHtml({ dataset, answers, question, glossary }: QuestionScreen): string {
  const unanswered: Profile = { ...answers };
  delete unanswered[question.field];
  const { asked_for: askedFor, open } = reckonAskingRoutes(dataset, unanswered, question.field);
  if (askedFor.length === 0 || askedFor.length === open.length) return "";
  const body = askedFor.length <= NAMED_UP_TO
    ? namedRoutesHtml(dataset, askedFor, glossary ?? new Set())
    : countedRoutesHtml(askedFor);
  return `<p class="asked-for" data-asked-for>${esc(ASKED_FOR)} ${body}</p>`;
}

/** Each route by its card's name, through the screen's "§" expansion, and
 * its country's name; each name carries its route's mark. */
function namedRoutesHtml(dataset: Dataset, routes: OpenRoute[], glossary: Glossary): string {
  return joinAnd(routes.map(({ route, country }) => askedForRouteHtml(
    `<span data-route="${escAttr(route.id)}" data-country="${escAttr(country)}">${esc(glossSection(route.name, glossary))}</span>`,
    esc(countryOf(dataset, country).name),
  )));
}

/** How many routes per country, in the dataset's order of countries; each
 * count carries its country's mark. */
function countedRoutesHtml(routes: OpenRoute[]): string {
  const perCountry = new Map<string, number>();
  for (const { country } of routes) perCountry.set(country, (perCountry.get(country) ?? 0) + 1);
  return [...perCountry].map(([country, count], i) => {
    const place = phraseOf(country);
    const words = i === 0 ? askedForFirstCount(count, place) : askedForNextCount(count, place);
    return `<span data-country="${escAttr(country)}" data-routes="${escAttr(String(count))}">${esc(words)}</span>`;
  }).join(ASKED_FOR_COUNTS_JOIN);
}

/** The resumed line's sentence, for the first screen of a return onto a kept
 * record of `kept` answers: over the question, or over the verdict's body. */
export const resumedLineHtml = (kept: number): string => `<p class="resumed">${esc(resumedLine(kept))}</p>`;

/** The lines above the question: the resumed line, the arrival line, what
 * the country picker just recorded, and where the interview stands. */
function linesAboveQuestionHtml(screen: QuestionScreen): string {
  const { dataset, asked, editing, total } = screen;
  const justRecorded = screen.justRecorded ?? null;
  return `${screen.resumed ? resumedLineHtml(screen.resumed) : ""}
          ${screen.arrival ?? ""}
          ${justRecorded ? `<p class="recorded" role="status">${
            justRecordedLineHtml(esc(shortLabelOf(dataset, justRecorded.field)), esc(justRecorded.label))}</p>` : ""}
          <div class="qmeta" role="status" aria-live="polite">${
            esc(editing ? EDIT_LINE : questionCounter(asked.length + 1, total))
          }</div>`;
}

/** The ids of the card's two exits, which the interview hangs their gestures on. */
export const EXIT_IDS = { back: "back", keep: "done" } as const;

/** The two exits, each saying where it goes by the question's short label:
 * Back, where there is a question behind, and Keep, on an edit. */
function exitsHtml({ dataset, exits }: QuestionScreen): string {
  const backTo = exits?.backTo ?? null;
  const keepTo = exits?.keepTo ?? null;
  const keepLine = keepTo?.kind === "question" ? keepNextLine(shortLabelOf(dataset, keepTo.field)) : keepToResultLine;
  return `${backTo === null ? "" : `<button class="back" id="${escAttr(EXIT_IDS.back)}">${
    esc(backToLine(shortLabelOf(dataset, backTo)))}</button>`}
          ${keepTo === null ? "" : `<button class="back" id="${escAttr(EXIT_IDS.keep)}">${esc(keepLine)}</button>`}`;
}

/**
 * The learn line: where the answer is a thing a person can look up, the way to
 * look it up belongs at the question, not three screens later on a result card
 * that already assumed an answer (isolated v1-gate critique, 2026-09-08, F13).
 * It is the dataset's own link — the same one the card and the route page
 * show — and its label is glossed like the rest of the card's words (#151,
 * ruling 8), followed by what the page is where it is not the authority's
 * (#158). Any route it names is said in full (#159). Nothing where the field
 * has no link.
 */
function learnLineHtml(dataset: Dataset, field: string, glossary: Glossary): string {
  const learn = learnLinkOf(dataset, field);
  return learn
    ? `<p class="qlearn">${esc(NOT_SURE)} <a href="${escAttr(learn.url)}" target="_blank" rel="noopener">${
      esc(glossedLearnLinkText(learn, glossary))}</a></p>`
    : "";
}

export function questionCardHtml(screen: QuestionScreen): string {
  const { dataset, question } = screen;
  // One card, one memory: the label, the asked-for line, the help and every
  // answer's words spend from it in the order they are drawn.
  const glossary: Glossary = screen.glossary ?? new Set();
  return `
        <section class="qcard">
          ${linesAboveQuestionHtml(screen)}
          <h2 class="qlabel">${esc(glossed(question.label, glossary))}</h2>
          ${askedForLineHtml({ ...screen, glossary })}
          ${learnLineHtml(dataset, question.field, glossary)}
          ${optionsHtml({ ...screen, glossary })}
          ${exitsHtml(screen)}
          <noscript><p class="nojs">${esc(NO_SCRIPT_LINE)}</p></noscript>
        </section>`;
}

/** The answers: a search over a long list, or a button each. */
function optionsHtml(screen: QuestionScreen & { glossary: Glossary }): string {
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
              return `<button class="opt${chosen ? " sel" : ""}" data-value="${escAttr(option.value)}"${
                chosen ? ` aria-pressed="true"` : ""}${mark ? ` aria-describedby="mark-${escAttr(option.value)}"` : ""}><span class="opt-label">${esc(option.label)}${
                chosen ? `<span class="tick" aria-hidden="true">✓</span>` : ""}</span>${
                means ? `<small class="opt-means">${esc(glossed(means, glossary))}</small>` : ""}</button>${
                mark ? `<small class="opt-mark" id="mark-${escAttr(option.value)}" data-for="${escAttr(option.value)}">${notScoredMarkHtml(mark)}</small>` : ""}`;
            }).join("")}
          </div>`;
}

/** The mark as the question screen draws it: the copy's line, with the door
 * on the last three words where there is a page to open. */
export function notScoredMarkHtml(mark: NotScoredMark): string {
  if (!mark.quoted) return esc(notCheckedLine(mark.country));
  const { country, route } = mark.quoted;
  return sentenceWithLinkHtml(notCheckedQuotedLine(mark.country, route.name), READ_IT_HERE, url(routePath(country, route)));
}

/** Where the interview stands: the answers, the fields in the order they were
 * asked, and the question on the table, if any. */
export interface InterviewProgress {
  answers: Profile;
  asked: string[];
  currentField: string | null;
}

/**
 * The declaration panel's rows.
 *
 * Rows in the order they were asked; the pending row appends last. Answered
 * rows are edit points: clicking one resumes the interview at that question,
 * keeping everything before it (a full reset destroyed every answer — human
 * catch, golden G3). The listeners that make them so stay with the page; what
 * lives here is the markup, so the build can draw the same panel the module
 * would have drawn.
 *
 * The pen is tied to the answer's last word by a space that cannot break: a
 * long answer in the desktop sidebar wrapped, and the pen alone went to the
 * second line — "University degree ⏎ ✎" at 1280 (v1.1 gate critique, P8 —
 * s27). Now the last word goes with it or neither moves.
 *
 * A row's answer is looked up among the options its question offers, so every
 * answer a reader can pick draws an answered row with its pencil: a money
 * question's open unknown is one of its options and none of its bands.
 */
export function declarationHtml(dataset: Dataset, progress: InterviewProgress): string {
  const { answers, asked, currentField } = progress;
  const fields = currentField && !asked.includes(currentField) ? [...asked, currentField] : asked;
  const offered = new Map(deriveQuestions(dataset).map((q) => [q.field, q.options]));
  return fields.map((field) => {
    const option = offered.get(field)?.find((o) => o.value === answers[field]);
    return option
      ? `<div class="done" data-field="${escAttr(field)}" role="button" tabindex="0" title="${escAttr(CHANGE_THIS_ANSWER)}"><dt>${esc(shortLabelOf(dataset, field))}</dt><dd>${esc(option.label)}&nbsp;<span class="pen" aria-hidden="true">✎</span></dd></div>`
      : `<div><dt>${esc(shortLabelOf(dataset, field))}</dt><dd class="pending">—</dd></div>`;
  }).join("");
}

/**
 * The set-aside line: the answers the last edit's replay dropped, each by its
 * short label. Nothing when nothing was set aside. Each name carries its
 * field, so a reader of the page can tell which answer it is without reading
 * the words. A span, because the folded panel shows it in its summary row,
 * which holds phrasing only.
 */
export function setAsideHtml(dataset: Dataset, setAside: readonly string[]): string {
  if (!setAside.length) return "";
  const names = setAside.map((field) => `<b data-set-aside="${escAttr(field)}">${esc(shortLabelOf(dataset, field))}</b>`);
  return `<span class="set-aside">${setAsideLineHtml(esc(setAsideLead(setAside.length)), joinAnd(names))}</span>`;
}

/**
 * The two lines that stand in the box for a reader whose first screen is not
 * the one the build painted.
 *
 * Both are painted; the stylesheet shows at most one, on the strength of the
 * cover the pre-paint script wrote before anything appeared (s10). They sit
 * inside the box and over the question rather than in place of it: the card
 * keeps its own height because its contents are still there, hidden, so the
 * box a returning reader meets is the box every reader meets and the page
 * below it does not move. The module takes them out the moment it has a real
 * screen to draw.
 *
 * A reader with no script never sees either — no cover is ever written — and gets
 * question one and the line that says why they cannot answer it.
 */
export const renderStandInsOverQuestionOne = (): string =>
  `<p class="stand-in ${escAttr(COVERS.record.uncovers.standIn)}">${esc(RETURNING_LINE)}</p>`
  + `<p class="stand-in ${escAttr(COVERS.link.uncovers.standIn)}">${esc(LINK_ARRIVAL_LINE)}</p>`;

/**
 * The same sentence for the reader owed a verdict, in the masthead rather
 * than in the box.
 *
 * Nothing the build painted below the eyebrow is that reader's — not the
 * masthead's question, not the card, not the ledger, not the footer — and
 * s22 covered it all in place: the covers kept their room and the line sat
 * centred in a hidden box, a thousand pixels of blank under the eyebrow. Now
 * the covered things take no room until the module draws, and the line
 * stands directly under the eyebrow, where the headline will (s31). It is the
 * record line's own words: the same fact is true for both readers, and one
 * sentence cannot drift from itself.
 */
export const holdLineHtml = (): string =>
  `<p class="stand-in ${escAttr(COVERS.verdict.uncovers.standIn)}">${esc(RETURNING_LINE)}</p>`;
