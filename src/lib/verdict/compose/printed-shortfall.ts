// @level presentation
import { formatEURPer, periodOf, shortLabelOf, type Dataset } from "permit-rulebook-data";
import type { PrintedFigureGap, PrintedShortfall } from "../../copy/verdict.js";
import type { FigureGap, MoneyShortfall } from "../reckon/reckon-verdict.js";

/**
 * An amount on a money field as the verdict prints it, a gap in the headline,
 * the card's note, the rail and a step alike, or the line a route asks: the
 * exact amount, cents only where it has them, with the period of the field it
 * is measured on. Never rounded — a gap rounded down would understate "up to".
 */
export const composePrintedAmount = (dataset: Dataset, field: string, amount: number): string =>
  formatEURPer(amount, periodOf(dataset, field));

/** The decided shortfall with its amounts printed, for the copy to say: the
 * one place a shortfall's amount is formatted. */
export function composePrintedShortfall(dataset: Dataset, shortfall: MoneyShortfall): PrintedShortfall {
  if (shortfall.kind === "open-below")
    return { kind: "open-below", line: composePrintedAmount(dataset, shortfall.field, shortfall.line), band: shortfall.band.label };
  return { kind: "bounded", gap: composePrintedAmount(dataset, shortfall.field, shortfall.gap) };
}

/** A figure a route is short on, printed: an amount's decided shortfall, with
 * the field by its short label; points as they are. */
export function composePrintedFigureGap(dataset: Dataset, gap: FigureGap): PrintedFigureGap {
  if (gap.kind === "points") return gap;
  const { shortfall } = gap;
  return { kind: "money", shortfall: composePrintedShortfall(dataset, shortfall), field: shortLabelOf(dataset, shortfall.field).toLowerCase() };
}
