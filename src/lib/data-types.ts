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
  /** One item of a points table: handed back to the package, never read here. */
  PointsItem: unknown;
  UnreadSource: UnreadSourceShape;
  WatchState: WatchStateShape;
  FieldOption: FieldOptionShape;
  RouteResult: RouteResultShape<this>;
  CriterionResult: CriterionResultShape<this>;
  Unlock: UnlockShape<this>;
  RoutesFreedByAJobOffer: RoutesFreedByAJobOfferShape<this>;
}

/** A reader's answers, each by its question's field. */
export type Answers = Record<string, string>;

/** The ids of the two questions every interview asks first, as the data
 * package names them: where the reader is going, and what they hold. */
export interface FieldIds {
  destination: string;
  situation: string;
}

/** A dataset: its questions, its countries, and its notices. */
export interface DatasetShape<T extends DataTypes> {
  fields: FieldShape[];
  countries: T["Country"][];
  notices?: T["Notice"][];
}

/** A question's field: its id, its type, and its kind, where it has one. */
export interface FieldShape {
  id: string;
  type: string;
  kind?: string;
}

/** One answer a question offers: its value, and what the dataset marks it. */
export interface FieldOptionShape {
  value: string;
  is_unknown?: boolean;
  is_fallback?: boolean;
  is_arranged?: boolean;
  is_attainable?: boolean;
}

/** One money band a question offers: its id, its label, and its edges,
 * the lower inclusive and the upper exclusive, none where it is open. */
export interface Band {
  id: string;
  min?: number;
  max?: number;
  label: string;
}

/** A country: its code, and its routes. */
export interface CountryShape<T extends DataTypes> {
  code: string;
  routes: T["Route"][];
}

/** A route: its id, its name, its kind, its criteria, and the situations a
 * quoted route would ask about. */
export interface RouteShape<T extends DataTypes> {
  id: string;
  name: string;
  kind: string;
  criteria: T["Criterion"][];
  situations?: string[];
}

/** A criterion, by its op: what each op carries that these files read. */
export type CriterionShape<T extends DataTypes> =
  | { op: "eq"; field: string; value: string }
  | { op: "in"; field: string; values: string[] }
  | { op: "not-in"; field: string; values: string[]; text: string }
  | { op: "gte"; field: string; threshold: { amount: number } }
  | { op: "points"; required: { value: number }; table: { items: T["PointsItem"][] } }
  | { op: "any"; source?: unknown; paths: { criteria: T["Criterion"][] }[] };

/** A criterion that states a threshold, as the bound criterion type gives it. */
export type ThresholdCriterionOf<T extends DataTypes> = Extract<T["Criterion"], { op: "gte" }>;

/** One row of a points item: this answer on this field is worth this much. */
export interface PointsRow {
  field: string;
  value: string;
  points: number;
}

/** One route's result as the engine hands it: the route, its country's code,
 * where it stands, its criteria's results, and the gaps it misses by. */
export interface RouteResultShape<T extends DataTypes> {
  route: T["Route"];
  country: string;
  status: "met" | "near" | "hold";
  criteria: T["CriterionResult"][];
  gap_max?: number;
  gap_points?: number;
  points?: { required: number };
}

/** One criterion's result: the criterion, its outcome, the gap it misses by,
 * and on a disjunction, the path that decided it and every path's results. */
export interface CriterionResultShape<T extends DataTypes> {
  criterion: T["Criterion"];
  outcome: "pass" | "fail" | "unknown";
  gap_max?: number;
  gap_points?: number;
  path?: { criteria: T["CriterionResult"][] };
  path_results?: T["CriterionResult"][][];
}

/** What one other answer would open: the field, the answer, the answer it is
 * qualified by where it is, and the routes evaluated with it. */
export interface UnlockShape<T extends DataTypes> {
  field: string;
  option: T["FieldOption"];
  qualifier?: { field: string; option: T["FieldOption"] };
  routes: T["RouteResult"][];
}

/** What a job offer in one country would free: the country's code, the
 * routes, and the fields they would then be checked on. */
export interface RoutesFreedByAJobOfferShape<T extends DataTypes> {
  country: string;
  routes: T["RouteResult"][];
  fieldsLeftOpen: string[];
}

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
