// @level application
import {
  fieldOptions, isPlacedElsewhere, isStepGated, type Criterion, type Dataset, type RouteResult,
} from "permit-rulebook-data";
import { routeIdsOf } from "../../lib/in-view.js";
import type { AnswerRef, AnsweredDataset, Fold, VerdictGroup } from "../../lib/verdict-layout.js";

/** The fewest step-gated rows that fold into one line (the Fold's floor): one
 * "needs a job offer" row per country was information, sixteen were noise. */
const FOLD_MIN_GATED_ROWS = 3;
/** The fewest rows placed in another country that fold into one line: one
 * such route keeps its own row. */
const ELSEWHERE_FOLD_MIN_ROWS = 2;

/** The answers a criterion asks for, where it asks for named ones. */
function wantedValues(criterion: Criterion): string[] {
  if (criterion.op === "eq") return [criterion.value];
  if (criterion.op === "in") return criterion.values;
  return [];
}

/** The path answers a failed criterion asks for; the fallback answer is never
 * one. */
function pathAnswersAskedBy(dataset: Dataset, criterion: Criterion): AnswerRef[] {
  if (!("field" in criterion) || dataset.fields.find((f) => f.id === criterion.field)?.kind !== "path") return [];
  const options = fieldOptions(dataset, criterion.field);
  return wantedValues(criterion).flatMap((value) => {
    const option = options.find((o) => o.value === value);
    return option && !option.is_fallback ? [{ field: criterion.field, value }] : [];
  });
}

/** The path answers a set of gated rows actually asks for, arranged ones
 * included, each once, in the order the rows first ask them. Fixed copy ("a
 * job offer, transfer or hosting agreement") told a user who had declared a
 * transfer that they needed one (review). */
function pathAnswersNamedFor(dataset: Dataset, rows: RouteResult[]): AnswerRef[] {
  const asked = new Map<string, AnswerRef>();
  for (const cr of rows.flatMap((r) => r.criteria.filter((c) => c.outcome === "fail")))
    for (const answer of pathAnswersAskedBy(dataset, cr.criterion)) asked.set(`${answer.field}=${answer.value}`, answer);
  return [...asked.values()];
}

/**
 * Routes that are simply in another country collapse into one line: a wall
 * of "this route is in Spain" answers a question the reader never asked, on a
 * fact they gave us themselves. One such route keeps its own row.
 */
function elsewhereItems(rows: RouteResult[]): (string | Fold)[] {
  if (rows.length < ELSEWHERE_FOLD_MIN_ROWS) return routeIdsOf(rows);
  return [{ kind: "elsewhere", country: rows[0]!.country, routes: routeIdsOf(rows) }];
}

/**
 * The not-yet group: each route with its own reason keeps its own row; rows
 * gated on a path answer alone collapse into one fold when there are three or
 * more (one "needs a job offer" row per country was information, sixteen
 * were noise — critique #5); rows placed in another country fold last. The
 * items are listed in the order they are drawn, so the first row to use an
 * abbreviation explains it. `stepsAndLinesAbove` counts what the section draws
 * above the group for the fold to point at: its steps, its job offer line and
 * its arranged line.
 */
export function notYetGroupOf(answeredDataset: AnsweredDataset, rows: RouteResult[], stepsAndLinesAbove: number): VerdictGroup | null {
  if (!rows.length) return null;
  const gated: RouteResult[] = [], elsewhere: RouteResult[] = [], individual: RouteResult[] = [];
  for (const routeResult of rows) {
    if (isPlacedElsewhere(routeResult, answeredDataset.answers)) elsewhere.push(routeResult);
    else if (isStepGated(answeredDataset.dataset, routeResult, answeredDataset.answers)) gated.push(routeResult);
    else individual.push(routeResult);
  }
  const items: (string | Fold)[] = routeIdsOf(individual);
  if (gated.length < FOLD_MIN_GATED_ROWS) items.push(...routeIdsOf(gated));
  else {
    const pathAnswers = pathAnswersNamedFor(answeredDataset.dataset, gated);
    // Open when it is the only thing on screen: a collapsed group was the
    // whole result for the emptiest profile, and every quote and read date
    // the product exists to show was folded away inside it (F7).
    const isAloneOnScreen = individual.length === 0 && elsewhere.length === 0 && stepsAndLinesAbove === 0;
    items.push({
      kind: "needs-path-answers", pathAnswers, pointsAtStepsAbove: stepsAndLinesAbove > 0,
      opensByItself: isAloneOnScreen, routes: routeIdsOf(gated),
    });
  }
  items.push(...elsewhereItems(elsewhere));
  return { kind: "not-yet", items, count: rows.length };
}
