// @level presentation
import { closedBy, type RouteResult } from "permit-rulebook-data";
import {
  cameFromMark, cameFromNote, learnBoxHtml, pointsLineHtml, printedFigureGapsOf, routeName, scopeFor,
  type ResultWithRouteStanding,
} from "./card-parts.js";
import type { VerdictScreen } from "./card-screen.js";
import { provenanceHtml } from "./provenance.js";
import { failDetailHtml, firstReasonHtml } from "./reason-lines.js";
import { carveOutHtml, caveatHtml, preconditionsHtml, readingHtml } from "./route-statements.js";
import { figureGapSentence } from "../../../../copy/verdict.js";
import { type Glossary, glossed } from "../../../../gloss.js";
import { authorityRoutePageLinkHtml, quoteLineHtml } from "../../../../quote.js";
import { escapeHtml } from "../../../../escape-html.js";
import type { RouteStanding } from "../../../reckon/reckon-verdict.js";

/**
 * The gap a not-yet row gives before its unknown, where its misses are a
 * figure gap and a live unknown: in the card's words, and the row stays under
 * "Not yet", since the unknown may already meet the route (ruling 10 on #187).
 */
function gapFirstHtml(screen: VerdictScreen, routeStanding: RouteStanding): string {
  if (!routeStanding.liveUnknowns.length) return "";
  const gaps = printedFigureGapsOf(screen, routeStanding.figureGaps);
  return gaps.length ? `${escapeHtml(gaps.map(figureGapSentence).join(" "))} ` : "";
}

/**
 * A not-yet route, as a row that unfolds. It opens by itself where its
 * standing says: only where an unknown still binds — a row opened on a dead
 * route promises an answer that cannot change it (critique #4) — or where it
 * is the route the reader came from.
 */
export function notYetRowHtml(screen: VerdictScreen, route: ResultWithRouteStanding): string {
  const { dataset, answers, glossary } = screen;
  const { result: routeResult, routeStanding } = route;
  const rowReasonHtml = `${gapFirstHtml(screen, routeStanding)}${firstReasonHtml(dataset, routeResult, answers)}`;
  return `
        <details class="route-hold"${cameFromMark(screen, routeResult)}${routeStanding.rowOpens ? " open" : ""}>
          <summary><span class="country">${escapeHtml(routeResult.country)}</span><span class="hold-name">${escapeHtml(routeName(screen, routeResult))}</span><span class="hold-why">${rowReasonHtml}</span></summary>
          <div class="hold-body">
            ${cameFromNote(screen, routeResult)}
            ${routeResult.route.summary ? `<p class="why">${escapeHtml(glossed(routeResult.route.summary, glossary))}</p>` : ""}
            ${scopeFor(screen, routeResult)}
            ${authorityRoutePageLinkHtml(routeResult.route)}
            ${preconditionsHtml(screen, routeResult.route)}
            ${carveOutHtml(screen, routeResult.route)}
            ${caveatHtml(screen, routeResult.route)}
            ${readingHtml(routeResult.route, glossary)}
            ${pointsLineHtml(dataset, routeResult)}
            ${failDetailHtml(dataset, routeResult, answers)}
            ${learnBoxHtml(screen, routeStanding)}
            <div class="foot">${provenanceHtml(screen, routeResult, { quotesInView: "every" })}</div>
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
 * and this prints it (s8).
 */
export function closedRowHtml(routeResult: RouteResult, seen: Glossary): string {
  const closures = closedBy(routeResult);
  if (!closures.length) return "";
  return `
        <article class="closed">
          <h3><span class="country">${escapeHtml(routeResult.country)}</span> ${escapeHtml(routeResult.route.name)}</h3>
          ${authorityRoutePageLinkHtml(routeResult.route)}
          ${closures.map((cr) => {
    const criterion = cr.criterion;
    if (criterion.op !== "not-in") return "";
    return `<p class="why">${escapeHtml(glossed(criterion.text, seen))}</p>${quoteLineHtml(criterion.source, { trimLong: true }, seen)}`;
  }).join("")}
        </article>`;
}
