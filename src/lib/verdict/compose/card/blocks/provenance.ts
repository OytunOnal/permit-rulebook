// @level presentation
import {
  forEachCriterion, periodOf, resultProvenance, thresholdsUnder, type Dataset, type Route, type RouteResult,
} from "permit-rulebook-data";
import { escapeHtml } from "../../../../escape-html.js";
import {
  APPLIES_TO_YOU, DOES_NOT_APPLY_TO_YOU, NO_THRESHOLD_ON_ROUTE, moreQuotes, perPeriod,
} from "../../../../copy/verdict.js";
import { type Glossary, glossed } from "../../../../gloss.js";
// One line for every quote the product shows (2026-09-08; #387).
import { quoteLineHtml, type QuoteLineOptions } from "../../../../quote.js";
import type { CardScreen } from "./card-screen.js";
import { routeAsStated } from "./route-statements.js";

/** Does anything on this route turn on a number — a salary rail or a points
 * score? A route where nothing does has no threshold to fall short of, and the
 * card says so rather than leaving the absence to be read as a pass. */
function decidesOnANumber(route: Route): boolean {
  let hasNumberCriterion = false;
  forEachCriterion(route.criteria, (c) => { if (c.op === "gte" || c.op === "points") hasNumberCriterion = true; });
  return hasNumberCriterion;
}

/** Whether a settled amount applies to this reader, said beside its quote;
 * nothing where its path is not decided yet. */
function appliesMarkHtml(applied: boolean | undefined): string {
  if (applied === undefined) return "";
  return applied
    ? ` · <b class="applies">${escapeHtml(APPLIES_TO_YOU)}</b>`
    : ` · <span class="applies-not">${escapeHtml(DOES_NOT_APPLY_TO_YOU)}</span>`;
}

/** One value a route rests on, as `resultProvenance` lists it. */
type ProvenanceEntry = ReturnType<typeof resultProvenance>[number];

/** What a provenance line is drawn against: the dataset, the route, and
 * whether a choice of amounts on it was settled. */
interface ProvenanceContext {
  dataset: Dataset;
  route: Route;
  isContested: boolean;
}

/** The period an amount of this route is stated per, said after its quote;
 * nothing where the quote carries no amount. */
function amountPeriodHtml(dataset: Dataset, route: Route, amount: number | undefined): string {
  if (amount === undefined) return "";
  // At any depth: NL ICT states its thresholds inside a choice of paths.
  const criterion = route.criteria.flatMap(thresholdsUnder).find((x) => x.threshold.amount === amount);
  const period = criterion ? periodOf(dataset, criterion.field) : undefined;
  return period ? ` · ${escapeHtml(perPeriod(period))}` : "";
}

/** What a card adds to one value's quote line: the period its amount is
 * stated per, the applies-to-you mark on a settled choice of amounts, the
 * does-not-apply mark and the dimming on every quote of a path not taken,
 * and the citation it is given. */
function cardLineOptionsOf(context: ProvenanceContext, entry: ProvenanceEntry, citation?: string): QuoteLineOptions {
  const { label, amount, applied } = entry;
  // Per entry, not per card: one settled disjunction on a route must not put
  // a ruled-out mark under a second one nobody has decided.
  const ruledOut = applied === false;
  const takesMark = ruledOut || (context.isContested && amount !== undefined);
  return {
    amount, label, citation,
    afterLabelHtml: amountPeriodHtml(context.dataset, context.route, amount) + (takesMark ? appliesMarkHtml(applied) : ""),
    lineClass: ruledOut ? "unapplied" : undefined,
  };
}

/**
 * A card's values in the order a reader takes them (ruling 5 on #420): the
 * deciding path's, and every value no path decides, first; then each value of
 * a path not taken. Within each part, the dataset's order. The engine marks
 * each value's path; this reads the mark and decides nothing.
 */
function inReadingOrder(entries: ProvenanceEntry[]): ProvenanceEntry[] {
  return [...entries.filter((e) => e.applied !== false), ...entries.filter((e) => e.applied === false)];
}

// A quote ending on its sentence's full stop or an ellipsis is still contained
// in a longer quote whose sentence runs on past that point, as the data's check reads it.
const SENTENCE_END = /[.…]+$/;

/** Whether `longer` quotes `shorter`'s sentence inside its own, from the same page. */
function quotesInside(longer: ProvenanceEntry, shorter: ProvenanceEntry): boolean {
  const { quote, source_url } = shorter.value;
  return longer.value.source_url === source_url && longer.value.quote.length > quote.length
    && longer.value.quote.includes(quote.replace(SENTENCE_END, ""));
}

/**
 * A card's values without one whose sentence another value from the same page
 * on the card quotes inside a longer one: the longer line carries it (ruling 4
 * on #420). The dataset gives such a pair one legal basis and one read date,
 * so dropping the shorter loses nothing the reader is shown. A line the
 * reader's own path rests on is never dropped for a line of a path not taken,
 * which is dimmed and says it does not apply to them (ruling 29 on #420).
 */
function dropContainedSentences(entries: ProvenanceEntry[]): ProvenanceEntry[] {
  return entries.filter((entry) => !entries.some((other) =>
    quotesInside(other, entry) && (other.applied !== false || entry.applied === false)));
}

/**
 * One sentence, one line.
 *
 * This IS a change to what a card shows, and nobody asked for it as a
 * feature: s5f's decision 3 forced it. Attaching a quote to every bare
 * precondition made eight cards print the same sentence twice, because two
 * claims may honestly rest on one sentence — the Dutch Blue Card's
 * `situation` criterion and the "also required" line about the contract's
 * length are both answered by "Your employment contract is valid for at
 * least 6 months." Printing it twice is not twice the provenance; it is a
 * longer list saying the same thing.
 *
 * What it does: drops a rendered provenance line that is EXACTLY identical
 * to one already printed. A quote carrying a different label, amount or
 * applies-to-you mark differs in the rendered line and still gets its own
 * row, so nothing a reader needs is deduplicated away. Lines are compared
 * before the citation is glossed, which only the first of two would be.
 */
function distinctProvenanceLines(
  entries: ProvenanceEntry[], seen: Glossary, lineHtml: (entry: ProvenanceEntry, citation?: string) => string,
): string[] {
  const printed = new Set<string>();
  const lines: string[] = [];
  for (const entry of entries) {
    const line = lineHtml(entry, entry.value.legal_basis);
    if (printed.has(line)) continue;
    printed.add(line);
    lines.push(lineHtml(entry, entry.value.legal_basis && glossed(entry.value.legal_basis, seen)));
  }
  return lines;
}

/** Which of a card's quote lines are in view: the first two, the rest one tap
 * away under More quotes, as a route's card has them; or every one, as a
 * not-yet row has them inside its own fold (rulings 6 and 13 on #420). */
export type QuotesInView = "first-two" | "every";

/** How a card's quote lines are drawn: which are in view, and the items the
 * card dropped, linked to a path its route did not take, which are not quoted. */
export interface QuotesShownAndDropped {
  quotesInView: QuotesInView;
  notTaken?: ReadonlySet<string>;
}

/** How many quote lines a route's card shows before its More quotes control. */
const FIRST_QUOTES_IN_VIEW = 2;

/** A card's quote lines as `quotesInView` says: past the first two, under one
 * control that says how many it holds; two or fewer draw no control. */
function linesInView(lines: string[], quotesInView: QuotesInView): string[] {
  if (quotesInView === "every" || lines.length <= FIRST_QUOTES_IN_VIEW) return lines;
  const behind = lines.slice(FIRST_QUOTES_IN_VIEW);
  return [
    ...lines.slice(0, FIRST_QUOTES_IN_VIEW),
    `<details class="more-quotes"><summary>${escapeHtml(moreQuotes(behind.length))}</summary>`
    + `<div class="more-quotes-body">${behind.join("")}</div></details>`,
  ];
}

/**
 * Every value this route rests on, quoted and dated. Where a route states two
 * thresholds and only one of them applied to this reader, both still render —
 * they may want to know the other exists — but each says which it is. Printing
 * both unmarked left a reader free to take the lower one for theirs when they
 * do not qualify for it (human catch 2026-09-07). An item the card dropped,
 * linked to a path its route did not take (`notTaken`), is not quoted either
 * (#315, ruling 5). Any other value of a path not taken is quoted after the
 * rest, dimmed and marked as not applying (ruling 5 on #420). Which lines are
 * in view is `shown`'s.
 */
export function provenanceHtml(screen: CardScreen, r: RouteResult, shown: QuotesShownAndDropped): string {
  const { quotesInView, notTaken = new Set() } = shown;
  const { dataset, answers, glossary: seen } = screen;
  const entries = inReadingOrder(dropContainedSentences(
    resultProvenance({ ...r, route: routeAsStated(r.route, notTaken) }, answers)));
  // A lone threshold needs no telling apart from anything, and a losing path
  // that quotes no amount leaves nothing for the reader to mistake for theirs.
  // Only where a choice of NUMBERS was actually settled ONE WAY OR THE OTHER.
  // `applied` reads three states now: an undecided disjunction leaves it
  // undefined, and treating that as "lost" told a reader who had not yet
  // reached the salary question that both of the route's thresholds were
  // against them (review 2026-09-07).
  const isContested = entries.some((e) => e.amount !== undefined && e.applied === false);
  // The same line the route pages draw a quote with: its frame, and its own
  // link to its source, with the card's additions (#387).
  const lines = linesInView(distinctProvenanceLines(entries, seen, (entry, citation) =>
    quoteLineHtml(entry.value, cardLineOptionsOf({ dataset, route: r.route, isContested }, entry, citation))), quotesInView);

  // The promise on the first screen is that every value shows its quote and
  // its read date. A route that decides nothing on a number has no AMOUNT to
  // quote, and silence about that reads as if the promise held (isolated
  // critique #5). Since s5e its conditions do carry quotes, so the line is no
  // longer a substitute for an empty list — it says the one thing the list
  // cannot: there is no threshold here to be short of.
  if (!decidesOnANumber(r.route))
    lines.push(`<div class="src nosrc">${escapeHtml(NO_THRESHOLD_ON_ROUTE)}</div>`);
  return `<div class="srcs">${lines.join("")}</div>`;
}
