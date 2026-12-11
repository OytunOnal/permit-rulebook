import { fieldOptions, type Dataset, type Profile } from "permit-rulebook-data";
import { ABBREVIATIONS } from "../src/lib/gloss.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { readPlainText } from "./text-of.js";
import {
  drawVerdict, composeVerdict, type CountrySection, type HeadlineLayout, type RouteStanding, type StepCard, type Tally,
  type Verdict, type VerdictGroup,
} from "../src/lib/verdict/verdict.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The verdict a reader with these answers is shown on a dataset — the shipped
 * one, or one a test writes — read through the module's entry the way the
 * page reads it, from a route page when `cameFrom` names one.
 */
export const composeVerdictOn = (data: Dataset, answers: Profile, cameFrom: string | null = null): Verdict =>
  composeVerdict(data, answers, { cameFrom, answered: Object.keys(answers).length });

/** The markup where a quote ends on this amount: the amount's own quote, not a
 * statement on the same card that also names it in passing. */
export const drawQuoteEnd = (amount: string): string => `${amount}</q>`;

/** The verdict on the shipped dataset, with no route page behind it. */
export const composeVerdictFor = (answers: Profile): Verdict => composeVerdictOn(SHIPPED_DATASET, answers);

/** The words a sentence names an answer by, from the shipped dataset: the
 * option's short phrase, or its label where it has none; an answer the
 * question does not offer fails the case. */
export function sayAnswerWords(field: string, value: string): string {
  const option = fieldOptions(SHIPPED_DATASET, field).find((o) => o.value === value);
  if (!option) throw new Error(`${field} offers no answer ${value}`);
  return option.short ?? option.label;
}

/** A route as a verdict draws it: its id, and its card's or row's markup. */
export interface DrawnRoute {
  route: string;
  html: string;
}

/** The routes a group lists, by id, in its order, folded rows included; the
 * steps block and the arranged line list none. */
export function listRouteIds(group: VerdictGroup): string[] {
  if (group.kind === "steps" || group.kind === "arranged") return [];
  if (group.kind !== "not-yet") return group.routes;
  return group.items.flatMap((item) => (typeof item === "string" ? [item] : item.routes));
}

/** The markup a verdict draws a route with, by the route's id; a route it
 * draws none for fails the case that asked for it. */
function readRouteHtml(verdict: Verdict, route: string): string {
  const html = verdict.cards.routes[route];
  if (html === undefined) throw new Error(`${route} has no card on this verdict`);
  return html;
}

/** The routes a group lists, each with the markup the verdict draws it with. */
export const listDrawnRoutes = (verdict: Verdict, group: VerdictGroup): DrawnRoute[] =>
  listRouteIds(group).map((route) => ({ route, html: readRouteHtml(verdict, route) }));

/** Every group of a verdict, in the order drawn: the flat layout's, or each
 * country section's in turn. */
export function listGroups(verdict: Verdict): VerdictGroup[] {
  if (verdict.layout.kind === "one-country") return verdict.layout.groups;
  if (verdict.layout.kind === "countries") return verdict.layout.sections.flatMap((s) => s.groups);
  return [];
}

/** Where a route is listed on a verdict — the kind of group, and its card's
 * or row's markup — or undefined where the verdict lists it nowhere. */
export function findPlaced(verdict: Verdict, route: string): { kind: VerdictGroup["kind"]; html: string } | undefined {
  const group = listGroups(verdict).find((g) => listRouteIds(g).includes(route));
  return group ? { kind: group.kind, html: readRouteHtml(verdict, route) } : undefined;
}

/** The markup of the card or row a route is drawn with on a verdict; a route
 * the verdict lists nowhere fails the case that asked for it. */
export function readDrawnRoute(verdict: Verdict, route: string): string {
  const at = findPlaced(verdict, route);
  if (!at) throw new Error(`${route} is on no group of this verdict`);
  return at.html;
}

/** Every route a verdict draws, card or row, in order, with its route's id. */
export const listEveryDrawnRoute = (verdict: Verdict): DrawnRoute[] =>
  listGroups(verdict).flatMap((g) => listDrawnRoutes(verdict, g));

/** A route's standing on a comparison, by the route's id, as the layout
 * carries it; a notice screen, or a route the layout stands nowhere, fails the
 * case that asked for it. */
export function findStanding(verdict: Verdict, route: string): RouteStanding {
  const { layout } = verdict;
  if (layout.kind === "notice") throw new Error("a notice screen stands no route");
  const routeStanding = layout.routeStandings[route];
  if (!routeStanding) throw new Error(`${route} has no standing on this verdict`);
  return routeStanding;
}

/** The card a verdict draws a step with, by the id the layout gives it. */
function findStepCard(verdict: Verdict, id: string): StepCard {
  const card = verdict.cards.steps[id];
  if (!card) throw new Error(`the step ${id} has no card on this verdict`);
  return card;
}

/** The steps a verdict offers, in the order drawn, every section's in turn. */
export const listSteps = (verdict: Verdict): StepCard[] =>
  listGroups(verdict).flatMap((g) => (g.kind === "steps" ? g.steps.map((s) => findStepCard(verdict, s.id)) : []));

/** The job-search sentences the verdict draws under its steps, joined. */
export const readHints = (verdict: Verdict): string =>
  [...verdict.body.matchAll(/<p class="unlock-hint">[\s\S]*?<\/p>/g)].map((m) => m[0]).join("");

/** A country's name, by its code; a code the shipped dataset lacks fails the case. */
export function readCountryName(code: string): string {
  const country = SHIPPED_DATASET.countries.find((c) => c.code === code);
  if (!country) throw new Error(`no country ${code} in the dataset`);
  return country.name;
}

/** A country's code, by its name; a name the shipped dataset lacks fails the case. */
export function readCountryCode(name: string): string {
  const country = SHIPPED_DATASET.countries.find((c) => c.name === name);
  if (!country) throw new Error(`no country named ${name} in the dataset`);
  return country.code;
}

/** The country sections a verdict draws, in order; a verdict on any other
 * layout fails the case that asked for them. */
export function listCountrySections(verdict: Verdict): CountrySection[] {
  if (verdict.layout.kind !== "countries") throw new Error(`this verdict draws no country sections: its layout is ${verdict.layout.kind}`);
  return verdict.layout.sections;
}

/** A country's section on the several-country layout, by its name. */
export function findSection(verdict: Verdict, name: string): CountrySection {
  const section = listCountrySections(verdict).find((s) => s.country === readCountryCode(name));
  if (!section) throw new Error(`no section named ${name}`);
  return section;
}

/** The words a country's summary row prints after its name, as markup: its
 * counts, or the Written state's sentence that stands in its not-yet count. */
export function readSummaryRow(verdict: Verdict, name: string): string {
  const row = new RegExp(`<span class="country-name">${escapeHtml(name)}</span> <span class="tally[^"]*">([\\s\\S]*?)</span></summary>`)
    .exec(verdict.body);
  if (!row) throw new Error(`no summary row for ${name} on this verdict`);
  return row[1]!;
}

/** The headings of a verdict's route groups, as text, in the order drawn. */
export const listGroupHeadings = (verdict: Verdict): string[] =>
  [...verdict.body.matchAll(/<h2 class="group-heading[^"]*"><b>([\s\S]*?)<\/b>/g)].map((m) => readPlainText(m[1]!));

/** The strip under the notices, as text. */
export function readStripText(verdict: Verdict): string {
  const strip = /<div class="strip"[^>]*>([\s\S]*?)<\/div>/.exec(verdict.body);
  if (!strip) throw new Error("this verdict draws no strip");
  return readPlainText(strip[1]!);
}

/** The badge a full card wears, as text; a card with none fails the case. */
export function readBadge(card: string): string {
  const badge = /<span class="badge [^"]*">([\s\S]*?)<\/span>/.exec(card);
  if (!badge) throw new Error("this card wears no badge");
  return readPlainText(badge[1]!);
}

/** The line a not-yet row shows folded, as text. */
export function readFoldedLine(row: string): string {
  const line = /<span class="hold-why">([\s\S]*?)<\/span><\/summary>/.exec(row);
  if (!line) throw new Error("this row has no folded line");
  return readPlainText(line[1]!);
}

/** The Written state's sentence a country's line carries: as text, and as the markup drawn. */
export interface SaidLine {
  text: string;
  html: string;
}

/** The Written state's sentence on a country's line, where the layout says the line
 * carries one, read from the summary row the verdict draws; or null. */
export function readSaidLine(verdict: Verdict, section: CountrySection): SaidLine | null {
  if (section.tally.mark === null) return null;
  const html = readSummaryRow(verdict, readCountryName(section.country));
  return { text: readPlainText(html), html };
}

/** A not-yet item as a pin reads it: a route's id, or a fold with its rows. */
type PinnedItem = string | { fold: string; open: boolean; routes: string[] };

/** A group as a pin reads it: its kind, and what it holds, by id. */
interface PinnedGroup {
  kind: string;
  routes?: string[];
  steps?: string[];
  jobOfferLine?: boolean;
  arranged?: number[];
  count?: number;
  items?: PinnedItem[];
}

/** What the layout decides, read off a verdict, with no words but a step's title. */
export interface LayoutPin {
  kind: string;
  strip: Record<string, number>;
  headline: { kind: string; route: string | null; step: string | null };
  lead?: string | null;
  groups?: PinnedGroup[];
  sections?: { country: string; open: boolean; tally: Tally; groups: PinnedGroup[] }[];
}

function makePinnedGroup(verdict: Verdict, group: VerdictGroup): PinnedGroup {
  switch (group.kind) {
    case "steps": return {
      kind: group.kind, steps: group.steps.map((s) => findStepCard(verdict, s.id).title), jobOfferLine: group.jobOfferLine !== null,
    };
    case "arranged": return { kind: group.kind, arranged: group.answers.map((a) => a.routes) };
    case "not-yet": return {
      kind: group.kind, count: group.count,
      items: group.items.map((i) => (typeof i === "string"
        ? i
        : { fold: i.kind, open: i.kind === "needs-path-answers" && i.opensByItself, routes: i.routes })),
    };
    default: return { kind: group.kind, routes: group.routes };
  }
}

/** The title of the step a key names, as the verdict draws its card. */
function findStepTitleKeyed(verdict: Verdict, key: string): string {
  const place = listGroups(verdict).flatMap((g) => (g.kind === "steps" ? g.steps : [])).find((s) => s.step === key);
  if (!place) throw new Error(`no step keyed ${key} on this verdict`);
  return findStepCard(verdict, place.id).title;
}

/** The headline's kind and what its second sentence names: the route within
 * reach it measures, or the step it calls nearest. */
function makePinnedHeadline(verdict: Verdict, headline: HeadlineLayout): LayoutPin["headline"] {
  if (headline.kind === "open" || headline.kind === "unsettled") return { kind: headline.kind, route: headline.nearest, step: null };
  if (headline.kind === "steps") return { kind: headline.kind, route: null, step: findStepTitleKeyed(verdict, headline.nearest) };
  return { kind: headline.kind, route: null, step: null };
}

/** What the layout of a comparison decides, as data: the strip, the
 * headline, and each section's place, tally and groups. */
export function makeLayoutPin(verdict: Verdict): LayoutPin {
  const { layout } = verdict;
  if (layout.kind === "notice") throw new Error("a notice screen has no layout to pin");
  const strip = { ...layout.strip };
  const headline = makePinnedHeadline(verdict, layout.headline);
  const makePinnedGroups = (groups: VerdictGroup[]) => groups.map((g) => makePinnedGroup(verdict, g));
  if (layout.kind === "one-country") return { kind: layout.kind, strip, headline, groups: makePinnedGroups(layout.groups) };
  return {
    kind: layout.kind, strip, headline,
    lead: layout.lead === null ? null : readCountryName(layout.lead),
    sections: layout.sections.map((s) => (
      { country: readCountryName(s.country), open: s.isOpen, tally: { ...s.tally }, groups: makePinnedGroups(s.groups) }
    )),
  };
}

/**
 * The blocks of a card drawn as a `<div>` whose class attribute is exactly
 * one of `classes`, each whole, in the order the card draws them, joined —
 * the markup the card piece of that name printed.
 */
export function readCardBlocks(html: string, ...classes: string[]): string {
  const out: string[] = [];
  const opening = /<div class="([^"]*)"/g;
  for (let m = opening.exec(html); m; m = opening.exec(html)) {
    if (!classes.includes(m[1]!)) continue;
    let depth = 0;
    const tag = /<div\b|<\/div>/g;
    tag.lastIndex = m.index;
    for (let t = tag.exec(html); t; t = tag.exec(html)) {
      depth += t[0] === "</div>" ? -1 : 1;
      if (depth === 0) { out.push(html.slice(m.index, tag.lastIndex)); opening.lastIndex = tag.lastIndex; break; }
    }
  }
  return out.join("");
}

/** One quote line as a screen draws it: its markup, the sentence it quotes,
 * whole, as markup, and the link it carries with its words (null where it
 * carries none). */
export interface QuoteLine {
  html: string;
  sentence: string;
  href: string | null;
  linkText: string | null;
}

/** Every quote line a block prints, in order: the line that says a route has
 * no threshold quotes nothing and is left out; a line with no quote fails the
 * case. */
export function listQuoteLines(html: string): QuoteLine[] {
  return [...html.matchAll(/<div class="source(?: (?!no-source)[^"]*)?"[^>]*>[\s\S]*?<\/div>/g)].map((m) => {
    const line = m[0];
    const title = /^<div[^>]*\btitle="([^"]*)"/.exec(line)?.[1];
    const shown = /<q\b[^>]*>([\s\S]*?)<\/q>/.exec(line)?.[1];
    if (shown === undefined) throw new Error(`a quote line with no quote: ${line.slice(0, 160)}`);
    const link = /<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(line);
    return { html: line, sentence: title ?? shown, href: link?.[1] ?? null, linkText: link?.[2] ?? null };
  });
}

/**
 * The script that reads, on a results screen, whether the page painted this
 * verdict as `composeVerdict` and `drawVerdict` composed it: the headline, the
 * subline, the Steps line under the masthead (empty where the verdict draws
 * none), and the body under the arrival line. Each composed piece is parsed
 * into an empty copy of the box it is painted in, as the page's own `draw`
 * compares, so both sides read as the browser writes them. Its value is JSON,
 * `{ headline, subline, stepsLine, body }`, each true where the page shows
 * what was composed.
 */
export function composePaintedAsComposedScript(verdict: Verdict): string {
  const masthead = verdict.action.masthead;
  const composed: Composed = {
    headline: masthead.headline, subline: masthead.subline ?? null, sublineHtml: masthead.sublineHtml ?? null,
    stepsLineHtml: masthead.stepsLineHtml ?? "", bodyHtml: drawVerdict(verdict),
  };
  return `(${readPaintedAsComposedInPage})(${JSON.stringify(composed)})`;
}

/** A verdict's pieces as composed: the masthead's headline, its subline as words or as markup (null where it has
 * none of that kind), its Steps line, and the body. */
interface Composed { headline: string; subline: string | null; sublineHtml: string | null; stepsLineHtml: string; bodyHtml: string }

/** In the page: whether it painted each of `composed`'s pieces, each parsed into an empty copy of the box it is
 * painted in, as JSON. */
function readPaintedAsComposedInPage(composed: Composed): string {
  const parse = (el: Element, html: string) => {
    const spare = el.cloneNode(false) as Element;
    spare.innerHTML = html;
    return spare.innerHTML;
  };
  const headline = document.getElementById("headline")!;
  const subline = document.getElementById("subline")!;
  const stepsLine = document.getElementById("steps-line");
  const main = document.getElementById("main")!;
  return JSON.stringify({
    headline: headline.innerHTML === parse(headline, composed.headline),
    subline: composed.sublineHtml === null ? subline.textContent === composed.subline : subline.innerHTML === parse(subline, composed.sublineHtml),
    stepsLine: stepsLine !== null && stepsLine.innerHTML === parse(stepsLine, composed.stepsLineHtml),
    body: main.innerHTML.endsWith(parse(main, composed.bodyHtml)),
  });
}

/** What `composePaintedAsComposedScript` reads on a page that painted the verdict
 * it was given. */
export const PAINTED_AS_COMPOSED = { headline: true, subline: true, stepsLine: true, body: true };

/**
 * Markup with the abbreviations' explainers taken out. A verdict explains an
 * abbreviation on its first use on the screen, so whether a card's sentence
 * carries the explainer depends on the cards drawn before it; a case about
 * which sentences a card states reads them without it.
 */
export function dropGlosses(html: string): string {
  let out = html;
  for (const [token, words] of ABBREVIATIONS)
    for (const said of [words, escapeHtml(words)])
      out = out.split(` (${said})`).join("").split(`; ${token} = ${said}`).join("");
  return out;
}
