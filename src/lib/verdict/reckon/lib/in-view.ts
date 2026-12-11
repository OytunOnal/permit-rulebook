// @level application
import type { DataTypes } from "../../../data-types.js";
import { sortArrivalRouteFirst } from "../../../arrival.js";
import type { Step } from "./steps.js";
import type { AnsweredDataset } from "./verdict-layout.js";

/** The results a verdict is drawn from, before any of them is placed. */
export interface ResultsInView<T extends DataTypes> {
  /** The countries the destination answer leaves on the screen: the ones
   * it rules out disappear entirely, since their routes fail on a fact the
   * reader chose, which is not information. */
  visible: T["Country"][];
  /** Every scored result in those countries the authority does not close to
   * this passport, the route the reader came from first in its group. */
  results: T["RouteResult"][];
  /** The routes this passport is shut out of: not open, not within reach
   * and above all not "not yet", a heading that invites the reader back with
   * a better salary on a permit that will never be theirs. */
  closed: T["RouteResult"][];
  /** The ids an open question hangs over: their rules are met, and whether
   * the permit is open to the passport at all is the notice's question. */
  unsettledIds: Set<string>;
  notices: T["Notice"][];
  /** The route the reader came from, by its id, or none. */
  cameFrom: string | null;
}

/** The destination answer that asks about every country at once. */
export const EVERY_COUNTRY_ANSWER = "all";

export function reckonResultsInView<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, cameFrom: string | null): ResultsInView<T> {
  const { dataset, answers, reads } = answeredDataset;
  const destination = answers[reads.fieldIds.destination];
  const asksEveryCountry = destination === undefined || destination === EVERY_COUNTRY_ANSWER;
  const visible = asksEveryCountry ? dataset.countries : dataset.countries.filter((c) => c.code.toLowerCase() === destination);
  const codes = new Set(visible.map((c) => c.code));
  const scored = sortArrivalRouteFirst(reads.evaluate(dataset, answers).filter((r) => codes.has(r.country)), cameFrom);
  const applicable = reads.listNotices(dataset, answers);
  return {
    visible,
    results: scored.filter((r) => !reads.isClosed(r)),
    closed: scored.filter(reads.isClosed),
    unsettledIds: new Set(applicable.filter((n) => n.kind === "open-question").flatMap((n) => n.routes ?? [])),
    notices: applicable,
    cameFrom,
  };
}

/** The routes of these results, by id, in their order. */
export const listRouteIds = (results: { route: { id: string } }[]): string[] => results.map((r) => r.route.id);

/** One section's routes, sorted into the groups it draws. */
export interface GroupedRoutes<T extends DataTypes> {
  /** Met, with no open question over them. */
  met: T["RouteResult"][];
  /** Met, with an open question over them: never counted as open. */
  unsettled: T["RouteResult"][];
  near: T["RouteResult"][];
  hold: T["RouteResult"][];
  closed: T["RouteResult"][];
}

/** The groups of one section — the whole screen, or one country's. */
export function groupRoutes<T extends DataTypes>(
  results: T["RouteResult"][], closed: T["RouteResult"][], unsettledIds: Set<string>,
): GroupedRoutes<T> {
  const unsettled = results.filter((r) => r.status === "met" && unsettledIds.has(r.route.id));
  return {
    met: results.filter((r) => r.status === "met" && !unsettledIds.has(r.route.id)),
    unsettled,
    near: results.filter((r) => r.status === "near"),
    hold: results.filter((r) => r.status === "hold"),
    closed,
  };
}

/** What a comparison is drawn from: the results in view, the whole screen's
 * groups, whether nothing is open anywhere, the steps in the order the screen
 * offers them, the rows of the arranged answers, and what a job offer
 * would free for an explorer (#175). */
export interface Compared<T extends DataTypes> {
  inView: ResultsInView<T>;
  whole: GroupedRoutes<T>;
  zeroOpen: boolean;
  steps: Step<T>[];
  arranged: T["Unlock"][];
  freed: T["RoutesFreedByAJobOffer"][];
}
