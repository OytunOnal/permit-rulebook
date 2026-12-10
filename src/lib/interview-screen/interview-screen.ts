// @level presentation
import {
  deriveQuestions, joinAnd, learnLinkOf, shortLabelOf, type Dataset, type Profile,
} from "permit-rulebook-data";
import {
  CHANGE_THIS_ANSWER, EDIT_LINE, INTRO_HEADLINE, NOT_SURE, INTRO_SUBLINE, LINK_ARRIVAL_LINE, NO_SCRIPT_LINE,
  RETURNING_LINE, SHORT_SUBLINE, justRecordedLineHtml, questionCounter, resumedLine, setAsideLead, setAsideLineHtml,
} from "../copy/interview.js";
import { COVERS } from "../first-paint.js";
import { type Glossary, pageGlossary } from "../gloss.js";
import { escapeHtml, escapeAttribute } from "../escape-html.js";
import { glossedLearnLinkText } from "../quote.js";
import type { Masthead, Screen } from "../screen.js";
import { askedForLineHtml } from "./lib/asked-for.js";
import { EXIT_IDS, exitsHtml } from "./lib/exits.js";
import { isLongList, writtenStateMarkHtml, optionsHtml } from "./lib/options.js";
import type { QuestionExits, QuestionScreen } from "./lib/question-screen.js";

export { EXIT_IDS, isLongList, writtenStateMarkHtml, type QuestionExits, type QuestionScreen };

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

/** The resumed line's sentence, for the first screen of a return onto a kept
 * record of `kept` answers: over the question, or over the verdict's body. */
export const resumedLineHtml = (kept: number): string => `<p class="resumed">${escapeHtml(resumedLine(kept))}</p>`;

/** The lines above the question: the resumed line, the arrival line, what
 * the country picker just recorded, and where the interview stands. */
function linesAboveQuestionHtml(screen: QuestionScreen): string {
  const { dataset, asked, editing, total } = screen;
  const justRecorded = screen.justRecorded ?? null;
  return `${screen.resumed ? resumedLineHtml(screen.resumed) : ""}
          ${screen.arrival ?? ""}
          ${justRecorded ? `<p class="recorded" role="status">${
            justRecordedLineHtml(escapeHtml(shortLabelOf(dataset, justRecorded.field)), escapeHtml(justRecorded.label))}</p>` : ""}
          <div class="qmeta" role="status" aria-live="polite">${
            escapeHtml(editing ? EDIT_LINE : questionCounter(asked.length + 1, total))
          }</div>`;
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
    ? `<p class="qlearn">${escapeHtml(NOT_SURE)} <a href="${escapeAttribute(learn.url)}" target="_blank" rel="noopener">${
      escapeHtml(glossedLearnLinkText(learn, glossary))}</a></p>`
    : "";
}

export function questionCardHtml(screen: QuestionScreen): string {
  const { dataset, question } = screen;
  // One card, one memory: the label, the asked-for line, the help and every
  // answer's words spend from it in the order they are drawn.
  const glossary: Glossary = screen.glossary ?? pageGlossary();
  return `
        <section class="qcard">
          ${linesAboveQuestionHtml(screen)}
          <h2 class="qlabel">${escapeHtml(glossary.prose(question.label))}</h2>
          ${askedForLineHtml({ ...screen, glossary })}
          ${learnLineHtml(dataset, question.field, glossary)}
          ${optionsHtml({ ...screen, glossary })}
          ${exitsHtml(screen)}
          <noscript><p class="nojs">${escapeHtml(NO_SCRIPT_LINE)}</p></noscript>
        </section>`;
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
      ? `<div class="done" data-field="${escapeAttribute(field)}" role="button" tabindex="0" title="${escapeAttribute(CHANGE_THIS_ANSWER)}"><dt>${escapeHtml(shortLabelOf(dataset, field))}</dt><dd>${escapeHtml(option.label)}&nbsp;<span class="pen" aria-hidden="true">✎</span></dd></div>`
      : `<div><dt>${escapeHtml(shortLabelOf(dataset, field))}</dt><dd class="pending">—</dd></div>`;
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
  const names = setAside.map((field) => `<b data-set-aside="${escapeAttribute(field)}">${escapeHtml(shortLabelOf(dataset, field))}</b>`);
  return `<span class="set-aside">${setAsideLineHtml(escapeHtml(setAsideLead(setAside.length)), joinAnd(names))}</span>`;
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
  `<p class="stand-in ${escapeAttribute(COVERS.record.uncovers.standIn)}">${escapeHtml(RETURNING_LINE)}</p>`
  + `<p class="stand-in ${escapeAttribute(COVERS.link.uncovers.standIn)}">${escapeHtml(LINK_ARRIVAL_LINE)}</p>`;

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
  `<p class="stand-in ${escapeAttribute(COVERS.verdict.uncovers.standIn)}">${escapeHtml(RETURNING_LINE)}</p>`;
