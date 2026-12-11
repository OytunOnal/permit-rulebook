import { describe, expect, it } from "vitest";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { makeFeedbackPage } from "../src/lib/make-feedback-page.js";
import { WIDE_FROM_PX } from "../src/lib/first-paint.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { listBuiltPagePaths, readBuiltSheets, listInlineSheets } from "./built-sheets.js";
import { drawFrameAlone } from "./frame-alone.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The site's one narrow/wide breakpoint is written once (#388, ruling 5 on
 * #323): a stylesheet names the narrow or the wide side, and the build writes
 * the first paint's width in its place, in the site's build and in the suite
 * alike. So the cases read what the reader gets, never the source sheets
 * (ruling 14 on #382): every width query a page carries turns at the first
 * paint's width, and no name is left for the browser to ignore.
 */

/**
 * The masthead's own breakpoints, `max-width: 959px` and `max-width: 480px` in
 * `identity.css`, each by the first width past it: other breakpoints than the
 * site's narrow/wide one (#388), so the cases let them stand.
 */
const MASTHEAD_TURNS = [960, 481];

/** Which side of a width a query reads, and the first width of the wide side. */
interface WidthQuery { side: "narrow" | "wide"; turnsAt: number }

/** The prelude of every `@media` rule in `css`, as written. */
const listMediaPreludes = (css: string): string[] =>
  [...css.matchAll(/@media\s*([^{]*)\{/g)].map((m) => m[1]!.trim());

/**
 * Every width a media prelude reads, in either form a sheet reaches the
 * browser in: the source's `(max-width: 760px)` and the minifier's
 * `(width<=760px)`. Throws on a width it cannot read, so no form slips past.
 */
function readWidthQueries(prelude: string): WidthQuery[] {
  const queries: WidthQuery[] = [];
  for (const m of prelude.matchAll(/\((min|max)-width\s*:\s*(\d+)px\)/g))
    queries.push(m[1] === "max" ? { side: "narrow", turnsAt: Number(m[2]) + 1 } : { side: "wide", turnsAt: Number(m[2]) });
  for (const m of prelude.matchAll(/\(width\s*(<=|<|>=|>)\s*(\d+)px\)/g)) {
    const px = Number(m[2]);
    queries.push(m[1]!.startsWith("<")
      ? { side: "narrow", turnsAt: m[1] === "<=" ? px + 1 : px }
      : { side: "wide", turnsAt: m[1] === ">=" ? px : px + 1 });
  }
  const widths = (prelude.match(/width/g) ?? []).length;
  if (queries.length !== widths) throw new Error(`a width the case cannot read: @media ${prelude}`);
  return queries;
}

/**
 * What a page's stylesheets say about its breakpoint: the names left in its
 * media queries, the sides it turns at the first paint's width, and every
 * width it turns at that is neither that width nor the masthead's own.
 */
function readBreakpoint(css: string): { namesLeft: string[]; sidesAtFirstPaint: string[]; strayTurns: string[] } {
  const preludes = listMediaPreludes(css);
  const queries = preludes.flatMap((prelude) => readWidthQueries(prelude).map((query) => ({ prelude, ...query })));
  return {
    namesLeft: preludes.filter((prelude) => prelude.includes("(--")),
    sidesAtFirstPaint: [...new Set(queries.filter((q) => q.turnsAt === WIDE_FROM_PX).map((q) => q.side))].sort(),
    strayTurns: queries
      .filter((q) => q.turnsAt !== WIDE_FROM_PX && !MASTHEAD_TURNS.includes(q.turnsAt))
      .map((q) => `@media ${q.prelude}`),
  };
}

/**
 * Asserts a page's breakpoint turns narrow and wide at the first paint's width
 * alone, with no name left; `where` names the page in each failure.
 */
function expectTurnsAtFirstPaintOnly(breakpoint: ReturnType<typeof readBreakpoint>, where: string): void {
  expect(breakpoint.namesLeft, `${where}: a breakpoint name left`).toEqual([]);
  expect(breakpoint.sidesAtFirstPaint, `${where} turns narrow and wide at the first paint's width`)
    .toEqual(["narrow", "wide"]);
  expect(breakpoint.strayTurns, `${where}: a width query off the first paint's width`).toEqual([]);
}

// The title these cases sit under; every block below repeats it, so each case keeps its id.
const WRITTEN_ONCE = "the breakpoint is written once";

describe(WRITTEN_ONCE, () => {
  it("every built page's narrow/wide queries carry the first paint's width, with no name left", () => {
    const pages = listBuiltPagePaths();
    const routes = SHIPPED_DATASET.countries.flatMap((country) => country.routes).length;
    expect(pages.length, "precondition: every page is built, the site's, one per route and one per country")
      .toBeGreaterThan(routes + SHIPPED_DATASET.countries.length);
    for (const page of pages) expectTurnsAtFirstPaintOnly(readBreakpoint(readBuiltSheets(page)), page);
  });
});

describe(WRITTEN_ONCE, () => {
  it("the pages the suite builds get the same width in place of the names", () => {
    // The suite reads the sheets through its own pipeline, not the build's, so
    // each page that inlines a sheet with a breakpoint is drawn here: the frame's
    // own and the route, country, data and feedback pages' rules.
    const pages = {
      frame: drawFrameAlone(SHIPPED_DATASET),
      route: makeRoutePage(SHIPPED_DATASET, listRouteAddresses(SHIPPED_DATASET)[0]!, PINNED_WATCH_STATE).html,
      country: makeCountryPages(SHIPPED_DATASET, PINNED_WATCH_STATE)[0]!.html,
      data: makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html,
      feedback: makeFeedbackPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html,
    };
    for (const [page, html] of Object.entries(pages)) {
      expectTurnsAtFirstPaintOnly(readBreakpoint(listInlineSheets(html).join("\n")), `the ${page} page`);
    }
  });
});
