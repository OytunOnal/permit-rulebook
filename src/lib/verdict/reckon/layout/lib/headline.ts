// @level application
import { findWrittenStateMark } from "../../../../situations.js";
import type { Compared } from "../../lib/in-view.js";
import { findMeasuredCriterion } from "../../lib/money-shortfall.js";
import { findNearestStep, composeStepKey } from "../../lib/steps.js";
import type { AnsweredDataset, HeadlineLayout, MeasuredOn, WrittenStateKey } from "../../lib/verdict-layout.js";

/** One route's result as the engine hands it. */
type RouteResult = Compared["whole"]["near"][number];

/** A money criterion a route is measured against. */
type ThresholdCriterion = MeasuredOn["criterion"];

/** How many times a year an amount stated per each of the dataset's periods is paid. */
const TIMES_A_YEAR = { year: 1, month: 12 } as const;

/**
 * What the headline reads off the reader's answers and the dataset's
 * questions, handed in by the module's entry, which reads the data package:
 * the destination and situation answers, the country named at question 3
 * where the destination is all four, and the period a money question's amount
 * is stated per, by its field, none where it states none.
 */
export interface HeadlineReads {
  destination: string | undefined;
  situation: string | undefined;
  namedCountry: string | undefined;
  readPeriod: (field: string) => keyof typeof TIMES_A_YEAR | undefined;
}

/** The written state's key for these answers, or none: reckoned once, onto
 * the written-state headline, which the written state's words read. */
function findWrittenStateKey(answeredDataset: AnsweredDataset, reads: HeadlineReads): WrittenStateKey | null {
  const { destination, situation, namedCountry: named } = reads;
  if (destination === undefined || situation === undefined) return null;
  // Keyed by the named country where the destination is all four, and by the
  // destination itself everywhere else.
  const key = named ?? destination;
  const mark = findWrittenStateMark(answeredDataset.dataset, key, situation);
  return mark ? { key, named, mark, situation } : null;
}

/** The money criterion a route short on money is measured against; a route
 * short on money against no threshold throws. */
function findMeasuredCriterionOrThrow(answeredDataset: AnsweredDataset, routeResult: RouteResult): ThresholdCriterion {
  const measured = findMeasuredCriterion(answeredDataset.dataset, routeResult, answeredDataset.answers);
  if (!measured) throw new Error(`${routeResult.route.id} is short on money against no threshold`);
  return measured;
}

/**
 * The share of its own amount a route within reach still misses: the
 * engine's money gap over the threshold it was measured against, or the
 * points short over the points required; short on both, the larger. A band
 * open at the bottom is measured from nothing, so its gap is the whole amount.
 */
function measureShareStillMissing(answeredDataset: AnsweredDataset, routeResult: RouteResult): number {
  const shares: number[] = [];
  if (routeResult.gap_max !== undefined) {
    const measured = findMeasuredCriterionOrThrow(answeredDataset, routeResult);
    shares.push(routeResult.gap_max / measured.threshold.amount);
  }
  if (routeResult.gap_points !== undefined) {
    if (!routeResult.points) throw new Error(`${routeResult.route.id} is short on points with no points required`);
    shares.push(routeResult.gap_points / routeResult.points.required);
  }
  if (!shares.length) throw new Error(`${routeResult.route.id} is within reach with no gap`);
  return Math.max(...shares);
}

/**
 * The amount a route within reach is measured against, per year so a monthly
 * and a yearly line compare: its money threshold. A route short on points
 * alone asks no amount, and ranks after one that does.
 */
function readYearlyAmountAsked(answeredDataset: AnsweredDataset, reads: HeadlineReads, routeResult: RouteResult): number {
  if (routeResult.gap_max === undefined) return Infinity;
  const measured = findMeasuredCriterionOrThrow(answeredDataset, routeResult);
  const period = reads.readPeriod(measured.field);
  if (period === undefined) throw new Error(`${measured.field} is a money question with no period`);
  return measured.threshold.amount * TIMES_A_YEAR[period];
}

/** The route within reach with the smallest share of its amount still
 * missing (ruling 11 on #187); on a tie, the smaller amount, then the
 * dataset's order (ruling 29 on #310); none where no route is within reach. */
function findNearestRouteWithinReach(answeredDataset: AnsweredDataset, reads: HeadlineReads, near: RouteResult[]): string | null {
  const order = answeredDataset.dataset.countries.flatMap((country) => country.routes.map((route) => route.id));
  const ranked = near
    .map((routeResult) => ({
      id: routeResult.route.id, share: measureShareStillMissing(answeredDataset, routeResult),
      amount: readYearlyAmountAsked(answeredDataset, reads, routeResult), at: order.indexOf(routeResult.route.id),
    }))
    .sort((a, b) => a.share - b.share || a.amount - b.amount || a.at - b.at);
  return ranked[0]?.id ?? null;
}

/** The headline's kind with nothing open, none unsettled and none within
 * reach. With steps, the step worth naming is the first the list offers —
 * an arranged answer or the job offer line is no step, so neither is
 * counted or named (#175); with neither, nothing open, pointing at country
 * sections only where there are some. */
function reckonStepsOrNothingOpenHeadline(compared: Compared): HeadlineLayout {
  const nearest = findNearestStep(compared.steps);
  if (nearest) return { kind: "steps", steps: compared.steps.length, nearest: composeStepKey(nearest) };
  return { kind: "nothing-open", explore: compared.inView.visible.length === 1 ? "one-country" : "several-countries" };
}

/**
 * The headline's kind. A situation no scored route in the declared country
 * takes reads its written state — keyed, on the four-country path, by
 * the country the reader named at question 3 — in place of the
 * zero-open headlines. Nothing open otherwise, unsettled routes: their rules
 * met under an open question is not "nothing open", and they lead
 * whatever else is on screen, the route nearest within reach second (ruling
 * 12 on #187). Something open: the open routes, and that nearest route.
 */
export function reckonHeadline(answeredDataset: AnsweredDataset, reads: HeadlineReads, compared: Compared): HeadlineLayout {
  const { whole } = compared;
  const writtenStateKey = compared.zeroOpen ? findWrittenStateKey(answeredDataset, reads) : null;
  if (writtenStateKey) return { kind: "written-state", writtenStateKey };
  const nearest = findNearestRouteWithinReach(answeredDataset, reads, whole.near);
  const unsettled = whole.unsettled.length;
  if (!whole.met.length && unsettled) return { kind: "unsettled", routes: unsettled, nearest };
  if (compared.zeroOpen) return reckonStepsOrNothingOpenHeadline(compared);
  const countries = new Set(whole.met.map((routeResult) => routeResult.country)).size;
  return { kind: "open", routes: whole.met.length, countries, nearest };
}
