// @level application
import type { Band, DataTypes, ThresholdCriterionOf } from "../../../data-types.js";
import type { AnsweredDataset } from "./verdict-layout.js";

/** The reader's band on a money field, among the bands the data package derives for it, or none. */
export const findBand = <T extends DataTypes>({ dataset, answers, reads }: AnsweredDataset<T>, field: string): Band | undefined =>
  reads.deriveBands(dataset, field).find((b) => b.id === answers[field]);

/**
 * The gte CRITERION this result was measured against — the glossary fixes both
 * words and this returns the criterion, not the threshold it carries.
 *
 * It is the engine's answer, not a second one computed here: the rail, the
 * "short by" banner and the card's one-line explanation are three statements
 * about one rule, and two reckonings of it could name different criteria — a
 * reader with a good salary and too little in the bank told her salary is
 * short.
 */
export const findMeasuredCriterion = <T extends DataTypes>(
  { dataset, answers, reads }: AnsweredDataset<T>, routeResult: T["RouteResult"],
): ThresholdCriterionOf<T> | undefined =>
  reads.findGapCriterion(dataset, routeResult, answers);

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
 * against, as far as the gap reads it, and the widest gap of the reader's band. */
export interface MoneyGap {
  criterion: { field: string; threshold: { amount: number } };
  gap: number;
}

/** A gap on money decided on the reader's band: from a band open at the
 * bottom, the line the criterion asks, with the band; otherwise the bounded
 * gap. The one place a money gap is decided. */
export function decideMoneyShortfall<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, { criterion, gap }: MoneyGap): MoneyShortfall {
  const { field } = criterion;
  const band = findBand(answeredDataset, field);
  if (band && band.min === undefined) return { kind: "open-below", field, line: criterion.threshold.amount, band };
  return { kind: "bounded", field, gap };
}

/** The money shortfall of a result on the answers it was evaluated on, or
 * undefined where it has no money gap. */
export function reckonMoneyShortfall<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, routeResult: T["RouteResult"]): MoneyShortfall | undefined {
  const measured = findMeasuredCriterion(answeredDataset, routeResult);
  if (!routeResult.gap_max || !measured) return undefined;
  return decideMoneyShortfall(answeredDataset, { criterion: measured, gap: routeResult.gap_max });
}
