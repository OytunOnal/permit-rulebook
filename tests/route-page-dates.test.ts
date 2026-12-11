import { describe, expect, it } from "vitest";
import { forEachCriterion, formatEUR, isScored, type Route } from "permit-rulebook-data";
import { reckonDatasetFacts, findRouteFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { makeRoutePage, makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { composeRouteFigure } from "../src/lib/route-lines.js";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { makeFeedbackPage } from "../src/lib/make-feedback-page.js";
import { makeNotFoundPage } from "../src/lib/not-found.js";
import { drawDatasetLd } from "../src/lib/draw-dataset-ld.js";
import { listSitemapEntries } from "../src/lib/sitemap.js";
import { ANSWER_SOURCED } from "../src/lib/copy/route-page.js";
import { formatDatasetDay } from "../src/lib/copy/frame.js";
import { DATA_PATH, FEEDBACK_PATH } from "../src/lib/site.js";
import { listCountryAddresses, listRouteAddresses } from "../src/lib/slug.js";
import { readPlainText } from "./text-of.js";
import { readSiteFooter, readStampedDay } from "./frame-alone.js";
import { findNoPermitNeededNotice } from "./no-permit-needed-notice.js";
import { listQuoteLines } from "./verdict-cards.js";
import { ONE_PAGE_PER_ROUTE } from "./one-page-per-route.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The dates a route page prints: its stamp, each figure's reading, the
 * dataset's version, and the daily check's line.
 */

const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);

/** The read dates of the quotes a page prints, in page order. */
const listQuoteDates = (html: string): string[] =>
  listQuoteLines(html).flatMap((line) => [...line.html.matchAll(/datetime="([^"]+)"/g)].map((d) => d[1]));

/** The panel a route page opens on: the figure it asks for, and the day it was read. */
const readAnswerPanel = (html: string): string => /<section class="answer"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";

describe(ONE_PAGE_PER_ROUTE, () => {
  it("the stamp is the newest date among the quotes the page prints, and every date is ISO", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      expect(page.readDate, page.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.readDate, page.path).toBe(listQuoteDates(page.html).sort().at(-1));
      // Never a second date format beside it.
      expect(readPlainText(page.html), page.path).not.toMatch(/\d{2}\s*·\s*\d{2}\s*·\s*\d{4}/);
      expect(readPlainText(page.html), page.path).not.toMatch(/\d{4}\.\d{2}\.\d{2}/);
    }
  });

  /**
   * R11 — one guarded formatter for the dataset's version.
   */
  it("prints the dataset version as a date and the schema version as a version", () => {
    expect(formatDatasetDay("2026.09.07")).toBe("2026-09-07");
    expect(formatDatasetDay("0.5.0")).toBe("0.5.0");
    // Every page states the dataset's version in the shared footer, in the
    // version's own form; the schema version stands on the data page alone,
    // where a reader who wants it is standing.
    for (const page of pages) {
      const text = readPlainText(page.html);
      expect(text, page.path).toContain(`dataset ${formatDatasetDay(SHIPPED_DATASET.dataset_version)}`);
      expect(text, page.path).not.toContain(`schema ${SHIPPED_DATASET.schema_version}`);
    }
  });
});

// The title these cases have always sat under; every block below repeats it, so each case keeps its id.
const DATES_WHAT_IT_PRINTS = "a route page dates what it prints";

/**
 * A page dates only what it prints (#76). The audience notice carries more
 * sentences than a route page prints: its `sources` stand on the results card,
 * and on a route page the citizenship card quotes only its `source`. So the
 * dataset is bent until a date reaches the notice and nothing printed: a
 * stamp read from the notice's whole list shows it, a stamp read from the page
 * cannot.
 */

// Newer than every read the dataset carries, so only the bent sources can put it on a stamp.
const NEVER_PRINTED = "2026-11-30";
const bent = structuredClone(SHIPPED_DATASET);
const audience = findNoPermitNeededNotice(bent);
for (const value of audience.sources ?? []) value.retrieved_at = NEVER_PRINTED;
const bentPages = listRouteAddresses(bent).map((a) => ({ route: a.route, page: makeRoutePage(bent, a, PINNED_WATCH_STATE) }));

/**
 * A page without the footer every page shares. The footer's read range is the
 * dataset's, every quoted sentence's (#323, rulings 1 and 6), so it ends on a
 * day only the results card prints as readily as on one this page prints; the
 * rest of the page dates only what it prints.
 */
const dropFooter = (html: string): string => html.replace(readSiteFooter(html), "");

describe(DATES_WHAT_IT_PRINTS, () => {
  it("draws the stamp from no source the page leaves out", () => {
    expect(audience.sources?.length, "the notice no longer carries a source the page leaves out").toBeTruthy();
    for (const { page } of bentPages) {
      expect(page.readDate, page.path).toBe(listQuoteDates(page.html).sort().at(-1));
      expect(dropFooter(page.html), page.path).not.toContain(NEVER_PRINTED);
    }
    for (const page of makeCountryPages(bent, PINNED_WATCH_STATE)) expect(dropFooter(page.html), page.path).not.toContain(NEVER_PRINTED);
  });

  it("a site-wide page dates the whole dataset, the sentences only the results card prints included", () => {
    expect(readStampedDay(makeDataPage(bent, PINNED_WATCH_STATE).html), "/data/").toBe(NEVER_PRINTED);
    expect(readStampedDay(makeFeedbackPage(bent, PINNED_WATCH_STATE).html), "/feedback/").toBe(NEVER_PRINTED);
    expect(readStampedDay(makeNotFoundPage(bent, PINNED_WATCH_STATE).html), "404").toBe(NEVER_PRINTED);
    expect(JSON.parse(drawDatasetLd(bent, DATA_PATH, reckonDatasetFacts(datasetFactsReads, bent, PINNED_WATCH_STATE))).dateModified, "Dataset JSON-LD").toBe(NEVER_PRINTED);
    const lastmod = new Map(listSitemapEntries(bent, PINNED_WATCH_STATE).map((e) => [e.path, e.lastmod]));
    for (const path of ["/", DATA_PATH, FEEDBACK_PATH]) expect(lastmod.get(path), path).toBe(NEVER_PRINTED);
    // A route page and a country page still date only what they print.
    for (const address of [...listRouteAddresses(bent), ...listCountryAddresses(bent)])
      expect(lastmod.get(address.path), address.path).not.toBe(NEVER_PRINTED);
    for (const page of makeCountryPages(bent, PINNED_WATCH_STATE)) expect(readStampedDay(page.html), page.path).not.toBe(NEVER_PRINTED);
  });

  it("a panel with no figure promises no sentence below it and dates nothing", () => {
    const bentFacts = reckonDatasetFacts(datasetFactsReads, bent, PINNED_WATCH_STATE);
    const readFigure = (route: Route): string => composeRouteFigure(bent, route, findRouteFacts(bentFacts, route).printed).value;
    const without = bentPages.filter(({ route }) => isScored(route) && !readFigure(route));
    expect(without.length, "no scored route is left without a figure").toBeGreaterThan(0);
    for (const { page } of without) {
      expect(readAnswerPanel(page.html), page.path).not.toContain(ANSWER_SOURCED);
      expect(readAnswerPanel(page.html), page.path).not.toContain("<time");
    }
    for (const { route, page } of bentPages)
      if (readFigure(route)) expect(readAnswerPanel(page.html), page.path).toContain(ANSWER_SOURCED);
  });
});

describe(DATES_WHAT_IT_PRINTS, () => {
  it("dates each headline figure by its own reading, the date its quote prints", () => {
    const moved = structuredClone(SHIPPED_DATASET);
    const spain = moved.countries.find((c) => c.code === "ES")!;
    const route = spain.routes.find((r) => r.id === "es-blue-card")!;
    // Two figures, each read on a day nothing else on the page was read.
    const days = ["2026-08-21", "2026-08-22"];
    const figures: { amount: number; day: string }[] = [];
    forEachCriterion(route.criteria, (c) => {
      if (c.op !== "gte") return;
      const day = days[figures.length]!;
      c.threshold.retrieved_at = day;
      figures.push({ amount: c.threshold.amount, day });
    });
    expect(figures.length, "the route no longer carries two figures").toBe(2);
    const page = makeRoutePage(moved, listRouteAddresses(moved).find((a) => a.route.id === route.id)!, PINNED_WATCH_STATE);
    const lines = readAnswerPanel(page.html).split("<br>");
    for (const { amount, day } of figures) {
      const line = lines.find((l) => l.includes(formatEUR(amount)));
      expect(line, `${formatEUR(amount)} is not in the panel`).toBeDefined();
      expect([...line!.matchAll(/datetime="([^"]+)"/g)].map((d) => d[1])).toEqual([day]);
      expect(listQuoteDates(page.html), `${day} is not the date a quote prints`).toContain(day);
    }
    expect(readAnswerPanel(page.html)).not.toContain(`datetime="${page.readDate}"`);
  });
});
