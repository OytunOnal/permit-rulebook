// @level presentation
import type {
  ComparedLayout, ReckonedComparison, RouteStanding, Step, StepPlace, VerdictGroup,
} from "../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../data-package.js";
import { readOwnValueOrThrow } from "../lib/index-by-unique-key.js";

/** A route's standing on a comparison's layout, by its id; a route the
 * layout stands nowhere is refused. */
export function findRouteStanding(layout: ComparedLayout<PackageTypes>, id: string): RouteStanding<PackageTypes> {
  const routeStanding = layout.routeStandings[id];
  if (!routeStanding) throw new Error(`the layout gives ${id} no standing`);
  return routeStanding;
}

/** The step a key names on a comparison; a key the comparison holds no step
 * under is refused. */
export const findStep = (compared: ReckonedComparison<PackageTypes>, key: string): Step<PackageTypes> =>
  readOwnValueOrThrow(compared.steps, key, `no step is keyed ${key}`);

/** The groups of a comparison's layout, in the order drawn: the flat
 * layout's, or each country section's in turn. */
export const listGroups = (layout: ComparedLayout<PackageTypes>): VerdictGroup[] =>
  (layout.kind === "one-country" ? layout.groups : layout.sections.flatMap((section) => section.groups));

/** The first place a comparison's layout gives the step a key names: whether
 * a step's title is a bounded gap is reckoned the same in every section it is
 * placed in; a step the layout places nowhere is refused. */
export function findFirstPlaceOfStep(layout: ComparedLayout<PackageTypes>, key: string): StepPlace {
  const place = listGroups(layout).flatMap((g) => (g.kind === "steps" ? g.steps : [])).find((s) => s.step === key);
  if (!place) throw new Error(`the layout places no step keyed ${key}`);
  return place;
}
