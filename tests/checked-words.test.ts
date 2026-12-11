import { describe, expect, it } from "vitest";
import {
  DESTINATION_FIELD, phraseAtStartOf, evaluate, isClosed, isScored, scopeLine, scopeWords,
  type Profile,
} from "permit-rulebook-data";
import { listCountryAddresses, listRouteAddresses } from "../src/lib/slug.js";
import { PRODUCT_NAME, TAGLINE, sayPromise, sayRoutesCheckerAsksAbout } from "../src/lib/copy/frame.js";
import { sayAnswersCheckedLine } from "../src/lib/copy/verdict.js";
import { sayCountryHeadline } from "../src/lib/copy/country-page.js";
import {
  ROUTES_TERM, sayDataLedeOpen, sayDataMetaDescription, sayDatasetDescription, sayRoutesCount,
} from "../src/lib/copy/data-page.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { DATA_PATH } from "../src/lib/site.js";
import { reckonSocialCardFacts, drawSocialCard } from "../src/lib/social-card.js";
import { DESK } from "../scripts/browser/browser.mjs";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import {
  LD_JSON_BLOCK, drawHomeDocument, drawPages, readDrawnScreens, listFailures, listHeadings, drawQuestionCards, sayResultsWhere, listScreensToOpen,
  listWalks, type ReaderPage,
} from "./reader-pages.js";
import { readPlainText } from "./text-of.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * "Checked", not "scored" (#153; #151, rulings 2–5 and 17 of #92).
 *
 * The words this suite looks for are the ones the contract declares: GLOSSARY's
 * Scope statement avoid-list, which keeps the model's words in code and on
 * `/data/`, and the scope line's two forms, which the data package gives.
 */
const SCOPE_STATEMENT_AVOID_LIST = ["scored", "this interview", "rule set"] as const;

const routes = SHIPPED_DATASET.countries.flatMap((c) => c.routes);

/**
 * Everything on a page a reader can read: its text, the words a screen reader
 * or a search result reads from attributes, and its structured data. Not its
 * code, its styles, or the class names and ids no reader meets.
 */
function readReaderText(html: string): string {
  const ld = [...html.matchAll(new RegExp(LD_JSON_BLOCK, "gi"))].map((m) => m[1]!);
  const page = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  const attributes = [...page.matchAll(/\s(?:aria-label|alt|title|placeholder|content|data-[\w-]+)="([^"]*)"/gi)]
    .map((m) => m[1]!);
  return readPlainText([...ld, ...attributes, page].join("\n")).toLowerCase();
}

const findAvoidListWords = (text: string): string[] =>
  SCOPE_STATEMENT_AVOID_LIST.filter((word) => text.includes(word));

/** Each page of the walk that carries a word on the avoid-list, and which. */
const listAvoidListOffences = (pages: ReaderPage[]): string[] =>
  pages.flatMap(({ where, html }) => {
    const found = findAvoidListWords(readReaderText(html));
    return found.length ? [`${where}: ${found.join(", ")}`] : [];
  });

/**
 * The answered form's two fixed lines. The third, "… except N conditions we
 * don't ask about", opens with the first, so these two find every answered
 * line.
 */
const ANSWERED_LINES = [
  scopeWords("every-deciding-rule-asked", { stated: 0, noted: 0 }, { reader: "answered" }),
  scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "answered" }),
];
const findAnsweredLines = (pages: ReaderPage[]): string[] =>
  pages.flatMap(({ where, html }) => ANSWERED_LINES
    .filter((line) => readReaderText(html).includes(line.toLowerCase()))
    .map((line) => `${where}: ${line}`));

/** The scope line on each results card, as the card prints it. */
const listScopedLines = (html: string): string[] =>
  [...html.matchAll(/<div class="scoped">([^<]*)</g)].map((m) => readPlainText(m[1]!));
/** A screen without its results cards' scope lines. */
const dropScopedLines = (html: string): string => html.replace(/<div class="scoped">[^<]*</g, "<");

const scoredRouteCount = routes.filter(isScored).length;

describe("the walk's own precondition", () => {
  it("finds an avoid-list word wherever a reader can read it, and nowhere a reader cannot", () => {
    expect(listAvoidListOffences([{ where: "text", html: "<p>Six routes scored.</p>" }])).toHaveLength(1);
    expect(listAvoidListOffences([{ where: "label", html: '<ul aria-label="Routes this interview asks">' }])).toHaveLength(1);
    expect(listAvoidListOffences([{ where: "class", html: '<div class="unscored rule-set">x</div>' }])).toEqual([]);
    expect(findAnsweredLines([{ where: "card", html: `<div class="scoped">${ANSWERED_LINES[0]}</div>` }])).toHaveLength(1);
  });
});

describe("the social card counts routes as the checker does", () => {
  const facts = reckonSocialCardFacts(SHIPPED_DATASET, reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE), {
    product: PRODUCT_NAME, tagline: TAGLINE, routesLineOf: sayRoutesCheckerAsksAbout,
  });

  it("says how many routes there are and how many the checker asks about, from the dataset", () => {
    expect(facts.routesLine).toBe(sayRoutesCheckerAsksAbout(routes.length, scoredRouteCount));
    expect(drawSocialCard(facts, "")).toContain(sayRoutesCheckerAsksAbout(routes.length, scoredRouteCount));
  });

  it("carries no word on the avoid-list", () => {
    expect(listAvoidListOffences([{ where: "social card", html: drawSocialCard(facts, "") }])).toEqual([]);
  });
});

describe("every question card the interview draws", () => {
  it("carries no word on the avoid-list, and never says it checked against answers", () => {
    const cards = drawQuestionCards();
    expect(cards.length).toBeGreaterThan(0);
    expect(listAvoidListOffences(cards)).toEqual([]);
    expect(findAnsweredLines(cards)).toEqual([]);
  });
});

describe("every page its builder draws", () => {
  const pages = drawPages(PINNED_WATCH_STATE);
  const findPage = (where: string) => pages.find((p) => p.where === where)!;

  it("carries no word on the avoid-list, on every page but /data/", () => {
    expectAtLeastTheFewestPages(pages, "the builders drew too few pages");
    // /data/ keeps the model's words, so the avoid-list walk leaves this one page out and checks its terms instead.
    expect(listAvoidListOffences(pages.filter((p) => p.where !== DATA_PATH))).toEqual([]);
  });

  it("/data/ keeps its terms: its lede, its Routes row, its meta description and its JSON-LD", () => {
    expectDataPageKeepsItsTerms(findPage(DATA_PATH).html);
  });

  it("says the checked-against-your-answers form on no page: country and route pages carry the asks form", () => {
    expectAtLeastTheFewestPages(pages, "the builders drew too few pages");
    expect(findAnsweredLines(pages)).toEqual([]);
    for (const { country, path } of listCountryAddresses(SHIPPED_DATASET)) {
      const text = readReaderText(findPage(path).html);
      for (const route of country.routes)
        expect(text, `${path}: ${route.id}`).toContain(scopeLine(route, { reader: "not-answered" }).toLowerCase());
    }
    for (const { route, path } of listRouteAddresses(SHIPPED_DATASET))
      expect(readReaderText(findPage(path).html), path)
        .toContain(scopeLine(route, { reader: "not-answered" }).toLowerCase());
  });

  it("heads each country page with its routes and how many the checker asks about, from the dataset", () => {
    for (const { country, path } of listCountryAddresses(SHIPPED_DATASET)) {
      const headline = sayCountryHeadline(
        phraseAtStartOf(country.code), country.routes.length, country.routes.filter(isScored).length);
      expect(listHeadings(findPage(path).html).some((h) => h.startsWith(headline)), path).toBe(true);
    }
  });
});

describe("the home page its builder draws", () => {
  it("describes the home page with the same count", () => {
    const text = readReaderText(drawHomeDocument(PINNED_WATCH_STATE));
    expect(text).toContain(sayPromise({ total: routes.length, scored: scoredRouteCount }).toLowerCase());
  });
});

/** Checks /data/'s lede, Routes row, meta description and JSON-LD keep the model's terms, composed from the dataset's counts. */
function expectDataPageKeepsItsTerms(html: string): void {
  const places = {
    lede: html.match(/<p class="lede">([\s\S]*?)<\/p>/)?.[1],
    routes: html.match(new RegExp(`<dt>${ROUTES_TERM}</dt><dd>([\\s\\S]*?)</dd>`))?.[1],
    meta: html.match(/<meta name="description" content="([^"]*)"/)?.[1],
    ld: html.match(LD_JSON_BLOCK)?.[1],
  };
  for (const [place, text] of Object.entries(places)) {
    expect(text, place).toBeDefined();
    expect(findAvoidListWords(readReaderText(text!)), place).not.toEqual([]);
  }
  // Unchanged: each place reads what /data/'s own words compose from the
  // dataset's counts, in the model's terms, which #151 leaves as they were.
  const counts = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).counts;
  const { scored, quotedOnly } = counts;
  const countries = SHIPPED_DATASET.countries.length;
  expect(readPlainText(places.lede!)).toContain(sayDataLedeOpen(scored, quotedOnly, countries));
  expect(readPlainText(places.meta!)).toBe(sayDataMetaDescription(scored, quotedOnly, countries));
  expect((JSON.parse(places.ld!) as { description: string }).description)
    .toBe(sayDatasetDescription(counts));
  expect(readPlainText(places.routes!)).toBe(sayRoutesCount(scored, quotedOnly, countries));
}

const notWalked = skipReason();
if (notWalked) warnNotWalked("the results and the arrival line", notWalked);

/** How many routes a reader's results show: the destination's, less the ones
 * their passport is shut out of. */
function countResults(answers: Profile): number {
  const destination = answers[DESTINATION_FIELD]!;
  return evaluate(SHIPPED_DATASET, answers)
    .filter((r) => destination === "all" || r.country === destination.toUpperCase())
    .filter((r) => !isClosed(r)).length;
}

/** The masthead's count sentence, as a pattern that captures its two numbers. */
const composeCountSentencePattern = (): RegExp => new RegExp(sayAnswersCheckedLine(1001, 1002)
  .replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("1001", "(\\d+)").replace("1002", "(\\d+)"));

/** The walk's floor: the browser and the site started, as one browser case's own limit (`asked-for.test.ts`). */
const WALK_FLOOR_MS = 120_000;
/** Each screen the walk opens: about 0.3 s alone (36 screens in 11 s, 2026-12-10), held some thirty times over for a loaded run. */
const WALK_MS_PER_SCREEN = 10_000;
const walkLimitMs = WALK_FLOOR_MS + WALK_MS_PER_SCREEN * listScreensToOpen().length;

describe.skipIf(notWalked !== null)("every screen the module draws", () => {
  it("carries no avoid-list word; only a results card says checked against your answers; the masthead counts routes from the dataset", async () => {
    const screens = await walkBuiltSite(readDrawnScreens, DESK);
    expect(listFailures(screens)).toEqual([]);
    expect(listAvoidListOffences(screens)).toEqual([]);

    // A results card says the answered form; nothing else on any screen does.
    let cards = 0;
    for (const screen of screens)
      for (const line of listScopedLines(screen.html)) {
        cards++;
        expect(ANSWERED_LINES.some((answered) => line.startsWith(answered)), `${screen.where}: ${line}`).toBe(true);
      }
    expect(cards, "no results card drew a scope line").toBeGreaterThan(0);
    expect(findAnsweredLines(screens.map((s) => ({ where: s.where, html: dropScopedLines(s.html) })))).toEqual([]);

    const results = new Map(listWalks().map((w) => [sayResultsWhere(w), w]));
    let counted = 0;
    for (const screen of screens.filter((s) => results.has(s.where))) {
      const walk = results.get(screen.where)!;
      const count = readPlainText(screen.html).match(composeCountSentencePattern());
      if (!count) continue;
      counted++;
      expect([Number(count[1]), Number(count[2])], screen.where)
        .toEqual([walk.order.length, countResults(walk.answers)]);
    }
    expect(counted, "no masthead counted the routes").toBeGreaterThan(0);
  }, walkLimitMs);
});
