// @level application
import {
  deriveBands, gapCriterionOf, type Band, type Dataset, type Profile, type RouteResult, type ThresholdCriterion,
} from "permit-rulebook-data";

export const bandOf = (dataset: Dataset, field: string, answers: Profile) =>
  deriveBands(dataset, field).find((b) => b.id === answers[field]);

/**
 * The gte CRITERION this result was measured against — the glossary fixes both
 * words and this returns the criterion, not the threshold it carries (review
 * 2026-09-07).
 *
 * It is the engine's answer, not a second one computed here: the rail, the
 * "short by" banner and the card's one-line explanation are three statements
 * about one rule, and while the sentence was written in the engine and the rail
 * here, they disagreed — a reader with a good salary and too little in the bank
 * was told her salary was short (isolated v1-gate critique, 2026-09-08).
 */
export const measuredCriterionOf = (dataset: Dataset, routeResult: RouteResult, answers: Profile): ThresholdCriterion | undefined =>
  gapCriterionOf(dataset, routeResult, answers) as ThresholdCriterion | undefined;

/**
 * What a route within reach on money is short of, decided once and in no
 * words. Where the reader's band has a lower edge, the band's widest gap;
 * where it is open at the bottom there is no edge to measure a gap from, and
 * the route's line stands instead, with the band. Read from the band, never
 * from a list of fields.
 */
export type MoneyShortfall =
  /** The field the shortfall is measured on, and the band's widest gap. */
  | { kind: "bounded"; field: string; gap: number }
  /** The field, the amount the route asks, and the reader's band. */
  | { kind: "open-below"; field: string; line: number; band: Band };

/** A gap on money as the engine measures it: the criterion it was measured
 * against, and the widest gap of the reader's band. */
export interface MoneyGap {
  criterion: ThresholdCriterion;
  gap: number;
}

/** A gap on money decided on the reader's band: from a band open at the
 * bottom, the line the criterion asks, with the band; otherwise the bounded
 * gap. The one place a money gap is decided. */
export function decideMoneyShortfall(dataset: Dataset, { criterion, gap }: MoneyGap, answers: Profile): MoneyShortfall {
  const { field } = criterion;
  const band = bandOf(dataset, field, answers);
  if (band && band.min === undefined) return { kind: "open-below", field, line: criterion.threshold.amount, band };
  return { kind: "bounded", field, gap };
}

/** The money shortfall of a result on the answers it was evaluated on, or
 * undefined where it has no money gap. */
export function moneyShortfallOf(dataset: Dataset, routeResult: RouteResult, answers: Profile): MoneyShortfall | undefined {
  const measured = measuredCriterionOf(dataset, routeResult, answers);
  if (!routeResult.gap_max || !measured) return undefined;
  return decideMoneyShortfall(dataset, { criterion: measured, gap: routeResult.gap_max }, answers);
}
