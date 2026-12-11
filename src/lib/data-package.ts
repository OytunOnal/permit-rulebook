// @level presentation
/**
 * The data package, handed to the inner levels, which import nothing outside
 * the project: its types bound to the shapes they read
 * (`data-types.ts`), the two first questions' ids, and the functions a module
 * many files call reads, as that module's reads. A caller passes these where a
 * module asks for its reads; the module's answer comes back in the package's
 * own types, and a change in the package fails the build here. The verdict's
 * reckoning, which only the verdict's entry calls, is handed its reads there.
 *
 * Its imports name their `.ts` files, so the social card's render script,
 * plain Node with no build step, reaches it as the site and the suite do.
 */
import {
  CITIZENSHIP_FIELD, DESTINATION_FIELD, SITUATION_FIELD,
  deriveQuestions, fieldOptions, forEachCriterion, isLocalization, isScored, noticeSources, phraseOf, proseProvenance,
  provenancedValuesOf, referencedFields, remainingQuestions, routeProvenance, routeStatements, situationsAsked,
  statementSources, thresholdsUnder, unreadSources,
  type Country, type Criterion, type CriterionResult, type Dataset, type FieldOption, type Notice, type PointsItem,
  type Route, type RouteResult, type RoutesFreedByAJobOffer, type RouteStatement, type Unlock, type UnreadSource,
  type WatchState,
} from "permit-rulebook-data";
import type { ArrivalReads } from "./arrival.ts";
import type { DataTypes, FieldIds } from "./data-types.ts";
import type { DatasetFactsReads } from "./dataset-facts/reckon-dataset-facts.ts";
import type { SituationReads } from "./situations.ts";

/** The data package's types, bound to the shapes the inner levels read. */
export interface PackageTypes extends DataTypes {
  Dataset: Dataset;
  Country: Country;
  Route: Route;
  Criterion: Criterion;
  Notice: Notice;
  RouteStatement: RouteStatement;
  PointsItem: PointsItem;
  UnreadSource: UnreadSource;
  WatchState: WatchState;
  FieldOption: FieldOption;
  RouteResult: RouteResult;
  CriterionResult: CriterionResult;
  Unlock: Unlock;
  RoutesFreedByAJobOffer: RoutesFreedByAJobOffer;
}

/** The ids of the two questions every interview asks first, as the data package names them. */
export const fieldIds: FieldIds = { destination: DESTINATION_FIELD, situation: SITUATION_FIELD };

/** What the dataset's facts read from the data package. */
export const datasetFactsReads: DatasetFactsReads<PackageTypes> = {
  isScored, isLocalization, deriveQuestions, forEachCriterion,
  citizenshipField: CITIZENSHIP_FIELD,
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

/** What an arrival reads from the data package. */
export const arrivalReads: ArrivalReads<PackageTypes> = {
  fieldIds, isScored,
  listRemainingQuestions: remainingQuestions,
};

/** What the written-state mark reads from the data package. */
export const situationReads: SituationReads<PackageTypes> = {
  fieldIds, isScored,
  listFieldOptions: fieldOptions,
  indexSituationsAsked: situationsAsked,
  findCountryPhrase: phraseOf,
};
