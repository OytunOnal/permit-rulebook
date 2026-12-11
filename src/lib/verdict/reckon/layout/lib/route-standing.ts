// @level application
import type { Band, DataTypes, ThresholdCriterionOf } from "../../../../data-types.js";
import { decideFigureGaps } from "../../lib/figure-gaps.js";
import type { ResultsInView } from "../../lib/in-view.js";
import { findBand, findMeasuredCriterion, reckonMoneyShortfall, type MoneyShortfall } from "../../lib/money-shortfall.js";
import type {
  AnsweredDataset, BandAgainstThreshold, MeasuredOn, RouteStanding, RouteStandings, ThresholdAsked,
} from "../../lib/verdict-layout.js";

/** Whether a criterion states a threshold: the bound criterion type, narrowed to its gte criteria. */
const isThresholdCriterion = <T extends DataTypes>(criterion: T["Criterion"]): criterion is ThresholdCriterionOf<T> =>
  criterion.op === "gte";

/**
 * The thresholds this route actually asks of this reader — the amounts on the
 * deciding path on the field it is measured on, each amount once, lowest
 * first; the measured criterion alone where no deciding path asks one.
 *
 * Not every threshold in the dataset on the same field: another route's tick
 * on this card carries nothing but a hover title, which is invisible to a
 * reader and to a finger. Neighbouring amounts are context, and the route
 * page's own rail is where context belongs.
 */
function decideThresholdCriteria<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"], measured: ThresholdCriterionOf<T>,
): ThresholdCriterionOf<T>[] {
  const decided = answeredDataset.reads.listDecidingCriteria(routeResult.criteria)
    .flatMap((cr) => (isThresholdCriterion<T>(cr.criterion) ? [cr.criterion] : []))
    .filter((c) => c.field === measured.field);
  const all = decided.length ? decided : [measured];
  return all
    .filter((c, i) => all.findIndex((o) => o.threshold.amount === c.threshold.amount) === i)
    .sort((a, b) => a.threshold.amount - b.threshold.amount);
}

/** Where the reader's band stands against one amount: a band whose floor is
 * at or over it is above it; a band open at the bottom is below it, with no
 * gap to name; any other is short of it by up to the amount less its floor. */
function decideBandAgainstThreshold(band: Band, amount: number): BandAgainstThreshold {
  if (band.min !== undefined && band.min >= amount) return { kind: "above" };
  return band.min === undefined ? { kind: "below" } : { kind: "short", gap: amount - band.min };
}

/** Each threshold the rail draws for this route against the reader's band;
 * none where the reader gave no answer on the field. */
function decideThresholdsAsked<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"], measured: { criterion: ThresholdCriterionOf<T>; band: Band | null },
): ThresholdAsked<T>[] {
  const { criterion, band } = measured;
  return band
    ? decideThresholdCriteria(answeredDataset, routeResult, criterion)
      .map((c) => ({ criterion: c, bandStands: decideBandAgainstThreshold(band, c.threshold.amount) }))
    : [];
}

/** What a route is measured on, on the answers given, or null where no
 * amount decides it. */
function decideMeasuredOn<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"]): MeasuredOn<T> | null {
  const criterion = findMeasuredCriterion(answeredDataset, routeResult);
  if (!criterion) return null;
  const band = findBand(answeredDataset, criterion.field) ?? null;
  return { criterion, band, thresholds: decideThresholdsAsked(answeredDataset, routeResult, { criterion, band }) };
}

/** What a route is short of on money, or null: only a route within reach is
 * short of anything. */
const decideShortfallWithinReach = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"]): MoneyShortfall | null =>
  routeResult.status === "near" ? reckonMoneyShortfall(answeredDataset, routeResult) ?? null : null;

/** One route's standing on the answers given (#372, ruling 4 on #322); its
 * row opens on a live unknown, or where it is the route the reader came from
 * (`cameFrom`, by id, or none). */
function reckonRouteStanding<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"], cameFrom: string | null,
): RouteStanding<T> {
  const live = answeredDataset.reads.listLiveUnknowns(routeResult, answeredDataset.answers);
  return {
    shortfall: decideShortfallWithinReach(answeredDataset, routeResult),
    measuredOn: decideMeasuredOn(answeredDataset, routeResult),
    figureGaps: decideFigureGaps(answeredDataset, routeResult),
    liveUnknowns: live,
    rowOpens: live.length > 0 || routeResult.route.id === cameFrom,
  };
}

/** Each route's standing in view, by its id, closed routes included: the one
 * place the card, the headline, the rail and the layout's counts read a
 * route's shortfall, what it is measured on, its figure gaps, its live
 * unknowns and whether its row opens. */
export function reckonRouteStandings<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, inView: ResultsInView<T>): RouteStandings<T> {
  const routes = [...inView.results, ...inView.closed];
  return Object.fromEntries(routes.map((routeResult) => [routeResult.route.id, reckonRouteStanding(answeredDataset, routeResult, inView.cameFrom)]));
}
