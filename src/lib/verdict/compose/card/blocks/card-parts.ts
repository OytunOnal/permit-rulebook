// @level presentation
import {
  learnLinkOf, shortLabelOf, type Dataset, type RouteResult,
} from "permit-rulebook-data";
import type { CardScreen, VerdictScreen } from "./card-screen.js";
import { dropStatementsOfPathsNotTaken, drawScoped } from "./route-statements.js";
import { CAME_FROM_LINE, FIND_OUT_YOURSELF, sayPointsOfNeeded } from "../../../../copy/verdict.js";
import { findCountry } from "../../../../countries.js";
// A symbol a stranger cannot read is explained the first time a screen uses
// it, on the screen's own memory: the card's citations, statements, readings
// and learn labels are glossed as the route page's are (#151, ruling 8). Each
// block takes the screen's memory.
import { composeGlossedLearnLinkText } from "../../../../quote.js";
import { escapeHtml, escapeAttribute } from "../../../../escape-html.js";
import { resolveSiteUrl } from "../../../../site.js";
import { composeRoutePath } from "../../../../slug.js";
import type { FigureGap, RouteStanding } from "../../../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../../../data-package.js";
import { composePrintedFigureGap } from "../../printed-shortfall.js";

/**
 * The parts a route's full card, its not-yet row and a step card share: the
 * route's name, the mark of the route the reader came from, the route's scope,
 * its points tally, the way to look an unknown up, and its figure gaps
 * printed.
 */

export const nameRoute = (screen: VerdictScreen, routeResult: RouteResult): string =>
  screen.glossary.section(routeResult.route.name);


/**
 * The route the reader arrived from, marked and findable: the mark is on the
 * card itself, so whichever group it lands in it is the same card the reader
 * was reading a moment ago.
 */
export const drawCameFromMark = (screen: VerdictScreen, routeResult: RouteResult): string =>
  routeResult.route.id === screen.cameFrom ? ` data-came-from="${escapeAttribute(routeResult.route.id)}"` : "";

/** The line inside the marked card, in the reader's own trail of thought. */
export const drawCameFromNote = (screen: VerdictScreen, routeResult: RouteResult): string =>
  routeResult.route.id === screen.cameFrom ? `<p class="from-here">${escapeHtml(CAME_FROM_LINE)}</p>` : "";

/**
 * What the interview asks of this route, in the plain words the route page
 * shows, and the door to the page itself: the same declared fact in both
 * places. An item the card dropped, linked to a path
 * its route did not take (`notTaken`), is not counted (#315, ruling 5).
 */
export function drawScope(screen: VerdictScreen, routeResult: RouteResult, notTaken: ReadonlySet<string> = new Set()): string {
  const href = resolveSiteUrl(composeRoutePath(findCountry(screen.dataset, routeResult.country), routeResult.route));
  return drawScoped(dropStatementsOfPathsNotTaken(routeResult.route, notTaken), screen.answers, href);
}

/** A route as a card draws it: the engine's result, and the route's standing
 * the layout carries (#372). */
export interface ResultWithRouteStanding {
  result: RouteResult;
  routeStanding: RouteStanding<PackageTypes>;
}

/** Each figure gap printed, in the order given. */
export const listPrintedFigureGaps = (screen: VerdictScreen, gaps: FigureGap[]) =>
  gaps.map((gap) => composePrintedFigureGap(screen.dataset, gap));

/**
 * The points tally, on every card that scores one, the not-yet card's too:
 * the reader nearest to a verdict sees how near. The engine attaches the tally to a
 * not-yet result as readily as to a met one — the points path stays open
 * while its unknowns are — so the line is a function of the result, rendered
 * here once, and the two cards cannot differ on it.
 */
export function drawPointsLine(dataset: Dataset, routeResult: RouteResult): string {
  const points = routeResult.points;
  if (!points) return "";
  const items = points.items.length
    ? " · " + points.items.map((item) => `${escapeHtml(shortLabelOf(dataset, item.field))} +${item.points}`).join(" · ")
    : "";
  // The met colour only where the points are met: on a not-yet card the
  // tally is a count, and the verdict colour would say otherwise.
  return `<div class="points-line ${points.scored >= points.required ? "met" : "short"}"><b>${
    escapeHtml(sayPointsOfNeeded(points.scored, points.required))}</b>${items}</div>`;
}

/**
 * The way to look an unknown up, on the card it still binds — the dataset's
 * own `learn` link, never hardcoded.
 *
 * Only on the route's live unknowns, as its standing hands them: on a
 * hard-failed route finding out changes nothing, and the link sends the reader
 * down a path that cannot open. The box ends on the link, with
 * no full stop after it: the link is a tap-height box the line it sits on
 * cannot break inside (its own label wraps within it), so on a phone a stop
 * after it wraps onto a line of its own, as the route page's own box has it.
 *
 * The label is the text of the link: a link says what the reader does there.
 * It is glossed like the rest of the card's words, on the screen's memory
 * (#151, ruling 8); the dataset's contract keeps citations out of it, whose
 * explainer would make a sentence underlined end to end. Where the page
 * is a consolidated text, the glossed label is followed by what the page is
 * (#158). Any route the label names is said in full (#159).
 */
export function drawLearnBox(screen: CardScreen, routeStanding: RouteStanding<PackageTypes>): string {
  const { dataset, glossary } = screen;
  const links = routeStanding.liveUnknowns
    .map((field) => learnLinkOf(dataset, field))
    .filter((link): link is { label: string; url: string } => !!link);
  if (!links.length) return "";
  return `<div class="learn">${escapeHtml(FIND_OUT_YOURSELF)} ${links
    .map((link) => `<a href="${escapeAttribute(link.url)}" target="_blank" rel="noopener">${
      escapeHtml(composeGlossedLearnLinkText(link, glossary))}</a>`)
    .join(" · ")}</div>`;
}
