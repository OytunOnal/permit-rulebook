// @level application
/**
 * The verdict's reckoning: what the results screen decides, with no words and
 * no markup — the results in view and their groups, whether nothing is open,
 * whether a notice answers outright, the steps, the arranged rows, what a job
 * offer frees, and the layout (#372). The verdict's entry asks this module
 * everything it reckons, and only draws what it is handed. Only
 * `reckonVerdict` and the types leave this entry, so no drawing file can
 * reckon again (ruling 8 on #322).
 *
 * It imports nothing outside the project: the caller, the verdict's entry,
 * hands the data package's functions in as `VerdictReads`, and the verdict
 * comes back in the types it bound.
 */
import type { Answers, DataTypes } from "../../data-types.js";
import { groupRoutes, reckonResultsInView, type ResultsInView } from "./lib/in-view.js";
import { reckonLayout } from "./layout/layout.js";
import { arrangeSteps, keepArrangedRows, indexStepsByKey, listRoutesAJobOfferFrees, type Step } from "./lib/steps.js";
import type { AnsweredDataset, ComparedLayout, VerdictReads } from "./lib/verdict-layout.js";

export type { ResultsInView } from "./lib/in-view.js";
export type {
  AnswerRef, ArrangedLine, BandAgainstThreshold, ComparedLayout, CountryHolding, CountrySection, Explore, Fold, HeadlineLayout,
  JobOfferLine, MeasuredOn, RouteGroupKind, RouteStanding, RouteStandings, RouteWithStepTaken, StepPlace, Strip, Tally,
  ThresholdAsked, VerdictGroup, VerdictLayout, VerdictReads, WrittenStateKey,
} from "./lib/verdict-layout.js";
export type { MoneyShortfall } from "./lib/money-shortfall.js";
export type { FigureGap } from "./lib/figure-gaps.js";
export type { Step } from "./lib/steps.js";

/** The screen no route can produce: a notice answers instead of the routes,
 * with the notices that answer outright first and every other after. */
export interface ReckonedNoticeScreen<T extends DataTypes> {
  kind: "answered-outright";
  outright: T["Notice"][];
  others: T["Notice"][];
}

/** A comparison: the results in view, the steps the drawing names, each by
 * the key its places in the layout name it by, and the layout reckoned from
 * them. */
export interface ReckonedComparison<T extends DataTypes> {
  kind: "compare";
  inView: ResultsInView<T>;
  steps: Record<string, Step<T>>;
  layout: ComparedLayout<T>;
}

/** What the verdict reckons: the notice screen, or a comparison. */
export type ReckonedVerdict<T extends DataTypes> = ReckonedNoticeScreen<T> | ReckonedComparison<T>;

/**
 * Everything the verdict reckons on these answers. Only a notice that
 * answers instead of the routes takes the screen, where nothing is open: an
 * extra-rights notice adds to a verdict the rules computed, so it never takes
 * the screen, and the zero-open screen keeps its headline and its steps.
 * Otherwise, counterfactual leverage: what each other answer would unlock,
 * the steps ordered by what the reader can do, each ladder one step; the arranged answers' rows and what an offer would free, said
 * apart (#175).
 */
export function reckonVerdict<T extends DataTypes>(
  reads: VerdictReads<T>, answered: { dataset: T["Dataset"]; answers: Answers }, cameFrom: string | null,
): ReckonedVerdict<T> {
  const answeredDataset: AnsweredDataset<T> = { ...answered, reads };
  const inView = reckonResultsInView(answeredDataset, cameFrom);
  const whole = groupRoutes<T>(inView.results, inView.closed, inView.unsettledIds);
  const zeroOpen = whole.met.length + whole.near.length === 0;
  const outright = inView.notices.filter((n) => n.kind === "no-permit-needed");
  if (outright.length && zeroOpen)
    return { kind: "answered-outright", outright, others: inView.notices.filter((n) => !outright.includes(n)) };
  const rows = reads.listUnlocks(answered.dataset, answered.answers);
  const steps = arrangeSteps(answeredDataset, rows);
  const layout = reckonLayout(answeredDataset, {
    inView, whole, zeroOpen, steps, arranged: keepArrangedRows<T>(rows), freed: listRoutesAJobOfferFrees(answeredDataset),
  });
  return { kind: "compare", inView, steps: indexStepsByKey(steps), layout };
}
