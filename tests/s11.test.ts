import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { unreadSentence, unreadSources, type Dataset, type Route, type WatchState } from "permit-rulebook-data";
import { DAILY_CHECK_CLAIM } from "../src/lib/copy/data-page.js";
import { dailyCheck } from "../src/lib/copy/route-page.js";
import { LAST_RUN, READ_DAILY, unreadLabel } from "../src/lib/copy/frame.js";
import { dataPage } from "../src/lib/data-page.js";
import { routePages, type RoutePage } from "../src/lib/route-page/route-page.js";
import { watchState } from "../src/lib/site.js";
import {
  reckonDatasetFacts, routeFactsOf, type DatasetFacts, type WatchRun,
} from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { footerIn, frameAlone } from "./frame-alone.js";
import { watchStateAt } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * s11 — a partial run says so.
 *
 * The watch failed on five consecutive days on the same two Spanish sources,
 * and the state it commits before the failure is what the site prints from. So
 * `/data/` said "Every source is re-read daily — last run 2026-09-15" while two
 * of them had not been read since 2026-09-07 and were still backing values on
 * live pages. The claim was true of 42 sources and false of two.
 *
 * The qualification appears only on a day something went unread, and disappears
 * on every other — which is why the clean day is checked here as hard as the
 * partial one.
 *
 * A clean day is rendered with an explicit empty list, never through the
 * default that reads the real state. The first unread day — 2026-09-16, when
 * BAMF's graduate page did not answer — turned five cases red that had passed
 * for five days only because the state had been clean for five days (s15, run
 * 35098352421). What today's state says is the business of the cases named
 * for it, below.
 */

/** The run the watch's state records, and what it left unread. */
const stateRun = (): WatchRun => reckonDatasetFacts(SHIPPED_DATASET, watchState).watchRun;
const readerSees = (html: string): string =>
  html.replace(/<[^>]*>/g, "").split(/\s+/).join(" ").split(String.fromCharCode(160)).join(" ").trim();

/** Spain's salary-threshold PDF: five dataset values rest on it. */
const UMBRAL = "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/umbral-salarial.pdf";
/** The UGE requirements page: a sentinel, cited by no dataset value. */
const UGE_INDEX = "https://www.inclusion.gob.es/web/unidadgrandesempresas/autorizaciones-y-requisitos";
const ORIENTATION = "https://ind.nl/en/residence-permits/work/residence-permit-for-orientation-year";
/** BAMF's graduate page: the first source a real run left unread (2026-09-16). */
const BAMF = "https://www.bamf.de/EN/Themen/MigrationAufenthalt/ZuwandererDrittstaaten/Arbeit/Hochschulabsolvent/hochschulabsolvent-node.html";

const spain = { id: "es-uge-umbral-pdf", url: UMBRAL };
const netherlands = { id: "nl-ind-orientation-year", url: ORIENTATION };
/** The day the state's reading of a source was taken: the day a sentence about it unread names. */
const stateReadingDayOf = (source: { id: string }): string => watchState.entries[source.id]!.retrieved_at;
/** The footer of a page that hands the frame its facts on `state`. */
const footerOn = (state: WatchState): string => footerIn(frameAlone(SHIPPED_DATASET, { facts: reckonDatasetFacts(SHIPPED_DATASET, state) }));

describe("what /data/ says on a day something went unread", () => {
  it("carries the qualification, in the human's words", () => {
    const html = dataPage(SHIPPED_DATASET, watchStateAt("2026-09-15", [spain])).html;
    expect(readerSees(html)).toContain(
      `${DAILY_CHECK_CLAIM} — ${LAST_RUN} 2026-09-15. `
      + `A Spanish source did not answer on the last run; the values it backs were read on ${stateReadingDayOf(spain)}.`);
  });

  it("names the countries, never our own ids, and never the run's own date as the stale one", () => {
    // The staler reading is named first, and its day is the one the sentence gives.
    expect(stateReadingDayOf(spain) < stateReadingDayOf(netherlands), "the state's Spanish reading is no longer the staler").toBe(true);
    const html = dataPage(SHIPPED_DATASET, watchStateAt("2026-09-15", [spain, netherlands])).html;
    const seen = readerSees(html);
    expect(seen).toContain(
      `A Spanish and a Dutch source did not answer on the last run; the values they back were read on ${stateReadingDayOf(spain)}`);
    expect(seen).not.toContain("es-uge-umbral-pdf");
    expect(seen).not.toContain("were read on 2026-09-15");
  });

  /**
   * The case that would have caught the defect, on the two sources that caused
   * it: the ids and pages the run of 2026-09-11 to 2026-09-15 could not read.
   *
   * It names ONE source and not two, and that is the rule working rather than
   * failing: `es-uge-index` is a sentinel — an edition index watched so a person
   * notices a new PDF — and no dataset value cites it. The reader is told about
   * values, so the sentence is about the PDF, and its date is 2026-09-07.
   */
  it("the run of 2026-09-15, as it would now be recorded", () => {
    const state = watchStateAt("2026-09-15", [spain, { id: "es-uge-index", url: UGE_INDEX }]);
    expect(unreadSources(SHIPPED_DATASET, state).map((u) => u.id)).toEqual(["es-uge-umbral-pdf"]);
    expect(readerSees(dataPage(SHIPPED_DATASET, state).html)).toContain(
      `A Spanish source did not answer on the last run; the values it backs were read on ${stateReadingDayOf(spain)}.`);
  });

  it("and on a clean day says exactly what it says today, with nothing added", () => {
    // "Today" was the clean day this case was written on; the list is empty
    // by name, not by the state's luck (the first unread day, 2026-09-16, run
    // 35098352421).
    const clean = dataPage(SHIPPED_DATASET, watchStateAt(stateRun().lastRun)).html;
    expect(readerSees(clean)).toContain(`${DAILY_CHECK_CLAIM} — ${LAST_RUN} ${stateRun().lastRun}.`);
    expect(clean).not.toContain("did not answer on the last run");
    expect(clean).not.toContain("unread");
  });
});

describe("the footer's short form", () => {
  it("names the count beside the run, in figures, inside the same parenthesis", () => {
    const footer = footerOn(watchStateAt("2026-09-15", [spain, netherlands]));
    expect(readerSees(footer)).toContain(`${READ_DAILY} (${LAST_RUN} 2026-09-15 · ${unreadLabel(2)})`);
  });

  it("counts one in the singular", () => {
    const footer = footerOn(watchStateAt("2026-09-15", [spain]));
    expect(readerSees(footer)).toContain(`${READ_DAILY} (${LAST_RUN} 2026-09-15 · ${unreadLabel(1)})`);
  });

  it("says nothing at all when every source answered", () => {
    // The empty list is passed, not read: the default is the real state, and
    // the real state stopped being clean on 2026-09-16 (s15, run 35098352421).
    const footer = footerOn(watchStateAt(stateRun().lastRun));
    expect(readerSees(footer)).toContain(`${READ_DAILY} (${LAST_RUN} ${stateRun().lastRun})`);
    expect(footer).not.toContain("unread");
  });
});

describe("the state this site is built against", () => {
  /**
   * The case named for the real state, and it has to bite on the real state.
   *
   * Its first version asked whether the page said "has not answered" when the
   * derivation was non-empty — and with a shipped state that records no unread
   * list, both sides were false and it passed over a page that still made the
   * unqualified claim (Spec review, 2026-09-15). This one takes the shipped
   * state as it is, with its real snapshots and their real dates, and puts back
   * the one thing the run of 2026-09-15 failed to write down: that it could not
   * read Spain's two UGE sources. Nothing here is typed except the two ids and
   * urls that failed; every date comes off the file.
   */
  const AS_RECORDED: WatchState = {
    ...watchState,
    unread: [{ id: "es-uge-umbral-pdf", url: UMBRAL }, { id: "es-uge-index", url: UGE_INDEX }],
  };

  it("names Spain, on the shipped state's own dates", () => {
    const unread = unreadSources(SHIPPED_DATASET, AS_RECORDED);
    // The sentinel backs no dataset value, so one source is named, not two —
    // and the date is the PDF's, which is the date the approved sentence gives.
    expect(unread.map((u) => u.id)).toEqual(["es-uge-umbral-pdf"]);
    const since = watchState.entries["es-uge-umbral-pdf"]!.retrieved_at;
    expect(since, "the shipped state has lost the reading the sentence dates from").toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readerSees(dataPage(SHIPPED_DATASET, AS_RECORDED).html)).toContain(
      `A Spanish source did not answer on the last run; the values it backs were read on ${since}.`);
  });

  it("and the date it names is marked up like every other date on the site", () => {
    const since = watchState.entries["es-uge-umbral-pdf"]!.retrieved_at;
    expect(dataPage(SHIPPED_DATASET, AS_RECORDED).html)
      .toContain(`were read on <b><time datetime="${since}">${since}</time></b>.`);
  });

  /**
   * One fact, three surfaces. The route page typed its own copy of the claim
   * and went on making it unqualified on 28 pages while `/data/` and the footer
   * had learned better (Standards review, 2026-09-15). Every surface is asked
   * here, over the state as the failing run would have recorded it.
   *
   * Since s23 the route page's own sentence speaks for the page's own
   * sources: the footer's count is still every unread source the reader is
   * looking at, but the clause under the scope heading is on the pages that
   * cite the unread one — the Spanish pages resting on the UGE PDF — and the
   * other pages say the plain thing (v1.1 gate critique, F3: 27 of 28 pages
   * cast doubt on sources that were read fine).
   */
  it("no surface asserts the unqualified claim in the footer while a source is unread; the route sentence names its own", () => {
    const facts = reckonDatasetFacts(SHIPPED_DATASET, AS_RECORDED);
    const run = watchState.last_run!;
    const routes = routePages(SHIPPED_DATASET, AS_RECORDED);
    const pages = [
      ...routes.map((p) => ({ path: p.path, html: p.html })),
      { path: "/data/", html: dataPage(SHIPPED_DATASET, AS_RECORDED).html },
    ];
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages)
      expect(readerSees(page.html), page.path).toContain(`${READ_DAILY} (${LAST_RUN} ${run} · ${unreadLabel(1)})`);
    expect(readerSees(dataPage(SHIPPED_DATASET, AS_RECORDED).html)).not.toContain(`${dailyCheck(0)}.`);
    const citing = routes.filter((p) => routeFactsOf(facts, p.json.route as Route).unread.length);
    expect(citing.map((p) => p.path).every((x) => x.startsWith("/spain/")), "the UGE PDF backs Spanish values").toBe(true);
    expect(citing.length).toBeGreaterThan(0);
    for (const page of routes) {
      const seen = readerSees(page.html);
      if (citing.includes(page)) {
        expect(seen, page.path).not.toContain(`${dailyCheck(0)}.`);
        expect(seen, page.path).toContain(dailyCheck(1));
      } else {
        expect(seen, page.path).toContain(`${dailyCheck(0)}.`);
        expect(seen, page.path).not.toContain("did not reach");
      }
    }
  });

  it("and every surface says the plain thing again the moment nothing is unread", () => {
    // Rendered over an empty list on purpose: the render with no list reads
    // the real state, and the first unread day (2026-09-16, run 35098352421)
    // showed this case had been measuring the state's luck, not a clean day.
    const run = stateRun().lastRun;
    for (const page of routePages(SHIPPED_DATASET, watchStateAt(run))) {
      const seen = readerSees(page.html);
      expect(seen, page.path).toContain(`${dailyCheck(0)}.`);
      expect(seen, page.path).not.toContain("unread");
    }
    expect(readerSees(dataPage(SHIPPED_DATASET, watchStateAt(run)).html)).toContain(`${DAILY_CHECK_CLAIM} — ${LAST_RUN} ${run}.`);
  });

  /**
   * What every surface must say for a run and the list it left unread — the
   * plain thing on a clean day, the qualified thing on any other. One
   * function, both branches, so the real state and the two fabricated runs
   * below are held to the same words, and the branch taken is in every
   * message: a reader of a red run knows which day it was (s15).
   *
   * The words come from the helpers the pages render with — `dailyCheck`,
   * `unreadLabel`, `unreadSentence` — never retyped; the cases above pin the
   * words themselves, on lists they chose. The route sentence is asked with
   * the page's own count (s23, F3) and the footer with the whole list (s11).
   */
  function everySurfaceSays(facts: DatasetFacts, routes: RoutePage[], data: string): void {
    const { lastRun: run, unread } = facts.watchRun;
    const day = unread.length
      ? `an unread day, ${run}: ${unread.map((u) => u.id).join(", ")}`
      : `a clean day, ${run}`;
    const parenthesis = `${READ_DAILY} (${LAST_RUN} ${run}${unread.length ? ` · ${unreadLabel(unread.length)}` : ""})`;
    expect(routes.length, day).toBeGreaterThan(20);
    for (const page of routes) {
      const seen = readerSees(page.html);
      expect(seen, `${page.path} on ${day}`).toContain(`${dailyCheck(routeFactsOf(facts, page.json.route as Route).unread.length)}.`);
      expect(seen, `${page.path} on ${day}`).toContain(parenthesis);
      if (!unread.length) expect(seen, `${page.path} on ${day}`).not.toContain("unread");
    }
    const seen = readerSees(data);
    expect(seen, `/data/ on ${day}`).toContain(
      `${DAILY_CHECK_CLAIM} — ${LAST_RUN} ${run}.${unread.length ? ` ${unreadSentence(unread)}` : ""} A source that has moved`);
    expect(seen, `/data/ on ${day}`).toContain(parenthesis);
    if (!unread.length) expect(seen, `/data/ on ${day}`).not.toContain("unread");
  }

  /**
   * The state this site is built against, whatever it says today. The render
   * with no arguments is the one the build ships, so it is the one asked.
   */
  it("every surface says what the state says today — clean or not", () => {
    everySurfaceSays(reckonDatasetFacts(SHIPPED_DATASET, watchState), routePages(SHIPPED_DATASET), dataPage(SHIPPED_DATASET).html);
  });

  it("a fabricated clean run: the plain thing on every surface", () => {
    const state = watchStateAt(watchState.last_run!);
    const facts = reckonDatasetFacts(SHIPPED_DATASET, state);
    expect(facts.watchRun.unread).toEqual([]);
    everySurfaceSays(facts, routePages(SHIPPED_DATASET, state), dataPage(SHIPPED_DATASET, state).html);
  });

  /**
   * The first unread day as it was recorded: BAMF's graduate page, fetch
   * failed on 2026-09-16, last read 2026-09-07. The date comes off the shipped
   * snapshot, and the words are pinned here so the helpers above are checked
   * against a sentence a person approved, not only against themselves.
   */
  it("a fabricated run that missed one German source: the short form and the clause", () => {
    const run = watchState.last_run!;
    const state = watchStateAt(run, [{ id: "bamf-hochschulabsolvent", url: BAMF }]);
    const facts = reckonDatasetFacts(SHIPPED_DATASET, state);
    expect(facts.watchRun.unread.map((u) => [u.id, u.countries])).toEqual([["bamf-hochschulabsolvent", ["DE"]]]);
    const since = watchState.entries["bamf-hochschulabsolvent"]!.retrieved_at;
    everySurfaceSays(facts, routePages(SHIPPED_DATASET, state), dataPage(SHIPPED_DATASET, state).html);
    expect(readerSees(dataPage(SHIPPED_DATASET, state).html)).toContain(
      `A German source did not answer on the last run; the values it backs were read on ${since}.`);
    expect(readerSees(footerOn(state)))
      .toContain(`${READ_DAILY} (${LAST_RUN} ${run} · ${unreadLabel(1)})`);
  });

  /**
   * The fingerprint's own freeze. A route page renders the footer, and the
   * footer carries a fact that moves by itself — so the frozen fingerprint is
   * handed a copy of the state that carries a run on 1970-01-01 and names no
   * unread source, and gets silence whatever today's watch did.
   */
  it("a render asked about another run carries no count, so the frozen build cannot move", () => {
    for (const page of routePages(SHIPPED_DATASET, watchStateAt("1970-01-01"))) expect(page.html).not.toContain("unread");
  });

  /**
   * `/data/`'s clean day, pinned against a fingerprint and not against this
   * build's own output — which is what the first version of this case compared,
   * and it could never have caught a drift (Spec review, 2026-09-15).
   *
   * The fingerprint was born here, in s11, and has moved since: s12 gave the
   * list its two labels, and s13 moved the header and the footer every page
   * shares. Its own `source` line is the record of which
   * revision it was taken at and what last moved it, so a builder who finds
   * this case red reads that line before deciding anything. The hash is over
   * the same frozen dataset the route-page fingerprint uses, with the live run
   * date normalised so that a page which is correct on every day does not fail
   * on all but one of them.
   */
  it("a clean day is byte-identical to the fingerprint", () => {
    const fixture = JSON.parse(readFileSync(new URL("fixtures/data-page-clean.json", import.meta.url), "utf8")) as
      { run: string; occurrences: number; sha256: string };
    const frozen = JSON.parse(readFileSync(new URL("fixtures/frozen-dataset.json", import.meta.url), "utf8")) as Dataset;
    const html = dataPage(frozen, watchStateAt(fixture.run)).html;
    expect(html.split(fixture.run).length - 1, "the page stopped printing the run where it did").toBe(fixture.occurrences);
    expect(createHash("sha256").update(html).digest("hex"),
      "/data/ changed on a clean day — regenerate the fixture only on purpose").toBe(fixture.sha256);
  });
});
