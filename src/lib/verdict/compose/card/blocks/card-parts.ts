// @level presentation
import {
  learnLinkOf, shortLabelOf, type Dataset, type RouteResult,
} from "permit-rulebook-data";
import type { CardScreen, VerdictScreen } from "./card-screen.js";
import { routeAsStated, scopedHtml } from "./route-statements.js";
import { CAME_FROM_LINE, FIND_OUT_YOURSELF, pointsOfNeeded } from "../../../../copy/verdict.js";
import { countryOf } from "../../../../countries.js";
// A symbol a stranger cannot read is explained the first time a screen uses
// it, on the screen's own memory: the card's citations, statements, readings
// and learn labels are glossed as the route page's are (#151, ruling 8). Each
// block takes the screen's memory; one drawn alone is a screen of its own.
import { glossSection } from "../../../../gloss.js";
import { glossedLearnLinkText } from "../../../../quote.js";
import { escapeHtml, escapeAttribute } from "../../../../escape-html.js";
import { url } from "../../../../site.js";
import { routePath } from "../../../../slug.js";
import type { FigureGap, RouteStanding } from "../../../reckon/reckon-verdict.js";
import { printedFigureGapOf } from "../../printed-shortfall.js";

/**
 * The parts a route's full card, its not-yet row and a step card share: the
 * route's name, the mark of the route the reader came from, the route's scope,
 * its points tally, the way to look an unknown up, and its figure gaps
 * printed.
 */

export const routeName = (screen: VerdictScreen, routeResult: RouteResult): string =>
  glossSection(routeResult.route.name, screen.glossary);


/**
 * The route the reader arrived from, marked and findable: the mark is on the
 * card itself, so whichever group it lands in it is the same card the reader
 * was reading a moment ago (isolated v1-gate critique, 2026-09-08, B2).
 */
export const cameFromMark = (screen: VerdictScreen, routeResult: RouteResult): string =>
  routeResult.route.id === screen.cameFrom ? ` data-came-from="${escapeAttribute(routeResult.route.id)}"` : "";

/** The line inside the marked card, in the reader's own trail of thought. */
export const cameFromNote = (screen: VerdictScreen, routeResult: RouteResult): string =>
  routeResult.route.id === screen.cameFrom ? `<p class="from-here">${escapeHtml(CAME_FROM_LINE)}</p>` : "";

/**
 * What the interview asks of this route, in the plain words the route page
 * shows, and the door to the page itself: the same declared fact in both
 * places (route-page critique B3). An item the card dropped, linked to a path
 * its route did not take (`notTaken`), is not counted (#315, ruling 5).
 */
export function scopeFor(screen: VerdictScreen, routeResult: RouteResult, notTaken: ReadonlySet<string> = new Set()): string {
  const href = url(routePath(countryOf(screen.dataset, routeResult.country), routeResult.route));
  return scopedHtml(routeAsStated(routeResult.route, notTaken), screen.answers, href);
}

/** A route as a card draws it: the engine's result, and the route's standing
 * the layout carries (#372). */
export interface ResultWithRouteStanding {
  result: RouteResult;
  routeStanding: RouteStanding;
}

/** Each figure gap printed, in the order given. */
export const printedFigureGapsOf = (screen: VerdictScreen, gaps: FigureGap[]) =>
  gaps.map((gap) => printedFigureGapOf(screen.dataset, gap));

/**
 * The points tally, on every card that scores one (s23, F4).
 *
 * The open Opportunity Card printed "6 points — 6 needed · English +1 …" and
 * the not-yet one printed nothing: the reader nearest to a verdict could not
 * see how near (v1.1 gate critique, F4). The engine attaches the tally to a
 * not-yet result as readily as to a met one — the points path stays open
 * while its unknowns are — so the line is a function of the result, rendered
 * here once, and the two cards cannot differ on it.
 */
export function pointsLineHtml(dataset: Dataset, routeResult: RouteResult): string {
  const points = routeResult.points;
  if (!points) return "";
  const items = points.items.length
    ? " · " + points.items.map((item) => `${escapeHtml(shortLabelOf(dataset, item.field))} +${item.points}`).join(" · ")
    : "";
  // The met colour only where the points are met: on a not-yet card the
  // tally is a count, and the verdict colour would say otherwise.
  return `<div class="ptsline ${points.scored >= points.required ? "met" : "short"}"><b>${
    escapeHtml(pointsOfNeeded(points.scored, points.required))}</b>${items}</div>`;
}

/**
 * The way to look an unknown up, on the card it still binds — the dataset's
 * own `learn` link, never hardcoded (s3).
 *
 * Only on the route's live unknowns, as its standing hands them: on a
 * hard-failed route finding out changes nothing, and the link sends the reader
 * down a path that cannot open (critique #4). The box ends on the link, with
 * no full stop after it: the link is a tap-height box the line it sits on
 * cannot break inside (its own label wraps within it), so on a phone a stop
 * after it wraps onto a line of its own (v1.1 gate critique, P5), as the
 * route page's own box has it.
 *
 * The label is the text of the link: a link says what the reader does there.
 * It is glossed like the rest of the card's words, on the screen's memory
 * (#151, ruling 8); the dataset's contract keeps citations out of it, whose
 * explainer would make a sentence underlined end to end (s28). Where the page
 * is a consolidated text, the glossed label is followed by what the page is
 * (#158). Any route the label names is said in full (#159).
 */
export function learnBoxHtml(screen: CardScreen, routeStanding: RouteStanding): string {
  const { dataset, glossary: seen = new Set() } = screen;
  const links = routeStanding.liveUnknowns
    .map((field) => learnLinkOf(dataset, field))
    .filter((link): link is { label: string; url: string } => !!link);
  if (!links.length) return "";
  return `<div class="learn">${escapeHtml(FIND_OUT_YOURSELF)} ${links
    .map((link) => `<a href="${escapeAttribute(link.url)}" target="_blank" rel="noopener">${
      escapeHtml(glossedLearnLinkText(link, seen))}</a>`)
    .join(" · ")}</div>`;
}
