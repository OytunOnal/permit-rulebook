// @level application
import type { DataTypes } from "../../../data-types.js";
import { SITUATION_COUNTRY_FIELD, findWrittenStateMark, type WrittenStateMark } from "../../../situations.js";
import {
  EVERY_COUNTRY_ANSWER, groupRoutes, listRouteIds, type Compared, type GroupedRoutes,
} from "../lib/in-view.js";
import { reckonHeadline, type HeadlineReads } from "./lib/headline.js";
import { reckonNotYetGroup } from "./lib/not-yet-group.js";
import { reckonRouteStandings } from "./lib/route-standing.js";
import {
  countRoutesOpenedByArrangedAnswers, isExploring, reckonRouteWithStepTaken, composeStepKey, titlesABoundedGap, type Step,
} from "../lib/steps.js";
import type {
  AnsweredDataset, ArrangedLine, ComparedLayout, CountryHolding, CountrySection, HeadlineLayout, JobOfferLine, RouteGroupKind,
  RouteStandings, StepPlace, Strip, Tally, VerdictGroup,
} from "../lib/verdict-layout.js";

/**
 * The results screen's layout, reckoned once (#314): which group each route
 * stands in, which sections open and in what order, what each fold holds,
 * what the strip and each summary row count, and what kind of headline it
 * has. The files that draw word it; none of them decides it.
 */

/** The country the reader named at question 3, where the destination is all
 * four, or none: the direct path never asks question 3, so a country answer
 * under a one-country destination names nothing. */
const findNamedCountry = <T extends DataTypes>({ answers, reads }: AnsweredDataset<T>): string | undefined =>
  answers[reads.fieldIds.destination] === EVERY_COUNTRY_ANSWER ? answers[SITUATION_COUNTRY_FIELD] : undefined;

/** The answered dataset with what the headline reads off the answers. */
const gatherHeadlineReads = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>): HeadlineReads<T> => {
  const { answers, reads } = answeredDataset;
  return {
    ...answeredDataset,
    destination: answers[reads.fieldIds.destination], situation: answers[reads.fieldIds.situation],
    namedCountry: findNamedCountry(answeredDataset),
  };
};

/** The written-state mark on one country of the four-country result, for the declared
 * situation, or none: reckoned once, onto its tally, which its words read. */
function findCountryMark<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, country: T["Country"]): WrittenStateMark<T> | null {
  const { dataset, answers, reads } = answeredDataset;
  const situation = answers[reads.fieldIds.situation];
  return situation === undefined ? null : findWrittenStateMark(reads, dataset, { destination: country.code.toLowerCase(), situation });
}

/** What one section holds: the whole screen on the one-country layout, one
 * country's on the other. `results` are the routes the job-search sentence
 * reads; `jobOfferLine` and `arranged` the section's job offer line and
 * arranged line. */
interface Section<T extends DataTypes> {
  grouped: GroupedRoutes<T>;
  steps: StepPlace[];
  jobOfferLine: JobOfferLine | null;
  arranged: ArrangedLine | null;
  results: T["RouteResult"][];
}

const reckonRouteGroup = <T extends DataTypes>(kind: RouteGroupKind, rows: T["RouteResult"][]): VerdictGroup | null =>
  rows.length ? { kind, routes: listRouteIds(rows) } : null;

/** The job-search sentence stands under the steps for the reader it is true
 * of: an explorer with an open job-search permit above. */
const drawsSeekHint = <T extends DataTypes>(answeredDataset: AnsweredDataset<T>, results: T["RouteResult"][]): boolean =>
  isExploring(answeredDataset) && results.some((r) => r.route.kind === "seek" && r.status !== "hold");

/** The steps block: the job offer line first, then the steps; it stands, with
 * its heading, wherever either is there (#175). */
function reckonStepsGroup<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, section: Section<T>): VerdictGroup | null {
  if (!section.steps.length && !section.jobOfferLine) return null;
  return {
    kind: "steps", jobOfferLine: section.jobOfferLine, steps: section.steps,
    drawsSeekHint: drawsSeekHint(answeredDataset, section.results),
  };
}

/** What stands above the not-yet group for its fold to point at: each step,
 * the job offer line, the arranged line. */
const countStepsAndLinesAbove = <T extends DataTypes>(section: Section<T>): number =>
  section.steps.length + (section.jobOfferLine ? 1 : 0) + (section.arranged ? 1 : 0);

/**
 * The one section policy, for both layouts: open, unsettled, within reach,
 * steps, the arranged line, not yet, not open to your passport, each only
 * where the section has something in it. The groups are listed in the order
 * they are drawn, and each card as it is listed, so a screen explains an
 * abbreviation on its first use.
 */
function reckonGroups<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, section: Section<T>): VerdictGroup[] {
  const { grouped } = section;
  const groups = [
    reckonRouteGroup("open", grouped.met),
    reckonRouteGroup("unsettled", grouped.unsettled),
    reckonRouteGroup("within-reach", grouped.near),
    reckonStepsGroup(answeredDataset, section),
    section.arranged ? { kind: "arranged" as const, ...section.arranged } : null,
    reckonNotYetGroup(answeredDataset, { rows: grouped.hold, stepsAndLinesAbove: countStepsAndLinesAbove(section) }),
    reckonRouteGroup("closed", grouped.closed),
  ];
  return groups.filter((g): g is VerdictGroup => g !== null);
}

/** One country's job offer line and arranged line, or null where an offer
 * frees nothing there, or no arranged answer opens a route there. */
function reckonLines<T extends DataTypes>(compared: Compared<T>, code: string): Pick<Section<T>, "jobOfferLine" | "arranged"> {
  const here = compared.freed.find((f) => f.country === code);
  const counts = countRoutesOpenedByArrangedAnswers<T>(compared.arranged, code);
  return {
    jobOfferLine: here ? { country: code, routes: here.routes.length, fields: here.fieldsLeftOpen } : null,
    arranged: counts.length
      ? { country: code, answers: counts.map((n) => ({ field: n.field, value: n.answer.value, routes: n.routes })) }
      : null,
  };
}

/** The routes the steps open in one section: the section's country, and the
 * routes each step opens there. */
interface SectionStepRoutes<T extends DataTypes> {
  code: string;
  listRoutesOfStep: (step: Step<T>) => T["RouteResult"][];
}

/** Each step, placed in one section under the id its card is drawn by, with
 * the routes it opens there, whether its title is a bounded gap, and how each
 * of those routes would stand with the step taken (ruling 5 on #322). */
function placeSteps<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, steps: Step<T>[], section: SectionStepRoutes<T>): StepPlace[] {
  return steps.map((step) => {
    const routes = section.listRoutesOfStep(step);
    return {
      id: `${section.code}/${composeStepKey(step)}`, step: composeStepKey(step), routes: listRouteIds(routes),
      titleIsBoundedGap: titlesABoundedGap(answeredDataset, step),
      withStepTaken: Object.fromEntries(routes.map((r) => [r.route.id, reckonRouteWithStepTaken(answeredDataset, step, r)])),
    };
  });
}

/** A comparison with each route's standing by its id: what the layout is
 * reckoned from. */
interface ComparedWithRouteStandings<T extends DataTypes> extends Compared<T> {
  routeStandings: RouteStandings<T>;
}

/** Counted the way the rows read, from the live unknowns of each route
 * standing the map holds for one of the rows: an unknown on a hard-failed
 * route is moot, and no learn box offers to resolve it. */
function countOpenUnknowns<T extends DataTypes>(routeStandings: RouteStandings<T>, rows: T["RouteResult"][]): number {
  const inRows = new Set(listRouteIds(rows));
  return Object.entries(routeStandings)
    .filter(([id, routeStanding]) => inRows.has(id) && routeStanding.liveUnknowns.length > 0).length;
}

function reckonStrip<T extends DataTypes>(compared: ComparedWithRouteStandings<T>): Strip {
  const { whole } = compared;
  return {
    open: whole.met.length, withinReach: whole.near.length, unsettled: whole.unsettled.length,
    closed: whole.closed.length, notYet: whole.hold.length,
    openUnknowns: countOpenUnknowns(compared.routeStandings, compared.inView.results),
  };
}

/** Whether the Choice line is drawn over this many open routes: where more
 * than one is open, in one country or across several (ruling 8 on #362,
 * ruling 26 on #420). */
const drawsChoiceLineOver = (openRoutes: number): boolean => openRoutes > 1;

/** Whether the headline already names a step, so no Steps line is drawn (ruling 9 on #362). */
const headlineNamesAStep = <T extends DataTypes>(headline: HeadlineLayout<T>): boolean => headline.kind === "steps";

/** Single destination: the flat layout, no country sections. */
function reckonOneCountryLayout<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, compared: ComparedWithRouteStandings<T>, headlineReads: HeadlineReads<T>,
): ComparedLayout<T> {
  const code = compared.inView.visible[0]!.code;
  const steps = placeSteps(answeredDataset, compared.steps, { code, listRoutesOfStep: (step) => step.unlock.routes });
  const groups = reckonGroups(answeredDataset, {
    grouped: compared.whole, steps, ...reckonLines(compared, code), results: compared.inView.results,
  });
  const headline = reckonHeadline(headlineReads, compared);
  return {
    kind: "one-country", country: code, strip: reckonStrip(compared), headline, groups, routeStandings: compared.routeStandings,
    stepsOnLine: (headlineNamesAStep(headline) || !steps.length) ? null : steps.length,
    drawsChoiceLine: drawsChoiceLineOver(compared.whole.met.length),
  };
}

/** Whether this country is the one that leads: the one predicate the order
 * and the section's open state read. */
const leads = (country: { code: string }, lead: string | undefined): boolean =>
  lead !== undefined && country.code.toLowerCase() === lead;

/**
 * The country sections of the four-country result, the named country's
 * first (ruling 1 on #362): the country the reader's offer, transfer or
 * agreement is in leads the list, and the others keep the dataset's order.
 * `sort` is stable, so nothing else moves; with no country to lead, or one
 * the list does not hold, the order is the dataset's.
 */
function sortNamedFirst<T extends { code: string }>(countries: readonly T[], lead: string | undefined): T[] {
  return [...countries].sort((a, b) => Number(leads(b, lead)) - Number(leads(a, lead)));
}

/** A country's place among the others: the country, and which country leads. */
interface SectionPlace<T extends DataTypes> {
  country: T["Country"];
  lead: string | undefined;
}

/** The routes in one country some arranged answer would open, each counted
 * once, however many answers would open it. */
const countDistinctRoutesOpenedByArrangedAnswers = <T extends DataTypes>(compared: Compared<T>, code: string): number =>
  new Set(compared.arranged.flatMap((u) => listRouteIds(u.routes.filter((r) => r.country === code)))).size;

/** Whether a section holds anything the reader can act on (ruling 6 of
 * #187): an open, unsettled or short-on-a-figure route, a step, an arranged
 * line, a job offer line, or a live unknown. */
const holdsSomethingToActOn = <T extends DataTypes>(section: Section<T>, tally: Tally<T>): boolean =>
  tally.open + tally.unsettled + tally.withinReach + tally.openUnknowns + section.steps.length > 0
  || section.jobOfferLine !== null || section.arranged !== null;

/**
 * One country's section: collapsible, with its tally on the summary row. A
 * section opens whenever it holds something the reader can act on, since a
 * collapsed one would hide what a job offer would check there or the
 * reader's own "I don't know" (ruling 6 of #187); a section of not-yet rows
 * with nothing to act on stays
 * collapsed, its tally visible. The country named at question 3 leads, open,
 * whatever it holds (ruling 1 on #362). The tally names every action inside:
 * its steps, and the routes its job offer line would check and its arranged
 * line would open. A country's own closed routes are counted in its tally: a count no
 * summary names is a route the reader never learns exists.
 */
function reckonCountrySection<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, compared: ComparedWithRouteStandings<T>, at: SectionPlace<T>,
): CountrySection<T> {
  const { country, lead } = at;
  const code = country.code;
  const { inView } = compared;
  const countryResults = inView.results.filter((r) => r.country === code);
  const grouped = groupRoutes<T>(countryResults, inView.closed.filter((r) => r.country === code), inView.unsettledIds);
  const listRoutesOfStep = (step: Step<T>) => step.unlock.routes.filter((r) => r.country === code);
  const steps = placeSteps(answeredDataset, compared.steps, { code, listRoutesOfStep }).filter((place) => place.routes.length);
  const section: Section<T> = { grouped, steps, ...reckonLines(compared, code), results: countryResults };
  const tally: Tally<T> = {
    open: grouped.met.length, unsettled: grouped.unsettled.length, withinReach: grouped.near.length, notYet: grouped.hold.length,
    openUnknowns: countOpenUnknowns(compared.routeStandings, countryResults), closed: grouped.closed.length, steps: steps.length,
    checkedWithJobOffer: section.jobOfferLine?.routes ?? 0,
    openedByArrangedAnswers: countDistinctRoutesOpenedByArrangedAnswers(compared, code),
    mark: findCountryMark(answeredDataset, country),
  };
  const isOpen = holdsSomethingToActOn(section, tally) || leads(country, lead);
  return { country: code, isOpen, tally, groups: reckonGroups(answeredDataset, section) };
}

/**
 * Several destinations: a section per country, the one the reader named at
 * question 3 first, open, the others in the dataset's order. The answer at
 * question 3 alone decides it (ruling 1 on #362), whatever is open anywhere;
 * with no country named, the sections keep the dataset's order.
 */
function reckonCountrySectionsLayout<T extends DataTypes>(
  answeredDataset: AnsweredDataset<T>, compared: ComparedWithRouteStandings<T>, headlineReads: HeadlineReads<T>,
): ComparedLayout<T> {
  const { visible } = compared.inView;
  const headline = reckonHeadline(headlineReads, compared);
  const lead = headlineReads.namedCountry;
  const sections = sortNamedFirst(visible, lead).map((country) => reckonCountrySection(answeredDataset, compared, { country, lead }));
  const holdings: CountryHolding[] = sections.map((s) => ({ country: s.country, steps: s.tally.steps, open: s.tally.open }));
  return {
    kind: "countries", strip: reckonStrip(compared), headline,
    lead: visible.find((country) => leads(country, lead))?.code ?? null, sections, routeStandings: compared.routeStandings,
    stepsLineHoldings: headlineNamesAStep(headline) ? [] : holdings.filter((h) => h.steps > 0),
    drawsChoiceLine: drawsChoiceLineOver(holdings.reduce((sum, h) => sum + h.open, 0)),
  };
}

/** The layout, one country flat or a section per country, with each route's
 * standing by its id: every route the groups list, closed ones included. */
export function reckonLayout<T extends DataTypes>(answeredDataset: AnsweredDataset<T>, compared: Compared<T>): ComparedLayout<T> {
  const withRouteStandings: ComparedWithRouteStandings<T> = { ...compared, routeStandings: reckonRouteStandings(answeredDataset, compared.inView) };
  const headlineReads = gatherHeadlineReads(answeredDataset);
  return compared.inView.visible.length === 1
    ? reckonOneCountryLayout(answeredDataset, withRouteStandings, headlineReads)
    : reckonCountrySectionsLayout(answeredDataset, withRouteStandings, headlineReads);
}
