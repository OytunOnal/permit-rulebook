// @level application
import { findField } from "../../../lib/find-field.js";
import { listRouteIds } from "../../lib/in-view.js";
import type { AnswerRef, AnsweredDataset, Fold, VerdictGroup } from "../../lib/verdict-layout.js";

// The data package's types, named through the project's own files, so this
// level imports nothing outside the project.
type Dataset = AnsweredDataset["dataset"];
type Answers = AnsweredDataset["answers"];
type RouteResult = Parameters<typeof listRouteIds>[0][number];
type Criterion = RouteResult["criteria"][number]["criterion"];

/** What the not-yet group reads from the data package, handed over by the
 * layout's entry: where a row stands, and a field's options. */
export interface NotYetDataReads {
  isPlacedElsewhere: (routeResult: RouteResult, answers: Answers) => boolean;
  isStepGated: (dataset: Dataset, routeResult: RouteResult, answers: Answers) => boolean;
  fieldOptions: (dataset: Dataset, id: string) => { value: string; is_fallback?: boolean }[];
}

/** One section's not-yet rows, and what the section draws above them for the
 * fold to point at: its steps, its job offer line and its arranged line. */
export interface NotYetRows {
  rows: RouteResult[];
  stepsAndLinesAbove: number;
}

/** The fewest step-gated rows that fold into one line (the Fold's floor): one
 * "needs a job offer" row per country was information, sixteen were noise. */
const FOLD_MIN_GATED_ROWS = 3;
/** The fewest rows placed in another country that fold into one line: one
 * such route keeps its own row. */
const ELSEWHERE_FOLD_MIN_ROWS = 2;

/** The answers a criterion asks for, where it asks for named ones. */
function listWantedValues(criterion: Criterion): string[] {
  if (criterion.op === "eq") return [criterion.value];
  if (criterion.op === "in") return criterion.values;
  return [];
}

/** The path answers a failed criterion asks for; the fallback answer is never
 * one. */
function listPathAnswersAskedBy(reads: NotYetDataReads, dataset: Dataset, criterion: Criterion): AnswerRef[] {
  if (!("field" in criterion) || findField(dataset, criterion.field)?.kind !== "path") return [];
  const options = reads.fieldOptions(dataset, criterion.field);
  return listWantedValues(criterion).flatMap((value) => {
    const option = options.find((o) => o.value === value);
    return option && !option.is_fallback ? [{ field: criterion.field, value }] : [];
  });
}

/** The path answers a set of gated rows actually asks for, arranged ones
 * included, each once, in the order the rows first ask them: a fixed list of
 * every path answer would tell a reader who declared a transfer that they
 * need one. */
function listPathAnswersNamedFor(reads: NotYetDataReads, dataset: Dataset, rows: RouteResult[]): AnswerRef[] {
  const asked = new Map<string, AnswerRef>();
  for (const cr of rows.flatMap((r) => r.criteria.filter((c) => c.outcome === "fail")))
    for (const answer of listPathAnswersAskedBy(reads, dataset, cr.criterion)) asked.set(`${answer.field}=${answer.value}`, answer);
  return [...asked.values()];
}

/**
 * Routes that are simply in another country collapse into one line: a wall
 * of "this route is in Spain" answers a question the reader never asked, on a
 * fact they gave us themselves. One such route keeps its own row.
 */
function listElsewhereItems(rows: RouteResult[]): (string | Fold)[] {
  if (rows.length < ELSEWHERE_FOLD_MIN_ROWS) return listRouteIds(rows);
  return [{ kind: "elsewhere", country: rows[0]!.country, routes: listRouteIds(rows) }];
}

/**
 * The not-yet group: each route with its own reason keeps its own row; rows
 * gated on a path answer alone collapse into one fold when there are three or
 * more (one "needs a job offer" row per country is information, sixteen
 * are noise); rows placed in another country fold last. The
 * items are listed in the order they are drawn, so the first row to use an
 * abbreviation explains it.
 */
export function reckonNotYetGroup(reads: NotYetDataReads, answeredDataset: AnsweredDataset, notYetRows: NotYetRows): VerdictGroup | null {
  const { rows, stepsAndLinesAbove } = notYetRows;
  if (!rows.length) return null;
  const gated: RouteResult[] = [], elsewhere: RouteResult[] = [], individual: RouteResult[] = [];
  for (const routeResult of rows) {
    if (reads.isPlacedElsewhere(routeResult, answeredDataset.answers)) elsewhere.push(routeResult);
    else if (reads.isStepGated(answeredDataset.dataset, routeResult, answeredDataset.answers)) gated.push(routeResult);
    else individual.push(routeResult);
  }
  const items: (string | Fold)[] = listRouteIds(individual);
  if (gated.length < FOLD_MIN_GATED_ROWS) items.push(...listRouteIds(gated));
  else {
    const pathAnswers = listPathAnswersNamedFor(reads, answeredDataset.dataset, gated);
    // Open when it is the only thing on screen: collapsed, it would fold away
    // every quote and read date the product exists to show.
    const isAloneOnScreen = individual.length === 0 && elsewhere.length === 0 && stepsAndLinesAbove === 0;
    items.push({
      kind: "needs-path-answers", pathAnswers, pointsAtStepsAbove: stepsAndLinesAbove > 0,
      opensByItself: isAloneOnScreen, routes: listRouteIds(gated),
    });
  }
  items.push(...listElsewhereItems(elsewhere));
  return { kind: "not-yet", items, count: rows.length };
}
