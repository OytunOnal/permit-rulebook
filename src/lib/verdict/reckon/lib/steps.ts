// @level application
import {
  SITUATION_FIELD, fieldOptions, forEachCriterion, itemRows, routesAJobOfferFrees, unlockProfile,
  type Dataset, type FieldOption, type Profile, type RouteResult, type RoutesFreedByAJobOffer, type Unlock,
} from "permit-rulebook-data";
import { fieldOf } from "../../lib/field-of.js";
import { figureGapsOf } from "./figure-gaps.js";
import { bandOf } from "./money-shortfall.js";
import type { AnsweredDataset, RouteWithStepTaken } from "./verdict-layout.js";

/**
 * The unlock steps as the results screen offers them: which rows are steps,
 * which come first, which are one step, and whether the reader is exploring
 * (s23, F1, F4) — and what the two lines beside them stand on: what each
 * arranged answer opens, and the answer that is a job offer (#175); whether a
 * step's title is a bounded gap, and how each route it opens would stand with
 * it taken (ruling 5 on #322). No words: a step's title and the lines' words
 * are made where they are drawn (#183).
 *
 * The engine's `unlocks` answers "what would each other answer open", in
 * dataset order, one row per answer. Read straight onto the screen that put
 * a transfer and a hosting agreement above the one step an offer-holder
 * could actually take, named a transfer as the nearest step to a reader with
 * no employer, and offered three German levels as three steps to the same
 * card (v1.1 gate critique, F1, F4). What the screen does with the rows is
 * decided here, inside the verdict, so a test reads it through the verdict's
 * entry — and derived from the dataset's own shape, never from a list of
 * fields.
 */

/** One step as the screen offers it: the row, and the rungs above it folded into it. */
export interface Step {
  unlock: Unlock;
  /** Rows on the same ladder above this rung that opened nothing more. */
  folded: Unlock[];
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
 * five and three for five in the last seven (schema 0.8.1, s25). Only the
 * rows on THIS field say whether the table climbs it.
 */
function readsAsLadder(ds: Dataset, field: string): boolean {
  const def = fieldOf(ds, field);
  const rungs = def?.type === "enum" ? fieldOptions(ds, field).filter((o) => !o.is_unknown).map((o) => o.value) : [];
  const at = (value: string) => rungs.indexOf(value);
  const isTail = (values: string[]) => {
    const from = Math.min(...values.map(at));
    return from >= 0 && values.length === rungs.length - from && new Set(values).size === values.length;
  };
  let ladder = rungs.length > 1;
  let read = false;
  for (const country of ds.countries)
    for (const route of country.routes)
      forEachCriterion(route.criteria, (criterion) => {
        if (criterion.op === "points") {
          const rows = criterion.table.items.flatMap(itemRows).filter((r) => r.field === field);
          if (!rows.length) return;
          read = true;
          const paid = new Map(rows.map((r) => [r.value, r.points]));
          const scored = rungs.filter((v) => paid.has(v)).map((v) => paid.get(v)!);
          if (rows.some((r) => at(r.value) < 0)) ladder = false;
          for (let i = 1; i < scored.length; i++) if (scored[i]! <= scored[i - 1]!) ladder = false;
          return;
        }
        if (!("field" in criterion) || criterion.field !== field) return;
        read = true;
        if (criterion.op === "in") { if (!isTail(criterion.values)) ladder = false; }
        else if (criterion.op === "eq") { if (at(criterion.value) !== rungs.length - 1) ladder = false; }
        else ladder = false;
      });
  return ladder && read;
}

/** `readsAsLadder`, reckoned once per dataset and field: every criterion of
 * every route is walked for it. */
function isLadder(ds: Dataset, field: string): boolean {
  let cached = ladderCache.get(ds);
  if (!cached) ladderCache.set(ds, (cached = new Map()));
  const known = cached.get(field);
  if (known !== undefined) return known;
  const ladder = readsAsLadder(ds, field);
  cached.set(field, ladder);
  return ladder;
}
const ladderCache = new WeakMap<Dataset, Map<string, boolean>>();

/** Whether a row's answer, on a question the reader can improve, is one the
 * dataset marks as reachable by acting (`is_attainable`); an answer of any
 * other question is not judged here. */
function isAttainableWhereImprovable(ds: Dataset, unlock: Unlock): boolean {
  const kind = fieldOf(ds, unlock.field)?.kind;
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
 * then the engine's order — the rank the hero's "Nearest" has always used, so
 * the nearest step is the first card.
 *
 * A ladder: of the rows on one ladder field, the lowest rung that changes a
 * verdict is the step, and every rung above it that
 * opened nothing more is folded into it — the way a money ladder's rungs
 * became one step in v1 (isolated v1-gate critique, B3), derived here from
 * the field being a ladder rather than from its type. A higher rung that
 * opens a route the lower one does not keeps its own row.
 */
export function arrangeSteps(ds: Dataset, rows: Unlock[]): Step[] {
  const stepRows = rows.filter((u) => !u.option.is_arranged && isAttainableWhereImprovable(ds, u));
  return orderSteps(ds, foldLadderRungs(ds, stepRows));
}

/** The step rows as steps, in the engine's order: each ladder's lowest rung a
 * step, with the rungs above it that open nothing more folded into it. */
function foldLadderRungs(ds: Dataset, stepRows: Unlock[]): Step[] {
  const rungOf = (unlock: Unlock) => fieldOptions(ds, unlock.field).findIndex((o) => o.value === unlock.option.value);
  const ids = (unlock: Unlock) => new Set(unlock.routes.map((r) => r.route.id));
  // A higher rung on the same ladder that opens nothing the lower one does not.
  const foldsInto = (above: Unlock, below: Unlock): boolean =>
    above !== below && above.field === below.field && !above.qualifier && rungOf(above) > rungOf(below)
    && [...ids(above)].every((id) => ids(below).has(id));
  const steps: Step[] = [];
  const folded = new Set<Unlock>();
  for (const unlock of stepRows) {
    if (folded.has(unlock)) continue;
    const step: Step = { unlock, folded: [] };
    if (!unlock.qualifier && isLadder(ds, unlock.field)) {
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
function orderSteps(ds: Dataset, steps: Step[]): Step[] {
  const isPathAnswer = (step: Step) => fieldOf(ds, step.unlock.field)?.kind === "path";
  const meetsARoute = (step: Step) => step.unlock.routes.some((r) => r.status === "met");
  return steps.toSorted((a, b) =>
    Number(isPathAnswer(a)) - Number(isPathAnswer(b))
    || Number(meetsARoute(b)) - Number(meetsARoute(a))
    || b.unlock.routes.length - a.unlock.routes.length);
}

/** The step the hero names: the first one, in the order above. */
export const nearestStep = (steps: Step[]): Step | undefined => steps[0];

/** Whether a step's title is a distance on a money field from a band with a
 * floor, "€304.20/year more": the reader sits anywhere in their band, so the
 * distance is a bound. From a band open at the bottom the title is the line
 * itself, "at least €45,630/year", and no distance. */
export function titlesABoundedGap(answeredDataset: AnsweredDataset, step: Step): boolean {
  const { ds, answers } = answeredDataset;
  const { field } = step.unlock;
  if (fieldOf(ds, field)?.type !== "money_band") return false;
  const fromFloor = bandOf(ds, field, answers)?.min !== undefined;
  return fromFloor && bandOf(ds, field, unlockProfile(step.unlock, answers))?.min !== undefined;
}

/** A route a step opens, as it would stand with the step taken: met, or short
 * only on the figures it would still miss by, measured on the answers with the
 * step taken (ruling 9 on #187); a route it neither meets nor leaves short on
 * a figure is refused. */
export function reckonRouteWithStepTaken(
  answeredDataset: AnsweredDataset, step: Step, resultWithStepTaken: RouteResult,
): RouteWithStepTaken {
  if (resultWithStepTaken.status === "met") return { kind: "met" };
  const { ds, answers } = answeredDataset;
  const figureGaps = figureGapsOf(ds, resultWithStepTaken, unlockProfile(step.unlock, answers));
  if (!figureGaps.length)
    throw new Error(`a step lists ${resultWithStepTaken.route.id}, which it neither meets nor leaves short on a figure`);
  return { kind: "short", figureGaps };
}

/** The rows of the answers the dataset marks arranged, in the engine's order. */
export const arrangedRowsOf = (rows: Unlock[]): Unlock[] => rows.filter((u) => u.option.is_arranged);

/** An arranged answer, the field it answers, and how many routes it opens in
 * one country. */
export interface ArrangedAnswerCount {
  field: string;
  answer: FieldOption;
  routes: number;
}

/**
 * Each arranged answer that opens a route in one country, with how many it
 * opens there; none where none does. The engine keeps an explorer's rows
 * apart per country; one answer's rows are counted together.
 */
export function countRoutesOpenedByArrangedAnswers(arranged: Unlock[], code: string): ArrangedAnswerCount[] {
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
export function isExploring(ds: Dataset, answers: Profile): boolean {
  const fallback = fieldOptions(ds, SITUATION_FIELD).find((o) => o.is_fallback)?.value;
  return fallback !== undefined && answers[SITUATION_FIELD] === fallback;
}

/** What a job offer would free, per country, from the engine — for an
 * explorer only: an offer-holder is never told to get what they have. */
export const routesAJobOfferFreesFor = (ds: Dataset, answers: Profile): RoutesFreedByAJobOffer[] =>
  isExploring(ds, answers) ? routesAJobOfferFrees(ds, answers) : [];

/** A step's key among the screen's steps: the answer its row is for, and
 * the answer it is qualified by, where it is. */
export function stepKeyOf(step: Step): string {
  const { unlock } = step;
  const own = `${unlock.field}=${unlock.option.value}`;
  return unlock.qualifier ? `${own}+${unlock.qualifier.field}=${unlock.qualifier.option.value}` : own;
}

/** The screen's steps by the key each step's places name it by; two steps
 * under one key are refused, since a place could name only one of them. */
export function indexStepsByKey(steps: Step[]): Record<string, Step> {
  const byKey: Record<string, Step> = {};
  for (const step of steps) {
    const key = stepKeyOf(step);
    if (Object.hasOwn(byKey, key)) throw new Error(`two steps are keyed ${key}`);
    byKey[key] = step;
  }
  return byKey;
}
