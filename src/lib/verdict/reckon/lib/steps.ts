// @level application
import type { DataTypes, FieldOptionShape } from "../../../data-types.js";
import { findField } from "../../lib/find-field.js";
import { indexByUniqueKey } from "../../lib/index-by-unique-key.js";
import { decideFigureGaps } from "./figure-gaps.js";
import { listRouteIds } from "./in-view.js";
import { findBand } from "./money-shortfall.js";
import type { AnsweredDataset, DatasetAndReads, RouteWithStepTaken } from "./verdict-layout.js";

/**
 * The unlock steps as the results screen offers them: which rows are steps,
 * which come first, which are one step, and whether the reader is exploring
 * — and what the two lines beside them stand on: what each
 * arranged answer opens, and the answer that is a job offer (#175); whether a
 * step's title is a bounded gap, and how each route it opens would stand with
 * it taken (ruling 5 on #322). No words: a step's title and the lines' words
 * are made where they are drawn (#183).
 *
 * The engine's `unlocks` answers "what would each other answer open", in
 * dataset order, one row per answer: arranged answers among them, and each
 * rung of a ladder as a row of its own, so the rows are not the steps. What
 * the screen does with the rows is decided here, inside the verdict, so a
 * test reads it through the verdict's entry — and derived from the dataset's
 * own shape, never from a list of fields.
 */

/** One step as the screen offers it: the row, and the rungs above it folded into it. */
export interface Step<T extends DataTypes> {
  unlock: T["Unlock"];
  /** Rows on the same ladder above this rung that opened nothing more. */
  folded: T["Unlock"][];
}

/**
 * Whether a field's options are rungs — an enum every rule reads as "this
 * rung or above".
 *
 * The dataset carries no flag for it; it carries the rules, and the rules
 * say it. Every `in` on the field names a tail of the option list (A1 and
 * up, B2 and up), every `eq` names the top, and every points table climbs
 * the list in order (A2 +1, B1 +2, B2 +3). Recognition fails the test — its
 * rules name the head of the list. The unknown answer is not a rung.
 *
 * A points item is read row by row, whichever form it was written in: the
 * one-field form keys its rows on the item's `field`; the `rows` form names
 * the field on each row, for an item the law spreads over two questions — the
 * Opportunity Card's experience item, two points for two years in the last
 * five and three for five in the last seven. Only the
 * rows on THIS field say whether the table climbs it.
 */
function readsAsLadder<T extends DataTypes>({ dataset, reads }: DatasetAndReads<T>, field: string): boolean {
  const fieldDefinition = findField(dataset, field);
  const rungs = fieldDefinition?.type === "enum"
    ? reads.listFieldOptions(dataset, field).filter((o) => !o.is_unknown).map((o) => o.value) : [];
  const findRungIndexOfValue = (value: string) => rungs.indexOf(value);
  const isTail = (values: string[]) => {
    const from = Math.min(...values.map(findRungIndexOfValue));
    return from >= 0 && values.length === rungs.length - from && new Set(values).size === values.length;
  };
  let isLadderSoFar = rungs.length > 1;
  let wasRead = false;
  for (const country of dataset.countries)
    for (const route of country.routes)
      reads.forEachCriterion(route.criteria, (criterion) => {
        if (criterion.op === "points") {
          const rows = criterion.table.items.flatMap(reads.listItemRows).filter((r) => r.field === field);
          if (!rows.length) return;
          wasRead = true;
          const paid = new Map(rows.map((r) => [r.value, r.points]));
          const scored = rungs.filter((v) => paid.has(v)).map((v) => paid.get(v)!);
          if (rows.some((r) => findRungIndexOfValue(r.value) < 0)) isLadderSoFar = false;
          for (let i = 1; i < scored.length; i++) if (scored[i]! <= scored[i - 1]!) isLadderSoFar = false;
          return;
        }
        if (!("field" in criterion) || criterion.field !== field) return;
        wasRead = true;
        if (criterion.op === "in") { if (!isTail(criterion.values)) isLadderSoFar = false; }
        else if (criterion.op === "eq") { if (findRungIndexOfValue(criterion.value) !== rungs.length - 1) isLadderSoFar = false; }
        else isLadderSoFar = false;
      });
  return isLadderSoFar && wasRead;
}

/** `readsAsLadder`, reckoned once per dataset and field: every criterion of
 * every route is walked for it. */
function isLadder<T extends DataTypes>(datasetAndReads: DatasetAndReads<T>, field: string): boolean {
  const { dataset } = datasetAndReads;
  let cached = ladderCache.get(dataset);
  if (!cached) ladderCache.set(dataset, (cached = new Map()));
  const known = cached.get(field);
  if (known !== undefined) return known;
  const isLadderOnField = readsAsLadder(datasetAndReads, field);
  cached.set(field, isLadderOnField);
  return isLadderOnField;
}
const ladderCache = new WeakMap<object, Map<string, boolean>>();

/** Whether a row's answer, on a question the reader can improve, is one the
 * dataset marks as reachable by acting (`is_attainable`); an answer of any
 * other question is not judged here. */
function isAttainableWhereImprovable<T extends DataTypes>(dataset: T["Dataset"], unlock: T["Unlock"]): boolean {
  const kind = findField(dataset, unlock.field)?.kind;
  return kind !== "improvable" || unlock.option.is_attainable === true;
}

/**
 * The steps, ordered by what the reader can do, each ladder one step.
 *
 * Only what the reader can do is a step: a row whose answer the dataset marks
 * arranged — a transfer, a hosting agreement, which the employer or the host
 * decides — is left out, and said apart: counted by
 * `countRoutesOpenedByArrangedAnswers`, and worded where the arranged
 * line is drawn (#175). On a question the reader can improve, only an answer
 * the dataset marks as reachable by acting is a step: a recognition refused
 * or not yet assessed is an outcome, not something to go and do, and is left
 * out entirely (ruling 28 on #310).
 *
 * Order: a step within the reader's own situation — recognition, language,
 * experience, funds: the fields the dataset marks `improvable` — before a
 * step that is a different situation than the one they declared — a path
 * answer such as a job offer. Within a group, a step that meets a route beats
 * one that only brings routes within reach, then the one that opens more,
 * then the engine's order — the rank the hero's "Nearest" uses, so
 * the nearest step is the first card.
 *
 * A ladder: of the rows on one ladder field, the lowest rung that changes a
 * verdict is the step, and every rung above it that opens nothing more is
 * folded into it, read from the field being a ladder rather than from its
 * type. A higher rung that opens a route the lower one does not keeps its
 * own row.
 */
export function arrangeSteps<T extends DataTypes>(datasetAndReads: DatasetAndReads<T>, rows: T["Unlock"][]): Step<T>[] {
  const { dataset } = datasetAndReads;
  const stepRows = rows.filter((u) => !u.option.is_arranged && isAttainableWhereImprovable<T>(dataset, u));
  return orderSteps(dataset, foldLadderRungs(datasetAndReads, stepRows));
}

/** The step rows as steps, in the engine's order: each ladder's lowest rung a
 * step, with the rungs above it that open nothing more folded into it. */
function foldLadderRungs<T extends DataTypes>(datasetAndReads: DatasetAndReads<T>, stepRows: T["Unlock"][]): Step<T>[] {
  const { dataset, reads } = datasetAndReads;
  const findRungIndexOfUnlock = (unlock: T["Unlock"]) =>
    reads.listFieldOptions(dataset, unlock.field).findIndex((o) => o.value === unlock.option.value);
  // A higher rung on the same ladder that opens nothing the lower one does not.
  const foldsInto = (above: T["Unlock"], below: T["Unlock"]): boolean =>
    above !== below && above.field === below.field && !above.qualifier && findRungIndexOfUnlock(above) > findRungIndexOfUnlock(below)
    && listRouteIds(above.routes).every((id) => listRouteIds(below.routes).includes(id));
  const steps: Step<T>[] = [];
  const folded = new Set<T["Unlock"]>();
  for (const unlock of stepRows) {
    if (folded.has(unlock)) continue;
    const step: Step<T> = { unlock, folded: [] };
    if (!unlock.qualifier && isLadder(datasetAndReads, unlock.field)) {
      step.folded = stepRows.filter((above) => foldsInto(above, unlock));
      step.folded.forEach((above) => folded.add(above));
    }
    steps.push(step);
  }
  return steps;
}

/** The steps in the screen's order: a step in the reader's own situation
 * before a path answer, then one that meets a route, then the one that opens
 * more; `toSorted` is stable, so a tie keeps the engine's order. */
function orderSteps<T extends DataTypes>(dataset: T["Dataset"], steps: Step<T>[]): Step<T>[] {
  const isPathAnswer = (step: Step<T>) => findField(dataset, step.unlock.field)?.kind === "path";
  const meetsARoute = (step: Step<T>) => step.unlock.routes.some((r) => r.status === "met");
  return steps.toSorted((a, b) =>
    Number(isPathAnswer(a)) - Number(isPathAnswer(b))
    || Number(meetsARoute(b)) - Number(meetsARoute(a))
    || b.unlock.routes.length - a.unlock.routes.length);
}

/** The step the hero names: the first one, in the order above. */
export const findNearestStep = <T extends DataTypes>(steps: Step<T>[]): Step<T> | undefined => steps[0];

/** The answered dataset with a step taken: its answers as the step's row would make them. */
const composeWithStepTaken = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>, step: Step<T>): AnsweredDataset<T> =>
  ({ ...answeredDataset, answers: answeredDataset.reads.composeAnswersWithUnlock(step.unlock, answeredDataset.answers) });

/** Whether a step's title is a distance on a money field from a band with a
 * floor, "€304.20/year more": the reader sits anywhere in their band, so the
 * distance is a bound. From a band open at the bottom the title is the line
 * itself, "at least €45,630/year", and no distance. */
export function titlesABoundedGap<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, step: Step<T>): boolean {
  const { field } = step.unlock;
  if (findField(answeredDataset.dataset, field)?.type !== "money_band") return false;
  const fromFloor = findBand(answeredDataset, field)?.min !== undefined;
  return fromFloor && findBand(composeWithStepTaken(answeredDataset, step), field)?.min !== undefined;
}

/** A route a step opens, as it would stand with the step taken: met, or short
 * only on the figures it would still miss by, measured on the answers with the
 * step taken (ruling 9 on #187); a route it neither meets nor leaves short on
 * a figure is refused. */
export function reckonRouteWithStepTaken<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, step: Step<T>, resultWithStepTaken: T["RouteResult"],
): RouteWithStepTaken {
  if (resultWithStepTaken.status === "met") return { kind: "met" };
  const figureGaps = decideFigureGaps(composeWithStepTaken(answeredDataset, step), resultWithStepTaken);
  if (!figureGaps.length)
    throw new Error(`a step lists ${resultWithStepTaken.route.id}, which it neither meets nor leaves short on a figure`);
  return { kind: "short", figureGaps };
}

/** The rows of the answers the dataset marks arranged, in the engine's order. */
export const keepArrangedRows = <T extends DataTypes>(rows: T["Unlock"][]): T["Unlock"][] => rows.filter((u) => u.option.is_arranged);

/** An arranged answer, the field it answers, and how many routes it opens in
 * one country. */
export interface ArrangedAnswerCount {
  field: string;
  answer: FieldOptionShape;
  routes: number;
}

/**
 * Each arranged answer that opens a route in one country, with how many it
 * opens there; none where none does. The engine keeps an explorer's rows
 * apart per country; one answer's rows are counted together.
 */
export function countRoutesOpenedByArrangedAnswers<T extends DataTypes>(arranged: T["Unlock"][], code: string): ArrangedAnswerCount[] {
  const opened = new Map<string, ArrangedAnswerCount>();
  for (const unlock of arranged) {
    const routes = unlock.routes.filter((r) => r.country === code).length;
    if (!routes) continue;
    const counted = opened.get(unlock.option.value) ?? { field: unlock.field, answer: unlock.option, routes: 0 };
    opened.set(unlock.option.value, { ...counted, routes: counted.routes + routes });
  }
  return [...opened.values()];
}

/** Whether the reader is exploring: their situation answer is the one the
 * dataset marks as the fallback — no offer, transfer or hosting agreement. */
export function isExploring<T extends DataTypes>({ dataset, answers, reads }: AnsweredDataset<T>): boolean {
  const { situation } = reads.fieldIds;
  const fallback = reads.listFieldOptions(dataset, situation).find((o) => o.is_fallback)?.value;
  return fallback !== undefined && answers[situation] === fallback;
}

/** What a job offer would free, per country, from the engine — for an
 * explorer only: an offer-holder is never told to get what they have. */
export const listRoutesAJobOfferFrees = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>): T["RoutesFreedByAJobOffer"][] =>
  (isExploring(answeredDataset)
    ? answeredDataset.reads.listRoutesFreedByAJobOffer(answeredDataset.dataset, answeredDataset.answers) : []);

/** A step's key among the screen's steps: the answer its row is for, and
 * the answer it is qualified by, where it is. */
export function composeStepKey<T extends DataTypes>(step: Step<T>): string {
  const { unlock } = step;
  const own = `${unlock.field}=${unlock.option.value}`;
  return unlock.qualifier ? `${own}+${unlock.qualifier.field}=${unlock.qualifier.option.value}` : own;
}

/** The screen's steps by the key each step's places name it by; two steps
 * under one key are refused, since a place could name only one of them. */
export const indexStepsByKey = <T extends DataTypes>(steps: Step<T>[]): Record<string, Step<T>> =>
  indexByUniqueKey(steps.map((step) => [composeStepKey(step), step]), (key) => `two steps are keyed ${key}`);
