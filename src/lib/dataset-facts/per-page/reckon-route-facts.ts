// @level application
/**
 * Which quotes a route page prints, rule by rule, and the facts reckoned on
 * them: the page's stamp, and the sources the watch's last run could not read
 * of the ones it prints. The route page draws its cards from this one answer,
 * so a page and its stamp cannot disagree (#323).
 */
import type {
  DataTypes, ProvenanceEntry, QuotedSource, ThresholdCriterionOf,
} from "../../data-types.ts";
import { findNewestDay } from "../dataset-wide/read-range.ts";

/**
 * What a route page's facts read from the data package, handed over by the
 * module's entry: the passport question's field, the questions' order, a
 * criterion's walk, fields, values and thresholds, whether a criterion only
 * places a route and whether a route is scored, and the sources a route's
 * statements and a notice print.
 */
export interface RouteFactsReads<T extends DataTypes> {
  /** The field of the question that asks the reader's passport, as the data package names it. */
  citizenshipField: string;
  deriveQuestions: (dataset: T["Dataset"]) => { field: string }[];
  forEachCriterion: (criteria: T["Criterion"][], visit: (criterion: T["Criterion"]) => void) => void;
  isLocalization: (criterion: T["Criterion"]) => boolean;
  isScored: (route: T["Route"]) => boolean;
  listNoticeSources: (notice: T["Notice"]) => QuotedSource[];
  listProvenancedValues: (criterion: T["Criterion"]) => ProvenanceEntry[];
  listReferencedFields: (criterion: T["Criterion"]) => string[];
  listRouteStatements: (route: T["Route"]) => T["RouteStatement"][];
  listStatementSources: (statement: T["RouteStatement"]) => QuotedSource[];
  listThresholdsUnder: (criterion: T["Criterion"]) => ThresholdCriterionOf<T>[];
}

/**
 * What one rule card is, decided here once for the page and its stamp alike;
 * each kind holds only what its card needs.
 */
export type RuleCardKind<T extends DataTypes> =
  /** It turns on a number: the first threshold under it, the one the card draws. */
  | { name: "threshold"; thresholdCriterion: ThresholdCriterionOf<T> }
  /** The points table: the points the route asks for. */
  | { name: "points"; required: number }
  /** The passport the route is for, and the notice whose words and quote it borrows when it has no quote of its own. */
  | { name: "for"; borrowed?: T["Notice"] }
  /** The passports the authority does not open the route to, said in the dataset's own sentence. */
  | { name: "not-for"; text: string }
  /** Any other rule: what the route asks for, said in the engine's phrase. */
  | { name: "condition" };

/** One rule card a route page prints. */
export interface PrintedCard<T extends DataTypes> {
  /** The rule the card is about. */
  criterion: T["Criterion"];
  /** What the card is, and what it holds to draw it. */
  kind: RuleCardKind<T>;
  /** The quotes the card prints, in its order. */
  quotes: ProvenanceEntry[];
  /** The rules on the card with no quote and no figure: what the card says the checker asks instead. */
  unquoted: T["Criterion"][];
}

/** Which quotes one route page prints. */
export interface PrintedQuotes<T extends DataTypes> {
  /** Its rule cards, in the order the interview asks them. */
  cards: PrintedCard<T>[];
  /** The notices it prints. */
  notices: T["Notice"][];
}

/** What one route page prints, and the facts reckoned on it. */
export interface RouteFacts<T extends DataTypes> {
  printed: PrintedQuotes<T>;
  /** The newest read day among the quotes it prints: its stamp, wherever it is printed. */
  stamp: string;
  /** Of the sources the watch's last run could not read, the ones this page quotes. */
  unread: T["UnreadSource"][];
}

// ---------------------------------------------------------------------------
// Small helpers over the dataset
// ---------------------------------------------------------------------------

/**
 * Every provenanced value under one criterion, its paths included.
 *
 * `provenancedValuesOf` answers for a single criterion, and a disjunction's own
 * answer is only its condition source, so a card built on it alone would drop
 * the thresholds inside it (the Spanish Blue Card states both of its salaries
 * inside a disjunction).
 */
function listValuesUnder<T extends DataTypes>(reads: RouteFactsReads<T>, criterion: T["Criterion"]): ProvenanceEntry[] {
  const out: ProvenanceEntry[] = [];
  reads.forEachCriterion([criterion], (x) => out.push(...reads.listProvenancedValues(x)));
  // One quote, one line: a disjunction whose condition source is restated on a
  // path says the same sentence twice.
  const seen = new Set<string>();
  return out.filter((entry) => {
    const key = `${entry.value.source_url}#${entry.value.quote}#${entry.label ?? ""}#${entry.amount ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * What one rule's card is. A rule that turns on a number is a threshold,
 * whether it states one amount or a choice of them. The card on the passport
 * the route is for borrows the no-permit-needed notice, words and quote together,
 * only with no quote of its own; a card with its own quote says its own words
 * over it. A not-for card names the same field and makes the opposite claim,
 * so it never borrows.
 */
function decideRuleCardKind<T extends DataTypes>(
  reads: RouteFactsReads<T>, criterion: T["Criterion"], card: { ownQuotes: ProvenanceEntry[]; notice?: T["Notice"] },
): RuleCardKind<T> {
  const { ownQuotes, notice } = card;
  const [thresholdCriterion] = reads.listThresholdsUnder(criterion);
  if (thresholdCriterion) return { name: "threshold", thresholdCriterion };
  if (criterion.op === "points") return { name: "points", required: criterion.required.value };
  if (criterion.op === "not-in") return { name: "not-for", text: criterion.text };
  if ("field" in criterion && criterion.field === reads.citizenshipField)
    return { name: "for", borrowed: ownQuotes.length === 0 ? notice : undefined };
  return { name: "condition" };
}

/** A rule with no quote and no figure under it, its paths included. */
const isUnquoted = <T extends DataTypes>(reads: RouteFactsReads<T>, criterion: T["Criterion"]): boolean =>
  listValuesUnder(reads, criterion).length === 0 && reads.listThresholdsUnder(criterion).length === 0;

/**
 * The unquoted rules inside a quoted card's disjunction, which the card lists
 * as it lists an unquoted card's own: a quote on one path (the shortage Blue
 * Card's IT path) does not quote the rules of another (its degree path, where
 * the shortage list's door belongs). A disjunction that carries its own quote
 * speaks for its paths, so nothing under it is unquoted.
 */
function findUnquotedInPaths<T extends DataTypes>(reads: RouteFactsReads<T>, criterion: T["Criterion"]): T["Criterion"][] {
  if (criterion.op !== "any" || criterion.source) return [];
  return criterion.paths.flatMap((p) => p.criteria.flatMap((pc) => (isUnquoted(reads, pc) ? [pc] : findUnquotedInPaths(reads, pc))));
}

/**
 * The rules, in the order the interview asks them.
 *
 * Two kinds of criterion never become a card. A criterion that only asks WHERE
 * a route applies is answered by the address of the page the reader is on, and
 * printing "Germany as your destination" as a rule on a German page tells a
 * stranger nothing. Anything else is a card.
 */
function listRuleCriteria<T extends DataTypes>(reads: RouteFactsReads<T>, dataset: T["Dataset"], route: T["Route"]): T["Criterion"][] {
  const order = reads.deriveQuestions(dataset).map((q) => q.field);
  const rank = (criterion: T["Criterion"]): number => {
    const positions = reads.listReferencedFields(criterion).map((f) => order.indexOf(f)).filter((i) => i >= 0);
    return positions.length ? Math.min(...positions) : order.length;
  };
  return route.criteria
    .filter((c) => !reads.isLocalization(c))
    .map((criterion, index) => ({ criterion, index, rank: rank(criterion) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((ranked) => ranked.criterion);
}

/**
 * One rule's card: its kind, its quotes, and the rules on it that print none.
 * A card with no evidence and no scale is one sentence restating its own
 * heading; it says instead what the interview will ask. A quoted card says it
 * for the unquoted rules inside its paths.
 */
function composePrintedCard<T extends DataTypes>(reads: RouteFactsReads<T>, criterion: T["Criterion"], notice?: T["Notice"]): PrintedCard<T> {
  const ownQuotes = listValuesUnder(reads, criterion);
  const kind = decideRuleCardKind(reads, criterion, { ownQuotes, notice });
  const borrowed = kind.name === "for" ? kind.borrowed : undefined;
  const quotes = borrowed ? [...ownQuotes, { value: borrowed.source }] : ownQuotes;
  const isBare = quotes.length === 0 && kind.name !== "threshold";
  return { criterion, kind, quotes, unquoted: isBare ? [criterion] : findUnquotedInPaths(reads, criterion) };
}

/**
 * The notices this route's page carries — the ones the dataset says are about
 * this permit.
 *
 * A route page has no reader, so nothing on it can match a notice's `when`;
 * the page carries a notice by its route list, so it is never quieter than a
 * results card about the same route.
 */
function listNoticesOn<T extends DataTypes>(dataset: T["Dataset"], route: T["Route"]): T["Notice"][] {
  return (dataset.notices ?? []).filter((n) => (n.routes ?? []).includes(route.id));
}

/**
 * The notices a route page prints: the ones about it, on a page that scores.
 * A page that does not score carries no results furniture, these blocks
 * included.
 */
function listPrintedNotices<T extends DataTypes>(reads: RouteFactsReads<T>, dataset: T["Dataset"], route: T["Route"]): T["Notice"][] {
  return reads.isScored(route) ? listNoticesOn<T>(dataset, route) : [];
}

/**
 * The one notice that says who a route page is NOT for: an EU, EEA or Swiss
 * passport needs no permit here. It is on the page before the first rule so an
 * Irish reader landing on a German page is told, rather than walked through
 * seven rules and handed a refusal (`tests/route-page-edge-readers.test.ts`).
 */
function findNoPermitNeededNotice<T extends DataTypes>(dataset: T["Dataset"]): T["Notice"] | undefined {
  return (dataset.notices ?? []).find((n) => n.kind === "no-permit-needed");
}

/** Which quotes `route`'s page prints, rule by rule. */
function gatherPrintedQuotes<T extends DataTypes>(reads: RouteFactsReads<T>, dataset: T["Dataset"], route: T["Route"]): PrintedQuotes<T> {
  const noPermitNeededNotice = findNoPermitNeededNotice<T>(dataset);
  return {
    cards: listRuleCriteria(reads, dataset, route).map((c) => composePrintedCard(reads, c, noPermitNeededNotice)),
    notices: listPrintedNotices(reads, dataset, route),
  };
}

/**
 * Every quote a route page prints: its rule cards', its statements' and its
 * notices'. A notice carries more sentences than a route page prints; only
 * the ones printed here count.
 */
function listPrintedSources<T extends DataTypes>(reads: RouteFactsReads<T>, route: T["Route"], printed: PrintedQuotes<T>): QuotedSource[] {
  const out = printed.cards.flatMap((card) => card.quotes).map((e) => e.value);
  for (const statement of reads.listRouteStatements(route)) out.push(...reads.listStatementSources(statement));
  for (const notice of printed.notices) out.push(...reads.listNoticeSources(notice));
  return out;
}

/**
 * What `route`'s page prints, and the facts reckoned on it.
 *
 * The stamp is the newest read date among the quotes the page prints, so a
 * reader finds that day below it. Four surfaces print it (the page, the
 * country index, the data door and the sitemap), so it is reckoned once.
 *
 * Of `unread`, the run's list, only the sources this page quotes are its own,
 * so a route page qualifies the daily-check claim only when one of ITS sources
 * went unread; a page citing nothing from an unread source says nothing of it.
 */
export function reckonRouteFacts<T extends DataTypes>(
  reads: RouteFactsReads<T>, dataset: T["Dataset"], page: { route: T["Route"]; unread: T["UnreadSource"][] },
): RouteFacts<T> {
  const { route, unread } = page;
  const printed = gatherPrintedQuotes(reads, dataset, route);
  const sources = listPrintedSources(reads, route, printed);
  const printedUrls = new Set(sources.map((v) => v.source_url));
  return {
    printed,
    stamp: findNewestDay(sources.map((v) => v.retrieved_at)),
    unread: unread.filter((u) => printedUrls.has(u.url)),
  };
}
