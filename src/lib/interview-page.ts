// @level presentation
import { remainingQuestions, type Dataset, type Question, type WatchState } from "permit-rulebook-data";
// The first question is the same for everyone until an answer is given, so the
// build draws it — through the very code the interview draws every later
// screen with, never a second copy of the markup (s10, 2026-09-15).
// The question screens' masthead is drawn by the same function, server and
// client alike, so "Start over" cannot leave a stale claim on question 1
// (product-critique v0.7, B4).
import {
  declarationHtml, holdLineHtml, questionCardHtml, questionMastheadOf, standInsOverQuestionOneHtml,
} from "./interview-screen/interview-screen.js";
// The three things the page must know about the reader before it paints, read
// in <head>, and the rules that paint the shape the interview would have
// chosen from them (s10, 2026-09-15).
import { FIRST_PAINT_SCRIPT, FIRST_PAINT_STYLE } from "./first-paint.js";
// The frame's pieces, the policy among them, computed where node:crypto
// lives — never in the client bundle: the policy, the icon links, the header,
// the footer and the menu script every other page wears (#142), and the pair,
// its stamp on the dataset's newest read day (#384).
import { interviewFrameOf, type InterviewFrame } from "./frame/framed-page.js";
// The product's own words, in one place: the name, the tagline and the
// disclaimer are said here, on 23 route pages and in both READMEs (decision 9).
import {
  HOME_DESCRIPTION, HOME_PREVIEW_TITLE, HOME_TITLE, promise, TAGLINE,
} from "./copy/frame.js";
import { START_OVER, YOU_DECLARED, declarationCount } from "./copy/interview.js";
import { reckonDatasetFacts, type DatasetFacts } from "./dataset-facts/reckon-dataset-facts.js";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { headMeta, trafficCounterTagHtml, watchState } from "./site.js";
import { INTERVIEW_PAGE_IDS } from "./interview-page-ids.js";

/**
 * The interview page's document, in three parts: `head`, everything inside
 * the head; `body`, the body up to the client script; `closing`, what follows
 * the client script.
 */
export interface InterviewDocument {
  head: string;
  body: string;
  closing: string;
}

/**
 * The interview page, drawn from the dataset's facts as reckoned on `state`,
 * the watch's state the page is built on: the live one, which is what the
 * build does, or a frozen copy, so a render is about the run it is handed.
 */
export function interviewPage(dataset: Dataset, state: WatchState = watchState): InterviewDocument {
  // The dataset's facts, reckoned once for the page: the stamp's, the footer's and the preview's.
  const facts = reckonDatasetFacts(dataset, state);
  const frame = interviewFrameOf(dataset, facts);
  return {
    head: interviewHeadHtml(frame, facts),
    body: interviewBodyHtml(dataset, frame),
    closing: trafficCounterTagHtml(),
  };
}

/** Everything inside the head: the policy, the first paint, the title, the icons and the preview. */
function interviewHeadHtml(frame: InterviewFrame, facts: DatasetFacts): string {
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${
    frame.policy}<script>${FIRST_PAINT_SCRIPT}</script><style>${FIRST_PAINT_STYLE}</style><title>${
    escapeHtml(HOME_TITLE)}</title>${frame.icons}${headMeta({
    title: HOME_PREVIEW_TITLE,
    description: HOME_DESCRIPTION,
    path: "/",
    kind: "website",
    preview: promise(facts.counts),
  })}`;
}

/** The body up to the client script: the frame around the masthead and the box, then the menu's script. */
function interviewBodyHtml(dataset: Dataset, frame: InterviewFrame): string {
  // A verdict's Steps line sits under the masthead's rule and before the
  // declarations and the notices, so it is on a phone's first screen (ruling
  // 24 on #420). Empty on every other screen.
  return `<div class="wrap">${frame.header}${interviewMastheadHtml(frame)}<div id="${escapeAttribute(INTERVIEW_PAGE_IDS.stepsLine)}"></div>${
    boxAndLedgerHtml(dataset)}${frame.footer}</div>`
    + "<!-- The header's menu, from the same source the generated pages inline. -->"
    + `<script>${frame.menuScript}</script>`;
}

/**
 * The masthead: the tagline, the hold line, the headline and the promise in
 * both its standing forms, beside the pair.
 *
 * The promise shortens once it has been read, and a reader with a record read
 * it last time. Both are painted, and the promise the pre-paint script seeds
 * says which one this reader gets, so nothing swaps the text after the first
 * paint (s10).
 *
 * For the reader owed a verdict, the hold line says where they are under the
 * eyebrow: their headline has no shape a stylesheet could reserve, so nothing
 * below the eyebrow is painted for them at all while the interview draws (s31).
 *
 * The pair is one pair, two states. On the question screens it states the
 * same fact the route page states — when the rules were last read — and on
 * the results it becomes the record's own date (human, 2026-09-08). The box
 * never moves: only the words and the date inside it change.
 */
function interviewMastheadHtml(frame: InterviewFrame): string {
  const intro = questionMastheadOf({ kind: "question", started: false });
  const started = questionMastheadOf({ kind: "question", started: true });
  return `<header class="masthead-with-stamps"><div><div class="brand">${escapeHtml(TAGLINE)}</div>${
    holdLineHtml()}<h1 id="${escapeAttribute(INTERVIEW_PAGE_IDS.headline)}">${intro.headline}</h1><p class="sub" id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.subline)}"><span class="standing-promise"><span class="sub-fresh">${
    escapeHtml(intro.subline)}</span><span class="sub-started">${escapeHtml(started.subline)}</span></span></p></div>${
    frame.stamp}</header>`;
}

/**
 * The box and the ledger beside it, both on question one with nothing on the
 * record.
 *
 * The question comes first in the document. On a phone the single column then
 * opens on the question instead of on the masthead, the intro and a growing
 * ledger (product-critique v0.7, F8); on a wide screen the grid puts the
 * ledger back on the left.
 */
function boxAndLedgerHtml(dataset: Dataset): string {
  const firstQuestions = remainingQuestions(dataset, {});
  return `<div id="${escapeAttribute(INTERVIEW_PAGE_IDS.app)}" class="cols" data-state="questions"><main id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.main)}">${firstScreenHtml(dataset, firstQuestions)}</main>`
    + `<!--
      One live region for the whole screen, created empty and filled after the
      render that has something to say. A region inserted with its text already
      in it is not reliably announced, and a second one created inside a card
      dies with that card (Standards and Spec reviews, 2026-09-08).
    -->`
    + `<p class="visually-hidden" id="${escapeAttribute(INTERVIEW_PAGE_IDS.status)}" role="status" aria-live="polite"></p>${
      ledgerHtml(dataset, firstQuestions[0])}</div>`;
}

/**
 * The screen the page paints with, before any script runs: question one, with
 * nothing on the record. Every reader meets it, and the ones whose own screen
 * differs — a saved record, an arrival from a country or route page — have
 * theirs put in its place by the interview, in the same box.
 *
 * And, over it, the line for a reader whose own screen is not this one. The
 * card stays in the box under it, so the box is the same box, and a returning
 * reader is never shown a question they have already answered while the
 * interview loads (human's walk, 2026-09-15).
 */
function firstScreenHtml(dataset: Dataset, firstQuestions: Question[]): string {
  return questionCardHtml({
    dataset, question: firstQuestions[0], answers: {}, asked: [], editing: null,
    total: firstQuestions.length,
  }) + standInsOverQuestionOneHtml();
}

/** The ledger: nothing declared yet, `first`'s field pending, and Start over hidden. */
function ledgerHtml(dataset: Dataset, first: Question): string {
  return `<details class="decl" id="${escapeAttribute(INTERVIEW_PAGE_IDS.ledger)}" open><summary><span class="decl-title">${
    escapeHtml(YOU_DECLARED)}</span><span class="decl-count" id="${escapeAttribute(INTERVIEW_PAGE_IDS.ledgerCount)}">${
    escapeHtml(declarationCount(0))}</span><span class="decl-set-aside-folded" id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.ledgerSetAsideFolded)}"></span></summary><dl id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.ledgerList)}">${
    declarationHtml(dataset, { answers: {}, asked: [], currentField: first.field })}</dl><div id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.ledgerSetAside)}"></div><a class="edit" href="#" id="${
    escapeAttribute(INTERVIEW_PAGE_IDS.restart)}" hidden>${escapeHtml(START_OVER)}</a></details>`;
}
