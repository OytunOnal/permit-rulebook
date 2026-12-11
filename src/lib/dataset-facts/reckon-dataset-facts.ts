// @level application
/**
 * The dataset's facts, reckoned once, with no words and no markup: the dates,
 * the counts and the watch run every page prints (#323). A page takes its
 * facts from one call and only draws what it is handed, so two pages cannot
 * print two newest days. `reckonDatasetFacts`, `findCountryFacts`, `findRouteFacts`
 * and the types leave this entry. Which quotes each route page prints is part
 * of the facts, so a route page draws its cards from the answer its stamp is
 * reckoned on (#323).
 *
 * It reads no file: whoever builds a page reads the watch's state and passes
 * it in, so the facts can be reckoned on any dataset and any state. It imports
 * nothing outside the project either: the caller hands the data package's
 * functions in as `DatasetFactsReads` (`data-package.ts`), and the facts come
 * back in the types it bound.
 *
 * Its imports name their `.ts` files, so the social card's render script,
 * plain Node with no build step, reaches it as the site and the suite do.
 */
import type { DataTypes } from "../data-types.ts";
import {
  countDataset, countRoutes, type DatasetCounts, type DatasetCountsReads, type RouteCounts,
} from "./dataset-wide/dataset-counts.ts";
import { findNewestDay, reckonReadRange, type ReadRange } from "./dataset-wide/read-range.ts";
import { reckonRouteFacts, type RouteFacts, type RouteFactsReads } from "./per-page/reckon-route-facts.ts";

export type { DatasetCounts, RouteCounts } from "./dataset-wide/dataset-counts.ts";
export type { ReadRange } from "./dataset-wide/read-range.ts";
export type { PrintedCard, PrintedQuotes, RouteFacts, RuleCardKind } from "./per-page/reckon-route-facts.ts";

/**
 * What the facts read from the data package, handed over by the caller: what
 * the counts and a route page's facts read, the sources a notice quotes, and
 * the sources the watch's last run could not read.
 */
export interface DatasetFactsReads<T extends DataTypes> extends DatasetCountsReads<T>, RouteFactsReads<T> {
  listUnreadSources: (dataset: T["Dataset"], state: T["WatchState"]) => T["UnreadSource"][];
}

/**
 * The watch's last run as a page prints it: its day, and the sources it could
 * not read.
 *
 * The day is the one date on this site that moves without a person: every run
 * of the watch writes it, changed or not. The newest `retrieved_at` only a
 * person writes, so this is the one printed beside "re-read daily".
 */
export interface WatchRun<T extends DataTypes> {
  /** The day the watch last ran — empty where it never has. */
  lastRun: string;
  unread: T["UnreadSource"][];
}

/** What a country page prints about its country. */
export interface CountryFacts {
  /** The newest of its route pages' stamps: its "Rules read" stamp and its sitemap date. */
  stamp: string;
  /** Its routes, scored and quoted only. */
  counts: RouteCounts;
}

/** What a page prints about the dataset as a whole, about each country and about each route. */
export interface DatasetFacts<T extends DataTypes> {
  /** The read range: the footer's two days, and its end the "Rules read" stamp of every page not a route's or a country's. */
  readRange: ReadRange;
  /** The newest day a value was read: `/data/`'s "Newest value changed". */
  newestValueChanged: string;
  /** The watch's last run and the sources it could not read. */
  watchRun: WatchRun<T>;
  /** The dataset-wide counts. */
  counts: DatasetCounts;
  /** Each country's facts, by its code. */
  countries: ReadonlyMap<string, CountryFacts>;
  /** Each route page's printed quotes, stamp and unread sources, by the route's id. */
  routes: ReadonlyMap<string, RouteFacts<T>>;
}

/** Every fact a page prints about the dataset, on the watch's `watchState`. */
export function reckonDatasetFacts<T extends DataTypes>(
  reads: DatasetFactsReads<T>, dataset: T["Dataset"], watchState: T["WatchState"],
): DatasetFacts<T> {
  const watchRun = reckonWatchRun(reads, dataset, watchState);
  const routes = new Map(dataset.countries.flatMap((country) => country.routes)
    .map((route) => [route.id, reckonRouteFacts(reads, dataset, { route, unread: watchRun.unread })]));
  // A country page's stamp is the newest of its route pages' stamps: the day
  // the newest sentence any of them prints was read.
  const readStamp = (route: T["Route"]): string => findRouteFactsIn(routes, route).stamp;
  const valueDays = listValueReadDays(reads, dataset);
  return {
    readRange: reckonReadRange([...valueDays, ...listNoticeReadDays(reads, dataset)]),
    // Values and nothing else, the only date the word "changed" allows:
    // re-reading a notice is not a value moving.
    newestValueChanged: findNewestDay(valueDays),
    watchRun,
    counts: countDataset(reads, dataset),
    countries: new Map(dataset.countries.map((country) => [country.code, {
      stamp: findNewestDay(country.routes.map(readStamp)),
      counts: countRoutes(reads, country.routes),
    }])),
    routes,
  };
}

/**
 * The run `state` records: its day, and the sources that pass could not read,
 * of the ones a reader is looking at. A render about another run is handed a
 * state that carries that run (#382).
 */
function reckonWatchRun<T extends DataTypes>(reads: DatasetFactsReads<T>, dataset: T["Dataset"], state: T["WatchState"]): WatchRun<T> {
  return { lastRun: state.last_run ?? "", unread: reads.listUnreadSources(dataset, state) };
}

/** The day every value in the dataset was read on. */
function listValueReadDays<T extends DataTypes>(reads: DatasetFactsReads<T>, dataset: T["Dataset"]): string[] {
  return dataset.countries.flatMap((country) => country.routes)
    .flatMap((route) => reads.listRouteProvenance(route).map((entry) => entry.value.retrieved_at));
}

/** The day every notice's quoted sentence was read on. */
function listNoticeReadDays<T extends DataTypes>(reads: DatasetFactsReads<T>, dataset: T["Dataset"]): string[] {
  return (dataset.notices ?? []).flatMap((notice) => reads.listNoticeSources(notice).map((value) => value.retrieved_at));
}

/** `country`'s facts in `facts`. Throws, naming the country, where the reckoning holds none. */
export function findCountryFacts<T extends DataTypes>(facts: DatasetFacts<T>, country: { code: string }): CountryFacts {
  const countryFacts = facts.countries.get(country.code);
  if (!countryFacts) throw new Error(`the dataset's facts hold nothing for ${country.code}`);
  return countryFacts;
}

/** `route`'s facts in `facts`. Throws, naming the route, where the reckoning holds none. */
export function findRouteFacts<T extends DataTypes>(facts: DatasetFacts<T>, route: { id: string }): RouteFacts<T> {
  return findRouteFactsIn(facts.routes, route);
}

function findRouteFactsIn<T extends DataTypes>(routes: ReadonlyMap<string, RouteFacts<T>>, route: { id: string }): RouteFacts<T> {
  const routeFacts = routes.get(route.id);
  if (!routeFacts) throw new Error(`the dataset's facts hold nothing for ${route.id}`);
  return routeFacts;
}
