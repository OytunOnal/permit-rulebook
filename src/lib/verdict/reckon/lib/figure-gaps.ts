// @level application
import type { CriterionResultShape, DataTypes } from "../../../data-types.js";
import { decideMoneyShortfall, type MoneyGap, type MoneyShortfall } from "./money-shortfall.js";
import type { AnsweredDataset } from "./verdict-layout.js";

/** One criterion's result, as far as a gap reads it: its criterion, its
 * outcome, its gaps, and a disjunction's decided path and paths' results. */
type CriterionResult = CriterionResultShape<DataTypes>;

/**
 * One figure a route is short on as the engine measured it, in no words: an
 * amount, with the criterion it was measured against and the widest gap of
 * the reader's band, or points.
 */
type MeasuredGap = ({ kind: "money" } & MoneyGap) | { kind: "points"; points: number };

/**
 * One figure a route is short on, decided and in no words: an amount, with
 * its shortfall (a bounded gap, or, from a band open at the bottom, the line
 * with the reader's band), or points (#375, ruling 8 on #322).
 */
export type FigureGap = { kind: "money"; shortfall: MoneyShortfall } | { kind: "points"; points: number };

/** A criterion that failed only by a bounded gap, as the figure it is short on. */
function measureCriterionGap(criterionResult: CriterionResult): MeasuredGap[] {
  if (criterionResult.outcome !== "fail") return [];
  if (criterionResult.criterion.op === "gte" && criterionResult.gap_max !== undefined) return [{ kind: "money", criterion: criterionResult.criterion, gap: criterionResult.gap_max }];
  if (criterionResult.gap_points !== undefined) return [{ kind: "points", points: criterionResult.gap_points }];
  return [];
}

/** A path whose every fail is a bounded gap, and which has one. */
const failsOnlyByGaps = (path: CriterionResult[]): boolean => {
  const fails = path.filter((criterionResult) => criterionResult.outcome === "fail");
  return fails.length > 0 && fails.every((criterionResult) => criterionResult.gap_max !== undefined || criterionResult.gap_points !== undefined);
};

/** Which of two such paths is nearer: one figure before two, then the smaller
 * gap; ties keep the dataset's order, as the engine's own choice does. */
function isNearer(candidate: MeasuredGap[], nearest: MeasuredGap[]): boolean {
  if (candidate.length !== nearest.length) return candidate.length < nearest.length;
  const measureWidest = (gaps: MeasuredGap[]) => Math.max(...gaps.map((g) => (g.kind === "money" ? g.gap : g.points)));
  return measureWidest(candidate) < measureWidest(nearest);
}

/**
 * The figures a list of criterion results is short on. A decided disjunction
 * counts its deciding path, as the engine measures it. One nothing has
 * decided yet — its other path waits on an unknown — counts its nearest path
 * that fails only by a bounded gap: Priya's highly-skilled-migrant route is
 * €1,585/month short on its full-salary path while her designated institution
 * is unknown (ruling 10 on #187).
 */
function gatherMeasuredGaps(results: CriterionResult[]): MeasuredGap[] {
  return results.flatMap((criterionResult) => {
    if (criterionResult.criterion.op !== "any") return measureCriterionGap(criterionResult);
    if (criterionResult.path) return gatherMeasuredGaps(criterionResult.path.criteria);
    let nearest: MeasuredGap[] = [];
    for (const path of criterionResult.path_results ?? []) {
      if (!failsOnlyByGaps(path)) continue;
      const gaps = gatherMeasuredGaps(path);
      if (!nearest.length || isNearer(gaps, nearest)) nearest = gaps;
    }
    return nearest;
  });
}

/** A measured gap decided on the answers: a money gap's shortfall decided on
 * the reader's band; points as they are. */
const decideFigureGap = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>, gap: MeasuredGap): FigureGap =>
  (gap.kind === "points" ? gap : { kind: "money", shortfall: decideMoneyShortfall(answeredDataset, gap) });

/** The figures a result is short on, on the answers it was evaluated on, each
 * money gap's shortfall decided; in the dataset's order; none where it misses
 * by nothing an amount or points can close. */
export const decideFigureGaps = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"]): FigureGap[] =>
  gatherMeasuredGaps(routeResult.criteria).map((gap) => decideFigureGap(answeredDataset, gap));
