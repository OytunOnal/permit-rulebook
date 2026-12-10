// @level presentation
import { SITUATION_FIELD, findJobOfferAnswer, phraseOf, subjectOf, type Dataset } from "permit-rulebook-data";
import {
  CHOICE_LINE, CLOSED_HEADING, NOT_YET_HEADING, OPEN_HEADING, SEEK_HINT, SHORT_ON_A_FIGURE_HEADING, STEPS_HEADING,
  STEPS_HEADING_TAIL, STEPS_HERE_HEADING, SUMMARY_LABEL, UNSETTLED_HEADING, UNSETTLED_SECTION_LINE,
  arrangedLine, moreWithDifferentSituationCount, moreWithJobOfferCount, notOpenToPassportCount, notYetCount,
  notYetWithUnknowns, openCount, resultFeedbackLine, shortOnAFigureCount, unlockingSteps, unsettledCount,
  jobOfferLineWords,
} from "../../copy/verdict.js";
import { FEEDBACK } from "../../copy/frame.js";
import { countryOf } from "../../countries.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { FEEDBACK_PATH, url } from "../../site.js";
import type { WrittenStateMark } from "../../situations.js";
import { fieldOf } from "../lib/field-of.js";
import { phraseOfAnswer, phraseOfAnswerRef } from "./answer-phrase.js";
import type { VerdictScreen } from "./card/cards.js";
import { drawnRoutesHtml, drawnStepCard, type DrawnCards } from "./drawn-cards.js";
import { notYetItemsHtml } from "./not-yet.js";
import { stepsAnchorOf } from "./steps-line.js";
import { writtenStateTally } from "./written-state.js";
import type {
  ArrangedLine, ComparedLayout, CountrySection, JobOfferLine, Strip, Tally, VerdictGroup, VerdictLayout,
} from "../reckon/reckon-verdict.js";

/** What the body is drawn from: the screen it words things on, and the cards
 * already drawn, by id. */
interface BodyDrawing {
  screen: VerdictScreen;
  cards: DrawnCards;
}

/** A group's heading words and the class its colour is read from. */
const GROUP_HEADINGS: Record<"open" | "unsettled" | "within-reach" | "not-yet" | "closed", { title: string; className: string }> = {
  "open": { title: OPEN_HEADING, className: "" },
  "unsettled": { title: UNSETTLED_HEADING, className: "unsettled" },
  "within-reach": { title: SHORT_ON_A_FIGURE_HEADING, className: "near" },
  "not-yet": { title: NOT_YET_HEADING, className: "hold" },
  "closed": { title: CLOSED_HEADING, className: "closed" },
};

/** A group under its heading. A heading, not a styled div, so a reader moving
 * by headings finds each group. */
const headedGroupHtml = (head: { title: string; className: string }, inner: string, count: number): string =>
  `<h2 class="group-heading ${head.className}"><b>${escapeHtml(head.title)}</b> (${count})</h2><div class="stack">${inner}</div>`;

/** A field as running text names it: its `subject`. A field with none is
 * refused rather than named by its id. */
function nameFieldBySubject(dataset: Dataset, field: string): string {
  if (fieldOf(dataset, field)?.subject === undefined)
    throw new Error(`"${field}" has no subject for the job offer line to name it by`);
  return subjectOf(dataset, field);
}

/**
 * One country's job offer line, in the dataset's words: the job offer by its
 * phrase, the country by its in-sentence phrase, and the questions the freed
 * routes would ask next by their subjects.
 */
const jobOfferLineHtml = (dataset: Dataset, line: JobOfferLine): string =>
  `<p class="job-offer-line">${escapeHtml(jobOfferLineWords({
    jobOffer: phraseOfAnswer(findJobOfferAnswer(dataset)), country: phraseOf(line.country), routes: line.routes,
    fields: line.fields.map((f) => nameFieldBySubject(dataset, f)),
  }))}</p>`;

/** One country's arranged line, in the dataset's words: each answer by its
 * phrase, the country by its in-sentence phrase. A paragraph of its own, not
 * a step card, under no heading. */
function arrangedLineHtml(dataset: Dataset, line: ArrangedLine): string {
  const answers = line.answers.map((answer) => ({ answer: phraseOfAnswerRef(dataset, answer), routes: answer.routes }));
  return `<p class="arranged-line">${escapeHtml(arrangedLine({ country: phraseOf(line.country), answers }))}</p>`;
}

/** The job-search sentence under the steps, where the layout stands it (s23, F1a). */
const SEEK_HINT_HTML = `<p class="unlock-hint">${escapeHtml(SEEK_HINT)}</p>`;

/** What one section's groups are drawn with besides their own: the steps
 * group's heading, which the layout words, and whether the Choice line stands
 * above its open cards. */
interface SectionAdditions {
  stepsHeading: string;
  drawsChoiceLine: boolean;
}

/** The Choice line: the open group's first line on a one-country result, and
 * once above the country sections on the four-country result (ruling 8 on
 * #362, ruling 26 on #420). */
const CHOICE_LINE_HTML = `<p class="choice-line">${escapeHtml(CHOICE_LINE)}</p>`;

/** One group's markup. */
function groupHtml(drawing: BodyDrawing, group: VerdictGroup, additions: SectionAdditions): string {
  const { screen, cards } = drawing;
  switch (group.kind) {
    case "steps": {
      const line = group.jobOfferLine ? jobOfferLineHtml(screen.dataset, group.jobOfferLine) : "";
      const steps = group.steps.map((s) => drawnStepCard(cards, s.id).html).join("");
      return additions.stepsHeading + line + steps + (group.drawsSeekHint ? SEEK_HINT_HTML : "");
    }
    case "open":
      return headedGroupHtml(GROUP_HEADINGS.open, (additions.drawsChoiceLine ? CHOICE_LINE_HTML : "") + drawnRoutesHtml(cards, group.routes), group.routes.length);
    case "arranged":
      return arrangedLineHtml(screen.dataset, group);
    case "not-yet":
      return headedGroupHtml(GROUP_HEADINGS["not-yet"], notYetItemsHtml(screen, group.items, cards), group.count);
    case "unsettled":
      // The line names no country and no passport: the notice above does.
      return headedGroupHtml(GROUP_HEADINGS.unsettled, `<p class="why">${escapeHtml(UNSETTLED_SECTION_LINE)}</p>${drawnRoutesHtml(cards, group.routes)}`, group.routes.length);
    default:
      return headedGroupHtml(GROUP_HEADINGS[group.kind], drawnRoutesHtml(cards, group.routes), group.routes.length);
  }
}

const groupsHtml = (drawing: BodyDrawing, groups: VerdictGroup[], additions: SectionAdditions): string =>
  groups.map((g) => groupHtml(drawing, g, additions)).join("");

/** The not-yet count's words, naming its open unknowns where it has any. */
const notYetWords = (notYet: number, openUnknowns: number): string =>
  openUnknowns ? notYetWithUnknowns(notYet, openUnknowns) : notYetCount(notYet);

function stripHtml(strip: Strip): string {
  const hold = notYetWords(strip.notYet, strip.openUnknowns);
  return `<div class="strip" aria-label="${escapeAttribute(SUMMARY_LABEL)}">
          <span class="strip-open">${escapeHtml(openCount(strip.open))}</span>
          <span class="strip-within-reach">${escapeHtml(shortOnAFigureCount(strip.withinReach))}</span>
          ${strip.unsettled ? `<span class="strip-unsettled">${escapeHtml(unsettledCount(strip.unsettled))}</span>` : ""}
          ${strip.closed ? `<span class="strip-closed">${escapeHtml(notOpenToPassportCount(strip.closed))}</span>` : ""}
          <span class="strip-not-yet">${escapeHtml(hold)}</span>
        </div>`;
}

/** The s19 sentence that stands in a country's not-yet count, worded from the
 * mark its tally carries (s21). */
function writtenStateTallyHtml(screen: VerdictScreen, mark: WrittenStateMark): string {
  const situation = screen.answers[SITUATION_FIELD];
  if (situation === undefined) throw new Error(`the layout marks ${mark.country} for a situation the answers do not declare`);
  return writtenStateTally(screen.dataset, mark, situation).html;
}

/** A country's not-yet count, or the s19 sentence that stands in its place
 * (s21). */
function notYetPart(screen: VerdictScreen, section: CountrySection): string {
  const { tally } = section;
  if (tally.mark) return writtenStateTallyHtml(screen, tally.mark);
  if (!tally.notYet) return "";
  return escapeHtml(notYetWords(tally.notYet, tally.openUnknowns));
}

function tallyHtml(screen: VerdictScreen, section: CountrySection): string {
  const tally: Tally = section.tally;
  return [
    tally.open ? escapeHtml(openCount(tally.open)) : "",
    tally.unsettled ? escapeHtml(unsettledCount(tally.unsettled)) : "",
    tally.withinReach ? escapeHtml(shortOnAFigureCount(tally.withinReach)) : "",
    notYetPart(screen, section),
    tally.closed ? escapeHtml(notOpenToPassportCount(tally.closed)) : "",
    tally.steps ? `<i>${escapeHtml(unlockingSteps(tally.steps))}</i>` : "",
    tally.checkedWithJobOffer ? `<i>${escapeHtml(moreWithJobOfferCount(tally.checkedWithJobOffer))}</i>` : "",
    tally.openedByArrangedAnswers ? `<i>${escapeHtml(moreWithDifferentSituationCount(tally.openedByArrangedAnswers))}</i>` : "",
  ].filter(Boolean).join(" · ");
}

/** A country's steps heading, its words markup already escaped, carrying the
 * id the Steps line links to. */
const stepsHeadingHtml = (country: string, words: string): string =>
  `<h2 class="group-heading steps-heading" id="${escapeAttribute(stepsAnchorOf(country))}">${words}</h2>`;

function countrySectionHtml(drawing: BodyDrawing, section: CountrySection): string {
  const hasWrittenState = section.tally.mark !== null;
  const name = countryOf(drawing.screen.dataset, section.country).name;
  // A section's open group never carries the Choice line: on this result it
  // stands once, above the sections.
  const additions: SectionAdditions = {
    stepsHeading: stepsHeadingHtml(section.country, `<b>${escapeHtml(STEPS_HERE_HEADING)}</b>`), drawsChoiceLine: false,
  };
  return `<details class="country-sec"${section.isOpen ? " open" : ""}>
            <summary${hasWrittenState ? ` class="said"` : ""}><span class="country-name">${escapeHtml(name)}</span> <span class="tally${hasWrittenState ? " said" : ""}">${tallyHtml(drawing.screen, section)}</span></summary>
            <div class="country-body">${groupsHtml(drawing, section.groups, additions)}</div>
          </details>`;
}

/** The one-country layout's groups, its steps heading with the tail the flat
 * layout adds. */
const flatAdditionsOf = (layout: ComparedLayout & { kind: "one-country" }): SectionAdditions => ({
  stepsHeading: stepsHeadingHtml(layout.country, `<b>${escapeHtml(STEPS_HEADING)}</b> — ${escapeHtml(STEPS_HEADING_TAIL)}`),
  drawsChoiceLine: layout.drawsChoiceLine,
});

/**
 * The offer, at the end of the body: after the last section and before the
 * footer — quieter than a card, louder than the footer, never between the
 * reader and what they came for (the human's walk, 2026-09-16). A link to
 * `/feedback/` carrying nothing at all: not the record, not the query
 * string, not the screen. It is drawn with the sections, which are the
 * results screen's own, so it never reaches a question screen.
 */
const feedbackLineHtml = (): string =>
  `<p class="say">${resultFeedbackLine(`<a href="${escapeAttribute(url(FEEDBACK_PATH))}">${escapeHtml(FEEDBACK)}</a>`)}</p>`;

/** The body under the notices, drawn from the layout and the cards drawn for
 * it: the strip, the flat groups or the Choice line where drawn and a section
 * per country, and the offer; nothing on the notice screen. */
export function bodyHtml(screen: VerdictScreen, layout: VerdictLayout, cards: DrawnCards): string {
  const drawing: BodyDrawing = { screen, cards };
  switch (layout.kind) {
    case "notice":
      return "";
    case "one-country":
      return stripHtml(layout.strip) + groupsHtml(drawing, layout.groups, flatAdditionsOf(layout)) + feedbackLineHtml();
    case "countries":
      return stripHtml(layout.strip) + (layout.drawsChoiceLine ? CHOICE_LINE_HTML : "")
        + layout.sections.map((s) => countrySectionHtml(drawing, s)).join("") + feedbackLineHtml();
  }
}
