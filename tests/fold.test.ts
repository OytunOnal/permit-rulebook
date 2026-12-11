import { describe, expect, it } from "vitest";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { formatEURPer, isScored, periodOf, thresholdsUnder } from "permit-rulebook-data";
import { NO_FIGURE } from "../src/lib/copy/route-page.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** The general Blue Card's page, and its threshold as the page prints it. */
const BLUE_CARD_PATH = "/germany/eu-blue-card-general";
const blueCardThreshold = listRouteAddresses(SHIPPED_DATASET).find((a) => a.path === BLUE_CARD_PATH)!.route.criteria.flatMap(thresholdsUnder)[0]!;
const blueCardFigure = formatEURPer(blueCardThreshold.threshold.amount, periodOf(SHIPPED_DATASET, blueCardThreshold.field));

/**
 * The number a route page exists for was 1.5 screens down on a desktop and 2.4
 * screens down on a phone (isolated v1-gate critique, 2026-09-08, F1). On
 * /germany/eu-blue-card-general the first €50,700 sat at y = 1397 of a 2,485 px
 * page, and "Check yours" at y = 2184 — 88% down. What held the fold instead
 * was a box headed "What the checker asks, and what it does not": a disclaimer
 * about an interview a search visitor has never seen.
 *
 * The ten-second test for that visitor is "what is the threshold, when was it
 * read, what do I do next". All three now sit above that box, and these cases
 * measure it in a browser rather than trusting the order in the source.
 */

describe("the answer is above the fold", () => {
  const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);
  /** The pages that have an answer to put above the fold (s9). */
  const listScoredPages = () => {
    const unscored = new Set(listRouteAddresses(SHIPPED_DATASET).filter((a) => !isScored(a.route)).map((a) => a.path));
    return pages.filter((p) => !unscored.has(p.path));
  };

  it("every scored route page states its own number before it explains itself", () => {
    // A route the product does not score has no number and no way in: its page
    // states the rules and invites no verdict, so the block that carries both
    // is deliberately absent from it (s9). What that page must put first is
    // covered by its own case — the sentence saying why it is not scored.
    for (const page of listScoredPages()) {
      const findMark = (mark: string) => page.html.indexOf(mark);
      const answer = findMark('class="answer"');
      expect(answer, `${page.path}: no answer block`).toBeGreaterThan(0);
      // Before the coverage box and before the rules.
      expect(answer, page.path).toBeLessThan(findMark('class="scope"'));
      expect(answer, page.path).toBeLessThan(findMark('class="rules"'));
      // It carries a way in; what the panel dates is route-page-dates.test's case.
      const block = page.html.slice(answer, findMark('class="scope"'));
      // The page's one call to action sits in the same breath, still before
      // the box: lifted, not duplicated — a route page has one way in.
      expect(block, `${page.path}: no way in`).toContain("?route=");
      expect((page.html.match(/[?]route=/g) ?? []).length, `${page.path}: more than one way in`).toBe(1);
    }
  });

  it("a route with a threshold puts the amount there, and one without says so", () => {
    const withNumber = pages.find((p) => p.path === BLUE_CARD_PATH)!;
    const answer = withNumber.html.slice(withNumber.html.indexOf('class="answer"'));
    expect(answer.slice(0, 900)).toContain(blueCardFigure);
    // A route that asks for no money does not invent one.
    const without = pages.find((p) => p.path === "/germany/skilled-worker-academic")!;
    const none = without.html.slice(without.html.indexOf('class="answer"'));
    expect(none.slice(0, 900)).toContain(NO_FIGURE);
    expect(none.slice(0, 900)).not.toMatch(/€\s?[0-9]/);
  });
});

/** And measured where a reader stands: the first screen, at both widths. */
const skipped = skipReason();
if (skipped)
  process.stderr.write([
    "",
    `  !! THE FOLD WAS NOT MEASURED IN A BROWSER: ${skipped}.`,
    "     Run: npm run build && npm test",
    "",
    "",
  ].join("\n"));

/** In the page: how far down the page `el` starts, in pixels; -1 where there is no `el`. */
function readPageYInPage(el: Element | null): number {
  return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : -1;
}

/** In the page: where a route page's answer box, its number `figure`, its call to action and its read date start,
 * by `readPageY`, and how tall the page is, as JSON. */
function readRoutePageFoldInPage(readPageY: (el: Element | null) => number, figure: string): string {
  const number = [...document.querySelectorAll(".answer .mono, .answer b")].find((n) => n.textContent!.includes(figure)) ?? null;
  return JSON.stringify({
    box: readPageY(document.querySelector(".answer")),
    number: readPageY(number),
    cta: readPageY(document.querySelector('a[href*="route="]')),
    date: readPageY(document.querySelector(".answer time")),
    page: document.documentElement.scrollHeight,
  });
}

/** In the page: where a country page's header, its heading, its first route card and that card's name start, by
 * `readPageY`, and how tall the page is, as JSON. */
function readCountryPageFoldInPage(readPageY: (el: Element | null) => number): string {
  const card = document.querySelector(".routes li");
  return JSON.stringify({
    head: readPageY(document.querySelector(".site-head")),
    h1: readPageY(document.querySelector("h1")),
    card: readPageY(card),
    name: readPageY(card && card.querySelector(".name")),
    page: document.documentElement.scrollHeight,
  });
}

describe.skipIf(skipped !== null)("measured in a browser", () => {
  for (const [width, height, mobile] of [[1100, 900, false], [390, 844, true]] as const)
    it(`the number, the read date and the way in are in the first screen at ${width} px`, async () => {
      const seen = JSON.parse(await walkBuiltSite(async ({ page, url }) => {
        await page.goto(url(`${BLUE_CARD_PATH}/`));
        return page.evaluate(`(${readRoutePageFoldInPage})(${readPageYInPage}, ${JSON.stringify(blueCardFigure)})`);
      }, { viewport: { width, height }, mobile }) as string) as
        { box: number; number: number; cta: number; date: number; page: number };

      for (const [what, y] of Object.entries(seen)) {
        if (what === "page") continue;
        expect(y, `${what} was not found at ${width} px`).toBeGreaterThanOrEqual(0);
        expect(y, `${what} sits at y=${y} of a ${seen.page} px page, below the ${height} px fold`)
          .toBeLessThan(height);
      }
    }, 180000);
});

/**
 * A country page answers a different question in its first screen: not "what is
 * the number" — it has no single number — but "what is here". So the thing that
 * must be above the fold is the first route card, at both widths (human,
 * 2026-09-08).
 */
describe.skipIf(skipped !== null)("a country page's first route is in the first screen", () => {
  for (const [width, height, mobile] of [[1100, 900, false], [390, 844, true]] as const)
    it(`the first card is above the fold at ${width} px`, async () => {
      const seen = JSON.parse(await walkBuiltSite(async ({ page, url }) => {
        await page.goto(url("/germany/"));
        return page.evaluate(`(${readCountryPageFoldInPage})(${readPageYInPage})`);
      }, { viewport: { width, height }, mobile }) as string) as
        { head: number; h1: number; card: number; name: number; page: number };

      for (const what of ["head", "h1", "card", "name"] as const) {
        expect(seen[what], `${what} was not found at ${width} px`).toBeGreaterThanOrEqual(0);
        expect(seen[what], `${what} sits at y=${seen[what]} of a ${seen.page} px page, below the ${height} px fold`)
          .toBeLessThan(height);
      }
    }, 180000);
});
