// @level presentation
import { closedBy, type RouteResult } from "permit-rulebook-data";
import {
  drawCameFromMark, drawCameFromNote, drawLearnBox, drawPointsLine, listPrintedFigureGaps, nameRoute, drawScope,
  type ResultWithRouteStanding,
} from "./card-parts.js";
import type { VerdictScreen } from "./card-screen.js";
import { drawProvenance } from "./provenance.js";
import { drawFailDetail, drawFirstReason } from "./reason-lines.js";
import { drawCarveOut, drawCaveat, drawPreconditions, drawReading } from "./route-statements.js";
import { sayFigureGapSentence } from "../../../../copy/verdict.js";
import type { Glossary } from "../../../../gloss.js";
import { drawAuthorityRoutePageLink, drawQuoteLine } from "../../../../quote.js";
import { escapeHtml } from "../../../../escape-html.js";
import type { RouteStanding } from "../../../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../../../data-package.js";

/**
 * The gap a not-yet row gives before its unknown, where its misses are a
 * figure gap and a live unknown: in the card's words, and the row stays under
 * "Not yet", since the unknown may already meet the route (ruling 10 on #187).
 */
function drawGapFirst(screen: VerdictScreen, routeStanding: RouteStanding<PackageTypes>): string {
  if (!routeStanding.liveUnknowns.length) return "";
  const gaps = listPrintedFigureGaps(screen, routeStanding.figureGaps);
  return gaps.length ? `${escapeHtml(gaps.map(sayFigureGapSentence).join(" "))} ` : "";
}

/**
 * A not-yet route, as a row that unfolds. It opens by itself where its
 * standing says: only where an unknown still binds — a row opened on a dead
 * route promises an answer that cannot change it — or where it
 * is the route the reader came from.
 */
export function drawNotYetRow(screen: VerdictScreen, route: ResultWithRouteStanding): string {
  const { dataset, answers, glossary } = screen;
  const { result: routeResult, routeStanding } = route;
  const rowReasonHtml = `${drawGapFirst(screen, routeStanding)}${drawFirstReason(dataset, routeResult, answers)}`;
  return `
        <details class="route-hold"${drawCameFromMark(screen, routeResult)}${routeStanding.rowOpens ? " open" : ""}>
          <summary><span class="country">${escapeHtml(routeResult.country)}</span><span class="hold-name">${escapeHtml(nameRoute(screen, routeResult))}</span><span class="hold-why">${rowReasonHtml}</span></summary>
          <div class="hold-body">
            ${drawCameFromNote(screen, routeResult)}
            ${routeResult.route.summary ? `<p class="why">${escapeHtml(glossary.prose(routeResult.route.summary))}</p>` : ""}
            ${drawScope(screen, routeResult)}
            ${drawAuthorityRoutePageLink(routeResult.route)}
            ${drawPreconditions(screen, routeResult.route)}
            ${drawCarveOut(screen, routeResult.route)}
            ${drawCaveat(screen, routeResult.route)}
            ${drawReading(routeResult.route, glossary)}
            ${drawPointsLine(dataset, routeResult)}
            ${drawFailDetail(dataset, routeResult, answers)}
            ${drawLearnBox(screen, routeStanding)}
            <div class="foot">${drawProvenance(screen, routeResult, { quotesInView: "every" })}</div>
          </div>
        </details>`;
}

/**
 * A route the authority closes to this reader's passport.
 *
 * It is not a verdict the rules computed and it is not a shortfall, so it gets
 * neither a card nor a "not yet" row: "not yet" invites a reader back with a
 * better salary, and this permit will never be theirs however the rest of the
 * interview goes. What the row owes them is the two things the product exists
 * for — what the authority decided, and the sentence it decided it in.
 *
 * The words are the dataset's. A closure is the one criterion whose reason
 * cannot be composed from the answers it names, so it carries its own sentence
 * and this prints it.
 */
export function drawClosedRow(routeResult: RouteResult, glossary: Glossary): string {
  const closures = closedBy(routeResult);
  if (!closures.length) return "";
  return `
        <article class="closed">
          <h3><span class="country">${escapeHtml(routeResult.country)}</span> ${escapeHtml(routeResult.route.name)}</h3>
          ${drawAuthorityRoutePageLink(routeResult.route)}
          ${closures.map((cr) => {
    const criterion = cr.criterion;
    if (criterion.op !== "not-in") return "";
    return `<p class="why">${escapeHtml(glossary.prose(criterion.text))}</p>${drawQuoteLine(criterion.source, { trimLong: true }, glossary)}`;
  }).join("")}
        </article>`;
}
