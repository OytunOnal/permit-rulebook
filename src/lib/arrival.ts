// @level application
import { findCountryByAnswer } from "./countries.js";
import type { Answers, DataTypes, FieldIds } from "./data-types.js";

/**
 * What an arrival reads from the data package, handed over by the caller
 * (`data-package.ts`), so this file imports nothing outside the project: the
 * first two questions' ids, whether a route is scored, and the questions the
 * interview would still ask on a set of answers.
 */
export interface ArrivalReads<T extends DataTypes> {
  fieldIds: FieldIds;
  isScored: (route: T["Route"]) => boolean;
  listRemainingQuestions: (dataset: T["Dataset"], answers: Answers) => { field: string }[];
}

/**
 * Arriving at the interview from a route page.
 *
 * A route page's one call to action is `/?route=<route id>`, and it does two
 * things and no more: the destination goes on the record, so the interview
 * starts where the reader already is, and that route sorts first in whatever
 * group it lands in when the results come.
 *
 * The whole arrival is decided by `decideArrival`, one call a test drives with the
 * address as a string; the line's words and markup are `arrival-line.ts`'.
 */
interface RouteArrival<T extends DataTypes> {
  route: T["Route"];
  country: T["Country"];
}

/**
 * Which route a link claims to come from, if the dataset has one by that name
 * AND the product scores it. An id nothing answers to is ignored rather than
 * reported: a stranger pasting a stale URL gets the ordinary interview, not an
 * error about a route id.
 *
 * A route the product does not score is ignored the same way, and for a
 * sharper reason. No page emits a link to one — those pages carry the
 * country's own link instead — but a hand-typed or stale `?route=` would put
 * the route's name in the interview's opening sentence and sort it first in
 * results it can never appear in: the screen would promise a verdict on the one
 * route the whole page said it would never reach.
 */
function readRouteArrival<T extends DataTypes>(reads: ArrivalReads<T>, dataset: T["Dataset"], search: string): RouteArrival<T> | null {
  const id = new URLSearchParams(search).get("route");
  const found = id ? findRouteById<T>(dataset, id) : null;
  return found && reads.isScored(found.route) ? found : null;
}

/** The route the dataset has by this id, with the country it stands in, scored or not; null when none has it. */
function findRouteById<T extends DataTypes>(dataset: T["Dataset"], id: string): RouteArrival<T> | null {
  for (const country of dataset.countries)
    for (const route of country.routes)
      if (route.id === id) return { route, country };
  return null;
}

/**
 * The destination an arrival puts on the record: the country's code as the
 * destination question's answer, the same for a route arrival and a country
 * arrival, since the country the reader pressed is the country they are asking
 * about.
 *
 * An arrival that names a country IS a declaration: the reader is standing on
 * that country's page and pressed its own button. A stale answer is not
 * louder than the question the reader is asking now; it is moved, and the
 * screen says so.
 */
function readDestinationAnswer(country: { code: string }): string {
  return country.code.toLowerCase();
}

/**
 * The route the reader came from, first. `sort` is stable, so everything else
 * keeps the order the engine gave it.
 */
export function sortArrivalRouteFirst<T extends { route: { id: string } }>(rows: T[], routeId: string | null): T[] {
  if (!routeId) return rows;
  return [...rows].sort((a, b) =>
    Number(b.route.id === routeId) - Number(a.route.id === routeId));
}

/**
 * Arriving from a country page's "Check yours — Germany".
 *
 * The country index's one call to action is `/?country=<code>`, and it does the
 * lesser half of what a route link does: the destination goes on the record, so
 * the interview starts where the reader already is, and nothing sorts first
 * because no route was named.
 *
 * A code the dataset does not have is ignored, for the reason a stale route id
 * is: a stranger with an old link gets the ordinary interview, not an error.
 */
function readCountryArrival<T extends DataTypes>(reads: ArrivalReads<T>, dataset: T["Dataset"], search: string): T["Country"] | null {
  const params = new URLSearchParams(search);
  const code = params.get("country");
  if (code)
    return findCountryByAnswer(dataset, code.toLowerCase()) ?? null;
  // A route this product does not score still stands in a country, and the
  // reader pressed the button on its page. `readRouteArrival` refuses it — rightly,
  // because there is no verdict for it to sort first — and without this branch
  // the refusal would throw the country away with it, sending a reader who came
  // from a French permit's page to an interview about nowhere.
  const id = params.get("route");
  const found = id ? findRouteById<T>(dataset, id) : null;
  return found && !reads.isScored(found.route) ? found.country : null;
}

/**
 * The record, replayed against the rules as they stand.
 *
 * Every answer is kept only while the interview would still ask its question:
 * a fact the flow has retired — the Dutch designated-institution question
 * after the salary answer settles it, every German-only question once the
 * reader is asking about France — leaves the ledger rather than sitting in it
 * unexplained. One implementation, because the interview replays on an edit
 * and on an arrival, and two copies of this rule would disagree about what a
 * reader still has on the record.
 *
 * `setAside` is every answer the replay dropped, in asked order: after an
 * edit the panel names them once, so nothing the reader said leaves in
 * silence (#137).
 */
export function replayRecord<T extends DataTypes>(
  reads: ArrivalReads<T>, dataset: T["Dataset"], record: RecordOnArrival,
): { answers: Answers; order: string[]; setAside: string[] } {
  const { answers, order } = record;
  const kept: Answers = {};
  const keptOrder: string[] = [];
  const setAside: string[] = [];
  for (const field of order) {
    if (answers[field] === undefined) continue;
    if (!reads.listRemainingQuestions(dataset, kept).some((q) => q.field === field)) {
      setAside.push(field);
      continue;
    }
    kept[field] = answers[field];
    keptOrder.push(field);
  }
  return { answers: kept, order: keptOrder, setAside };
}

/** The record an arrival finds: the answers, and the fields in the order they were asked. */
export interface RecordOnArrival {
  answers: Answers;
  order: readonly string[];
}

/**
 * What an arrival does to the record, and what the screen can honestly say
 * about it.
 *
 * `kept` and `asks` are the two facts the reader needs: which of their answers
 * survived the move, and how many questions this country still has for them.
 * Both are read off the record as it stands AFTER the move: the dropped
 * answers say nothing about what the new country will ask.
 */
function planArrival<T extends DataTypes>(
  reads: ArrivalReads<T>, dataset: T["Dataset"], move: { record: RecordOnArrival; destination: string },
): { answers: Answers; order: string[]; kept: string[]; asks: number; changed: boolean } {
  const { record: { answers, order }, destination } = move;
  const destinationField = reads.fieldIds.destination;
  const changed = answers[destinationField] !== destination;
  // An arrival that changes nothing changes nothing: a reader already here
  // keeps the record exactly as they left it, replay included: tidying a
  // record nobody asked to tidy would be a silent edit.
  if (!changed)
    return {
      answers, order: [...order], changed,
      kept: order.filter((f) => f !== destinationField && answers[f] !== undefined),
      asks: reads.listRemainingQuestions(dataset, answers).length,
    };
  // The money ladder is one pooled list for all four countries, so every
  // amount means what it meant: only the destination changes here, and the
  // replay below decides what the new country still asks about.
  const moved: Answers = { ...answers, [destinationField]: destination };
  const inOrder = order.includes(destinationField) ? [...order] : [destinationField, ...order];
  const replayed = replayRecord(reads, dataset, { answers: moved, order: inOrder });
  return {
    ...replayed,
    // The destination is the thing that just changed; the sentence names it in
    // its own clause rather than listing it as an answer that survived.
    kept: replayed.order.filter((f) => f !== destinationField),
    asks: reads.listRemainingQuestions(dataset, replayed.answers).length,
    changed,
  };
}

/**
 * What an arrival did, as facts the line may state: the route the reader came
 * from, as far as the line reads it, its id and its name (null when they came
 * from a country's own page), the country's code, whether the record named
 * another country a moment ago, which answers survived the move, and how many
 * questions this country still asks.
 */
export interface ArrivalFacts {
  route: { id: string; name: string } | null;
  country: string;
  movedFromAnotherCountry: boolean;
  kept: string[];
  asks: number;
}

/**
 * An arrival, decided once: the record after the move (unchanged when nothing
 * moved), the route that sorts first in the verdict, and the facts of the
 * arrival line, or null when nothing moved.
 */
export interface Arrival {
  record: { answers: Answers; order: string[] };
  arrivalRouteId: string | null;
  line: ArrivalFacts | null;
}

/** An address an arrival is made by (`location.search`), and the record it finds. */
export interface AddressedArrival {
  search: string;
  record: RecordOnArrival;
}

/**
 * The arrival the address makes (`location.search`): the reader is put where
 * the address says they are.
 *
 * The country it names replaces the destination on the record and everything
 * else the reader told us is kept while the new country still asks it,
 * because a reader standing on France's page pressing France's own button is
 * asking about France, whatever they asked yesterday. A route it names
 * sorts first whether or not the record moved.
 */
export function decideArrival<T extends DataTypes>(reads: ArrivalReads<T>, dataset: T["Dataset"], addressed: AddressedArrival): Arrival {
  const { search, record } = addressed;
  const cameFrom = readRouteArrival(reads, dataset, search);
  const arrivalRouteId = cameFrom ? cameFrom.route.id : null;
  const country = cameFrom ? cameFrom.country : readCountryArrival(reads, dataset, search);
  const untouched = { answers: record.answers, order: [...record.order] };
  if (!country) return { record: untouched, arrivalRouteId, line: null };
  const plan = planArrival(reads, dataset, { record, destination: readDestinationAnswer(country) });
  // Nothing moved: the reader is already here, and a line saying so is a line
  // about nothing.
  if (!plan.changed) return { record: untouched, arrivalRouteId, line: null };
  const line: ArrivalFacts = {
    route: cameFrom ? cameFrom.route : null,
    country: country.code,
    movedFromAnotherCountry: record.answers[reads.fieldIds.destination] !== undefined,
    kept: plan.kept,
    asks: plan.asks,
  };
  return { record: { answers: plan.answers, order: plan.order }, arrivalRouteId, line };
}
