// @level presentation
import type { Band, Dataset } from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "../../../../escape-html.js";
import {
  ABOVE_THE_AMOUNT, BELOW_THE_AMOUNT, RAIL_ROWS_LABEL, WHAT_THIS_ROUTE_ASKS, YOUR_ANSWER, sayUpToShort,
} from "../../../../copy/verdict.js";
import type { BandAgainstThreshold, MeasuredOn } from "../../../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../../../data-package.js";
import { composePrintedAmount } from "../../printed-shortfall.js";

/** Where the reader's band stands against one threshold, as the route
 * standing says, in the words the card already uses elsewhere; a gap printed
 * by `composePrintedGap`. */
function composeBandStands(stands: BandAgainstThreshold, composePrintedGap: (gap: number) => string): string {
  if (stands.kind === "above") return ABOVE_THE_AMOUNT;
  return stands.kind === "below" ? BELOW_THE_AMOUNT : sayUpToShort(composePrintedGap(stands.gap));
}

/** The scale's low end, as a share of the lowest mark's amount: the lowest
 * tick sits clear of the rail's left edge, where a band open below draws its
 * point. */
const RAIL_LOW_MARGIN = 0.94;
/** The scale's high end, as a share of the highest mark's amount: the highest
 * tick sits clear of the rail's right edge, where a band open above draws its
 * point. */
const RAIL_HIGH_MARGIN = 1.04;

/** One scale and one rounding for everything on the bar. */
interface RailScale {
  /** Where an amount sits, as a left offset. */
  placeAmount(amount: number): string;
  /** How wide the stretch between two amounts is. */
  measureSpan(from: number, to: number): string;
}

/**
 * The bar's scale: the route's amounts and the band's edges where it has both.
 * An open end is drawn at the rail's edge, never at an invented amount: where
 * the band's real edge lay past one, the bar would have negative width and
 * draw nothing. The
 * band's left edge and a tick at the same amount are the same string, or a
 * reader sees the band miss the line it starts on.
 */
function measureRailScale(amounts: number[], band: Band): RailScale {
  const edges = band.min !== undefined && band.max !== undefined ? [band.min, band.max] : [];
  const low = Math.min(...amounts, ...edges) * RAIL_LOW_MARGIN;
  const high = Math.max(...amounts, ...edges) * RAIL_HIGH_MARGIN;
  const placeAmount = (amount: number): string => `${Math.max(0, Math.min(100, ((amount - low) / (high - low)) * 100)).toFixed(2)}%`;
  const measureSpan = (from: number, to: number): string =>
    `${(Number.parseFloat(placeAmount(to)) - Number.parseFloat(placeAmount(from))).toFixed(2)}%`;
  return { placeAmount, measureSpan };
}

/**
 * The reader's answer on the bar, drawn whatever it is: a band with two edges
 * as a bar between them; a band open at one end as a point at the rail's edge
 * on that side, its row's caption saying which way it runs. A tick on an empty
 * track never stands for an answer.
 */
function drawAnswerMark(band: Band, scale: RailScale): string {
  if (band.min === undefined) return `<span class="you-point at-left"></span>`;
  if (band.max === undefined) return `<span class="you-point at-right"></span>`;
  return `<span class="you" style="left:${scale.placeAmount(band.min)};width:${scale.measureSpan(band.min, band.max)}"></span>`;
}

/**
 * The salary rail: this route's own amounts, the reader's band, and a line of
 * words for each — nothing drawn that is not named.
 *
 * Every mark it draws is labelled in its rows, never only in a `title` nobody
 * hovers. The bar and the band share one scale and one rounding, so the band
 * begins on the tick it starts at. Labels are rows under the bar, never
 * positioned absolutely, where they wrap into a stack at the right edge.
 *
 * It draws what the route standing says it is measured on: the reader's band
 * there, and each threshold the route asks with where the band stands against
 * it; with no band, no rail.
 */
export function drawRail(dataset: Dataset, measuredOn: MeasuredOn<PackageTypes> | null): string {
  if (!measuredOn?.band) return "";
  const { band, thresholds } = measuredOn;
  const { field } = measuredOn.criterion;
  const amounts = thresholds.map((t) => t.criterion.threshold.amount);
  const scale = measureRailScale(amounts, band);

  // `rail-tick`, not `tick`: the results screen uses `.tick` for the
  // chosen-answer checkmark, whose `margin-left:.35rem` would shift every line
  // on this bar right of the amount it marks.
  const ticks = amounts
    .map((a) => `<span class="rail-tick" style="left:${scale.placeAmount(a)}"></span>`)
    .join("");

  const composePrintedGap = (gap: number): string => composePrintedAmount(dataset, field, gap);
  const rows = [
    ...thresholds.map(({ criterion: c, bandStands }) => {
      const label = c.threshold_label ? ` — ${escapeHtml(c.threshold_label)}` : "";
      return `<li><span class="swatch swatch-asks"></span><b>${escapeHtml(composePrintedAmount(dataset, field, c.threshold.amount))}</b>` +
        `<span>${escapeHtml(WHAT_THIS_ROUTE_ASKS)}${label} · ${escapeHtml(composeBandStands(bandStands, composePrintedGap))}</span></li>`;
    }),
    `<li><span class="swatch swatch-you"></span><b>${escapeHtml(band.label)}</b><span>${escapeHtml(YOUR_ANSWER)}</span></li>`,
  ].join("");

  return `
        <div class="rail">
          <div class="bar" aria-hidden="true">${drawAnswerMark(band, scale)}${ticks}</div>
          <ul class="rail-rows" aria-label="${escapeAttribute(RAIL_ROWS_LABEL)}">${rows}</ul>
        </div>`;
}
