// @level presentation
import { SITUATION_FIELD, findJobOfferAnswer, phraseOf, subjectOf, type Dataset } from "permit-rulebook-data";
import {
  CHOICE_LINE, CLOSED_HEADING, NOT_YET_HEADING, OPEN_HEADING, SEEK_HINT, SHORT_ON_A_FIGURE_HEADING, STEPS_HEADING,
  STEPS_HEADING_TAIL, STEPS_HERE_HEADING, SUMMARY_LABEL, UNSETTLED_HEADING, UNSETTLED_SECTION_LINE,
  sayArrangedLine, sayMoreWithDifferentSituationCount, sayMoreWithJobOfferCount, sayNotOpenToPassportCount, sayNotYetCount,
  sayNotYetWithUnknowns, sayOpenCount, sayResultFeedbackLine, sayShortOnAFigureCount, sayUnlockingSteps, sayUnsettledCount,
  sayJobOfferLine,
} from "../../copy/verdict.js";
import { FEEDBACK } from "../../copy/frame.js";
import { findCountry } from "../../countries.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { FEEDBACK_PATH, resolveSiteUrl } from "../../site.js";
import type { WrittenStateMark } from "../../situations.js";
import { findField } from "../lib/find-field.js";
import { phraseAnswer, phraseAnswerRef } from "./answer-phrase.js";
import type { VerdictScreen } from "./card/cards.js";
import { joinDrawnRoutes, findDrawnStepCard, type DrawnCards } from "./drawn-cards.js";
import { drawNotYetItems } from "./not-yet.js";
import { composeStepsAnchor } from "./steps-line.js";
import { composeWrittenStateTally } from "./written-state.js";
import type {
  ArrangedLine, ComparedLayout, CountrySection, JobOfferLine, Strip, Tally, VerdictGroup, VerdictLayout,
} from "../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../data-package.js";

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
const drawHeadedGroup = (head: { title: string; className: string }, inner: string, count: number): string =>
  `<h2 class="group-heading ${head.className}"><b>${escapeHtml(head.title)}</b> (${count})</h2><div class="stack">${inner}</div>`;

/** A field as running text names it: its `subject`. A field with none is
 * refused rather than named by its id. */
function nameFieldBySubject(dataset: Dataset, field: string): string {
  if (findField(dataset, field)?.subject === undefined)
    throw new Error(`"${field}" has no subject for the job offer line to name it by`);
  return subjectOf(dataset, field);
}

/**
 * One country's job offer line, in the dataset's words: the job offer by its
 * phrase, the country by its in-sentence phrase, and the questions the freed
 * routes would ask next by their subjects.
 */
const drawJobOfferLine = (dataset: Dataset, line: JobOfferLine): string =>
  `<p class="job-offer-line">${escapeHtml(sayJobOfferLine({
    jobOffer: phraseAnswer(findJobOfferAnswer(dataset)), country: phraseOf(line.country), routes: line.routes,
    fields: line.fields.map((f) => nameFieldBySubject(dataset, f)),
  }))}</p>`;

/** One country's arranged line, in the dataset's words: each answer by its
 * phrase, the country by its in-sentence phrase. A paragraph of its own, not
 * a step card, under no heading. */
function drawArrangedLine(dataset: Dataset, line: ArrangedLine): string {
  const answers = line.answers.map((answer) => ({ answer: phraseAnswerRef(dataset, answer), routes: answer.routes }));
  return `<p class="arranged-line">${escapeHtml(sayArrangedLine({ country: phraseOf(line.country), answers }))}</p>`;
}

/** The job-search sentence under the steps, where the layout stands it. */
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
function drawGroup(drawing: BodyDrawing, group: VerdictGroup, additions: SectionAdditions): string {
  const { screen, cards } = drawing;
  switch (group.kind) {
    case "steps": {
      const line = group.jobOfferLine ? drawJobOfferLine(screen.dataset, group.jobOfferLine) : "";
      const steps = group.steps.map((s) => findDrawnStepCard(cards, s.id).html).join("");
      return additions.stepsHeading + line + steps + (group.drawsSeekHint ? SEEK_HINT_HTML : "");
    }
    case "open":
      return drawHeadedGroup(GROUP_HEADINGS.open, (additions.drawsChoiceLine ? CHOICE_LINE_HTML : "") + joinDrawnRoutes(cards, group.routes), group.routes.length);
    case "arranged":
      return drawArrangedLine(screen.dataset, group);
    case "not-yet":
      return drawHeadedGroup(GROUP_HEADINGS["not-yet"], drawNotYetItems(screen, group.items, cards), group.count);
    case "unsettled":
      // The line names no country and no passport: the notice above does.
      return drawHeadedGroup(GROUP_HEADINGS.unsettled, `<p class="why">${escapeHtml(UNSETTLED_SECTION_LINE)}</p>${joinDrawnRoutes(cards, group.routes)}`, group.routes.length);
    default:
      return drawHeadedGroup(GROUP_HEADINGS[group.kind], joinDrawnRoutes(cards, group.routes), group.routes.length);
  }
}

const drawGroups = (drawing: BodyDrawing, groups: VerdictGroup[], additions: SectionAdditions): string =>
  groups.map((g) => drawGroup(drawing, g, additions)).join("");

/** The not-yet count's words, naming its open unknowns where it has any. */
const composeNotYetCount = (notYet: number, openUnknowns: number): string =>
  openUnknowns ? sayNotYetWithUnknowns(notYet, openUnknowns) : sayNotYetCount(notYet);

function drawStrip(strip: Strip): string {
  const hold = composeNotYetCount(strip.notYet, strip.openUnknowns);
  return `<div class="strip" aria-label="${escapeAttribute(SUMMARY_LABEL)}">
          <span class="strip-open">${escapeHtml(sayOpenCount(strip.open))}</span>
          <span class="strip-within-reach">${escapeHtml(sayShortOnAFigureCount(strip.withinReach))}</span>
          ${strip.unsettled ? `<span class="strip-unsettled">${escapeHtml(sayUnsettledCount(strip.unsettled))}</span>` : ""}
          ${strip.closed ? `<span class="strip-closed">${escapeHtml(sayNotOpenToPassportCount(strip.closed))}</span>` : ""}
          <span class="strip-not-yet">${escapeHtml(hold)}</span>
        </div>`;
}

/** The written state's sentence that stands in a country's not-yet count,
 * worded from the mark its tally carries. */
function drawWrittenStateTally(screen: VerdictScreen, mark: WrittenStateMark<PackageTypes>): string {
  const situation = screen.answers[SITUATION_FIELD];
  if (situation === undefined) throw new Error(`the layout marks ${mark.country} for a situation the answers do not declare`);
  return composeWrittenStateTally(screen.dataset, mark, situation).html;
}

/** A country's not-yet count, or the written state's sentence that stands in
 * its place. */
function drawNotYetPart(screen: VerdictScreen, section: CountrySection<PackageTypes>): string {
  const { tally } = section;
  if (tally.mark) return drawWrittenStateTally(screen, tally.mark);
  if (!tally.notYet) return "";
  return escapeHtml(composeNotYetCount(tally.notYet, tally.openUnknowns));
}

function drawTally(screen: VerdictScreen, section: CountrySection<PackageTypes>): string {
  const tally: Tally<PackageTypes> = section.tally;
  return [
    tally.open ? escapeHtml(sayOpenCount(tally.open)) : "",
    tally.unsettled ? escapeHtml(sayUnsettledCount(tally.unsettled)) : "",
    tally.withinReach ? escapeHtml(sayShortOnAFigureCount(tally.withinReach)) : "",
    drawNotYetPart(screen, section),
    tally.closed ? escapeHtml(sayNotOpenToPassportCount(tally.closed)) : "",
    tally.steps ? `<i>${escapeHtml(sayUnlockingSteps(tally.steps))}</i>` : "",
    tally.checkedWithJobOffer ? `<i>${escapeHtml(sayMoreWithJobOfferCount(tally.checkedWithJobOffer))}</i>` : "",
    tally.openedByArrangedAnswers ? `<i>${escapeHtml(sayMoreWithDifferentSituationCount(tally.openedByArrangedAnswers))}</i>` : "",
  ].filter(Boolean).join(" · ");
}

/** A country's steps heading, its words markup already escaped, carrying the
 * id the Steps line links to. */
const drawStepsHeading = (country: string, words: string): string =>
  `<h2 class="group-heading steps-heading" id="${escapeAttribute(composeStepsAnchor(country))}">${words}</h2>`;

function drawCountrySection(drawing: BodyDrawing, section: CountrySection<PackageTypes>): string {
  const hasWrittenState = section.tally.mark !== null;
  const name = findCountry(drawing.screen.dataset, section.country).name;
  // A section's open group never carries the Choice line: on this result it
  // stands once, above the sections.
  const additions: SectionAdditions = {
    stepsHeading: drawStepsHeading(section.country, `<b>${escapeHtml(STEPS_HERE_HEADING)}</b>`), drawsChoiceLine: false,
  };
  return `<details class="country-sec"${section.isOpen ? " open" : ""}>
            <summary${hasWrittenState ? ` class="said"` : ""}><span class="country-name">${escapeHtml(name)}</span> <span class="tally${hasWrittenState ? " said" : ""}">${drawTally(drawing.screen, section)}</span></summary>
            <div class="country-body">${drawGroups(drawing, section.groups, additions)}</div>
          </details>`;
}

/** The one-country layout's groups, its steps heading with the tail the flat
 * layout adds. */
const drawFlatAdditions = (layout: ComparedLayout<PackageTypes> & { kind: "one-country" }): SectionAdditions => ({
  stepsHeading: drawStepsHeading(layout.country, `<b>${escapeHtml(STEPS_HEADING)}</b> — ${escapeHtml(STEPS_HEADING_TAIL)}`),
  drawsChoiceLine: layout.drawsChoiceLine,
});

/**
 * The offer, at the end of the body: after the last section and before the
 * footer — quieter than a card, louder than the footer, never between the
 * reader and what they came for. A link to
 * `/feedback/` carrying nothing at all: not the record, not the query
 * string, not the screen. It is drawn with the sections, which are the
 * results screen's own, so it never reaches a question screen.
 */
const drawFeedbackLine = (): string =>
  `<p class="say">${sayResultFeedbackLine(`<a href="${escapeAttribute(resolveSiteUrl(FEEDBACK_PATH))}">${escapeHtml(FEEDBACK)}</a>`)}</p>`;

/** The body under the notices, drawn from the layout and the cards drawn for
 * it: the strip, the flat groups or the Choice line where drawn and a section
 * per country, and the offer; nothing on the notice screen. */
export function drawBody(screen: VerdictScreen, layout: VerdictLayout<PackageTypes>, cards: DrawnCards): string {
  const drawing: BodyDrawing = { screen, cards };
  switch (layout.kind) {
    case "notice":
      return "";
    case "one-country":
      return drawStrip(layout.strip) + drawGroups(drawing, layout.groups, drawFlatAdditions(layout)) + drawFeedbackLine();
    case "countries":
      return drawStrip(layout.strip) + (layout.drawsChoiceLine ? CHOICE_LINE_HTML : "")
        + layout.sections.map((s) => drawCountrySection(drawing, s)).join("") + drawFeedbackLine();
  }
}
