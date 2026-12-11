// @level presentation
import {
  criterionPhrase, fillRouteSlots, formatEURPer, joinAnd,
  learnLinkOf, periodOf, referencedFields, shortLabelOf, subjectOf,
  type Country, type Criterion, type Dataset, type Route,
} from "permit-rulebook-data";
import type { PrintedCard, RuleCardKind } from "../../dataset-facts/reckon-dataset-facts.js";
import type { PackageTypes } from "../../data-package.js";
import type { Glossary } from "../../gloss.js";
// One frame for every quote the product shows, so the results card and these
// pages cannot describe the same sentence differently.
import { composeGlossedLearnLinkText, drawQuoteLine } from "../../quote.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { composeTapInlineClassAttribute } from "../../tap.js";
import {
  ANY_PATH, CONDITION_KIND, EITHER_PATH, FIND_OUT_YOURSELF, FOR_KIND, NOT_FOR_KIND, POINTS_KIND, THRESHOLD_KIND,
  WHAT_THE_CHECKER_ASKS, drawAsksAtLeast, sayAsksFor, sayCountsPointsLine, sayNotOpenTo,
} from "../../copy/route-page.js";
import { capitalise } from "../../copy/frame.js";
import { drawRouteRail } from "./rail.js";

/**
 * What every rule card on one route page shares: the dataset, the country and
 * route the page is about, and the page's memory of what it has already
 * explained.
 */
export interface RulePage {
  dataset: Dataset;
  country: Country;
  route: Route;
  glossary: Glossary;
}

// ---------------------------------------------------------------------------
// One rule card
// ---------------------------------------------------------------------------

/**
 * What a rule is called on the page. A threshold is named by the fact it
 * measures — the field's own noun, from the dataset — and everything else by
 * what it asks for, which is the phrase the engine builds for a verdict line.
 * Neither is ever a field id: the page holds no id-to-label map of its own.
 */
function drawRuleHeading(dataset: Dataset, card: PrintedCard<PackageTypes>): string {
  const { criterion, kind } = card;
  // A rule that turns on a number is named by the fact it measures, whether it
  // states one amount or a choice of them; naming a two-amount rule by its own
  // phrase gives a heading two lines long carrying both figures.
  if (kind.name === "threshold") return capitalise(shortLabelOf(dataset, kind.thresholdCriterion.field));
  // Named by who it shuts out, said as the answer they gave: "Algeria" is a
  // country and "an Algerian passport" is the thing this rule reads.
  if (kind.name === "not-for") return sayNotOpenTo(criterionPhrase(dataset, criterion));
  // A choice of paths is named by its own label: the body lists the paths, and
  // its phrase may be a short_reason written for a verdict line, not a heading.
  if (criterion.op === "any") return capitalise(criterion.label);
  return capitalise(criterionPhrase(dataset, criterion));
}

// Each kind under its own label. A not-for card is the opposite claim from
// the for card beside it: one says who the permit is for, the other who the
// authority does not open it to. Reading them under one label would make the
// page say the second is a condition the reader could meet.
const KIND_LABELS: Record<RuleCardKind<PackageTypes>["name"], string> = {
  threshold: THRESHOLD_KIND, points: POINTS_KIND, for: FOR_KIND, "not-for": NOT_FOR_KIND, condition: CONDITION_KIND,
};

function composeRulePlain(dataset: Dataset, card: PrintedCard<PackageTypes>): string {
  const { criterion, kind } = card;
  const drawAsksFor = (): string => escapeHtml(sayAsksFor(criterionPhrase(dataset, criterion)));
  switch (kind.name) {
    case "not-for":
      // The dataset's own sentence, and only it. A not-for card is the one
      // whose plain line cannot be composed from the answers it names —
      // composing it produces "This route asks for Algeria".
      return escapeHtml(kind.text);
    case "threshold": {
      // The fact the number measures comes from the field, not from a guess at
      // its id: "The offer must pay at least ..." is true of a salary and false
      // of the funds a job-search stay asks you to evidence.
      const { field, threshold } = kind.thresholdCriterion;
      return drawAsksAtLeast(escapeHtml(formatEURPer(threshold.amount, periodOf(dataset, field))), escapeHtml(subjectOf(dataset, field)));
    }
    case "points":
      return escapeHtml(sayCountsPointsLine(kind.required));
    case "for":
      // The lede has already said who the page is for, three lines above; saying
      // it again word for word at the top of the first rule reads as a stutter.
      // What this card adds is the authority's own answer for everyone else, in
      // its words, with its quote below: borrowed only with that quote.
      return kind.borrowed ? escapeHtml(kind.borrowed.body) : drawAsksFor();
    case "condition":
      return drawAsksFor();
  }
}

/**
 * A rule's plain words under its heading. A choice of paths is a lead-in and
 * one line per path, opening on the path's label, so a reader sees which
 * conditions belong together: one line of "and"s and "or"s cannot be grouped.
 */
function drawPlain(dataset: Dataset, card: PrintedCard<PackageTypes>): string {
  const { criterion } = card;
  if (criterion.op !== "any") return `<p class="plain">${composeRulePlain(dataset, card)}</p>`;
  const lines = criterion.paths.map((p) =>
    `<li>${escapeHtml(capitalise(p.label))}: ${escapeHtml(joinAnd(p.criteria.map((pc) => criterionPhrase(dataset, pc))))}</li>`);
  return `<p class="plain">${escapeHtml(criterion.paths.length > 2 ? ANY_PATH : EITHER_PATH)}</p>
        <ul class="paths">${lines.join("")}</ul>`;
}

/**
 * What the interview actually asks, for a rule that has no quote to show.
 *
 * A card reading "This route asks for a job offer." under a heading reading
 * "A job offer" tells a stranger nothing she did not read one line above.
 * Where the dataset carries no source for a
 * condition, the honest thing left to say is what the checker will ask her and
 * where she can go and find the answer out — both of which the dataset holds.
 */
function drawAsksBlock(dataset: Dataset, criteria: Criterion[], glossary: Glossary): string {
  const fields = [...new Set(criteria.flatMap((c) => referencedFields(c)))]
    .map((id) => dataset.fields.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => f !== undefined);
  if (!fields.length) return "";
  // A question's words with any route they name said in full (#159).
  const learn = fields.flatMap((f) => learnLinkOf(dataset, f.id) ?? []);
  return `
        <div class="asks"><b>${escapeHtml(WHAT_THE_CHECKER_ASKS)}</b><ul>${
    fields.map((f) => `<li>${escapeHtml(glossary.prose(fillRouteSlots(f.label, dataset)))}</li>`).join("")}</ul>${
    learn.map((l) => `<p>${escapeHtml(FIND_OUT_YOURSELF)} <a ${composeTapInlineClassAttribute()} href="${
      escapeAttribute(l.url)}" target="_blank" rel="noopener">${
      escapeHtml(composeGlossedLearnLinkText(l, glossary))} &#8599;</a></p>`).join("")}</div>`;
}

/**
 * One rule card, drawn from the reckoning's answer: its quotes, and the rules
 * on it that print none, for which it says what the interview will ask.
 */
export function drawRuleCard(page: RulePage, card: PrintedCard<PackageTypes>): string {
  const { dataset, glossary } = page;
  const { kind, quotes } = card;
  const thresholdCriterion = kind.name === "threshold" ? kind.thresholdCriterion : undefined;
  const year = thresholdCriterion ? thresholdCriterion.threshold.retrieved_at.slice(0, 4) : "";
  const asks = drawAsksBlock(dataset, card.unquoted, glossary);
  return `
      <article class="rule">
        <div class="top"><h2>${escapeHtml(drawRuleHeading(dataset, card))}</h2><span class="kind">${
    escapeHtml(KIND_LABELS[kind.name])}${year ? ` · ${escapeHtml(year)}` : ""}</span></div>
        ${drawPlain(dataset, card)}${
    thresholdCriterion ? `
      ${drawRouteRail(page, thresholdCriterion)}` : ""}${asks}${
    quotes.map((quote) => `
      ${drawQuoteLine(quote.value, { amount: quote.amount, label: quote.label }, glossary)}`).join("")}
      </article>`;
}
