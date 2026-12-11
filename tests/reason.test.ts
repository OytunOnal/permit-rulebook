import { describe, expect, it } from "vitest";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { deriveBands, fieldOptions, type Dataset, type FieldDef, type Profile } from "permit-rulebook-data";
import { escapeHtml } from "../src/lib/escape-html.js";
import { everyDrawnRouteIn, verdictFor } from "./verdict-cards.js";
import { seededRandom } from "./seeded-random.js";

const dataset = rawDataset as unknown as Dataset;
const fieldIds = dataset.fields.map((field) => field.id);

// A fixed seed, so a failure draws the same readers each time it runs.
const SEED = 4242;
// How many readers are drawn: enough for the more than 500 reasons the first case asks the run to hold.
const PROFILE_COUNT = 60;
// The chance a reader answers every question, so the run holds complete answers as well as partial ones.
const ALL_ANSWERED_CHANCE = 0.5;
// The chance each question is answered for the other readers, so some routes are left waiting on a step.
const PARTIAL_ANSWER_CHANCE = 0.7;

function optionValues(def: FieldDef): string[] {
  if (def.type === "money_band") return deriveBands(dataset, def.id).map((band) => band.id);
  return fieldOptions(dataset, def.id).map((option) => option.value);
}

function randomProfile(random: () => number, answerChance: number): Profile {
  const profile: Profile = {};
  for (const def of dataset.fields)
    if (random() < answerChance) {
      const values = optionValues(def);
      profile[def.id] = values[Math.floor(random() * values.length)];
    }
  return profile;
}

/** The markup taken back off — what is left is what a person reads. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

/** One entry per line as it is read: the card's own line, and each unfolded row. */
function phrasesOf(html: string): string[] {
  const rows = html.match(/<li[^>]*>[\s\S]*?<\/li>/g);
  return (rows ?? [html]).map(textOf).filter((phrase) => phrase.length > 0);
}

/** The markup of the first element a pattern finds in a card, or "" where it finds none. */
const firstMatchIn = (html: string, pattern: RegExp): string => pattern.exec(html)?.[0] ?? "";

/** The reason a drawn route reads with: a full card's lead line, or a not-yet
 * row's folded line and its unfolded rows. */
function reasonsOf(route: string, html: string): Array<[string, string]> {
  if (html.includes('<details class="route-hold"'))
    return [
      [`${route} why`, firstMatchIn(html, /<span class="hold-why">[\s\S]*?<\/span>/)],
      [`${route} detail`, firstMatchIn(html, /<ul class="fail-detail">[\s\S]*?<\/ul>/)],
    ];
  if (html.includes('<article class="route"')) return [[`${route} why`, firstMatchIn(html, /<p class="why">[\s\S]*?<\/p>/)]];
  return [];
}

/** Every reason column the page can draw, drawn: read off the verdicts a run
 * of readers is shown, the way the page draws them. */
function renderedReasons(): Array<[string, string]> {
  const reasons: Array<[string, string]> = [];
  const random = seededRandom(SEED);
  for (let i = 0; i < PROFILE_COUNT; i++) {
    const profile = randomProfile(random, random() < ALL_ANSWERED_CHANCE ? 1 : PARTIAL_ANSWER_CHANCE);
    for (const { route, html } of everyDrawnRouteIn(verdictFor(profile))) reasons.push(...reasonsOf(route, html));
  }
  return reasons;
}

// `permit-rulebook-data` proves the engine never produces a field id; these
// cases prove the page never puts one on screen, over what it actually draws,
// not over the source text it draws it with. Renaming a table or rewording a
// fallback cannot satisfy them: only the rendered words are read.
const rendered = renderedReasons();
const identifierShaped = fieldIds.filter((id) => /[_0-9]/.test(id));

function expectSomethingDrawnForFailingRoutes(): void {
  expect(rendered.length).toBeGreaterThan(500);
  expect(identifierShaped.length).toBeGreaterThan(10);
  expect(rendered.filter(([where]) => where.endsWith("detail")).some(([, html]) => html.includes("<li"))).toBe(true);
  expect(rendered.every(([where, html]) => where.endsWith("detail") || html.length > 0)).toBe(true);
}

function expectNoIdentifierShapedIdOnScreen(): void {
  const leaks: string[] = [];
  for (const [where, html] of rendered) {
    const text = textOf(html);
    for (const id of identifierShaped) if (text.includes(id)) leaks.push(`${where}: "${text}" leaks ${id}`);
  }
  expect(leaks).toEqual([]);
}

function expectNoLineIsAFieldId(): void {
  // The ids that are ordinary English words ("situation", "qualification")
  // cannot be caught by substring: a sentence may end in one and still be
  // perfect prose. A whole line that is one is always a leak.
  const fieldIdSet = new Set(fieldIds);
  const leaks: string[] = [];
  for (const [where, html] of rendered)
    for (const phrase of phrasesOf(html))
      if (fieldIdSet.has(phrase.replace(/[.!?]$/, ""))) leaks.push(`${where}: "${phrase}"`);
  expect(leaks).toEqual([]);
}

function expectEveryRowAnEngineKind(): void {
  // The row class is the engine's `kind`, and the engine's own enum is the
  // list; a kind outside it would be the page inventing a verdict of its own.
  const kinds = new Set<string>();
  for (const [, html] of rendered)
    for (const tag of html.match(/<li class="[^"]*"/g) ?? [])
      kinds.add(tag.slice('<li class="'.length, -1));
  for (const kind of kinds) expect(["closed", "moot", "needs", "unknown", "where"]).toContain(kind);
  // "moot" ("not needed, you already have a job offer") is the engine's answer
  // when a route asks for the absence of a step; no route in the dataset asks
  // for one, so none is drawn. "closed" is never an unfolded row: a route the
  // authority closes is drawn as a closed row of its own, in the dataset's
  // sentence, never as a not-yet row that unfolds.
  expect([...kinds].sort()).toEqual(["needs", "unknown", "where"]);
}

function expectDatasetProseDrawnAsText(): void {
  expect(escapeHtml(`<b>o'</b> & "x"`)).toBe(`&lt;b&gt;o'&lt;/b&gt; &amp; "x"`);
  const smuggled: string[] = [];
  for (const [where, html] of rendered)
    for (const phrase of phrasesOf(html))
      if (/<[a-z/]/i.test(phrase)) smuggled.push(`${where}: "${phrase}"`);
  expect(smuggled).toEqual([]);
}

describe("the reason column reads as prose, as rendered", () => {
  it("draws something to read for the routes that fail", expectSomethingDrawnForFailingRoutes);
  it("no identifier-shaped field id survives to the screen", expectNoIdentifierShapedIdOnScreen);
  it("nor is any rendered line a field id in its own right", expectNoLineIsAFieldId);
  it("every unfolded row is one of the five reasons a route gives", expectEveryRowAnEngineKind);
  it("dataset prose reaches the screen as text, never as markup", expectDatasetProseDrawnAsText);
});
