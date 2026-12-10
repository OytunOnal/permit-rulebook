import { describe, expect, it } from "vitest";
import dataset from "permit-rulebook-data/data/dataset.json";
import { forEachCriterion, formatEUR, isScored, type Dataset, type Route } from "permit-rulebook-data";
import { reckonDatasetFacts, routeFactsOf } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { routePage, routePages } from "../src/lib/route-page/route-page.js";
import { routeFigure } from "../src/lib/route-lines.js";
import { countryPages } from "../src/lib/country-page.js";
import { dataPage } from "../src/lib/data-page.js";
import { feedbackPage } from "../src/lib/feedback-page.js";
import { notFoundPage } from "../src/lib/not-found.js";
import { datasetLd } from "../src/lib/dataset-ld.js";
import { sitemapEntries } from "../src/lib/sitemap.js";
import { ANSWER_SOURCED } from "../src/lib/copy/route-page.js";
import { datasetDay } from "../src/lib/copy/frame.js";
import { DATA_PATH, FEEDBACK_PATH } from "../src/lib/site.js";
import { countryAddresses, routeAddresses } from "../src/lib/slug.js";
import { textOf } from "./text-of.js";
import { footerIn } from "./frame-alone.js";
import { noPermitNeededNoticeOf } from "./no-permit-needed-notice.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";

/**
 * The dates a route page prints: its stamp, each figure's reading, the
 * dataset's version, and the daily check's line.
 */

const ds = dataset as unknown as Dataset;
const pages = routePages(ds, PINNED_WATCH_STATE);

/** The read dates of the quotes a page prints, in page order. */
const quoteDatesOf = (html: string): string[] =>
  [...html.matchAll(/<div class="src">[\s\S]*?<\/div>/g)]
    .flatMap((m) => [...m[0].matchAll(/datetime="([^"]+)"/g)].map((d) => d[1]));

/** The panel a route page opens on: the figure it asks for, and the day it was read. */
const answerOf = (html: string): string => /<section class="answer"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";

describe("s6 — one page per route, generated from the dataset", () => {
  it("the stamp is the newest date among the quotes the page prints, and every date is ISO", () => {
    for (const address of routeAddresses(ds)) {
      const page = routePage(ds, address, PINNED_WATCH_STATE);
      expect(page.readDate, page.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.readDate, page.path).toBe(quoteDatesOf(page.html).sort().at(-1));
      // Never a second date format beside it.
      expect(textOf(page.html), page.path).not.toMatch(/\d{2}\s*·\s*\d{2}\s*·\s*\d{4}/);
      expect(textOf(page.html), page.path).not.toMatch(/\d{4}\.\d{2}\.\d{2}/);
    }
  });

  /**
   * R11 — one guarded formatter for the dataset's version.
   */
  it("prints the dataset version as a date and the schema version as a version", () => {
    expect(datasetDay("2026.09.07")).toBe("2026-09-07");
    expect(datasetDay("0.5.0")).toBe("0.5.0");
    // Every page states the dataset's version in the shared footer, in the
    // version's own form; the schema version moved to the data page, where a
    // reader who wants it is standing (human, 2026-09-08).
    for (const page of pages) {
      const text = textOf(page.html);
      expect(text, page.path).toContain(`dataset ${datasetDay(ds.dataset_version)}`);
      expect(text, page.path).not.toContain(`schema ${ds.schema_version}`);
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

// Newer than every read the dataset carries, so only the bent sources can
// put it on a stamp: the dataset's newest read is 2026-10-21 since the
// German Blue Card's IT path was read (#134), past the 2026-09-30 used before.
const NEVER_PRINTED = "2026-11-30";
const bent = structuredClone(ds);
const audience = noPermitNeededNoticeOf(bent);
for (const value of audience.sources ?? []) value.retrieved_at = NEVER_PRINTED;
const bentPages = routeAddresses(bent).map((a) => ({ route: a.route, page: routePage(bent, a, PINNED_WATCH_STATE) }));

/**
 * A page without the footer every page shares. The footer's read range is the
 * dataset's, every quoted sentence's (#323, rulings 1 and 6), so it ends on a
 * day only the results card prints as readily as on one this page prints; the
 * rest of the page dates only what it prints.
 */
const pageOwnHtml = (html: string): string => html.replace(footerIn(html), "");

describe(DATES_WHAT_IT_PRINTS, () => {
  it("draws the stamp from no source the page leaves out", () => {
    expect(audience.sources?.length, "the notice no longer carries a source the page leaves out").toBeTruthy();
    for (const { page } of bentPages) {
      expect(page.readDate, page.path).toBe(quoteDatesOf(page.html).sort().at(-1));
      expect(pageOwnHtml(page.html), page.path).not.toContain(NEVER_PRINTED);
    }
    for (const page of countryPages(bent, PINNED_WATCH_STATE)) expect(pageOwnHtml(page.html), page.path).not.toContain(NEVER_PRINTED);
  });

  it("a site-wide page dates the whole dataset, the sentences only the results card prints included", () => {
    const stampOf = (html: string): string | undefined =>
      /<div class="stamps">[\s\S]*?<time datetime="([^"]*)"/.exec(html)?.[1];
    expect(stampOf(dataPage(bent, PINNED_WATCH_STATE).html), "/data/").toBe(NEVER_PRINTED);
    expect(stampOf(feedbackPage(bent, PINNED_WATCH_STATE).html), "/feedback/").toBe(NEVER_PRINTED);
    expect(stampOf(notFoundPage(bent, PINNED_WATCH_STATE).html), "404").toBe(NEVER_PRINTED);
    expect(JSON.parse(datasetLd(bent, DATA_PATH, reckonDatasetFacts(bent, PINNED_WATCH_STATE))).dateModified, "Dataset JSON-LD").toBe(NEVER_PRINTED);
    const lastmod = new Map(sitemapEntries(bent, PINNED_WATCH_STATE).map((e) => [e.path, e.lastmod]));
    for (const path of ["/", DATA_PATH, FEEDBACK_PATH]) expect(lastmod.get(path), path).toBe(NEVER_PRINTED);
    // A route page and a country page still date only what they print.
    for (const address of [...routeAddresses(bent), ...countryAddresses(bent)])
      expect(lastmod.get(address.path), address.path).not.toBe(NEVER_PRINTED);
    for (const page of countryPages(bent, PINNED_WATCH_STATE)) expect(stampOf(page.html), page.path).not.toBe(NEVER_PRINTED);
  });

  it("a panel with no figure promises no sentence below it and dates nothing", () => {
    const bentFacts = reckonDatasetFacts(bent, PINNED_WATCH_STATE);
    const figureOf = (route: Route): string => routeFigure(bent, route, routeFactsOf(bentFacts, route).printed).value;
    const without = bentPages.filter(({ route }) => isScored(route) && !figureOf(route));
    expect(without.length, "no scored route is left without a figure").toBeGreaterThan(0);
    for (const { page } of without) {
      expect(answerOf(page.html), page.path).not.toContain(ANSWER_SOURCED);
      expect(answerOf(page.html), page.path).not.toContain("<time");
    }
    for (const { route, page } of bentPages)
      if (figureOf(route)) expect(answerOf(page.html), page.path).toContain(ANSWER_SOURCED);
  });
});

describe(DATES_WHAT_IT_PRINTS, () => {
  it("dates each headline figure by its own reading, the date its quote prints", () => {
    const moved = structuredClone(ds);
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
    const page = routePage(moved, routeAddresses(moved).find((a) => a.route.id === route.id)!, PINNED_WATCH_STATE);
    const lines = answerOf(page.html).split("<br>");
    for (const { amount, day } of figures) {
      const line = lines.find((l) => l.includes(formatEUR(amount)));
      expect(line, `${formatEUR(amount)} is not in the panel`).toBeDefined();
      expect([...line!.matchAll(/datetime="([^"]+)"/g)].map((d) => d[1])).toEqual([day]);
      expect(quoteDatesOf(page.html), `${day} is not the date a quote prints`).toContain(day);
    }
    expect(answerOf(page.html)).not.toContain(`datetime="${page.readDate}"`);
  });
});
