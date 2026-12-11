import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { listCountryLinks } from "../src/lib/slug.js";
import { makeDataPage, makeStatusAlias } from "../src/lib/make-data-page.js";
import { TRAFFIC_COUNTER_NOTE, TRANSLATION_POLICY } from "../src/lib/copy/data-page.js";
import { hasUnbalancedQuotationMark, quotedSpans, routeProvenance } from "permit-rulebook-data";
import { makeNotFoundPage } from "../src/lib/not-found.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { listIndexedPaths, drawSitemapXml } from "../src/lib/sitemap.js";
import { DATA_PATH, FEEDBACK_PATH, composeAbsoluteUrl, resolveSiteUrl } from "../src/lib/site.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { dist } from "./browser-walk.js";
import { drawFrameAlone, readSiteHeader } from "./frame-alone.js";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { drawPages, type ReaderPage } from "./reader-pages.js";
import { readText } from "./read-text.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The Orientation lens (RUBRIC 1.3), which the site map's own birth demanded.
 *
 * The product reached 29 pages with every screen approved on its own and nobody
 * owning the space between them: the interview navigated by its footer, a route
 * page by a crumb, a country page by nothing, and from Germany there was no way
 * to France at all (site map, 2026-09-08). A header that differs between pages
 * is the same defect wearing a fix, so the first case here is that every page
 * ships the identical header markup.
 */

/** The header as it stands in the page, from `<header class="site-head">` to its close. */
const findSiteHeader = (html: string): string => {
  const start = html.indexOf('<header class="site-head">');
  if (start < 0) return "";
  const end = html.indexOf("</header>", start);
  return html.slice(start, end + "</header>".length);
};

/**
 * The same header with the two things that legitimately differ taken off, so
 * pages compare: the current-page marks, and — since s13 put the four countries
 * under one word — the disclosure's word itself, which is the country's own
 * name on a page that belongs to one (`tests/feedback-in-the-frame.test.ts`). Everything else in the
 * header must be the same bytes on every page.
 */
const dropMarks = (header: string): string =>
  header.replace(/ aria-current="(page|true)"/g, "")
    .replace(/<summary class="tap-min">[^<]*<\/summary>/, '<summary class="tap-min">WORD</summary>')
    .replace(/\s+/g, " ").trim();

describe("one header, every page", () => {
  const pages = drawPages(PINNED_WATCH_STATE);

  it("every page carries the header, and it is the same markup on all of them", () => {
    expectAtLeastTheFewestPages(pages, "the builders drew too few pages");
    const reference = dropMarks(readSiteHeader(drawFrameAlone(SHIPPED_DATASET)));
    for (const page of pages) {
      const header = findSiteHeader(page.html);
      expect(header, `${page.where} has no site header`).not.toBe("");
      expect(dropMarks(header), `${page.where}'s header differs from every other page's`).toBe(reference);
    }
  });

  it("the country a page belongs to is the one marked, and only that one", expectOnlyItsOwnCountryMarked);

  it("the interview and the data page mark their own word, and the 404 and the old data address nothing", () => {
    expect(findSiteHeader(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html)).toContain(`href="${resolveSiteUrl(DATA_PATH)}" aria-current="page"`);
    for (const html of [makeStatusAlias(SHIPPED_DATASET, PINNED_WATCH_STATE).html, makeNotFoundPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html])
      expect(findSiteHeader(html)).not.toContain("aria-current");
    // The interview as its builder draws it: it places the frame's header itself.
    const home = makeInterviewPage(SHIPPED_DATASET, PINNED_WATCH_STATE).body;
    expect([...findSiteHeader(home).matchAll(/href="([^"]*)" aria-current="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`))
      .toEqual([`${resolveSiteUrl("/")} page`]);
  });

  it("from every page, the other three countries, the checker and the data page are one link away", () => {
    const wanted = [...listCountryLinks(SHIPPED_DATASET).map((l) => resolveSiteUrl(l.path)), resolveSiteUrl("/"), resolveSiteUrl(DATA_PATH)];
    for (const page of pages) {
      const hrefs = new Set([...page.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!));
      for (const want of wanted)
        expect(hrefs.has(want), `${page.where} cannot reach ${want} without another page`).toBe(true);
    }
  });
});

/** Checks a country page marks its own country as the page, and a route page its country as where it sits. */
function expectOnlyItsOwnCountryMarked() {
  for (const page of makeCountryPages(SHIPPED_DATASET, PINNED_WATCH_STATE)) {
    const header = findSiteHeader(page.html);
    const marks = [...header.matchAll(/aria-current="([^"]*)"/g)].map((m) => m[1]);
    expect(marks, page.path).toEqual(["page"]);
    const link = new RegExp(`href="${resolveSiteUrl(page.path)}" aria-current="page"`);
    expect(header, `${page.path} marks a country that is not its own`).toMatch(link);
  }
  for (const page of makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE)) {
    const header = findSiteHeader(page.html);
    const marks = [...header.matchAll(/aria-current="([^"]*)"/g)].map((m) => m[1]);
    // A route page sits UNDER a country; it is not that country's page.
    expect(marks, page.path).toEqual(["true"]);
    const segment = page.path.split("/")[1];
    const country = listCountryLinks(SHIPPED_DATASET).find((l) => l.path === `/${segment}`);
    expect(country, `${page.path} sits under no country`).toBeDefined();
    expect(header, page.path).toContain(`href="${resolveSiteUrl(country!.path)}" aria-current="true"`);
  }
}

/** Where a page can be reached from, by the links it actually emits. */
const listHrefs = (html: string): string[] =>
  [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!).filter((h) => h.startsWith(resolveSiteUrl("/")));

/** Checks every route page is among the pages two clicks from the interview. */
function expectEveryRouteTwoClicksFromInterview(pages: ReaderPage[]) {
  const home = pages.find((p) => p.where === "/");
  expect(home, "no home page was drawn").toBeDefined();
  const first = new Set(listHrefs(home!.html));
  const second = new Set<string>(first);
  for (const href of first) {
    // A link names a page's address as `resolveSiteUrl` writes it.
    const page = pages.find((p) => resolveSiteUrl(p.where) === href);
    if (page) for (const next of listHrefs(page.html)) second.add(next);
  }
  for (const route of makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE))
    expect(second.has(resolveSiteUrl(route.path)), `${route.path} is more than two clicks from the interview`).toBe(true);
}

describe("everything is reachable, and not only from a footer", () => {
  const pages = drawPages(PINNED_WATCH_STATE);

  it("every route page is two clicks from the interview", () => expectEveryRouteTwoClicksFromInterview(pages));

  it("no page is reachable only from a footer", () => {
    // Every country page, the data page and the feedback page are in the
    // header, which is above the fold on every screen: the footer is a second
    // way, never the only one.
    const header = readSiteHeader(drawFrameAlone(SHIPPED_DATASET));
    for (const link of [...listCountryLinks(SHIPPED_DATASET).map((l) => l.path), "/", DATA_PATH, FEEDBACK_PATH])
      expect(header, `${link} is only reachable from a footer`).toContain(`href="${resolveSiteUrl(link)}"`);
  });

  it("the sitemap invites a crawler to the country pages and to the data page", () => {
    const xml = drawSitemapXml(SHIPPED_DATASET, PINNED_WATCH_STATE);
    for (const link of listCountryLinks(SHIPPED_DATASET)) expect(xml).toContain(`<loc>${composeAbsoluteUrl(link.path)}</loc>`);
    expect(xml).toContain(`<loc>${composeAbsoluteUrl(DATA_PATH)}</loc>`);
    expect(listIndexedPaths(SHIPPED_DATASET, PINNED_WATCH_STATE)).toContain(DATA_PATH);
    // And not to the error page, or to the data page's old address.
    expect(xml).not.toContain(`<loc>${composeAbsoluteUrl("/404")}</loc>`);
    expect(xml).not.toContain(`<loc>${composeAbsoluteUrl("/status")}</loc>`);
  });

  it("the old data address still answers, and says where the page went", () => {
    const alias = makeStatusAlias(SHIPPED_DATASET, PINNED_WATCH_STATE);
    expect(alias.path).toBe("/status");
    expect(alias.html).toContain(`content="0; url=${resolveSiteUrl(DATA_PATH)}"`);
    expect(alias.html).toContain(`href="${resolveSiteUrl(DATA_PATH)}"`);
    expect(alias.html).toContain('rel="canonical"');
    const built = `${dist}/status/index.html`;
    if (existsSync(built)) expect(readText(built)).toContain(resolveSiteUrl(DATA_PATH));
  });
});

/**
 * Why the proof is not in English, said on the page that answers for the data.
 *
 * A reader from India, Nigeria or Brazil meets six sentences of German statute
 * on a results card and is told nothing about why they are not translated
 * (isolated v1-gate critique, 2026-09-08, F4). The human's ruling: they never
 * will be, and the site says so — a translation would be our words standing
 * beside the authority's, and the original is the record.
 */
describe("the translation policy is stated where the data answers for itself", () => {
  it("stands beside the counter sentence on the data page, in the product's own register", () => {
    const html = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html;
    expect(html).toContain(TRANSLATION_POLICY);
    // Beside the counter sentence, not somewhere else on the page.
    const counter = html.indexOf(TRAFFIC_COUNTER_NOTE);
    const policy = html.indexOf(TRANSLATION_POLICY);
    expect(counter, "the counter sentence is gone").toBeGreaterThan(-1);
    expect(Math.abs(policy - counter), "the two sentences are not neighbours").toBeLessThan(600);
  });

  it("passes the prose gate as ours: nothing on the page is in quotation marks without its source", () => {
    // What a reader sees: the stylesheet and the scripts are not prose.
    const text = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html
      .replace(/<style[^]*?<[/]style>/g, " ").replace(/<script[^]*?<[/]script>/g, " ")
      .replace(/<[^>]*>/g, " ").split(/\s+/).join(" ");
    const said = new Set<string>();
    for (const country of SHIPPED_DATASET.countries)
      for (const route of country.routes)
        for (const p of routeProvenance(route)) said.add(p.value.quote.split(/\s+/).join(" "));
    for (const span of quotedSpans(text))
      expect([...said].some((q) => q.includes(span)), `“${span.slice(0, 80)}”`).toBe(true);
    expect(hasUnbalancedQuotationMark(text), "a quotation mark that closes nothing").toBe(false);
  });
});
