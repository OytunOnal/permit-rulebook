// @level presentation
import { shortLabelOf, type RouteResult } from "permit-rulebook-data";
import {
  cameFromMark, cameFromNote, learnBoxHtml, pointsLineHtml, printedFigureGapsOf, routeName, scopeFor,
  type ResultWithRouteStanding,
} from "./card-parts.js";
import type { VerdictScreen } from "./card-screen.js";
import { pathLinesHtml, pathsNotTakenOf } from "./path-line.js";
import { provenanceHtml } from "./provenance.js";
import { railHtml } from "./rail.js";
import { carveOutHtml, caveatHtml, precondHtml, readingHtml } from "./route-statements.js";
import {
  LOWER_THRESHOLD_HINT, POINTS_FIGURE, POINTS_TABLE_HINT, RULES_MET, STATUS_LABEL,
  figureGapSentence, shortByPoints, shortOn, shortfallNote, type PathTakenFrame,
} from "../../../../copy/verdict.js";
import { countryOf } from "../../../../countries.js";
import { authorityRoutePageLinkHtml } from "../../../../quote.js";
import { esc, whyHtml } from "../../../../reason.js";
import type { RouteStanding } from "../../../reckon/reckon-verdict.js";
import { printedShortfallOf } from "../../printed-shortfall.js";

/** How a full card is drawn, each value named for what it draws. */
export interface CardLook {
  /** The country's chip above the title, or none: a country's own section
   * names its country once, on its summary row. */
  chip: "country" | "none";
  /** The badge: the route's own status, or "Rules met" under "unsettled for
   * your passport", where an open question hangs over a met route. */
  badge: "status" | "rules-met";
}

/**
 * What a route within reach on money is short of, as its standing says:
 * "Short by up to …" on a bounded gap, or, on a band open at the bottom, the
 * line it asks and the reader's answer. Where the gap is a salary, the hint
 * that a lower threshold may already apply follows either.
 */
function gapNoteHtml(screen: VerdictScreen, routeStanding: RouteStanding): string {
  const money = routeStanding.shortfall;
  if (!money) return "";
  const field = shortLabelOf(screen.ds, money.field).toLowerCase();
  const { lead, rest } = shortfallNote(printedShortfallOf(screen.ds, money), field);
  const hint = money.field === "salary_eur_year" ? ` ${esc(LOWER_THRESHOLD_HINT)}` : "";
  return `<div class="gapnote"><b>${esc(lead)}</b> ${esc(rest)}${hint}</div>`;
}

/** The same, for a route within reach on points. */
function pointsNoteHtml(r: RouteResult): string {
  if (r.status !== "near" || !r.gap_points) return "";
  return `<div class="gapnote"><b>${esc(shortByPoints(r.gap_points))}</b> ${esc(POINTS_TABLE_HINT)}</div>`;
}

/** What a route within reach is short on, as its badge names it: each amount
 * by its field's short label, then points (ruling 9 on #187). */
function shortOnBadge(screen: VerdictScreen, { result: r, routeStanding }: ResultWithRouteStanding): string {
  const gaps = routeStanding.figureGaps;
  if (!gaps.length) throw new Error(`${r.route.id} is within reach and its standing carries no figure gap`);
  const amounts = gaps.flatMap((g) => (g.kind === "money" ? [shortLabelOf(screen.ds, g.shortfall.field).toLowerCase()] : []));
  const points = gaps.some((g) => g.kind === "points") ? [POINTS_FIGURE] : [];
  return shortOn([...new Set(amounts), ...points]);
}

/** A full card's badge: the class its colour is read from, its words, and
 * the frame its path line is said in, which follows the badge's words (#315,
 * rulings 4 and 18). */
interface BadgeFrame {
  frame: PathTakenFrame;
  cls: string;
  words: string;
}

/** A full card's badge: "Rules met" under "unsettled for your passport", what
 * a route within reach is short on, or the route's own status. */
function badgeFrameOf(screen: VerdictScreen, route: ResultWithRouteStanding, look: CardLook): BadgeFrame {
  const { result: r } = route;
  if (look.badge === "rules-met") return { frame: "rules-met", cls: "unsettled", words: RULES_MET };
  if (r.status === "near") return { frame: "short", cls: r.status, words: shortOnBadge(screen, route) };
  return { frame: r.status === "met" ? "met" : "short", cls: r.status, words: STATUS_LABEL[r.status] };
}

/**
 * The line a full card leads with: the engine's reason, except on a route
 * within reach on points or on no amount it measured, whose engine line names
 * the group's old words; that card says each figure it is short on instead
 * (ruling 9 on #187).
 */
function leadLineHtml(screen: VerdictScreen, { result: r, routeStanding }: ResultWithRouteStanding): string {
  const { ds, answers } = screen;
  const shortOnMeasuredMoneyAlone = r.gap_points === undefined && routeStanding.measuredOn !== null;
  if (r.status !== "near" || shortOnMeasuredMoneyAlone) return whyHtml(ds, r, answers);
  return esc(printedFigureGapsOf(screen, routeStanding.figureGaps).map(figureGapSentence).join(" "));
}

/**
 * A route that is open, within reach or unsettled, as a whole card. Its first
 * line is the country's chip and the badge, or the badge alone, above the
 * title: one home for the badge at every width and every title length (#95).
 * Under the title, the path it went through (#315); an item linked to a path
 * it did not take is dropped, from its count and its quotes too (ruling 5).
 */
export function fullCardHtml(screen: VerdictScreen, route: ResultWithRouteStanding, look: CardLook): string {
  const { ds } = screen;
  const { result: r, routeStanding } = route;
  const badge = badgeFrameOf(screen, route, look);
  const notTaken = pathsNotTakenOf(r);
  return `
        <article class="route"${cameFromMark(screen, r)}>
          <div class="top">${look.chip === "country" ? `<span class="country">${esc(countryOf(ds, r.country).name)}</span>` : ""}
            <span class="st ${badge.cls}">${esc(badge.words)}</span>
          </div>
          <h3>${esc(routeName(screen, r))}</h3>
          ${pathLinesHtml(screen, r, badge.frame)}
          ${cameFromNote(screen, r)}
          <p class="why">${leadLineHtml(screen, route)}</p>
          ${scopeFor(screen, r, notTaken)}
          ${authorityRoutePageLinkHtml(r.route)}
          ${precondHtml(screen, r.route, notTaken)}
          ${carveOutHtml(screen, r.route)}
          ${caveatHtml(screen, r.route)}
          ${readingHtml(r.route, screen.glossary)}
          ${pointsLineHtml(ds, r)}
          ${r.status !== "hold" ? railHtml(ds, routeStanding.measuredOn) : ""}
          ${gapNoteHtml(screen, routeStanding)}
          ${pointsNoteHtml(r)}
          ${learnBoxHtml(screen, routeStanding)}
          <div class="foot">${provenanceHtml(screen, r, { quotesInView: "first-two", notTaken })}</div>
        </article>`;
}
