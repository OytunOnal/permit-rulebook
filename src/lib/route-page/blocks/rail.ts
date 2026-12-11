// @level presentation
import {
  forEachCriterion, formatEURPer, periodOf, type Country, type Dataset, type Route, type ThresholdCriterion,
} from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { RAIL_LABEL, composeAnotherRouteRow, composeOtherRoutesRow, composeThisRouteRow } from "../../copy/route-page.js";

// ---------------------------------------------------------------------------
// The rail
// ---------------------------------------------------------------------------

interface RailRow { amount: number; text: string; own: boolean }

/**
 * The thresholds a reader can place this route's number against: the ones the
 * same country states on the same field. Every threshold in the dataset would
 * put ten ticks under a German salary, half of them Spanish; this route's alone
 * would be a scale with one mark and nothing to read it against.
 */
function buildRailRows(country: Country, route: Route, own: ThresholdCriterion): RailRow[] {
  const byAmount = new Map<number, { routes: Route[]; label?: string }>();
  for (const r of country.routes)
    forEachCriterion(r.criteria, (c) => {
      if (c.op !== "gte" || c.field !== own.field) return;
      const entry = byAmount.get(c.threshold.amount) ?? { routes: [] };
      if (!entry.routes.includes(r)) entry.routes.push(r);
      if (r === route) entry.label = c.threshold_label;
      byAmount.set(c.threshold.amount, entry);
    });
  return [...byAmount.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([amount, entry]) => ({ amount, text: composeRailRowText(entry, route), own: entry.routes.includes(route) }));
}

/**
 * What a rail row says beside its amount: this route's own, one other route's
 * name, or how many other routes state it. A route may state two amounts on
 * one rule — the Spanish Blue Card states both of its salaries inside a
 * disjunction — so "ours" is any amount this route states, not only the one
 * the card was built from.
 */
function composeRailRowText(entry: { routes: Route[]; label?: string }, route: Route): string {
  if (entry.routes.includes(route)) return composeThisRouteRow(entry.label);
  const others = entry.routes.filter((r) => r !== route);
  if (others.length === 1) return composeAnotherRouteRow(others[0].name);
  return composeOtherRoutesRow(others.length);
}

/** What a rail is drawn against: the dataset, and the country and route the page is about. */
interface RailPage {
  dataset: Dataset;
  country: Country;
  route: Route;
}

/** The rail starts this far below its lowest amount, so the lowest tick stands off the rail's left end. */
const RAIL_FLOOR_FACTOR = 0.9;
/** The rail ends this far above its highest amount, so the highest tick stands off the rail's right end. */
const RAIL_CEILING_FACTOR = 1.08;
/** The leftmost a tick is drawn, in percent of the rail, so no tick sits on the rail's left end. */
const TICK_MIN_PERCENT = 1;
/** The rightmost a tick is drawn, in percent of the rail: a tick left-anchored at 100 would fall past its right end. */
const TICK_MAX_PERCENT = 99;

export function renderRail(page: RailPage, own: ThresholdCriterion): string {
  const { dataset, country, route } = page;
  const rows = buildRailRows(country, route, own);
  if (rows.length < 2) return "";
  const floor = Math.min(...rows.map((r) => r.amount)) * RAIL_FLOOR_FACTOR;
  const ceiling = Math.max(...rows.map((r) => r.amount)) * RAIL_CEILING_FACTOR;
  const computePercentAlong = (amount: number) =>
    Math.max(TICK_MIN_PERCENT, Math.min(TICK_MAX_PERCENT, ((amount - floor) / (ceiling - floor)) * 100));
  const period = periodOf(dataset, own.field);
  return `<div class="rail" aria-hidden="true">${
    rows.map((r) => `<span class="tick" style="left:${computePercentAlong(r.amount).toFixed(1)}%"></span>`).join("")
  }</div>
      <ul class="rail-list" aria-label="${escapeAttribute(RAIL_LABEL)}">${
    rows.map((r) => `<li><span>${r.own ? "<strong>" : ""}${escapeHtml(formatEURPer(r.amount, period))}${
      r.own ? "</strong>" : ""}</span><span>${escapeHtml(r.text)}</span></li>`).join("")
  }</ul>`;
}
