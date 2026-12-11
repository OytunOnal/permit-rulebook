import { describe, expect, it } from "vitest";
import {
  CHECK_YOURS, DISCLAIMER, LAST_RUN, OWNER, PRODUCT_NAME, NO_LONGER_UPDATED, ROUTE_AS_JSON, sayCopyrightNotice, formatDatasetDay,
  drawReadRange, sayUnreadLabel,
} from "../src/lib/copy/frame.js";
import { listCountryLinks } from "../src/lib/slug.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { FRESHNESS_HUMAN_HAND } from "../src/lib/copy/data-page.js";
import { DATA_PATH, FEEDBACK_PATH, NEW_NEED_URL, REPO_DATA, SPONSOR_URL, TRACKER_URL, resolveSiteUrl } from "../src/lib/site.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { WIDE_FROM_PX } from "../src/lib/first-paint.js";
import { PHONE, type BrowserPage } from "../scripts/browser/browser.mjs";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { readSiteFooter, drawFrameAlone } from "./frame-alone.js";
import { FALLBACK_STACK } from "./fallback-stack.js";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import { drawPages, type ReaderPage } from "./reader-pages.js";
import { readSeenText } from "./text-of.js";
import type { WatchState } from "permit-rulebook-data";
import { LIVE_WATCH_STATE, PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * One footer under every page, the same block on each, so the way out of the
 * product does not depend on the page a reader stands on. The header answers
 * "where am I"; this answers "where else, and who says so".
 */

/** A day as the watch and the dataset write it, as a pattern's source, so the checks that set it inside other words build from it. */
const ISO_DAY = "[0-9]{4}-[0-9]{2}-[0-9]{2}";

/** The read range's words before its first day, as the copy says them. */
const READ_RANGE_OPENING = drawReadRange("\u0000", "\u0000").split("\u0000")[0]!;

/**
 * What the footer's parenthesis says on the day `state` records — derived from
 * the state, never assumed, since a source may go unread on any day. A case
 * reading a page drawn here passes the state it drew on; a case measuring the
 * built site passes the live one, which the build drew on. `day` is for the
 * assertion message, so a red run says which kind of day it was.
 */
function readWatchDay(state: WatchState): { run: string; unread: number; parenthesis: string; day: string } {
  const { lastRun: run, unread } = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, state).watchRun;
  return {
    run,
    unread: unread.length,
    parenthesis: `(${LAST_RUN} ${run}${unread.length ? ` \u00b7 ${sayUnreadLabel(unread.length)}` : ""})`,
    day: unread.length
      ? `an unread day, ${run}: ${unread.map((u) => u.id).join(", ")}`
      : `a clean day, ${run}`,
  };
}

/** The footer with the two things that legitimately differ taken out. */
const dropPermittedDifferences = (footer: string): string =>
  footer
    .replace(/ aria-current="(page|true)"/g, "")
    .replace(new RegExp(`<li><a class="tap-min" href="[^"]*">${ROUTE_AS_JSON}</a></li>`), "")
    // "Check yours" is pre-scoped where a country is known, so its href is the
    // page's business, not the footer's.
    .replace(/<li class="act"><a class="tap-min" href="[^"]*">/, '<li class="act"><a href="CHECK">')
    .replace(/\s+/g, " ")
    .trim();

/** Checks every page carries the site footer, the same block as the frame's own. */
function expectOneFooterOnEveryPage(pages: ReaderPage[]) {
  expectAtLeastTheFewestPages(pages, "the builders drew too few pages");
  const reference = dropPermittedDifferences(readSiteFooter(drawFrameAlone(SHIPPED_DATASET)));
  for (const page of pages) {
    expect(() => readSiteFooter(page.html), `${page.where} has no site footer`).not.toThrow();
    expect(dropPermittedDifferences(readSiteFooter(page.html)), `${page.where}'s footer differs from every other page's`).toBe(reference);
  }
}

/** Checks the footer differs only by the marked country or route and the route's own JSON. */
function expectOnlyTheTwoDifferences(pages: ReaderPage[]) {
  // The current country is marked as the header marks it.
  for (const page of pages.filter((p) => listCountryLinks(SHIPPED_DATASET).some((l) => p.where === l.path))) {
    const footer = readSiteFooter(page.html);
    expect(footer, page.where).toContain('aria-current="page"');
  }
  for (const route of makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE)) {
    const footer = readSiteFooter(route.html);
    expect(footer, route.path).toContain('aria-current="true"');
    // And the route's own JSON, which no other page may claim.
    expect(footer, route.path).toContain(ROUTE_AS_JSON);
    expect(footer, route.path).toContain(`href="${resolveSiteUrl(`${route.path}.json`)}"`);
  }
  const routePaths = new Set(makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE).map((r) => r.path));
  for (const page of pages.filter((p) => !routePaths.has(p.where)))
    expect(readSiteFooter(page.html), `${page.where} offers a route's JSON`).not.toContain(ROUTE_AS_JSON);
}

/** Checks every footer link on every page stays inside the site or goes to an allowed host, and none mails. */
function expectEveryFooterLinkResolves(pages: ReaderPage[]) {
  const inside = new Set([
    ...listCountryLinks(SHIPPED_DATASET).map((l) => resolveSiteUrl(l.path)),
    resolveSiteUrl("/"), resolveSiteUrl(DATA_PATH), resolveSiteUrl(FEEDBACK_PATH), ...makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE).map((r) => resolveSiteUrl(`${r.path}.json`)),
  ]);
  // The tracker's links live on /feedback/, where they are named as the option
  // for a reader with an account; the footer's own outbound links are the
  // repository, the licence and the sponsorship.
  const ALLOWED = [REPO_DATA, SPONSOR_URL,
    "https://github.com/OytunOnal/permit-rulebook-data/blob/master/data/LICENSE"];
  for (const page of pages) {
    const footer = readSiteFooter(page.html);
    // Nor is the address written out: not one "@" in the footer's text.
    expect(readSeenText(footer).includes("@"), `${page.where}: the footer prints a mail address`).toBe(false);
    for (const href of [...footer.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!)) {
      if (href.startsWith("http")) {
        expect(ALLOWED.some((a) => href.startsWith(a)), `${page.where}: ${href}`).toBe(true);
        expect(href.startsWith(TRACKER_URL) || href.startsWith(NEW_NEED_URL),
          `${page.where}: the tracker is back in the footer`).toBe(false);
        continue;
      }
      // No mail address in the footer, linked or written: the address lives
      // on /feedback/ only.
      expect(href.startsWith("mailto:"), `${page.where}: the footer links a mail address`).toBe(false);
      // Internal: either a page we build, or the pre-scoped checker.
      const bare = href.split("?")[0]!;
      expect(inside.has(href) || inside.has(bare), `${page.where}: ${href} goes nowhere`).toBe(true);
    }
  }
}

/** Checks the data line states the read range, the last run and the dataset day, from the dataset and the watch. */
function expectDataLineStatesTheReadSpan() {
  const read = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).readRange;
  const footer = readSiteFooter(drawFrameAlone(SHIPPED_DATASET));
  expect(footer).toContain(`${READ_RANGE_OPENING}<b><time datetime="${read.oldest}">`);
  // "No longer updated" says when the sources were last checked, from the
  // watch's own state — and, where that run left a source unread, how many.
  const state = readWatchDay(PINNED_WATCH_STATE);
  expect(readSeenText(footer), state.day).toContain(`${NO_LONGER_UPDATED} ${state.parenthesis}`);
  expect(state.run, "the watch has never recorded a run").toMatch(new RegExp(`^${ISO_DAY}$`));
  expect(footer).toContain(`dataset ${formatDatasetDay(SHIPPED_DATASET.dataset_version)}`);
  // The oldest is really the oldest, and the two ends are different days.
  expect(read.oldest < read.newest, `${read.oldest}..${read.newest}`).toBe(true);
  // The schema version belongs to the data page now, not to every page.
  expect(footer).not.toContain(SHIPPED_DATASET.schema_version);
  expect(footer).toContain(sayCopyrightNotice(read.newest.slice(0, 4), OWNER));
}

describe("one footer, every page", () => {
  // On the pinned state the frame draws its own footer on, so the two compare.
  const pages = drawPages(PINNED_WATCH_STATE);

  it("every page carries it, and it is the same block on all of them", () => expectOneFooterOnEveryPage(pages));

  it("the two things that may differ, and nothing else", () => expectOnlyTheTwoDifferences(pages));

  it("the disclaimer is said once per page, in the words the copy module holds", () => {
    for (const page of pages) {
      const text = page.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
      const said = text.split(DISCLAIMER).length - 1;
      expect(said, `${page.where} says the disclaimer ${said} times`).toBe(1);
    }
  });

  it("every link resolves inside the site or names an allowed host — and none is a mail address", () => expectEveryFooterLinkResolves(pages));

  it("every outbound link says it leaves, and cannot reach back", () => {
    const footer = readSiteFooter(drawFrameAlone(SHIPPED_DATASET));
    for (const tag of [...footer.matchAll(/<a [^>]*href="https?:[^"]*"[^>]*>/g)].map((m) => m[0])) {
      expect(tag, tag).toContain('target="_blank"');
      expect(tag, tag).toContain('rel="noopener"');
      expect(tag, tag).toContain('class="out');
    }
  });

  it("the data line states the span the values were read over, from the dataset", expectDataLineStatesTheReadSpan);
});

/** And how it lays out, measured at the widths the critique named. */
const skipped = skipReason();

/** In the page, as JSON: the footer's columns, tap heights and underlines, which exist only once the page is laid
 * out, so the browser measures them. */
function readLayoutInPage(): string {
  const foot = document.querySelector(".site-foot")!;
  const columnLefts = [...foot.querySelectorAll(".col")].map((c) => Math.round(c.getBoundingClientRect().left));
  const links = [...foot.querySelectorAll("a")].map((a) => ({
    text: (a.textContent ?? "").trim(), height: Math.round(a.getBoundingClientRect().height),
    underline: getComputedStyle(a).textDecorationLine }));
  const lines = [...foot.querySelectorAll(".line > span")].map((s) => Math.round(s.getBoundingClientRect().height));
  return JSON.stringify({ rows: new Set(columnLefts).size, columnLefts, links, lines });
}

/** In the page: the page's text tracked 0.11em wider, standing in for a family drawn wider than the fallback stack. */
function trackWiderInPage(): number {
  const style = document.createElement("style");
  style.textContent = "body{letter-spacing:0.11em}";
  document.head.appendChild(style);
  return 1;
}

/** Whether the page has loaded with its fonts, which the layout is drawn in. */
const LOADED_WITH_FONTS = 'document.readyState === "complete" && document.fonts.status === "loaded"';

/**
 * The footer's layout on the page at `path` once it has settled: the page
 * drawn, loaded with its fonts, and at rest.
 */
async function readSettledLayout(page: BrowserPage, url: string, path: string): Promise<unknown> {
  await page.goto(url);
  await page.waitUntil(LOADED_WITH_FONTS, `the page at ${path} never loaded with its fonts`);
  await page.waitUntilAtRest();
  return JSON.parse(await page.evaluate(`(${readLayoutInPage})()`));
}

/** Checks the footer has `columns` columns at `width` on every kind of page, its links tap targets that look like links. */
async function expectFooterColumnsAt(width: number, columns: number) {
  const seen = await walkBuiltSite(async ({ page, url: addressOf }) => {
    const at: Record<string, unknown> = {};
    // The same block on every page, so the count is measured on each.
    for (const [name, path] of [
      ["route", "/germany/eu-blue-card-general/"], ["interview", "/"],
      ["country", "/germany/"], ["data", "/data/"],
    ] as const) {
      at[name] = await readSettledLayout(page, addressOf(path), path);
    }
    return at;
  }, { viewport: { width, height: 900 }, mobile: width < 500 }) as Record<string, {
    rows: number; columnLefts: number[];
    links: { text: string; height: number; underline: string }[];
    lines: number[];
  }>;

  for (const [name, page] of Object.entries(seen))
    expect(page.rows, `${name} at ${width}: columns at ${page.columnLefts.join(", ")}`).toBe(columns);
  // Every link is a tap target, and looks like a link before it is touched.
  for (const link of seen.route!.links) {
    expect(link.height, `"${link.text}" is ${link.height} px at ${width}`).toBeGreaterThanOrEqual(44);
    // Every column link looks like a link at rest. The one exception is
    // the action, which is a bordered button and says so that way. No link
    // here may be a mail address.
    expect(link.text.includes("@"), `"${link.text}" is a mail address in the footer`).toBe(false);
    if (link.text === CHECK_YOURS || link.text.endsWith(PRODUCT_NAME)) continue;
    expect(link.underline, `"${link.text}" has no resting underline`).toContain("underline");
  }
}

/** In the page: the footer line's width, each token's, and each element held on one line (`nowrap`) with how many
 * lines it sits on, as JSON. An inline element that wraps has fragments at more than one top edge (a fragment count
 * would not do: a token holding a `time` child has one per child on a single line). */
function readFooterTokensInPage(): string {
  const measureWidth = (el: Element) => Math.round(el.getBoundingClientRect().width);
  return JSON.stringify({
    column: measureWidth(document.querySelector(".site-foot .line")!),
    lines: [...document.querySelectorAll(".site-foot .line > span")].map((el) => ({ text: el.textContent!.trim().slice(0, 30), width: measureWidth(el) })),
    held: [...document.querySelectorAll(".site-foot .line *")].filter((el) => getComputedStyle(el).whiteSpace === "nowrap")
      .map((el) => ({ text: el.textContent!.trim(), width: measureWidth(el), lines: new Set([...el.getClientRects()].map((r) => Math.round(r.top))).size })),
  });
}

/** The data line at phone width under wider fonts: its column's width, its two lines and every token held whole. */
async function readHeldTokensAtPhoneWidth() {
  return JSON.parse(await walkBuiltSite(async ({ page, url: addressOf }) => {
    await page.goto(addressOf("/germany/eu-blue-card-general/"));
    // The runner's fonts are wider than this machine's, and a family wider
    // still is only a matter of time: measure the widened case.
    await page.evaluate(FALLBACK_STACK);
    await page.evaluate(`(${trackWiderInPage})()`);
    await page.waitUntilAtRest();
    return page.evaluate(`(${readFooterTokensInPage})()`);
  }, PHONE) as string) as {
    column: number; lines: { text: string; width: number }[];
    held: { text: string; width: number; lines: number }[];
  };
}

/**
 * Checks the last-run parenthesis is held as the day's state allows: whole on
 * a clean day, in two held halves on an unread one.
 */
function expectLastRunParenthesisHeld(texts: string[]) {
  // The last-run parenthesis is among them on a clean day. With a count in
  // it, it is wider than the phone's column, so it may break at its
  // separator — after the dot, as the line's other breaks fall — and each
  // half is held whole and measured above. The page measured is the built
  // site's, so the day is the live state's, the one the build drew on.
  const state = readWatchDay(LIVE_WATCH_STATE);
  if (state.unread) {
    expect(texts.some((t) => new RegExp(`^\\(${LAST_RUN} ${ISO_DAY} \u00b7$`).test(t)), `${state.day}: ${texts.join(" | ")}`)
      .toBe(true);
    expect(texts, `${state.day}: ${texts.join(" | ")}`).toContain(`${sayUnreadLabel(state.unread)})`);
  } else {
    expect(texts.some((t) => new RegExp(`^\\(${LAST_RUN} ${ISO_DAY}\\)$`).test(t)), `${state.day}: ${texts.join(" | ")}`)
      .toBe(true);
  }
}

/** Checks nothing held whole on the data line is wider than its column at phone width. */
async function expectNothingHeldWiderThanItsColumn() {
  const seen = await readHeldTokensAtPhoneWidth();

  // Each of the two lines fits its column: a line that cannot break inside
  // itself is exactly how the page came to scroll sideways in CI.
  expect(seen.lines.length, "the data line is missing").toBe(2);
  for (const line of seen.lines)
    expect(line.width, `"${line.text}..." is ${line.width} px in a ${seen.column} px column`)
      .toBeLessThanOrEqual(seen.column);
  expect(seen.held.length, "the lines hold no token whole").toBeGreaterThan(5);
  for (const token of seen.held) {
    // The design rule: nothing may be nowrap wider than the column it sits
    // in, or the column cannot hold it and the page scrolls sideways.
    expect(token.width, `"${token.text}" is ${token.width} px in a ${seen.column} px column`)
      .toBeLessThanOrEqual(seen.column);
    expect(token.lines, `"${token.text}" wrapped inside itself`).toBeLessThanOrEqual(1);
  }
  // The tokens a reader must never see split.
  const texts = seen.held.map((t) => t.text.split(String.fromCharCode(160)).join(" "));
  expect(texts.some((t) => t.includes(OWNER)), texts.join(" | ")).toBe(true);
  expectLastRunParenthesisHeld(texts);
  expect(texts.filter((t) => new RegExp(`^${ISO_DAY}$`).test(t)).length,
    `read dates held whole: ${texts.join(" | ")}`).toBeGreaterThanOrEqual(2);
}

describe.skipIf(skipped !== null)("the footer lays out where it says it does", () => {
  // The mock's own steps: three columns, two on the narrow side, one below 480. Measured
  // per page, because a count that depends on how wide the page happens to be
  // is not a design.
  for (const [width, columns] of [[1100, 3], [WIDE_FROM_PX, 3], [WIDE_FROM_PX - 1, 2], [600, 2], [481, 2], [390, 1]] as const)
    it(`${columns} column${columns === 1 ? "" : "s"} at ${width} px`, () => expectFooterColumnsAt(width, columns), 180000);

  it("at 390 nothing that cannot break is wider than its column", expectNothingHeldWiderThanItsColumn, 180000);
});

/**
 * The corner date is the newest reading in the dataset, and only a person
 * writes one. What moves by itself is the watch's own run, so that is what is
 * printed, read from the watch's state rather than described.
 */
describe("what the site says about the last check is what the watch recorded", () => {
  it("the data page prints the watch's own last-run day", () => {
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    const run = reckonDatasetFacts(datasetFactsReads, SHIPPED_DATASET, PINNED_WATCH_STATE).watchRun.lastRun;
    expect(run, "the watch state carries no last_run").toMatch(new RegExp(`^${ISO_DAY}$`));
    expect(html).toContain(`${LAST_RUN} <b><time datetime="${run}">${run}</time></b>`);
    // It says nothing re-reads the sources now.
    expect(readSeenText(html)).toContain(FRESHNESS_HUMAN_HAND);
  });

  it("the same day, in the footer, on every page", () => {
    const state = readWatchDay(PINNED_WATCH_STATE);
    // On the pinned state, the one the pages are drawn on.
    for (const page of drawPages(PINNED_WATCH_STATE))
      expect(readSeenText(readSiteFooter(page.html)), `${page.where} on ${state.day}`)
        .toContain(`${NO_LONGER_UPDATED} ${state.parenthesis}`);
  });
});
