// @level presentation
import { shortLabelOf, type RouteResult } from "permit-rulebook-data";
import {
  drawCameFromMark, drawCameFromNote, drawLearnBox, drawPointsLine, listPrintedFigureGaps, nameRoute, drawScope,
  type ResultWithRouteStanding,
} from "./card-parts.js";
import type { VerdictScreen } from "./card-screen.js";
import { drawPathLines, findPathsNotTaken } from "./path-line.js";
import { drawProvenance } from "./provenance.js";
import { drawRail } from "./rail.js";
import { drawWhy } from "./reason-lines.js";
import { drawCarveOut, drawCaveat, drawPreconditions, drawReading } from "./route-statements.js";
import {
  LOWER_THRESHOLD_HINT, POINTS_FIGURE, POINTS_TABLE_HINT, RULES_MET, STATUS_LABEL,
  sayFigureGapSentence, sayShortByPoints, sayShortOn, sayShortfallNote, type PathTakenFrame,
} from "../../../../copy/verdict.js";
import { findCountry } from "../../../../countries.js";
import { drawAuthorityRoutePageLink } from "../../../../quote.js";
import { escapeHtml } from "../../../../escape-html.js";
import type { RouteStanding } from "../../../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../../../data-package.js";
import { composePrintedShortfall } from "../../printed-shortfall.js";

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
function drawGapNote(screen: VerdictScreen, routeStanding: RouteStanding<PackageTypes>): string {
  const money = routeStanding.shortfall;
  if (!money) return "";
  const field = shortLabelOf(screen.dataset, money.field).toLowerCase();
  const { lead, rest } = sayShortfallNote(composePrintedShortfall(screen.dataset, money), field);
  const hint = money.field === "salary_eur_year" ? ` ${escapeHtml(LOWER_THRESHOLD_HINT)}` : "";
  return `<div class="gap-note"><b>${escapeHtml(lead)}</b> ${escapeHtml(rest)}${hint}</div>`;
}

/** The same, for a route within reach on points. */
function drawPointsNote(routeResult: RouteResult): string {
  if (routeResult.status !== "near" || !routeResult.gap_points) return "";
  return `<div class="gap-note"><b>${escapeHtml(sayShortByPoints(routeResult.gap_points))}</b> ${escapeHtml(POINTS_TABLE_HINT)}</div>`;
}

/** What a route within reach is short on, as its badge names it: each amount
 * by its field's short label, then points (ruling 9 on #187). */
function composeShortOnBadge(screen: VerdictScreen, { result: routeResult, routeStanding }: ResultWithRouteStanding): string {
  const gaps = routeStanding.figureGaps;
  if (!gaps.length) throw new Error(`${routeResult.route.id} is within reach and its standing carries no figure gap`);
  const amounts = gaps.flatMap((g) => (g.kind === "money" ? [shortLabelOf(screen.dataset, g.shortfall.field).toLowerCase()] : []));
  const points = gaps.some((g) => g.kind === "points") ? [POINTS_FIGURE] : [];
  return sayShortOn([...new Set(amounts), ...points]);
}

/** A full card's badge: the class its colour is read from, its words, and
 * the frame its path line is said in, which follows the badge's words (#315,
 * rulings 4 and 18). */
interface BadgeFrame {
  frame: PathTakenFrame;
  className: string;
  words: string;
}

/** A full card's badge: "Rules met" under "unsettled for your passport", what
 * a route within reach is short on, or the route's own status. */
function composeBadgeFrame(screen: VerdictScreen, route: ResultWithRouteStanding, look: CardLook): BadgeFrame {
  const { result: routeResult } = route;
  if (look.badge === "rules-met") return { frame: "rules-met", className: "unsettled", words: RULES_MET };
  if (routeResult.status === "near") return { frame: "short", className: routeResult.status, words: composeShortOnBadge(screen, route) };
  return { frame: routeResult.status === "met" ? "met" : "short", className: routeResult.status, words: STATUS_LABEL[routeResult.status] };
}

/**
 * The line a full card leads with: the engine's reason, except on a route
 * within reach on points or on no amount it measured, whose engine line names
 * words the group does not use; that card says each figure it is short on instead
 * (ruling 9 on #187).
 */
function drawLeadLine(screen: VerdictScreen, { result: routeResult, routeStanding }: ResultWithRouteStanding): string {
  const { dataset, answers } = screen;
  const shortOnMeasuredMoneyAlone = routeResult.gap_points === undefined && routeStanding.measuredOn !== null;
  if (routeResult.status !== "near" || shortOnMeasuredMoneyAlone) return drawWhy(dataset, routeResult, answers);
  return escapeHtml(listPrintedFigureGaps(screen, routeStanding.figureGaps).map(sayFigureGapSentence).join(" "));
}

/**
 * A route that is open, within reach or unsettled, as a whole card. Its first
 * line is the country's chip and the badge, or the badge alone, above the
 * title: one home for the badge at every width and every title length (#95).
 * Under the title, the path it went through (#315); an item linked to a path
 * it did not take is dropped, from its count and its quotes too (ruling 5).
 */
export function drawFullCard(screen: VerdictScreen, route: ResultWithRouteStanding, look: CardLook): string {
  const { dataset } = screen;
  const { result: routeResult, routeStanding } = route;
  const badge = composeBadgeFrame(screen, route, look);
  const notTaken = findPathsNotTaken(routeResult);
  return `
        <article class="route"${drawCameFromMark(screen, routeResult)}>
          <div class="top">${look.chip === "country" ? `<span class="country">${escapeHtml(findCountry(dataset, routeResult.country).name)}</span>` : ""}
            <span class="badge ${badge.className}">${escapeHtml(badge.words)}</span>
          </div>
          <h3>${escapeHtml(nameRoute(screen, routeResult))}</h3>
          ${drawPathLines(screen, routeResult, badge.frame)}
          ${drawCameFromNote(screen, routeResult)}
          <p class="why">${drawLeadLine(screen, route)}</p>
          ${drawScope(screen, routeResult, notTaken)}
          ${drawAuthorityRoutePageLink(routeResult.route)}
          ${drawPreconditions(screen, routeResult.route, notTaken)}
          ${drawCarveOut(screen, routeResult.route)}
          ${drawCaveat(screen, routeResult.route)}
          ${drawReading(routeResult.route, screen.glossary)}
          ${drawPointsLine(dataset, routeResult)}
          ${routeResult.status !== "hold" ? drawRail(dataset, routeStanding.measuredOn) : ""}
          ${drawGapNote(screen, routeStanding)}
          ${drawPointsNote(routeResult)}
          ${drawLearnBox(screen, routeStanding)}
          <div class="foot">${drawProvenance(screen, routeResult, { quotesInView: "first-two", notTaken })}</div>
        </article>`;
}
