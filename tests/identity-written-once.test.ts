import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import IDENTITY_AS_BUILT from "../identity.css?raw";
import { drawSeal, drawStampPair } from "../src/lib/identity.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { listBuiltPagePaths, readBuiltSheets, read, resolveFromRoot } from "./built-sheets.js";
import { drawFrameAlone, readStyle } from "./frame-alone.js";
import { drawHomeDocument } from "./reader-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The identity pair is one drawing, used twice.
 *
 * The PR mark above a stamp, tilted the other way, its bottom-right corner on
 * the middle of the stamp's top edge: the route page's "Rules read" stamp since
 * 2026-09-07, the results page's "Record generated" stamp since 2026-09-08. The
 * rules live in `identity.css` and nowhere else — the route page inlines that
 * text, the results page links the same file — so the two screens cannot drift
 * into two identities.
 *
 * Half of this is checked by reading; the other half by measuring, because a
 * shared stylesheet proves nothing if one page overrides it.
 */

// `identity.css` as the build reads it: its breakpoint names written as the first paint's width (#388).
const identity = IDENTITY_AS_BUILT.split("\r\n").join("\n");

/** Every stylesheet the built interview page carries, as the browser receives them: the page's
 * own (the tokens, the identity), the interview's and the verdict's, minified together. */
function readBuiltStylesheetsOfTheInterview(): string {
  const css = readBuiltSheets("dist/index.html");
  expect(css, "precondition: the built page carries its stylesheets").not.toBe("");
  return css;
}

/** A stylesheet with every `@media print` block taken out. Paper is exempt: the printed record
 * drops the mark and prints the stamp in black on white, a decision about what to print. Brace
 * counting, not a regular expression: a print block contains nested rules. */
function dropPrint(css: string): string {
  let rest = css;
  for (let at = rest.indexOf("@media print"); at >= 0; at = rest.indexOf("@media print")) {
    let depth = 0;
    let end = rest.length;
    for (let j = rest.indexOf("{", at); j < rest.length; j++) {
      if (rest[j] === "{") depth++;
      else if (rest[j] === "}" && --depth === 0) { end = j + 1; break; }
    }
    rest = rest.slice(0, at) + rest.slice(end);
  }
  return rest;
}

/** The selectors that make the pair what it is. */
const PAIR_SELECTORS = [".stamps", ".stamps .mark", ".stamps .stamp"];

// The title these cases have always sat under; every block below repeats it, so each case keeps its id.
const ONE_DEFINITION = "the identity pair has one definition";

describe(ONE_DEFINITION, () => {
  it("identity.css carries the pair, in tokens", () => {
    for (const selector of PAIR_SELECTORS)
      expect(identity, selector).toContain(`${selector} {`);
    // The tilt, the corner and the sizes are measured on the running page
    // (identity-on-both-screens.test.ts). Written entirely in tokens: no bare hex, no hard-coded rotation.
    expect(identity).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(identity).not.toMatch(/rotate\(-?\d/);
  });

  it("the route page inlines that file rather than a copy of it", () => {
    expect(readStyle(drawFrameAlone(SHIPPED_DATASET))).toContain(identity);
  });
});

describe(ONE_DEFINITION, () => {
  it("the results page links the same file", () => {
    // Built, the page carries identity.css's placing rule, which no other stylesheet writes.
    const builtCss = readBuiltStylesheetsOfTheInterview();
    expect(identity, "precondition: identity.css places the pair").toContain(".masthead-with-stamps .stamps {");
    expect(builtCss).toContain(".masthead-with-stamps .stamps{");
    // What it renders, read off what it renders — the markup comes from
    // `identity.ts` (Standards review, 2026-09-08).
    const built = read("dist/index.html");
    expect(built).toContain('class="stamps"');
    expect(built).toContain('class="mark"');
    expect(built).toContain('id="stamp-label"');
    // And neither the page nor the stylesheets it is built with state anything
    // about the pair beyond identity.css — not what it is made of, nor where it goes.
    expect(makeInterviewPage(SHIPPED_DATASET, PINNED_WATCH_STATE).body).toContain('<header class="masthead-with-stamps">');
    expect(builtCss).not.toContain("header .stamps{position:absolute");
    for (const property of ["border:var(--stamp-border)", "var(--font-mono)", "letter-spacing:.1em"])
      expect(drawHomeDocument(PINNED_WATCH_STATE) + builtCss, property)
        .not.toContain(`.stamp{${property}`);
  });

  it("identity.css places the pair as well as drawing it", () => {
    // Placement lived on each page until 2026-09-08 — the route page centred
    // the pair, the results page pinned it flush right — so the two drifted on
    // the one thing a reader compares them by. One rule now.
    for (const rule of [".masthead-with-stamps {", ".masthead-with-stamps > :first-child {", ".masthead-with-stamps .stamps {"])
      expect(identity, rule).toContain(rule);
    // Where they place it, centred and in its 37rem column, is measured on the
    // running page (identity-on-both-screens.test.ts).
    // And both mastheads use it, rather than each stating its own.
    expect(read("dist/index.html")).toContain('<header class="masthead-with-stamps">');
    expect(read("dist/germany/eu-blue-card-general/index.html")).toContain('<header class="masthead masthead-with-stamps">');
    expect(readBuiltStylesheetsOfTheInterview()).not.toContain("header .stamps{position:absolute");
  });
});

/** Each rule a stylesheet writes on the pair: its selector, spaces collapsed, and the properties it sets. */
const listPairRules = (css: string): { selector: string; properties: string[] }[] =>
  [...css.matchAll(/(^|[ ,}])([.]stamps[^{;]*)[{]([^}]*)[}]/gm)].map((rule) => ({
    selector: rule[2]!.trim().replace(/\s+/g, " "),
    properties: rule[3]!.split(";").map((d) => d.split(":")[0]!.trim()).filter(Boolean),
  }));

/** How many times a stylesheet draws the mark or the stamp. */
const countDrawings = (css: string): number => (css.match(/\.stamps\s+\.(mark|stamp)\s*\{/g) ?? []).length;

/** What a page may say about the pair: where it goes, never what it is made of. */
const PLACEMENT = ["position", "margin", "right", "left", "top", "bottom", "display", "flex", "align-self", "z-index"];

/** The site's own pages, beside one per route and one per country. */
const SITE_PAGES = ["dist/index.html", "dist/404.html", "dist/data/index.html", "dist/feedback/index.html", "dist/status/index.html"];

describe(ONE_DEFINITION, () => {
  it("nothing else in the site draws the pair", () => {
    // A second definition is the drift this file exists to stop. Every built
    // page's stylesheets draw the pair exactly as often as identity.css does,
    // and set on it only where it goes or what identity.css itself sets.
    // Print is exempt (`dropPrint`).
    const own = dropPrint(identity);
    const ownProperties = new Map<string, Set<string>>();
    for (const rule of listPairRules(own))
      ownProperties.set(rule.selector, new Set([...ownProperties.get(rule.selector) ?? [], ...rule.properties]));
    expect(countDrawings(own), "precondition: identity.css draws the pair").toBeGreaterThan(0);
    const pages = listBuiltPagePaths();
    const routes = SHIPPED_DATASET.countries.flatMap((country) => country.routes).length;
    expect(pages, "precondition: the site's own pages are built").toEqual(expect.arrayContaining(SITE_PAGES));
    expect(pages.length, "precondition: every page is read, the site's, one per route and one per country")
      .toBe(SITE_PAGES.length + routes + SHIPPED_DATASET.countries.length);
    for (const page of pages) {
      const css = dropPrint(readBuiltSheets(page));
      expect(countDrawings(css), `${page} draws the pair as often as identity.css does`).toBe(countDrawings(own));
      for (const rule of listPairRules(css))
        for (const property of rule.properties)
          expect(PLACEMENT.includes(property) || ownProperties.get(rule.selector)?.has(property),
            `${page}: "${rule.selector}" sets ${property}, which is the pair's own`).toBe(true);
    }
  });

  it("the interview page's built stylesheets draw the pair only as identity.css does", () => {
    // Built, the interview's stylesheet is minified together with identity.css, so the pair's
    // drawing rules are counted: as many as identity.css writes, and no more.
    const built = dropPrint(readBuiltStylesheetsOfTheInterview());
    expect(built, "precondition: the interview's stylesheet is among them").toContain(".decl-count");
    const own = dropPrint(identity);
    for (const part of ["mark", "stamp"]) {
      const written = own.split(`.stamps .${part} {`).length - 1;
      expect(written, `precondition: identity.css draws .stamps .${part}`).toBeGreaterThan(0);
      expect(built.split(`.stamps .${part}{`).length - 1, `.stamps .${part} is drawn a second time`).toBe(written);
    }
  });
});

/**
 * The identity was written out four times — the route page, the country page,
 * the 404 and the interview — with the same words, the same classes and four
 * chances to drift (Standards review, 2026-09-08). `identity.css` holds the one
 * set of rules that places it; `identity.ts` holds the one set of elements
 * those rules place.
 */

// The title these cases have always sat under; every block below repeats it, so each case keeps its id.
const ONE_SET_OF_ELEMENTS = "the identity has one set of elements too";

/** How many times `marker` is written in `html`. */
const countMarker = (html: string, marker: string): number => html.split(marker).length - 1;

/** The mark inside a pair identity.ts writes. */
const readMark = (pair: string): string => pair.match(/<span class="mark"[^>]*>[^<]*<\/span>/)![0];

/** The mark as identity.ts writes it: on a page that stays put, and on the interview's live pair. */
const MARKS = [readMark(drawStampPair("", "")), readMark(drawStampPair("", "", { live: true }))];

/** Every built page, after checking the site's own are among them. */
function listEveryBuiltPage(): string[] {
  const pages = listBuiltPagePaths();
  expect(pages, "precondition: the site's own pages are built").toEqual(expect.arrayContaining(SITE_PAGES));
  return pages;
}

describe(ONE_SET_OF_ELEMENTS, () => {
  it("only identity.ts writes the seal, the mark or the pair", () => {
    // Every built page shows one pair, and each seal and mark on it is identity.ts's
    // own markup, letter for letter: a second writer would be a second spelling.
    const offenders: string[] = [];
    for (const page of listEveryBuiltPage()) {
      const html = read(page);
      if (countMarker(html, 'class="stamps"') !== 1) offenders.push(`${page}: ${countMarker(html, 'class="stamps"')} pairs`);
      const seals = html.match(/<span class="seal"[^>]*>[^<]*<\/span>/g) ?? [];
      const everySealIdentitys = seals.length === countMarker(html, 'class="seal"') && seals.every((s) => s === drawSeal());
      if (!everySealIdentitys) offenders.push(`${page}: a seal identity.ts did not write`);
      const marks = html.match(/<span class="mark"[^>]*>[^<]*<\/span>/g) ?? [];
      const oneMarkIdentitys = marks.length === 1 && countMarker(html, 'class="mark"') === 1 && MARKS.includes(marks[0]!);
      if (!oneMarkIdentitys) offenders.push(`${page}: a mark identity.ts did not write`);
    }
    expect(offenders, "the identity is being written out a second time").toEqual([]);
  });

  it("and only the frame writes the icon links", () => {
    // Every built page carries the same four icon links, letter for letter, and no icon link beside them.
    const listIconLinks = (page: string): string[] => read(page).match(/<link rel="(icon|apple-touch-icon)"[^>]*>/g) ?? [];
    const theFrames = listIconLinks("dist/index.html");
    expect(theFrames, "precondition: the results page carries the four icon links").toHaveLength(4);
    const offenders = listEveryBuiltPage().filter((page) => {
      const html = read(page);
      const onlyTheFramesLinks = listIconLinks(page).join("\n") === theFrames.join("\n")
        && countMarker(html, 'rel="apple-touch-icon"') === 1 && countMarker(html, 'rel="icon"') === 3;
      return !onlyTheFramesLinks;
    });
    expect(offenders).toEqual([]);
  });
});

describe(ONE_SET_OF_ELEMENTS, () => {
  /**
   * Four links, and each is a size somebody actually asks for: the .ico for the
   * tab, the SVG for a display that can scale it, a 96px PNG because a search
   * engine wants a square that is a multiple of 48 (Google's own rule — the
   * site was in the results with no mark beside it, 2026-09-09), and a 180px
   * PNG for a home screen.
   */
  it("every built page carries the same four icon links, and the files exist", () => {
    const pages = ["dist/index.html", "dist/404.html", "dist/germany/index.html",
      "dist/germany/eu-blue-card-general/index.html"];
    for (const page of pages) {
      const html = read(page);
      expect(html, page).toContain('rel="apple-touch-icon"');
      expect(html, page).toContain('href="/favicon-180.png"');
      expect(html, page).toContain('sizes="96x96"');
      expect((html.match(/rel="icon"/g) ?? []).length, page).toBe(3);
    }
    for (const file of ["favicon.ico", "favicon.svg", "favicon-96.png", "favicon-180.png"])
      expect(existsSync(resolveFromRoot(`dist/${file}`)), `${file} is linked but not built`).toBe(true);
  });
});
