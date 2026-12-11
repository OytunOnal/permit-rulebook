// @level domain

/**
 * The data package's types as the inner levels read them. An inner-level file
 * imports nothing outside the project (ruling Q700 on #97), so it never names
 * the package: it is generic on a `DataTypes`, the bundle of the types it
 * reads, each a shape holding only the fields those files use. The outer file
 * that hands the package in (`data-package.ts`) binds the package's own types
 * to the bundle, so a value handed in comes back out as the package's type,
 * and a change in the package fails the build there.
 *
 * Each shape is generic on the bundle, so a value reached through another
 * (a route's criteria, a country's routes) keeps the bound type.
 */
export interface DataTypes {
  Dataset: DatasetShape<this>;
  Country: CountryShape<this>;
  Route: RouteShape<this>;
  Criterion: CriterionShape<this>;
  Notice: NoticeShape;
  /** A route statement: handed back to the package, never read here. */
  RouteStatement: unknown;
  UnreadSource: UnreadSourceShape;
  WatchState: WatchStateShape;
}

/** A dataset: its countries, and its notices. */
export interface DatasetShape<T extends DataTypes> {
  countries: T["Country"][];
  notices?: T["Notice"][];
}

/** A country: its code, and its routes. */
export interface CountryShape<T extends DataTypes> {
  code: string;
  routes: T["Route"][];
}

/** A route: its id, and its criteria. */
export interface RouteShape<T extends DataTypes> {
  id: string;
  criteria: T["Criterion"][];
}

/** A criterion, by its op: what each op carries that these files read. */
export type CriterionShape<T extends DataTypes> =
  | { op: "eq"; field: string; value: string }
  | { op: "in"; field: string; values: string[] }
  | { op: "not-in"; field: string; values: string[]; text: string }
  | { op: "gte"; field: string; threshold: { amount: number } }
  | { op: "points"; required: { value: number } }
  | { op: "any"; source?: unknown; paths: { criteria: T["Criterion"][] }[] };

/** A criterion that states a threshold, as the bound criterion type gives it. */
export type ThresholdCriterionOf<T extends DataTypes> = Extract<T["Criterion"], { op: "gte" }>;

/** A sentence the dataset quotes: its words, its page, the day it was read
 * and the provision it cites, where it cites one. */
export interface QuotedSource {
  quote: string;
  source_url: string;
  retrieved_at: string;
  legal_basis?: string;
}

/** A provenanced value: the quote it stands on, with the label and the
 * amount it is the proof of, where it has them. */
export interface ProvenanceEntry {
  label?: string;
  value: QuotedSource;
  amount?: number;
}

/** A notice: its kind, the routes it names, and the quote it leads with. */
export interface NoticeShape {
  kind: string;
  routes?: string[];
  source: QuotedSource;
}

/** Where the dataset's sentences stand, counted: an authority's, ours, and
 * the ones declared unsourced. */
export interface ProseProvenance {
  with_provenance: number;
  ours: number;
  declared_unsourced: number;
}

/** A source the watch's last run could not read: its page. */
export interface UnreadSourceShape {
  url: string;
}

/** The watch's state: the day it last ran, where it has. */
export interface WatchStateShape {
  last_run?: string;
}
