// @level presentation
import { unlockMeansOf, unlockTitleOf, type RouteResult } from "permit-rulebook-data";
import { listPrintedFigureGaps, nameRoute } from "./card-parts.js";
import type { VerdictScreen } from "./card-screen.js";
import {
  WOULD_BE_MET, sayOrAbove, sayUpToTitle, sayWithStepHtml, sayWouldThenBeShortOnly,
} from "../../../../copy/verdict.js";
import { escapeHtml } from "../../../../escape-html.js";
import type { RouteWithStepTaken, Step, StepPlace } from "../../../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../../../data-package.js";

/** A step as its card is drawn: the screen's step, and its place in the
 * layout, which holds the step's own reckonings (ruling 5 on #322). */
export interface StepWithPlace {
  step: Step<PackageTypes>;
  place: StepPlace;
}

/** How a route a step opens would stand with the step taken, as the step's
 * place says; a route the place does not hold is refused. */
function findRouteWithStepTaken(place: StepPlace, routeResult: RouteResult): RouteWithStepTaken {
  const withStepTaken = place.withStepTaken[routeResult.route.id];
  if (!withStepTaken) throw new Error(`the step ${place.id} holds no ${routeResult.route.id}`);
  return withStepTaken;
}

/** One route a step opens, and how, as the step's place says: met, or short
 * only on the figures it would still miss by, each as a bound (ruling 9 on
 * #187). */
function drawUnlockedRoute(screen: VerdictScreen, routeResult: RouteResult, withStepTaken: RouteWithStepTaken): string {
  if (withStepTaken.kind === "met") return `<li>${escapeHtml(nameRoute(screen, routeResult))} — <b>${escapeHtml(WOULD_BE_MET)}</b></li>`;
  const gaps = listPrintedFigureGaps(screen, withStepTaken.figureGaps);
  return `<li>${escapeHtml(nameRoute(screen, routeResult))} — <i>${escapeHtml(sayWouldThenBeShortOnly(gaps))}</i></li>`;
}

/** A step's title, as its card, the steps group and the headline's Nearest
 * say it: the row's own, "up to …" where its place says the title is a
 * bounded gap (ruling 1 on #187, leftover 2), "… or above" where higher rungs
 * folded into it. */
export function composeStepTitle(screen: VerdictScreen, { step, place }: StepWithPlace): string {
  const row = unlockTitleOf(screen.dataset, step.unlock, screen.answers);
  const title = place.titleIsBoundedGap ? sayUpToTitle(row) : row;
  return step.folded.length ? sayOrAbove(title) : title;
}

/** A step, and the routes it opens on this section. */
export function drawStepCard(screen: VerdictScreen, placed: StepWithPlace, routes: RouteResult[]): string {
  const { step, place } = placed;
  const means = unlockMeansOf(screen.dataset, step.unlock, screen.answers);
  return `
        <article class="unlock">
          <h3>${sayWithStepHtml(escapeHtml(composeStepTitle(screen, placed)))}</h3>
          ${means ? `<p class="unlock-means">${escapeHtml(means)}</p>` : ""}
          <ul>${routes.map((routeResult) => drawUnlockedRoute(screen, routeResult, findRouteWithStepTaken(place, routeResult))).join("")}
          </ul>
        </article>`;
}
