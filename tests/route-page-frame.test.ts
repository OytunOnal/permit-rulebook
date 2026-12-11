import { describe, expect, it } from "vitest";
import { PRODUCT_NAME } from "../src/lib/copy/frame.js";
import { fileURLToPath } from "node:url";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { routePages } from "../src/lib/route-page/route-page.js";
import { TAP_CLASSES } from "../src/lib/tap.js";
import { WRONG_DOOR_LABEL } from "../src/lib/copy/feedback.js";
import { FEEDBACK_PATH, url } from "../src/lib/site.js";
import { collectPagesRules, styleIn } from "./frame-alone.js";
import { readText } from "./read-text.js";

/**
 * A route page in its frame: the head a pasted link renders, the header, the
 * doors out to the data and back in, the token file and the tap rule every
 * control carries.
 */

const ds = dataset as unknown as Dataset;
const pages = routePages(ds);

/** Every `<a>` and `<button>` a page ships, with the classes it carries. */
const controlsOf = (html: string): string[][] =>
  [...html.matchAll(/<(?:a|button)\b([^>]*)>/g)]
    .map((m) => (/class="([^"]*)"/.exec(m[1])?.[1] ?? "").split(/\s+/).filter(Boolean));

// The title these cases have always sat under; every block below repeats it, so each case keeps its id.
const ONE_PAGE_PER_ROUTE = "s6 — one page per route, generated from the dataset";

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * INVARIANT 4 — every interactive element on every generated page reaches the
   * tap minimum. This is a build-time check over the rendered markup: every
   * control carries exactly one of the declared tap classes. The size those
   * classes give is measured at 390 px by `npm run measure:taps`, which drives
   * headless Chrome over the built site.
   */
  it("every interactive element carries one tap class", () => {
    for (const page of pages) {
      const controls = controlsOf(page.html);
      expect(controls.length, page.path).toBeGreaterThan(5);
      for (const classes of controls) {
        const claimed = classes.filter((c) => (TAP_CLASSES as readonly string[]).includes(c));
        expect(claimed.length, `${page.path}: <a class="${classes.join(" ")}">`).toBe(1);
      }
    }
  });

  it("the door to the data is on every page, and so is the way back in", () => {
    for (const page of pages) {
      expect(page.html, page.path).toContain(`href="${page.jsonPath}"`);
      expect(page.html, page.path).toContain("permit-rulebook-data");
      // The way back in is /feedback/, in the words of that page's first door,
      // never the tracker's new-issue form.
      expect(page.html, page.path).toContain(`href="${url(FEEDBACK_PATH)}">${WRONG_DOOR_LABEL}</a>`);
      expect(page.html, page.path).not.toContain("issues/new");
      expect(page.json.route, page.path).toBeDefined();
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("the head carries the card a pasted link renders", () => {
    for (const page of pages) {
      for (const tag of [
        'property="og:title"', 'property="og:description"', 'property="og:image"',
        'property="og:url"', 'name="twitter:card"', 'rel="canonical"', 'rel="icon"',
      ]) expect(page.html, `${page.path}: ${tag}`).toContain(tag);
      expect(page.html, page.path).toContain("/social-card.png");
      expect(page.title, page.path).toContain(PRODUCT_NAME);
    }
  });

  /**
   * R5 — the token block on the page is `tokens.css`, not a copy of it.
   */
  it("inlines the token file itself, not a retyping of it", () => {
    const tokens = readText(fileURLToPath(new URL("../tokens.css", import.meta.url)));
    expect(styleIn(pages[0]!.html)).toContain(tokens);
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * No page carries a crumb row: the shared header's wordmark and its marked
   * country say where you are, and the h1 names the page.
   */
  it("no page carries a crumb row: the header says where you are", () => {
    for (const page of pages) {
      expect(page.html, page.path).not.toContain('class="crumbs');
      expect(page.html, page.path).toContain('class="site-head"');
      // And the header marks this page's country as the one it sits under.
      expect(page.html, page.path).toContain('aria-current="true"');
    }
    expect(collectPagesRules(ds), "the crumb styles outlived the crumbs").not.toContain(".crumbs");
  });
});
