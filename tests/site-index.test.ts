import { describe, expect, it } from "vitest";
import { DISCLAIMER } from "../src/lib/copy/frame.js";
import { makeCountryPage, makeCountryPages } from "../src/lib/make-country-page.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { listBuiltPaths, listIndexedPaths, composeRobotsTxt, drawSitemapXml } from "../src/lib/sitemap.js";
import { DATA_PATH, FEEDBACK_PATH, SITE_URL, composeAbsoluteUrl, resolveSiteUrl } from "../src/lib/site.js";
import { listCountryAddresses, listCountryLinks, composeCountryPath } from "../src/lib/slug.js";
import { drawFrameAlone, readStyle } from "./frame-alone.js";
import { dist, skipReason } from "./browser-walk.js";
import { warnBuildNotTested } from "./why-no-build.js";
import { expectAtLeastTheFewestPages } from "./fewest-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { ABBREVIATIONS } from "../src/lib/gloss.js";
import {
  CLOSED_HEADING, NOTHING_OPEN_HEADLINE, OPEN_HEADING, RULES_MET, SHORT_ON_A_FIGURE_HEADING, STATUS_LABEL,
  UNSETTLED_HEADING, WOULD_BE_MET,
} from "../src/lib/copy/verdict.js";
import TOKENS from "../tokens.css?raw";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The site can be indexed and browsed: the sitemap, the crawl directive, the
 * browse path (home footer -> country page -> route page), and a country page
 * that makes no verdict about anyone.
 *
 * The reach case builds its graph from what the pages emit rather than from a
 * list written in this file: a hand-written list of paths passes the day a
 * page stops being linked.
 */

const routes = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);
const countries = makeCountryPages(SHIPPED_DATASET, PINNED_WATCH_STATE);

/** The words a results screen rules with, its badges and section headings, as the verdict's copy writes them. */
const VERDICT_WORDS = [
  STATUS_LABEL.met, STATUS_LABEL.hold, RULES_MET, OPEN_HEADING, UNSETTLED_HEADING, SHORT_ON_A_FIGURE_HEADING,
  CLOSED_HEADING, NOTHING_OPEN_HEADLINE, WOULD_BE_MET,
];

/** The colours a verdict is painted in, each token's name and value as the stylesheet declares them. */
const VERDICT_COLOURS = [...TOKENS.matchAll(/(--color-(?:met|near)[a-z-]*):\s*(#[0-9a-f]{6})/gi)]
  .map((m) => [m[1]!, m[2]!.toLowerCase()] as const);

/** Every href a page ships, in the order it ships them. */
const listHrefs = (html: string): string[] =>
  [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!);

/** Every location a sitemap lists, in its order. */
const listLocs = (xml: string): string[] =>
  [...xml.matchAll(/<loc>([^<]*)<[/]loc>/g)].map((m) => m[1]!);

/** The rendered text, with the markup and the stylesheet taken away. */
const readCollapsedText = (html: string): string =>
  html.replace(/<style>[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8599;/g, " ")
    .replace(/\s+/g, " ");

/** Every `<a>` and `<button>` a page ships, with the classes it carries. */
const listControls = (html: string): string[][] =>
  [...html.matchAll(/<(?:a|button)\b([^>]*)>/g)]
    .map((m) => (/class="([^"]*)"/.exec(m[1])?.[1] ?? "").split(/\s+/).filter(Boolean));

/** Checks the sitemap's locations are exactly the indexed pages, once each, absolute, with the 404 left out. */
function expectSitemapListsExactlyTheIndexedPages(xml: string, locs: string[]): void {
  // Everything a crawler is invited to, derived: the interview, the data
  // page, the feedback page, one page per country, one page per route. The
  // 404 and `/status`, which redirects to the data page, are built and
  // deliberately unlisted: a sitemap is an invitation, and neither is a place
  // to arrive at.
  const expected = [
    composeAbsoluteUrl("/"),
    composeAbsoluteUrl(DATA_PATH),
    composeAbsoluteUrl(FEEDBACK_PATH),
    ...SHIPPED_DATASET.countries.map((c) => composeAbsoluteUrl(composeCountryPath(c))),
    ...routes.map((p) => composeAbsoluteUrl(p.path)),
  ];
  expect(locs.length).toBe(expected.length);
  expect(new Set(locs).size, "a page is listed twice").toBe(locs.length);
  expect(new Set(locs)).toEqual(new Set(expected));
  // The three single pages (interview, data, feedback), then one per country
  // and one per route.
  expect(locs.length).toBe(3 + SHIPPED_DATASET.countries.length + routes.length);

  // Absolute, every one of them, and under this build's own origin.
  for (const loc of locs) expect(loc.startsWith(`${SITE_URL}/`), loc).toBe(true);

  // The error page is built and is deliberately not offered to a crawler.
  expect(listBuiltPaths(SHIPPED_DATASET, PINNED_WATCH_STATE)).toContain("/404");
  expect(listIndexedPaths(SHIPPED_DATASET, PINNED_WATCH_STATE)).not.toContain("/404");
  expect(xml).not.toContain("/404");
}

/** Checks the sitemap is valid XML with one dated `<url>` per location and nothing to escape. */
function expectSitemapWellFormed(xml: string, locs: string[]): void {
  // Valid XML: one declaration, one namespaced urlset, every element closed,
  // and nothing inside a <loc> that would need escaping.
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
  expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  expect(xml.trimEnd().endsWith("</urlset>")).toBe(true);
  expect((xml.match(/<url>/g) ?? []).length).toBe(locs.length);
  expect((xml.match(/<\/url>/g) ?? []).length).toBe(locs.length);
  for (const loc of locs) expect(loc, loc).not.toMatch(/[<>&"']/);
  // Every date it carries is the one date format this product prints.
  const dates = [...xml.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1]);
  expect(dates.length).toBe(locs.length);
  for (const d of dates) expect(d, d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
}

/**
 * The sitemap is generated from the dataset, so a route added tomorrow is in
 * it tomorrow. What it must never be is a list somebody keeps in step by
 * hand: a sitemap that names all but one page hides that page from a crawler.
 */
function expectSitemapNamesEveryBuiltPage(): void {
  const xml = drawSitemapXml(SHIPPED_DATASET, PINNED_WATCH_STATE);
  const locs = listLocs(xml);
  expectSitemapListsExactlyTheIndexedPages(xml, locs);
  expectSitemapWellFormed(xml, locs);
}

/**
 * A missing `/robots.txt` is not a refusal, but it is also not an invitation,
 * and it is the only place a sitemap can be announced to a crawler that was
 * not handed the URL.
 */
function expectRobotsInvitesEveryCrawler(): void {
  const robots = composeRobotsTxt().split("\r\n").join("\n");
  expect(robots).toContain("User-agent: *\n");
  expect(robots).toContain("Allow: /\n");
  // Nothing is held back: a Disallow with a path is the line that would
  // silently undo this.
  expect(robots).not.toMatch(/^Disallow:\s*\S/m);
  expect(robots).toContain(`Sitemap: ${composeAbsoluteUrl("/sitemap.xml")}`);
  expect(composeAbsoluteUrl("/sitemap.xml")).toBe(`${SITE_URL}/sitemap.xml`);
}

/**
 * The browse path, built from what the pages actually emit rather than from
 * a list typed here. One click from the home page reaches a country page;
 * one more reaches every route page. A route that no country page links is
 * an orphan again, and this is the case that says so by name.
 */
function expectEveryRoutePageWithinTwoClicks(): void {
  // Click one: what the home page's footer offers. The nav renders exactly
  // `listCountryLinks(dataset)`, which the case below reads off the page source.
  const firstClicks = listCountryLinks(SHIPPED_DATASET).map((link) => resolveSiteUrl(link.path));
  expect(firstClicks.length).toBe(SHIPPED_DATASET.countries.length);

  const built = new Map(countries.map((page) => [resolveSiteUrl(page.path), page.html]));
  const reached = new Set<string>();
  for (const href of firstClicks) {
    const html = built.get(href);
    expect(html, `the home page links ${href}, where the build emits no page`).toBeDefined();
    for (const link of listHrefs(html!)) reached.add(link);
  }

  const orphans = routes.map((p) => resolveSiteUrl(p.path)).filter((href) => !reached.has(href));
  expect(orphans, "route pages no country page links — orphaned").toEqual([]);
  // And said the other way: a country page never points at a route page that
  // is not built.
  const everyRoute = new Set(routes.map((p) => resolveSiteUrl(p.path)));
  for (const href of reached)
    if (/^[/][a-z-]+[/][a-z0-9-]+$/.test(href) && !href.endsWith(".json"))
      expect(everyRoute.has(href), `a country page links ${href}, which is not a built route page`).toBe(true);
}

/** Checks the home page's footer links every country page, and only country pages the build made. */
function expectHomeFooterRendersTheCountryLinks(): void {
  // Read off what the page's builder draws, not off how it is written: a page
  // that listed the four links by hand would pass a source grep and fail a
  // reader the day a fifth country lands.
  const home = makeInterviewPage(SHIPPED_DATASET, PINNED_WATCH_STATE).body;
  const footer = home.slice(home.lastIndexOf("<footer"), home.lastIndexOf("</footer>"));
  expect(footer.length, "no footer in the home page").toBeGreaterThan(0);
  for (const link of listCountryLinks(SHIPPED_DATASET))
    expect(footer, `the footer does not link ${link.path}`).toContain(`href="${resolveSiteUrl(link.path)}"`);
  // And every country link in it is one the build actually emitted.
  const countryPaths = new Set(listCountryLinks(SHIPPED_DATASET).map((l) => resolveSiteUrl(l.path)));
  // The footer also carries the data page, the feedback page and the
  // checker; a one-segment path that is none of those has to be a country
  // page the build made.
  const elsewhere = new Set([resolveSiteUrl("/"), resolveSiteUrl(DATA_PATH), resolveSiteUrl(FEEDBACK_PATH)]);
  for (const href of listHrefs(footer)) {
    const isOtherOneSegmentPath = /^[/][a-z-]+[/]$/.test(href) && !elsewhere.has(href) && !href.includes("?");
    if (isOtherOneSegmentPath)
      expect(countryPaths.has(href), `the footer links ${href}, which is no country page`).toBe(true);
  }
}

/** Checks every route page's country crumb links its country page. */
function expectRouteCrumbsLinkTheirCountry(): void {
  for (const page of routes) {
    const country = SHIPPED_DATASET.countries.find((c) => page.path.startsWith(`${composeCountryPath(c)}/`))!;
    expect(page.html, page.path).toContain(`href="${resolveSiteUrl(composeCountryPath(country))}"`);
  }
}

/**
 * A country page must not acquire the results screen's vocabulary. It lists
 * rules; it has no answers behind it, so it has nothing to rule with.
 */
function expectCountryPagesNeverRule(): void {
  expect(VERDICT_COLOURS.map(([name]) => name)).toEqual(expect.arrayContaining(["--color-met", "--color-near"]));
  for (const page of countries) {
    const said = `${readCollapsedText(page.html)} ${page.title} ${page.description}`.toLowerCase();
    for (const words of VERDICT_WORDS)
      expect(said, `${page.path}: "${words}"`).not.toContain(words.toLowerCase());
    // And no verdict colour is painted into the body, by its value or its token.
    const body = page.html.slice(page.html.indexOf("</style>")).toLowerCase();
    for (const [name, value] of VERDICT_COLOURS) {
      expect(body, `${page.path}: ${value}`).not.toContain(value);
      expect(body, `${page.path}: var(${name})`).not.toContain(`var(${name})`);
    }
  }
}

/** Checks each country page carries its heading, its routes with their gists, and the way on. */
function expectCountryPagesHoldTheirParts(): void {
  expect(countries.length).toBe(SHIPPED_DATASET.countries.length);
  for (const address of listCountryAddresses(SHIPPED_DATASET)) {
    const country = address.country;
    const page = makeCountryPage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
    const text = readCollapsedText(page.html);
    expect(page.path).toBe(composeCountryPath(country));
    // Every one of that country's routes, by name, with its one-line gist,
    // and nobody else's.
    for (const route of country.routes) {
      // The name as it is known, whole. One of them may carry the page's
      // first-use gloss of the act its citation names, and a gloss is
      // appended after the citation, never cut into it.
      expect(text, `${page.path}: ${route.id}`).toContain(
        route.name.includes("(§") ? route.name.slice(0, route.name.lastIndexOf(")")) : route.name,
      );
      const summary = (route.summary ?? "").split(/(?<=\.)\s/)[0] ?? "";
      if (summary && summary.length <= 110)
        expect(text, `${page.path}: ${route.id} gist`).toContain(summary);
    }
    const linked = listHrefs(page.html).filter((h) => /^[/][a-z-]+[/][a-z0-9-]+[/]$/.test(h));
    expect(new Set(linked).size, page.path).toBe(country.routes.length);
    // No crumb row: the shared header's marked country says where you are.
    // Then the way into the interview.
    expect(page.html, page.path).not.toContain('class="crumbs');
    expect(page.html, page.path).toContain('aria-current="page"');
    expect(page.html, page.path).toContain(`href="${resolveSiteUrl("/")}"`);
    expect(text, page.path).toContain(DISCLAIMER);
    // The page's stylesheet opens with the frame's, not a second copy of it.
    expect(page.html, page.path).toContain(`<style>${readStyle(drawFrameAlone(SHIPPED_DATASET))}`);
  }
}

/** Checks every control on a country page carries exactly one tap rule. */
function expectEveryCountryControlHasATapRule(): void {
  for (const page of countries) {
    const controls = listControls(page.html);
    expect(controls.length, page.path).toBeGreaterThan(3);
    for (const classes of controls) {
      const claimed = classes.filter((c) => c === "tap" || c === "tap-min");
      expect(claimed.length, `${page.path}: <a class="${classes.join(" ")}">`).toBe(1);
    }
  }
}

/** Checks every path a country page links is the one the base-path helper writes. */
function expectEveryCountryPathIsTheHelpers(): void {
  // At the root `resolveSiteUrl()` is the identity, so this cannot prove the base is
  // applied — `npm run check:base` builds under one and reads every page
  // back. What it does catch is the shape a helper never emits: a path with
  // no leading slash, or a doubled one, written by hand into the template.
  for (const page of countries)
    for (const href of listHrefs(page.html)) {
      // Neither an outbound address nor a mail address is a path the helper
      // writes: the footer's mailto: is the one constant in `site.ts`.
      if (/^(https?:|mailto:)/.test(href)) continue;
      expect(href, `${page.path}: ${href}`).toBe(resolveSiteUrl(href));
    }
}

describe("the site can be crawled and browsed", () => {
  it("the sitemap names every page the build emits, once each, absolute — and nothing that is not built", () => {
    expectSitemapNamesEveryBuiltPage();
  });

  it("robots.txt lets every crawler in and names the sitemap, absolute", () => {
    expectRobotsInvitesEveryCrawler();
  });

  it("every route page is reachable from the home page within two clicks", () => {
    expectEveryRoutePageWithinTwoClicks();
  });

  it("the home page's footer is where the first click lives, and it renders the same four links", () => {
    expectHomeFooterRendersTheCountryLinks();
  });

  it("a route page's country crumb is a link now that the country page exists", () => {
    expectRouteCrumbsLinkTheirCountry();
  });

  it("a country page never rules on the reader, in word or in colour", () => {
    expectCountryPagesNeverRule();
  });

  it("a country page is the heading, its routes with their gists and figures, and the way on", () => {
    expectCountryPagesHoldTheirParts();
  });

  it("every control on a country page carries a tap rule written in --tap-min", () => {
    expectEveryCountryControlHasATapRule();
  });

  it("no new page states a path the base-path helper would have written differently", () => {
    expectEveryCountryPathIsTheHelpers();
  });
});

/**
 * A country page is where a stranger arrives from a search result. The section
 * sign is read as a reader reads it, and the route names stand as written:
 * only the acts a citation names are explained.
 */
describe("a country page prints the section sign bare", () => {
  it("carries the German route names with their citations and no explainer", () => {
    // What may close a citation's bracket: nothing, or the gloss list's words
    // for an act it names.
    const bracketEnds = [")", ...ABBREVIATIONS.map(([token, words]) => `; ${token} = ${words})`)];
    const citing = listCountryAddresses(SHIPPED_DATASET).flatMap((address) =>
      address.country.routes.filter((route) => route.name.includes("(§")).map((route) => ({ address, route })));
    expect(citing.length, "no route name carries a citation").toBeGreaterThan(0);
    for (const { address, route } of citing) {
      const text = readCollapsedText(makeCountryPage(SHIPPED_DATASET, address, PINNED_WATCH_STATE).html);
      const cited = route.name.slice(0, route.name.lastIndexOf(")"));
      expect(bracketEnds.some((end) => text.includes(`${cited}${end}`)), route.name).toBe(true);
    }
  });
});

/**
 * One address per page: a sitemap URL that answers with a redirect points a
 * crawler at a hop, and a canonical or og:url that differs from it points a
 * link preview at a different address from the sitemap.
 */
const { serve } = await import("../scripts/browser/browser.mjs");

/** Why the built site cannot be served and fetched here: no Chrome, or no build. Null when it can. */
const notServed = skipReason();
if (notServed) warnBuildNotTested("the addresses the built site serves", notServed);

describe("every address the site publishes is the address it serves", () => {
  it.skipIf(notServed !== null)("every sitemap URL answers 200 with no redirect, and matches the page's own canonical", async () => {
    const server = await serve(dist);
    try {
      const locs = listLocs(drawSitemapXml(SHIPPED_DATASET, PINNED_WATCH_STATE));
      expectAtLeastTheFewestPages(locs, "the sitemap lists too few pages");
      for (const loc of locs) {
        const path = new URL(loc).pathname;
        const res = await fetch(server.url(path), { redirect: "manual" });
        expect(res.status, `${path} answered ${res.status}`).toBe(200);
        // And the page it serves names itself by the same address.
        const html = await res.text();
        const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1];
        expect(canonical, `${path}: canonical`).toBe(loc);
        const og = /<meta property="og:url" content="([^"]*)"/.exec(html)?.[1];
        expect(og, `${path}: og:url`).toBe(loc);
      }
    } finally {
      server.close();
    }
  }, 180000);
});

