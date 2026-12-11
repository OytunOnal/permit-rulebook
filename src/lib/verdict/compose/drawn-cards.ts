// @level presentation
import type { RouteResult } from "permit-rulebook-data";
import {
  drawClosedRow, composeStepTitle, drawFullCard, drawNotYetRow, drawStepCard, type CardLook,
  type ResultWithRouteStanding, type VerdictScreen,
} from "./card/cards.js";
import type { ReckonedComparison, StepPlace, VerdictGroup } from "../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../data-package.js";
import { findRouteStanding, findStep, listGroups } from "./find-route-standing.js";
import { indexByUniqueKey, readOwnValueOrThrow } from "../lib/index-by-unique-key.js";

/** A step as the steps group offers it: its title, and its card's markup. */
export interface StepCard {
  title: string;
  html: string;
}

/** Each card a verdict draws: each route's card or row markup by the route's
 * id, and each step's title and card markup by the id the layout gives it. */
export interface DrawnCards {
  routes: Record<string, string>;
  steps: Record<string, StepCard>;
}

/** What the cards are drawn on: the screen, the comparison the layout was
 * reckoned from, and its results by route id. */
interface Drawing {
  screen: VerdictScreen;
  compared: ReckonedComparison<PackageTypes>;
  results: Map<string, RouteResult>;
}

/** One drawn card: the id it is drawn by, and what is drawn. */
type DrawnEntry<T> = [id: string, drawn: T];

/** One group's drawn cards, in the order it lists them. */
interface GroupCards {
  routes: DrawnEntry<string>[];
  steps: DrawnEntry<StepCard>[];
}

/** A route the layout places, from the comparison, with its standing; one the
 * comparison does not hold is refused. */
function findPlacedRoute(at: Drawing, id: string): ResultWithRouteStanding {
  const result = at.results.get(id);
  if (!result) throw new Error(`the layout places ${id}, which the comparison does not hold`);
  return { result, routeStanding: findRouteStanding(at.compared.layout, id) };
}

const drawRoute = (at: Drawing, id: string, draw: (route: ResultWithRouteStanding) => string): DrawnEntry<string> =>
  [id, draw(findPlacedRoute(at, id))];

/** A step's card, with the routes it opens in its section, in the order its
 * row lists them. */
function drawStep(at: Drawing, place: StepPlace): DrawnEntry<StepCard> {
  const step = findStep(at.compared, place.step);
  const routes = step.unlock.routes.filter((r) => place.routes.includes(r.route.id));
  const placed = { step, place };
  return [place.id, { title: composeStepTitle(at.screen, placed), html: drawStepCard(at.screen, placed, routes) }];
}

/** A group's routes, each drawn by `html`, and no step. */
const drawRouteCards = (at: Drawing, ids: string[], draw: (route: ResultWithRouteStanding) => string): GroupCards =>
  ({ routes: ids.map((id) => drawRoute(at, id, draw)), steps: [] });

/** One group's cards, as it lists them. */
function drawGroupCards(at: Drawing, group: VerdictGroup, chip: CardLook["chip"]): GroupCards {
  const { screen } = at;
  switch (group.kind) {
    case "open":
    case "within-reach":
      return drawRouteCards(at, group.routes, (route) => drawFullCard(screen, route, { chip, badge: "status" }));
    case "unsettled":
      return drawRouteCards(at, group.routes, (route) => drawFullCard(screen, route, { chip, badge: "rules-met" }));
    case "steps":
      return { routes: [], steps: group.steps.map((place) => drawStep(at, place)) };
    case "not-yet":
      return drawRouteCards(at, group.items.flatMap((item) => (typeof item === "string" ? [item] : item.routes)),
        (route) => drawNotYetRow(screen, route));
    case "closed":
      return drawRouteCards(at, group.routes, ({ result }) => drawClosedRow(result, screen.glossary));
    case "arranged":
      return { routes: [], steps: [] };
  }
}

/**
 * Every card the layout places, drawn in the order the screen lists them, so
 * a screen explains an abbreviation on its first use. On
 * the one-country layout a card carries its country's chip; a country's own
 * section names its country once, on its summary row.
 */
export function drawCards(screen: VerdictScreen, compared: ReckonedComparison<PackageTypes>): DrawnCards {
  const at: Drawing = {
    screen, compared,
    results: new Map([...compared.inView.results, ...compared.inView.closed].map((r) => [r.route.id, r])),
  };
  const { layout } = compared;
  const chip = layout.kind === "one-country" ? "country" : "none";
  const drawn = listGroups(layout).map((g) => drawGroupCards(at, g, chip));
  return {
    routes: indexByUniqueKey(drawn.flatMap((g) => g.routes), (id) => `the layout places ${id} twice`),
    steps: indexByUniqueKey(drawn.flatMap((g) => g.steps), (id) => `the layout places the step ${id} twice`),
  };
}

/** A route's drawn markup, by its id; one the verdict did not draw is refused. */
export const findDrawnRoute = (cards: DrawnCards, id: string): string =>
  readOwnValueOrThrow(cards.routes, id, `no card is drawn for ${id}`);

/** The drawn markup of each route, by id, in the order given, joined. */
export const joinDrawnRoutes = (cards: DrawnCards, routes: string[]): string =>
  routes.map((id) => findDrawnRoute(cards, id)).join("");

/** A step's drawn card, by its id; one the verdict did not draw is refused. */
export const findDrawnStepCard = (cards: DrawnCards, id: string): StepCard =>
  readOwnValueOrThrow(cards.steps, id, `no step card is drawn for ${id}`);
