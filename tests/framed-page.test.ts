import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { makeDataPage, makeStatusAlias } from "../src/lib/make-data-page.js";
import { makeFeedbackPage } from "../src/lib/make-feedback-page.js";
import { makeNotFoundPage } from "../src/lib/not-found.js";
import { makeRoutePage, makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { DATA_PATH, FEEDBACK_PATH, resolveSiteUrl } from "../src/lib/site.js";
import { composeCountryPath, listRouteAddresses } from "../src/lib/slug.js";
import { readSiteFooter, drawFrameAlone, readSiteHeader, drawInterviewFrameAlone, readStyle } from "./frame-alone.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The frame's entry: what every page built as a string wears around its own
 * content, and what the interview page places itself (#142). A page that
 * loses its header, its footer, its menu or its policy fails here, and a
 * page's own head lines, rules and scripts land where the interface puts them.
 */

// The policy is left out under `astro dev`, and a test process is one: the
// cases render as the build does.
beforeEach(() => { vi.stubEnv("DEV", false); });
afterEach(() => { vi.unstubAllEnvs(); });

/** One page of each kind the frame draws, by name. */
const drawPagesOfEachKind = (): [string, string][] => [
  ["a route page", makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE)[0]!.html],
  ["a country page", makeCountryPages(SHIPPED_DATASET, PINNED_WATCH_STATE)[0]!.html],
  ["the data page", makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html],
  ["the feedback page", makeFeedbackPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html],
  ["the 404", makeNotFoundPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html],
  ["the status page", makeStatusAlias(SHIPPED_DATASET, PINNED_WATCH_STATE).html],
];

describe("the frame, at its entry", () => {
  it("draws the policy, the icon links, the header, the footer and the menu on every page", () => {
    const frame = drawInterviewFrameAlone(SHIPPED_DATASET);
    expect(frame.policy, "precondition: the policy is rendered").toContain('http-equiv="Content-Security-Policy"');
    expect(frame.icons, "precondition: the icon links are rendered").toContain('rel="apple-touch-icon"');
    const pages = drawPagesOfEachKind();
    expect(pages.length).toBe(6);
    for (const [kind, html] of pages) {
      expect(html, `${kind}: the policy`).toContain(`\n${frame.policy}\n`);
      expect(html, `${kind}: the icon links`).toContain(`\n${frame.icons}\n`);
      expect(readSiteHeader(html), `${kind}: the header`).toContain('<a class="wordmark tap-min"');
      expect(readSiteFooter(html), `${kind}: the footer`).toContain('<p class="disclaimer">');
      expect(html, `${kind}: the menu script`).toContain(`<script>${frame.menuScript}</script>`);
    }
  });

  it("gives the interview the same pieces it draws around a page", () => {
    const frame = drawInterviewFrameAlone(SHIPPED_DATASET);
    const html = drawFrameAlone(SHIPPED_DATASET, { place: { here: "/" } });
    expect(readSiteHeader(html)).toBe(frame.header);
    expect(readSiteFooter(html)).toBe(frame.footer);
  });

});

/** An attribute's value on one tag, in whatever order the tag writes its attributes; none where it has no such attribute. */
const readAttribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** The header's links that carry `aria-current`, each as its address and its value. Throws on a marked link with no address. */
const listHeaderMarks = (header: string): string[] =>
  [...header.matchAll(/<a\s[^>]*>/g)].flatMap(([tag]) => {
    const mark = readAttribute(tag, "aria-current");
    if (mark === undefined) return [];
    const href = readAttribute(tag, "href");
    if (href === undefined) throw new Error(`a marked header link has no address: ${tag}`);
    return [`${href} ${mark}`];
  });

describe("the header marks the page it is on", () => {
  it("marks each header destination on its own page, a route page's country as its section, and nothing else", () => {
    const address = listRouteAddresses(SHIPPED_DATASET)[0]!;
    const countries = makeCountryPages(SHIPPED_DATASET, PINNED_WATCH_STATE);
    expect(countries.length, "precondition: a page for each country").toBe(SHIPPED_DATASET.countries.length);
    const marksOn: [string, string, string[]][] = [
      ["the interview", drawInterviewFrameAlone(SHIPPED_DATASET).header, [`${resolveSiteUrl("/")} page`]],
      ["the data page", readSiteHeader(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html), [`${resolveSiteUrl(DATA_PATH)} page`]],
      ["the feedback page", readSiteHeader(makeFeedbackPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html), [`${resolveSiteUrl(FEEDBACK_PATH)} page`]],
      ...countries.map((page): [string, string, string[]] => [page.path, readSiteHeader(page.html), [`${resolveSiteUrl(page.path)} page`]]),
      ["a route page", readSiteHeader(makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE).html), [`${resolveSiteUrl(composeCountryPath(address.country))} true`]],
      ["the 404", readSiteHeader(makeNotFoundPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html), []],
      ["the status page", readSiteHeader(makeStatusAlias(SHIPPED_DATASET, PINNED_WATCH_STATE).html), []],
    ];
    for (const [where, header, marks] of marksOn) {
      expect(header, `precondition: ${where} has a header`).toContain('<header class="site-head">');
      expect(listHeaderMarks(header), where).toEqual(marks);
    }
  });
});

describe("what a page hands the frame lands where the interface puts it", () => {
  it("puts a page's own head lines right after the policy, before the icon links", () => {
    const frame = drawInterviewFrameAlone(SHIPPED_DATASET);
    const html = drawFrameAlone(SHIPPED_DATASET, { headTags: ['<meta name="robots" content="noindex">', '<link rel="x" href="/y">'] });
    expect(html).toContain(`${frame.policy}\n<meta name="robots" content="noindex">\n<link rel="x" href="/y">\n${frame.icons}`);
  });

  it("adds a page's own rules after the frame's, in the one stylesheet", () => {
    const own = "\n.own-rule { color: var(--color-ink); }\n";
    const framed = readStyle(drawFrameAlone(SHIPPED_DATASET, { css: own }));
    const alone = readStyle(drawFrameAlone(SHIPPED_DATASET));
    expect(alone, "precondition: the frame has rules of its own").toContain(".wrap {");
    expect(framed).toBe(`${alone}${own}`);
  });

  it("runs a page's own scripts after the menu and before the counter", () => {
    const frame = drawInterviewFrameAlone(SHIPPED_DATASET);
    const html = drawFrameAlone(SHIPPED_DATASET, { scripts: ["window.ownScript = 1;"] });
    expect(frame.closing, "precondition: the counter's tag is rendered").toContain("data-cf-beacon=");
    expect(html).toContain(`<script>${frame.menuScript}</script>\n<script>window.ownScript = 1;</script>\n${frame.closing}`);
  });

  it("places the content between the header and the footer", () => {
    const html = drawFrameAlone(SHIPPED_DATASET, { content: '<main id="own-content"></main>' });
    const header = html.indexOf("</header>");
    const content = html.indexOf('<main id="own-content">');
    const footer = html.indexOf('<footer class="site-foot">');
    expect(header, "precondition: a header").toBeGreaterThan(0);
    expect(content).toBeGreaterThan(header);
    expect(footer).toBeGreaterThan(content);
  });

  it("writes a link preview only for a page that hands one over", () => {
    const meta = { description: "A page.", path: "/own", kind: "website" as const };
    expect(drawFrameAlone(SHIPPED_DATASET, { title: "Own" })).not.toContain('property="og:title"');
    expect(drawFrameAlone(SHIPPED_DATASET, { title: "Own", meta })).toContain('<meta property="og:title" content="Own">');
  });
});
