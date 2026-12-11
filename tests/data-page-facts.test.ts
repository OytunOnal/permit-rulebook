import { describe, expect, it } from "vitest";
import type { Dataset } from "permit-rulebook-data";
import { makeDataPage } from "../src/lib/make-data-page.js";
import {
  NO_LONGER_UPDATED_CLAIM, DATASET_VERSION, LAST_CHECKED, NEWEST_VALUE_CHANGED, QUOTED_VALUES, ROUTES_TERM, SCHEMA_VERSION,
  SENTENCES_OF_OURS,
} from "../src/lib/copy/data-page.js";
import { RULES_READ, formatDatasetDay, drawReadRange } from "../src/lib/copy/frame.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { composeWatchState, PINNED_WATCH_STATE } from "./watch-state-at.js";
import { findNoPermitNeededNotice } from "./no-permit-needed-notice.js";
import { readSeenText } from "./text-of.js";
import { readStampedDay } from "./frame-alone.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * `/data/`'s fact lists. Two dates sit side by side there, each under a word
 * that means it: the day a value last changed (the newest `retrieved_at` among
 * values) and the day everything was last checked (the run the freshness
 * sentence prints, read from the same place so the two cannot drift). The seven
 * facts stand in three lists, one kind each.
 */

/** The dataset's facts on the watch's own state. */
const reckonFacts = (d: Dataset) => reckonDatasetFacts(datasetFactsReads, d, PINNED_WATCH_STATE);

/**
 * "What it holds today", as the reader meets it: three lists, each of one kind,
 * and each of their rows a term with what stands under it. Cases assert rows,
 * since a substring of the whole page would pass on a label sitting anywhere.
 */
function readFactLists(html: string): { kind: string; rows: [string, string][] }[] {
  return [...html.matchAll(/<dl class="facts([^"]*)">([\s\S]*?)<\/dl>/g)].map((list) => ({
    kind: list[1]!.trim(),
    rows: [...list[2]!.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)]
      .map((row) => [readSeenText(row[1]!), readSeenText(row[2]!)] as [string, string]),
  }));
}

/** Every fact on the page, whichever list holds it. */
const listFactRows = (html: string): [string, string][] => readFactLists(html).flatMap((list) => list.rows);

const listTerms = (html: string): string[] => listFactRows(html).map(([term]) => term);
const findValueUnderTerm = (html: string, term: string): string | undefined =>
  listFactRows(html).find(([t]) => t === term)?.[1];

/** Spain's salary-threshold PDF, standing for a source a run left unread. */
const spain = {
  id: "es-uge-umbral-pdf",
  url: "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/umbral-salarial.pdf",
};

describe("what /data/ says about when a value changed", () => {
  it("says changed, under the word that means it, and never 'read' again", () => {
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    expect(listTerms(html)).toContain(NEWEST_VALUE_CHANGED);
    expect(html, "the misread label is still on the page").not.toContain("Newest value read");
  });

  it("prints the newest retrieved_at among the dataset's values", () => {
    expect(findValueUnderTerm(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html, NEWEST_VALUE_CHANGED)).toBe(reckonFacts(SHIPPED_DATASET).newestValueChanged);
  });

  /**
   * The page carries two read dates: the newest `retrieved_at` among values,
   * and the dataset's newest read date, which folds in every notice's
   * sentences. The shipped dataset cannot keep them apart, so it is bent: a
   * notice is re-read after the newest value. The stamp moves; no value moved,
   * so the row must not. Both halves are asserted on one render, because the
   * contrast is the thing being proved.
   */
  it("does not follow a notice's read date, though the stamp on the same page does", () => {
    const NOTICE_DAY = "2026-12-12";
    const fake = structuredClone(SHIPPED_DATASET);
    findNoPermitNeededNotice(fake).source.retrieved_at = NOTICE_DAY;

    expect(NOTICE_DAY > reckonFacts(fake).newestValueChanged, "the bent date is not newer than every value")
      .toBe(true);
    expect(reckonFacts(fake).readRange.newest, "the bent notice did not reach the stamp").toBe(NOTICE_DAY);

    const html = makeDataPage(fake, composeWatchState("2026-09-30")).html;
    expect(findValueUnderTerm(html, NEWEST_VALUE_CHANGED), "a re-read notice moved a row about values changing")
      .toBe(reckonFacts(fake).newestValueChanged);
    expect(readStampedDay(html), "the stamp lost the newest date the site published").toBe(NOTICE_DAY);
    expect(findValueUnderTerm(html, NEWEST_VALUE_CHANGED)).not.toBe(readStampedDay(html));
  });
});

describe("what /data/ says about when everything was last checked", () => {
  it("carries the watch's last run as its own row, directly beneath the one above", () => {
    const terms = listTerms(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html);
    expect(findValueUnderTerm(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html, LAST_CHECKED)).toBe(reckonFacts(SHIPPED_DATASET).watchRun.lastRun);
    expect(terms.indexOf(LAST_CHECKED)).toBe(terms.indexOf(NEWEST_VALUE_CHANGED) + 1);
  });

  // One fact, one source: the freshness sentence prints the run too, and a
  // second reading of the state would be a second fact that could disagree.
  it("is the run the sentence below it prints, never a second copy", () => {
    for (const run of ["2026-09-15", "1970-01-01"]) {
      const html = makeDataPage(SHIPPED_DATASET, composeWatchState(run)).html;
      expect(findValueUnderTerm(html, LAST_CHECKED)).toBe(run);
      expect(readSeenText(html)).toContain(`last checked ${run}`);
    }
  });

  // On a day a source went unread the row is still the run's date; the sentence
  // below has the room to say which sources and since when.
  it("states the run and leaves the exception to the sentence that can carry it", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("2026-09-15", [spain])).html;
    expect(findValueUnderTerm(html, LAST_CHECKED)).toBe("2026-09-15");
    expect(readSeenText(html)).toContain("A Spanish source did not answer on the last run");
  });

  /**
   * The watch's last run is "" before the watch has ever written. A row is a
   * claim with a date in it; with no date there is no row, and no `datetime=""`
   * for a machine to read as a fact.
   */
  it("prints no row at all when the state has no run", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("")).html;
    expect(listTerms(html)).not.toContain(LAST_CHECKED);
    expect(html).not.toContain(LAST_CHECKED);
    expect(html, "an empty date is on the page for a machine to read").not.toContain(`datetime=""`);
    expect(readSeenText(html)).toContain(`${NO_LONGER_UPDATED_CLAIM}.`);
  });
});

describe("how the two rows are built", () => {
  it("both are dates, marked up as dates, like the rows around them", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("2026-09-15")).html;
    const newest = reckonFacts(SHIPPED_DATASET).newestValueChanged;
    expect(html).toContain(`<dt>${NEWEST_VALUE_CHANGED}</dt><dd><time datetime="${newest}">${newest}</time></dd>`);
    expect(html).toContain(`<dt>${LAST_CHECKED}</dt><dd><time datetime="2026-09-15">2026-09-15</time></dd>`);
  });

  /**
   * The words live in the copy module, like every other label on this site:
   * each label is on the page once, and it is the constant's own text — which
   * is what a second copy typed into the template would break.
   */
  it("says each label once, in the words the copy module holds", () => {
    const html = makeDataPage(SHIPPED_DATASET, composeWatchState("2026-09-15")).html;
    for (const label of [NEWEST_VALUE_CHANGED, LAST_CHECKED])
      expect(html.split(label).length - 1, label).toBe(1);
  });
});

describe("how the list is grouped, after the human read it on the live page", () => {
  /**
   * Three lists by kind: the dates, the counts, the Routes sentence. Which fact
   * is in which list is the decision, and a page that regrouped them would
   * still pass every other case here.
   */
  it("holds the seven facts in three lists, each of one kind", () => {
    expect(readFactLists(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html).map((list) => [list.kind, list.rows.map(([term]) => term)]))
      .toEqual([
        ["facts-dates", [DATASET_VERSION, SCHEMA_VERSION, NEWEST_VALUE_CHANGED, LAST_CHECKED]],
        ["facts-counts", [QUOTED_VALUES, SENTENCES_OF_OURS]],
        ["facts-wide", [ROUTES_TERM]],
      ]);
  });

  /**
   * Routes is alone in the last list because its sentence needs the width to
   * keep its full wording, so the wording is read off the dataset and compared.
   */
  it("leaves the Routes sentence its full wording, alone on its row", () => {
    const { counts } = reckonFacts(SHIPPED_DATASET);
    expect(findValueUnderTerm(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html, ROUTES_TERM)).toBe(
      `${counts.scored} scored, ${counts.quotedOnly} quoted and dated but not scored, in ${
        SHIPPED_DATASET.countries.length} countries`);
  });

  /**
   * One date format on a page. The dataset stamps its version with dots; the
   * visible text takes the day form the `datetime` attribute and the footer
   * take, and the dataset's own string is not rewritten.
   */
  it("prints the dataset version as a day, like every other date beside it", () => {
    const day = formatDatasetDay(SHIPPED_DATASET.dataset_version);
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    expect(findValueUnderTerm(html, DATASET_VERSION)).toBe(day);
    expect(findValueUnderTerm(html, DATASET_VERSION), "dots among dashes").not.toContain(".");
    expect(SHIPPED_DATASET.dataset_version, "the dataset's own version string was rewritten").toContain(".");
    expect(html).toContain(`<dt>${DATASET_VERSION}</dt><dd><time datetime="${day}">${day}</time></dd>`);
  });
});
describe("what this slice does not touch", () => {
  /**
   * "Read" still means what it says everywhere it was already right: that
   * sentence was taken from that page on that day.
   */
  it("leaves the stamp, the quote dates and the footer's range alone", () => {
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    const seen = readSeenText(html);
    expect(seen).toContain(RULES_READ);
    expect(seen).toContain(drawReadRange("\u0000", "\u0000").split("\u0000")[0]!.trim());
    expect(html).toContain("<small>read ");
    expect(readStampedDay(html)).toBe(reckonFacts(SHIPPED_DATASET).readRange.newest);
  });

  /** And every fact that was in the list is still in it, once. */
  it("carries the same seven facts, none lost and none said twice", () => {
    const terms = listTerms(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html);
    expect(terms).toEqual([
      DATASET_VERSION, SCHEMA_VERSION, NEWEST_VALUE_CHANGED, LAST_CHECKED,
      QUOTED_VALUES, SENTENCES_OF_OURS, ROUTES_TERM,
    ]);
    expect(terms, "a fact is on the page twice").toEqual([...new Set(terms)]);
  });
});
