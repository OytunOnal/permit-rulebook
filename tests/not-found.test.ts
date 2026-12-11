import { describe, expect, it } from "vitest";
import { PRODUCT_NAME } from "../src/lib/copy/frame.js";
import { NOT_FOUND_HEADLINE } from "../src/lib/copy/not-found.js";
import { fileURLToPath } from "node:url";
import { buildNotFoundPage } from "../src/lib/not-found.js";
import { listCountryLinks } from "../src/lib/slug.js";
import { resolveSiteUrl } from "../src/lib/site.js";
import { drawFrameAlone, readStyle } from "./frame-alone.js";
import { sayWhyNoBuild } from "./why-no-build.js";
import { readText } from "./read-text.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * B4 — a wrong URL landed the visitor on GitHub's own error page.
 *
 * The isolated critique of 2026-09-08 requested `/nope-not-here` from the live
 * host and got a body titled "Page not found · GitHub Pages": another company's
 * branding, no masthead, no way back, nothing. A mistyped link, a shared link
 * that lost a character, a route slug that changed — every one of them ended
 * there. GitHub Pages serves `/404.html` for an unknown path if the site
 * carries one, so the fix is a page in this product's own design.
 *
 * Two halves, as with the browser checks: the page as it is generated, which
 * this suite can read without a build, and the file the build actually emits,
 * which is the thing GitHub serves. A run that could not read the second says
 * so out loud, and CI may not skip it.
 */

const page = buildNotFoundPage(SHIPPED_DATASET, PINNED_WATCH_STATE);
/** The frame's own stylesheet, the one every page built as a string opens with. */
const frameSheet = readStyle(drawFrameAlone(SHIPPED_DATASET));
/** The built error page, from the project's root, as GitHub Pages serves it. */
const BUILT_ERROR_PAGE = "dist/404.html";
const built = fileURLToPath(new URL(`../${BUILT_ERROR_PAGE}`, import.meta.url));
const missing = sayWhyNoBuild(BUILT_ERROR_PAGE);

if (missing)
  process.stderr.write([
    "",
    `  !! THE BUILT ERROR PAGE WAS NOT READ: ${missing}.`,
    "     Nothing in this run checked what GitHub Pages will actually serve.",
    "     Run: npm run build && npm test",
    "",
    "",
  ].join("\n"));

/** Checks the generated page carries the masthead's identity pair from the frame's shared stylesheet alone. */
function expectMastheadFromTheSharedRule(): void {
  // The pair is drawn by identity.css, which the page inlines through the
  // frame's stylesheet — never by a second copy of the geometry.
  expect(page.html).toContain('<header class="masthead masthead-with-stamps">');
  expect(page.html).toContain('<div class="stamps">');
  expect(page.html).toContain('class="mark"');
  expect(page.html).toContain(`<style>${frameSheet}</style>`);
  // The geometry comes from that stylesheet and from nowhere else. Read off
  // what ships, not the module's source: the page's own <style> is the shared
  // sheet, and the pair's rules appear in it exactly as often as they appear
  // there.
  const own = page.html.slice(page.html.indexOf("<style>"), page.html.indexOf("</style>"));
  for (const selector of [".stamps {", ".stamps .mark {", ".stamps .stamp {"]) {
    expect(own, selector).toContain(selector);
    expect(own.split(selector).length - 1, `${selector} is declared twice`)
      .toBe(frameSheet.split(selector).length - 1);
  }
  // And it says the product's name where the mark stands.
  expect(page.html).toContain(`title="${PRODUCT_NAME}"`);
}

/** Checks the generated page links the interview and every country page, each control at the tap floor. */
function expectTheInterviewAndEveryCountryOffered(): void {
  const hrefs = [...page.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  expect(hrefs).toContain(resolveSiteUrl("/"));
  for (const link of listCountryLinks(SHIPPED_DATASET))
    expect(hrefs, `no way to ${link.label}`).toContain(resolveSiteUrl(link.path));
  // Every control reaches the tap floor, by the same two classes every
  // generated page uses.
  for (const m of page.html.matchAll(/<(?:a|button)\b([^>]*)>/g)) {
    const classes = (/class="([^"]*)"/.exec(m[1])?.[1] ?? "").split(/\s+/).filter(Boolean);
    expect(classes.filter((c) => c === "tap" || c === "tap-min").length, m[0]).toBe(1);
  }
}

describe("a wrong URL lands on a page of this product's own", () => {
  it("never lets a pipeline skip the built file", () => {
    if (missing) expect(process.env.CI, `CI cannot skip: ${missing}`).toBeFalsy();
    else expect(missing).toBeNull();
  });

  it("carries the masthead with the identity pair, from the one shared rule", () => {
    expectMastheadFromTheSharedRule();
  });

  it("says in one sentence that the page does not exist", () => {
    const text = page.html.replace(/<style>[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toContain(NOT_FOUND_HEADLINE);
    expect(page.title).toContain(PRODUCT_NAME);
    // A crawler is told not to index it, and it is not in the sitemap either
    // (`tests/site-index.test.ts`).
    expect(page.html).toContain('<meta name="robots" content="noindex">');
  });

  it("offers the interview and all four country pages", () => {
    expectTheInterviewAndEveryCountryOffered();
  });

  it.skipIf(missing !== null)("and the build emits that page as 404.html, which is the file GitHub serves", () => {
    const html = readText(built);
    expect(html).toContain('<header class="masthead masthead-with-stamps">');
    expect(html).toContain('<div class="stamps">');
    expect(html).toContain(NOT_FOUND_HEADLINE);
    expect(html).toContain(`href="${resolveSiteUrl("/")}"`);
    for (const link of listCountryLinks(SHIPPED_DATASET))
      expect(html, `the built error page does not link ${link.path}`)
        .toContain(`href="${resolveSiteUrl(link.path)}"`);
  });
});
