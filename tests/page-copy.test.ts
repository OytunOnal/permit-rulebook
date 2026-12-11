import { describe, expect, it } from "vitest";
import {
  fieldOptions, forEachCriterion,
} from "permit-rulebook-data";
import { EITHER_PATH, sayRereadState } from "../src/lib/copy/route-page.js";
import { sayProseProvenanceCounts } from "../src/lib/copy/data-page.js";
import { LAST_RUN, NO_LONGER_UPDATED, sayUnreadLabel } from "../src/lib/copy/frame.js";
import { sayQuestionCounter } from "../src/lib/copy/interview.js";
import { composePageGlossary } from "../src/lib/gloss.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { makeRoutePage, makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { PINNED_WATCH_STATE, composeWatchState } from "./watch-state-at.js";
import { reckonDatasetFacts, findRouteFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { readCardBlocks, readDrawnRoute, composeVerdictFor } from "./verdict-cards.js";
import { PRIYA_EXPLORING_ALL } from "./personas.js";
import { findRoute } from "./route-of.js";
import { drawPages } from "./reader-pages.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const readCollapsedText = (html: string): string =>
  html.replace(/<[^>]*>/g, " ").split(/\s+/).join(" ").split(String.fromCharCode(160)).join(" ").trim();

/**
 * The pages' copy: the route page's liveness line, citations, a rule's limbs,
 * the curator's note, `/data/`'s provenance line and the question counter.
 * The result screen's half is `result-copy.test.ts`.
 *
 * Every case reads a rendered string, because what it guards against is one:
 * a sentence that contradicts the reader, names what they cannot see,
 * repeats itself, or speaks the model's language.
 */

/** A watched source, as the watchlist names it. */
interface WatchedSource { id: string; url: string }

/**
 * Two unread sources: `own`, one of the Opportunity Card's own, and `other`,
 * one no German route cites.
 */
function findUnreadSources(): { own: WatchedSource; other: WatchedSource } {
  /**
   * An unread source of the Opportunity Card's own: its points table's page.
   * Named through the criterion, since the page's first source is the
   * citizenship card's, which every scored page prints.
   */
  const pointsTables: string[] = [];
  forEachCriterion(findRoute(SHIPPED_DATASET, "de-chancenkarte").criteria, (c) => {
    if (c.op === "points") pointsTables.push(c.required.source_url);
  });
  const ownUrl = pointsTables[0]!;
  // As the watchlist names it, so the state's own reading of it stands behind the page.
  const own = { id: "buzer-anlage-aufenthg", url: ownUrl };
  const other = {
    id: "es-uge-umbral-pdf",
    url: "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/umbral-salarial.pdf",
  };
  return { own, other };
}

/** Checks the Opportunity Card's page, with `own` unread, says so and says its values still show their read day. */
function expectOwnUnreadSourceSaid(page: string): void {
  expect(readCollapsedText(page)).toContain(
    "the sources are no longer re-read; the last run did not reach one of this route's sources; "
    + "its values still show the day they were read.");
  expect(sayRereadState(1)).toBe(
    "the sources are no longer re-read; the last run did not reach one of this route's sources; "
    + "its values still show the day they were read");
  expect(sayRereadState(2)).toContain("two of this route's sources; their values");
  // No country in the sentence.
  expect(sayRereadState(1)).not.toMatch(/German|Spanish|French|Dutch/);
}

/** Checks, over every route page drawn with `own` unread, that only the pages citing it carry the clause. */
function expectOnlyCitingPagesCarryTheClause(run: string, own: WatchedSource): void {
  const state = composeWatchState(run, [own]);
  const pages = makeRoutePages(SHIPPED_DATASET, state);
  const facts = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, state);
  const citing = new Set(listRouteAddresses(SHIPPED_DATASET).filter((a) => findRouteFacts(facts, a.route).unread.length).map((a) => a.path));
  expect(citing.size).toBeGreaterThan(0);
  expect(citing.size).toBeLessThan(pages.length);
  for (const page of pages)
    expect(readCollapsedText(page.html).includes("did not reach one of this route's sources"), page.path).toBe(citing.has(page.path));
}

describe("the route page's liveness line names its own source or stays silent", () => {
  const run = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).watchRun.lastRun;
  const findAddress = (id: string) => listRouteAddresses(SHIPPED_DATASET).find((a) => a.route.id === id)!;
  const { own, other } = findUnreadSources();

  it("a route whose own source went unread says so, and says the values still show their read day", () => {
    expectOwnUnreadSourceSaid(makeRoutePage(SHIPPED_DATASET, findAddress("de-chancenkarte"), composeWatchState(run, [own])).html);
  });

  it("a route none of whose sources went unread prints the plain line, whatever went unread elsewhere", () => {
    const html = makeRoutePage(SHIPPED_DATASET, findAddress("fr-talent-blue-card"), composeWatchState(run, [own, other])).html;
    expect(readCollapsedText(html)).toContain(`${sayRereadState(0)}. `);
    expect(readCollapsedText(html)).not.toContain("did not reach");
    expect(sayRereadState(0)).toBe("the sources are no longer re-read");
  });

  it("the footer's short form still counts every unread source the reader is looking at", () => {
    const html = makeRoutePage(SHIPPED_DATASET, findAddress("fr-talent-blue-card"), composeWatchState(run, [own, other])).html;
    expect(readCollapsedText(html)).toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} ${run} · ${sayUnreadLabel(2)})`);
  });

  it("over every route: only the pages citing the unread source carry the clause", () => {
    expectOnlyCitingPagesCarryTheClause(run, own);
  });

  it("/data/ still says which source did not answer and the day the values it backs were read", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState(run, [own])).html;
    const since = PINNED_WATCH_STATE.entries[own.id]!.retrieved_at;
    expect(readCollapsedText(html)).toContain(`A German source did not answer on the last run; the values it backs were read on ${since}`);
  });
});

describe("a citation never restates its number, and the sign carries no explainer", () => {
  it("restates no number, and explains the act alone where the citation names one", () => {
    // A citation never restates its own number, and the act it names is said
    // once, in the citation's own bracket; the sign is read as a reader reads
    // it, with no words of its own.
    expect(composePageGlossary().section("Opportunity Card (Chancenkarte, § 20a)"))
      .toBe("Opportunity Card (Chancenkarte, § 20a)");
    expect(composePageGlossary().section("Experienced worker (§ 19c / § 6 BeschV)"))
      .toBe("Experienced worker (§ 19c / § 6 BeschV)");
    expect(composePageGlossary().section("§ 18d states it")).toBe("§ 18d states it");
    expect(composePageGlossary().prose("§ 18g AufenthG")).toBe("§ 18g AufenthG (the Residence Act)");
    expect(composePageGlossary().prose("§ 6 BeschV")).toBe("§ 6 BeschV (the Employment Ordinance)");
    // Once per page.
    const glossary = composePageGlossary();
    glossary.prose("§ 18g AufenthG");
    expect(glossary.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG");
  });

  it("no page carries the number twice, and none carries the sign's explainer", () => {
    const pages = readPagesAsText();
    expect(pages.length, "the builders drew too few pages").toBeGreaterThan(30);
    for (const { path, text } of pages) {
      expect(text, path).not.toMatch(/§ ([0-9]+[a-z]?)[,;] sections? \1\b/);
      expect(text, path).not.toMatch(/\(§ [0-9]+[a-z]?, section/);
      expect(text, path).not.toContain("§ = section");
    }
  });
});

describe("a rule with limbs is one sentence", () => {
  it("a rule's limbs open on the copy module's lead-in, never 'Either of these answers this rule:'", () => {
    // The lead-in introduces one line per path: "either" for two paths, and
    // never for three (paths-named.test.ts).
    const html = makeRoutePage(SHIPPED_DATASET, listRouteAddresses(SHIPPED_DATASET).find((a) => a.route.id === "es-blue-card")!, PINNED_WATCH_STATE).html;
    expect(readCollapsedText(html)).toContain(EITHER_PATH);
    expect(readCollapsedText(html)).not.toContain("Either of these");
  });
});

describe("the curator's note stays in the data", () => {
  it("no card and no page carries it", () => {
    expect(readCardBlocks(readDrawnRoute(composeVerdictFor(PRIYA_EXPLORING_ALL), "de-chancenkarte"), "sources")).not.toContain("times out");
    for (const { path, text } of readPagesAsText()) expect(text, path).not.toContain("times out");
  });
});

describe("/data/'s provenance line", () => {
  it("counts what stands, and says nothing of a count of none", () => {
    expect(sayProseProvenanceCounts(41, 12, 0)).toBe("41 sourced, 12 ours");
    expect(sayProseProvenanceCounts(41, 12, 2)).toBe("41 sourced, 12 ours, 2 kept on a dated reason");
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    expect(readCollapsedText(html)).not.toContain("standing on a dated reason");
    expect(readCollapsedText(html)).not.toMatch(/\b0 kept on a dated reason/);
  });
});

describe("the question counter", () => {
  it("says about, not up to", () => {
    expect(sayQuestionCounter(1, 24)).toBe("Question 1 of about 24");
    const html = drawQuestionCard({
      dataset: SHIPPED_DATASET, question: { field: "destination", label: "x", options: fieldOptions(SHIPPED_DATASET, "destination") },
      answers: {}, asked: [], editing: null, total: 24,
    });
    expect(readCollapsedText(html)).toContain("Question 1 of about 24");
    expect(readCollapsedText(html)).not.toContain("of up to");
    // The first paint too.
    expect(readCollapsedText(makeInterviewPage(SHIPPED_DATASET, PINNED_WATCH_STATE).body)).toContain("of about");
  });
});

/** Every page's text, each drawn by its builder, for the sweeps above. */
const readPagesAsText = (): { path: string; text: string }[] =>
  drawPages(PINNED_WATCH_STATE).map(({ where, html }) => ({ path: where, text: readCollapsedText(html) }));
