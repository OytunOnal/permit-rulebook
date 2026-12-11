import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { unreadSentence, unreadSources, type Dataset, type Route, type WatchState } from "permit-rulebook-data";
import { NO_LONGER_UPDATED_CLAIM } from "../src/lib/copy/data-page.js";
import { sayRereadState } from "../src/lib/copy/route-page.js";
import { LAST_RUN, NO_LONGER_UPDATED, sayUnreadLabel } from "../src/lib/copy/frame.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { makeRoutePages, type RoutePage } from "../src/lib/route-page/make-route-page.js";
import {
  reckonDatasetFacts, findRouteFacts, type DatasetFacts, type WatchRun,
} from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads, type PackageTypes } from "../src/lib/data-package.js";
import { readSiteFooter, drawFrameAlone } from "./frame-alone.js";
import { composeWatchState, PINNED_WATCH_STATE } from "./watch-state-at.js";
import { readSeenText } from "./text-of.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A run that left a source unread says so. `/data/`, the footer and the route
 * pages qualify the daily-read claim only on a day something went unread, and
 * say the plain thing on every other — which is why the clean day is checked
 * here as hard as the partial one.
 *
 * A clean day is rendered with an explicit empty list, never through the
 * default that reads the real state, which may itself hold an unread source.
 * What today's state says is the business of the cases named for it, below.
 */

/** The run the watch's state records, and what it left unread. */
const readStateRun = (): WatchRun<PackageTypes> => reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).watchRun;

/** Spain's salary-threshold PDF: five dataset values rest on it. */
const UMBRAL = "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/umbral-salarial.pdf";
/** The UGE requirements page: a sentinel, cited by no dataset value. */
const UGE_INDEX = "https://www.inclusion.gob.es/web/unidadgrandesempresas/autorizaciones-y-requisitos";
/** The IND's orientation-year page: a Dutch source, the second country a two-source sentence names. */
const ORIENTATION = "https://ind.nl/en/residence-permits/work/residence-permit-for-orientation-year";
/** BAMF's graduate page: it backs German values, so a run that misses it names a German source. */
const BAMF = "https://www.bamf.de/EN/Themen/MigrationAufenthalt/ZuwandererDrittstaaten/Arbeit/Hochschulabsolvent/hochschulabsolvent-node.html";

const spain = { id: "es-uge-umbral-pdf", url: UMBRAL };
const netherlands = { id: "nl-ind-orientation-year", url: ORIENTATION };
/** The day the state's reading of a source was taken: the day a sentence about it unread names. */
const readStateReadingDay = (source: { id: string }): string => PINNED_WATCH_STATE.entries[source.id]!.retrieved_at;
/** The footer of a page that hands the frame its facts on `state`. */
const drawFooterOn = (state: WatchState): string => readSiteFooter(drawFrameAlone(SHIPPED_DATASET, { facts: reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, state) }));

describe("what /data/ says on a day something went unread", () => {
  it("carries the qualification, in the human's words", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("2026-09-15", [spain])).html;
    expect(readSeenText(html)).toContain(
      `${NO_LONGER_UPDATED_CLAIM} — ${LAST_RUN} 2026-09-15. `
      + `A Spanish source did not answer on the last run; the values it backs were read on ${readStateReadingDay(spain)}.`);
  });

  it("names the countries, never our own ids, and never the run's own date as the stale one", () => {
    // The staler reading is named first, and its day is the one the sentence gives.
    expect(readStateReadingDay(spain) < readStateReadingDay(netherlands), "the state's Spanish reading is no longer the staler").toBe(true);
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("2026-09-15", [spain, netherlands])).html;
    const seen = readSeenText(html);
    expect(seen).toContain(
      `A Spanish and a Dutch source did not answer on the last run; the values they back were read on ${readStateReadingDay(spain)}`);
    expect(seen).not.toContain("es-uge-umbral-pdf");
    expect(seen).not.toContain("were read on 2026-09-15");
  });
});

describe("what /data/ says on a day something went unread", () => {
  /**
   * Spain's two UGE sources unread together. It names ONE source and not two,
   * and that is the rule working rather than failing: `es-uge-index` is a
   * sentinel — an edition index watched so a person notices a new PDF — and no
   * dataset value cites it. The reader is told about values, so the sentence
   * is about the PDF, and its date is the PDF's reading.
   */
  it("the run of 2026-09-15, as it would now be recorded", () => {
    const state = composeWatchState("2026-09-15", [spain, { id: "es-uge-index", url: UGE_INDEX }]);
    expect(unreadSources(SHIPPED_DATASET, state).map((u) => u.id)).toEqual(["es-uge-umbral-pdf"]);
    expect(readSeenText(makeDataPage(SHIPPED_DATASET, state).html)).toContain(
      `A Spanish source did not answer on the last run; the values it backs were read on ${readStateReadingDay(spain)}.`);
  });

  it("and on a clean day says exactly what it says today, with nothing added", () => {
    // The list is empty by name, not by the state's luck: the default reads
    // the real state, which may hold an unread source.
    const clean = makeDataPage(SHIPPED_DATASET, composeWatchState(readStateRun().lastRun)).html;
    expect(readSeenText(clean)).toContain(`${NO_LONGER_UPDATED_CLAIM} — ${LAST_RUN} ${readStateRun().lastRun}.`);
    expect(clean).not.toContain("did not answer on the last run");
    expect(clean).not.toContain("unread");
  });
});

describe("the footer's short form", () => {
  it("names the count beside the run, in figures, inside the same parenthesis", () => {
    const footer = drawFooterOn(composeWatchState("2026-09-15", [spain, netherlands]));
    expect(readSeenText(footer)).toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} 2026-09-15 · ${sayUnreadLabel(2)})`);
  });

  it("counts one in the singular", () => {
    const footer = drawFooterOn(composeWatchState("2026-09-15", [spain]));
    expect(readSeenText(footer)).toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} 2026-09-15 · ${sayUnreadLabel(1)})`);
  });

  it("says nothing at all when every source answered", () => {
    // The empty list is passed, not read: the default is the real state, which
    // may hold an unread source.
    const footer = drawFooterOn(composeWatchState(readStateRun().lastRun));
    expect(readSeenText(footer)).toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} ${readStateRun().lastRun})`);
    expect(footer).not.toContain("unread");
  });
});

/**
 * The shipped state as it is, with its real snapshots and their real dates,
 * plus Spain's two UGE sources recorded as unread — so the cases below bite
 * on the real state. Nothing here is typed except the two ids and urls;
 * every date comes off the file.
 */
const AS_RECORDED: WatchState = {
  ...PINNED_WATCH_STATE,
  unread: [{ id: "es-uge-umbral-pdf", url: UMBRAL }, { id: "es-uge-index", url: UGE_INDEX }],
};

/**
 * What every surface must say for a run and the list it left unread — the
 * plain thing on a clean day, the qualified thing on any other. One
 * function, both branches, so the real state and the two fabricated runs
 * below are held to the same words, and the branch taken is in every
 * message: a reader of a red run knows which day it was.
 *
 * The words come from the helpers the pages render with — `sayRereadState`,
 * `sayUnreadLabel`, `unreadSentence` — never retyped; the cases above pin the
 * words themselves, on lists they chose. The route sentence is asked with
 * the page's own count and the footer with the whole list.
 */
function expectEverySurfaceSays(facts: DatasetFacts<PackageTypes>, routes: RoutePage[], data: string): void {
  const { lastRun: run, unread } = facts.watchRun;
  const day = unread.length
    ? `an unread day, ${run}: ${unread.map((u) => u.id).join(", ")}`
    : `a clean day, ${run}`;
  const parenthesis = `${NO_LONGER_UPDATED} (${LAST_RUN} ${run}${unread.length ? ` · ${sayUnreadLabel(unread.length)}` : ""})`;
  expect(routes.length, day).toBeGreaterThan(20);
  for (const page of routes) {
    const seen = readSeenText(page.html);
    expect(seen, `${page.path} on ${day}`).toContain(`${sayRereadState(findRouteFacts(facts, page.json.route as Route).unread.length)}.`);
    expect(seen, `${page.path} on ${day}`).toContain(parenthesis);
    if (!unread.length) expect(seen, `${page.path} on ${day}`).not.toContain("unread");
  }
  const seen = readSeenText(data);
  expect(seen, `/data/ on ${day}`).toContain(
    `${NO_LONGER_UPDATED_CLAIM} — ${LAST_RUN} ${run}.${unread.length ? ` ${unreadSentence(unread)}` : ""} Nothing re-reads the sources now`);
  expect(seen, `/data/ on ${day}`).toContain(parenthesis);
  if (!unread.length) expect(seen, `/data/ on ${day}`).not.toContain("unread");
}

describe("the state this site is built against", () => {
  it("names Spain, on the shipped state's own dates", () => {
    const unread = unreadSources(SHIPPED_DATASET, AS_RECORDED);
    // The sentinel backs no dataset value, so one source is named, not two —
    // and the date is the PDF's, which is the date the approved sentence gives.
    expect(unread.map((u) => u.id)).toEqual(["es-uge-umbral-pdf"]);
    const since = PINNED_WATCH_STATE.entries["es-uge-umbral-pdf"]!.retrieved_at;
    expect(since, "the shipped state has lost the reading the sentence dates from").toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readSeenText(makeDataPage(SHIPPED_DATASET, AS_RECORDED).html)).toContain(
      `A Spanish source did not answer on the last run; the values it backs were read on ${since}.`);
  });

  it("and the date it names is marked up like every other date on the site", () => {
    const since = PINNED_WATCH_STATE.entries["es-uge-umbral-pdf"]!.retrieved_at;
    expect(makeDataPage(SHIPPED_DATASET, AS_RECORDED).html)
      .toContain(`were read on <b><time datetime="${since}">${since}</time></b>.`);
  });
});

describe("the state this site is built against", () => {
  /**
   * One fact, three surfaces, every one asked over the state with Spain's UGE
   * sources unread. The footer's count is every unread source the reader is
   * looking at; the route page's own sentence speaks for the page's own
   * sources, so its clause is on the pages that cite the unread one — the
   * Spanish pages resting on the UGE PDF — and the other pages say the plain
   * thing, casting no doubt on sources that were read fine.
   */
  it("no surface asserts the unqualified claim in the footer while a source is unread; the route sentence names its own", () => {
    const facts = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, AS_RECORDED);
    const run = PINNED_WATCH_STATE.last_run!;
    const routes = makeRoutePages(SHIPPED_DATASET, AS_RECORDED);
    const pages = [
      ...routes.map((p) => ({ path: p.path, html: p.html })),
      { path: "/data/", html: makeDataPage(SHIPPED_DATASET, AS_RECORDED).html },
    ];
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages)
      expect(readSeenText(page.html), page.path).toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} ${run} · ${sayUnreadLabel(1)})`);
    expect(readSeenText(makeDataPage(SHIPPED_DATASET, AS_RECORDED).html)).not.toContain(`${sayRereadState(0)}.`);
    const citing = routes.filter((p) => findRouteFacts(facts, p.json.route as Route).unread.length);
    expect(citing.map((p) => p.path).every((x) => x.startsWith("/spain/")), "the UGE PDF backs Spanish values").toBe(true);
    expect(citing.length).toBeGreaterThan(0);
    for (const page of routes) {
      const seen = readSeenText(page.html);
      if (citing.includes(page)) {
        expect(seen, page.path).not.toContain(`${sayRereadState(0)}.`);
        expect(seen, page.path).toContain(sayRereadState(1));
      } else {
        expect(seen, page.path).toContain(`${sayRereadState(0)}.`);
        expect(seen, page.path).not.toContain("did not reach");
      }
    }
  });
});

describe("the state this site is built against", () => {
  it("and every surface says the plain thing again the moment nothing is unread", () => {
    // Rendered over an empty list on purpose: the render with no list reads
    // the real state, and would measure the state's luck, not a clean day.
    const run = readStateRun().lastRun;
    for (const page of makeRoutePages(SHIPPED_DATASET, composeWatchState(run))) {
      const seen = readSeenText(page.html);
      expect(seen, page.path).toContain(`${sayRereadState(0)}.`);
      expect(seen, page.path).not.toContain("unread");
    }
    expect(readSeenText(makeDataPage(SHIPPED_DATASET, composeWatchState(run)).html)).toContain(`${NO_LONGER_UPDATED_CLAIM} — ${LAST_RUN} ${run}.`);
  });

  /**
   * The state this site is built against, whatever it says today. The render
   * with no arguments is the one the build ships, so it is the one asked.
   */
  it("every surface says what the state says today — clean or not", () => {
    expectEverySurfaceSays(reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE), makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE), makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html);
  });

  it("a fabricated clean run: the plain thing on every surface", () => {
    const state = composeWatchState(PINNED_WATCH_STATE.last_run!);
    const facts = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, state);
    expect(facts.watchRun.unread).toEqual([]);
    expectEverySurfaceSays(facts, makeRoutePages(SHIPPED_DATASET, state), makeDataPage(SHIPPED_DATASET, state).html);
  });
});

describe("the state this site is built against", () => {
  /**
   * A run that could not read BAMF's graduate page. The date comes off the
   * shipped snapshot, and the words are pinned here so the helpers above are checked
   * against a sentence a person approved, not only against themselves.
   */
  it("a fabricated run that missed one German source: the short form and the clause", () => {
    const run = PINNED_WATCH_STATE.last_run!;
    const state = composeWatchState(run, [{ id: "bamf-hochschulabsolvent", url: BAMF }]);
    const facts = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, state);
    expect(facts.watchRun.unread.map((u) => [u.id, u.countries])).toEqual([["bamf-hochschulabsolvent", ["DE"]]]);
    const since = PINNED_WATCH_STATE.entries["bamf-hochschulabsolvent"]!.retrieved_at;
    expectEverySurfaceSays(facts, makeRoutePages(SHIPPED_DATASET, state), makeDataPage(SHIPPED_DATASET, state).html);
    expect(readSeenText(makeDataPage(SHIPPED_DATASET, state).html)).toContain(
      `A German source did not answer on the last run; the values it backs were read on ${since}.`);
    expect(readSeenText(drawFooterOn(state)))
      .toContain(`${NO_LONGER_UPDATED} (${LAST_RUN} ${run} · ${sayUnreadLabel(1)})`);
  });

  /**
   * The fingerprint's own freeze. A route page renders the footer, and the
   * footer carries a fact that moves by itself — so the frozen fingerprint is
   * handed a copy of the state that carries a run on 1970-01-01 and names no
   * unread source, and gets silence whatever today's watch did.
   */
  it("a render asked about another run carries no count, so the frozen build cannot move", () => {
    for (const page of makeRoutePages(SHIPPED_DATASET, composeWatchState("1970-01-01"))) expect(page.html).not.toContain("unread");
  });
});

describe("the state this site is built against", () => {
  /**
   * `/data/`'s clean day, pinned against a fingerprint and not against this
   * build's own output, which could never catch a drift.
   *
   * The fixture's own `source` line is the record of which revision it was
   * taken at and what last moved it, so a builder who finds this case red
   * reads that line before deciding anything. The hash is over
   * the same frozen dataset the route-page fingerprint uses, with the live run
   * date normalised so that a page which is correct on every day does not fail
   * on all but one of them.
   */
  it("a clean day is byte-identical to the fingerprint", () => {
    const fixture = JSON.parse(readFileSync(new URL("fixtures/data-page-clean.json", import.meta.url), "utf8")) as
      { run: string; occurrences: number; sha256: string };
    const frozen = JSON.parse(readFileSync(new URL("fixtures/frozen-dataset.json", import.meta.url), "utf8")) as Dataset;
    const html = makeDataPage(frozen, composeWatchState(fixture.run)).html;
    expect(html.split(fixture.run).length - 1, "the page stopped printing the run where it did").toBe(fixture.occurrences);
    expect(createHash("sha256").update(html).digest("hex"),
      "/data/ changed on a clean day — regenerate the fixture only on purpose").toBe(fixture.sha256);
  });
});
