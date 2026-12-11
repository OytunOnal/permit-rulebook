// @level presentation
/**
 * The data package, handed to the inner levels, which import nothing outside
 * the project (ruling Q700 on #97): its types bound to the shapes they read
 * (`data-types.ts`), and the functions each module calls, as that module's
 * reads. A caller passes these where a module asks for its reads; the module's
 * answer comes back in the package's own types, and a change in the package
 * fails the build here.
 *
 * Its imports name their `.ts` files, so the social card's render script,
 * plain Node with no build step, reaches it as the site and the suite do.
 */
import {
  deriveQuestions, forEachCriterion, isLocalization, isScored, noticeSources, proseProvenance, provenancedValuesOf,
  referencedFields, routeProvenance, routeStatements, statementSources, thresholdsUnder, unreadSources,
  type Country, type Criterion, type Dataset, type Notice, type Route, type RouteStatement, type UnreadSource,
  type WatchState,
} from "permit-rulebook-data";
import type { DataTypes } from "./data-types.ts";
import type { DatasetFactsReads } from "./dataset-facts/reckon-dataset-facts.ts";

/** The data package's types, bound to the shapes the inner levels read. */
export interface PackageTypes extends DataTypes {
  Dataset: Dataset;
  Country: Country;
  Route: Route;
  Criterion: Criterion;
  Notice: Notice;
  RouteStatement: RouteStatement;
  UnreadSource: UnreadSource;
  WatchState: WatchState;
}

/** What the dataset's facts read from the data package. */
export const datasetFactsReads: DatasetFactsReads<PackageTypes> = {
  isScored, isLocalization, deriveQuestions, forEachCriterion,
  countProse: proseProvenance,
  listNoticeSources: noticeSources,
  listProvenancedValues: provenancedValuesOf,
  listReferencedFields: referencedFields,
  listRouteProvenance: routeProvenance,
  listRouteStatements: routeStatements,
  listStatementSources: statementSources,
  listThresholdsUnder: thresholdsUnder,
  listUnreadSources: unreadSources,
};
