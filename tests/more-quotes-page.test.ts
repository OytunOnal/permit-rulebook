import { describe, expect, it } from "vitest";
import { PHONE, type BrowserPage, type PageOnSite } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { sayMoreQuotes } from "../src/lib/copy/verdict.js";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { RECOGNISED_A } from "./personas.js";
import { findRoute } from "./route-of.js";
import { measureDistance, readInksOnGroundIn, type InkOnGround, type TextBox } from "./screenshot-ink.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * More quotes on the page (#425; rulings 6 and 14 on #420): at 390 px, in the
 * light and the dark scheme each set explicitly, a screenshot's pixels show a
 * route's card drawing two quote lines and hiding the rest, one tap on
 * its control drawing them all, and a quote of a path not taken drawn dimmed.
 */

/** In the page: the result's full card of the route named `name`, found by its
 * title as the reader finds it; undefined where none. */
function findRouteCard(name: string): Element | undefined {
  return [...document.querySelectorAll("#main article.route")]
    .find((a) => (a.querySelector("h3")?.textContent ?? "").startsWith(name));
}

/** The shortage Blue Card's name, as the probes below are handed it. */
const SHORTAGE_NAME = JSON.stringify(findRoute(SHIPPED_DATASET, "de-blue-card-shortage").name);

/** The two colour schemes a reader's device may ask for, each set explicitly.
 * The site has no dark palette, so dark draws the light page; both run so a
 * dark palette is checked here once the site has one. */
const COLOUR_SCHEMES = ["light", "dark"] as const;
type ColourScheme = (typeof COLOUR_SCHEMES)[number];

/** How far, in RGB, a box's ink must be from its ground for text to be drawn
 * there: well above the blending at a glyph's edge, well under any text. */
const TEXT_CONTRAST_AT_LEAST = 100;
/** How far, in RGB, a box's ink may be from its ground and still be blank:
 * room for a dotted rule's blending, far under any text. */
const BLANK_CONTRAST_AT_MOST = 40;
/** How much nearer its ground, in RGB, a dimmed quote is drawn than the
 * faintest quote of the reader's own path: more than a screenshot's
 * antialiasing moves a reading, less than the dimming takes away. */
const DIMMED_BY_AT_LEAST = 20;

const skipped = skipReason();
if (skipped) warnNotWalked("MORE QUOTES ON THE PAGE", skipped);

/** One quote line of the card as the page lays it out: its quote's text box,
 * empty where nothing is drawn, and whether it is a path not taken's. */
interface LaidOutLine {
  quote: TextBox;
  isNotTaken: boolean;
}

/** A card's More quotes control as laid out: its words, its text box, and the
 * box between it and the card's inner foot edge. */
interface LaidOutControl {
  words: string;
  text: TextBox;
  under: TextBox;
}

/** The shortage card's quote lines and its More quotes control, as laid out
 * now; null for a card that draws no control. */
interface LaidOutCard {
  lines: LaidOutLine[];
  control: LaidOutControl | null;
}

/** In the page: the layout (`LaidOutCard`) of the card `findCard` finds by
 * `name`, or null where the result draws no such card, as JSON. */
function readLaidOutCard(findCard: typeof findRouteCard, name: string): string {
  const card = findCard(name);
  if (!card) return JSON.stringify(null);
  const summary = card.querySelector("details.more-quotes > summary");
  const readTextBox = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, top, width, height } = range.getBoundingClientRect();
    return { left, top, width, height };
  };
  const lines = [...card.querySelectorAll(".sources .source:not(.no-source)")].map((line) => {
    const quote = line.querySelector("q")!;
    // A closed fold's content keeps a box but is not rendered: Chrome hides
    // it by content-visibility, which checkVisibility reads.
    const box = quote.getBoundingClientRect();
    const drawn = quote.checkVisibility() && box.width > 0 && box.height > 0;
    return { quote: drawn ? readTextBox(quote) : { left: 0, top: 0, width: 0, height: 0 }, isNotTaken: line.classList.contains("unapplied") };
  });
  if (!summary) return JSON.stringify({ lines, control: null });
  const control = summary.getBoundingClientRect();
  const cardBox = card.getBoundingClientRect();
  const edge = card.clientLeft;
  return JSON.stringify({
    lines,
    control: {
      words: (summary.textContent ?? "").trim(),
      text: readTextBox(summary),
      under: { left: cardBox.left + edge + 1, top: control.bottom + 1, width: cardBox.width - 2 * edge - 2,
        height: cardBox.bottom - edge - control.bottom - 2 },
    },
  });
}

/** In the page: the `i`th quote of the card `findCard` finds by `name`, scrolled to the screen's middle. */
function scrollQuoteToMiddle(findCard: typeof findRouteCard, name: string, i: number): void {
  findCard(name)!.querySelectorAll(".sources .source:not(.no-source) q")[i]!.scrollIntoView({ block: "center" });
}

/** In the page: the More quotes control of the card `findCard` finds by `name`, scrolled to the screen's middle,
 * where there is one. */
function scrollControlToMiddle(findCard: typeof findRouteCard, name: string): void {
  findCard(name)?.querySelector("details.more-quotes > summary")?.scrollIntoView({ block: "center" });
}

/** The card as laid out now; throws where the page draws no such card. */
async function measureLaidOutCard(page: BrowserPage): Promise<LaidOutCard> {
  const card = JSON.parse(await page.evaluate(`(${readLaidOutCard})(${findRouteCard}, ${SHORTAGE_NAME})`)) as LaidOutCard | null;
  if (!card) throw new Error("the result draws no shortage Blue Card");
  return card;
}

const isDrawn = (box: TextBox): boolean => box.width > 0 && box.height > 0;

/** A quote's ink on its ground, and whether it is a path not taken's. */
interface QuoteInk {
  ink: InkOnGround;
  isNotTaken: boolean;
}

/** Each quote's ink on its ground, each read with its line scrolled to the screen's middle. */
async function readQuoteInks(page: BrowserPage, count: number): Promise<QuoteInk[]> {
  const read: QuoteInk[] = [];
  for (let i = 0; i < count; i++) {
    await page.evaluate(`(${scrollQuoteToMiddle})(${findRouteCard}, ${SHORTAGE_NAME}, ${i})`);
    await page.waitUntilAtRest();
    const line = (await measureLaidOutCard(page)).lines[i]!;
    const [ink] = await readInksOnGroundIn(page, [line.quote]);
    read.push({ ink: ink!, isNotTaken: line.isNotTaken });
  }
  return read;
}

/** What one colour scheme showed: whether the page read it as set; the card
 * before a tap, its layout and, from one screenshot, the inks of the quotes drawn,
 * the control and the space under the control; and the card after one tap on
 * the control, its layout and each quote's ink. */
interface SchemeSeen {
  scheme: ColourScheme;
  isSet: boolean;
  beforeTap: LaidOutCard;
  beforeTapInks: InkOnGround[];
  opened: LaidOutCard;
  openedInks: QuoteInk[];
}

/** Opens persona A's result, recognised degree, in `scheme`, reads the card
 * before a tap, taps its control at its centre, and reads it opened. */
async function readSchemeSeen(site: PageOnSite, scheme: ColourScheme): Promise<SchemeSeen> {
  const { page } = site;
  await page.emulateMedia([{ name: "prefers-color-scheme", value: scheme }]);
  const interview = new InterviewPage(site);
  await interview.seed(RECOGNISED_A, { done: true });
  await interview.open();
  await page.waitUntilAtRest();
  const isSet = Boolean(await page.evaluate(`matchMedia("(prefers-color-scheme: ${scheme})").matches`));
  await page.evaluate(`(${scrollControlToMiddle})(${findRouteCard}, ${SHORTAGE_NAME})`);
  await page.waitUntilAtRest();
  const beforeTap = await measureLaidOutCard(page);
  if (!beforeTap.control) return { scheme, isSet, beforeTap, beforeTapInks: [], opened: beforeTap, openedInks: [] };
  const { text, under } = beforeTap.control;
  const inView = beforeTap.lines.filter((l) => isDrawn(l.quote)).map((l) => l.quote);
  const beforeTapInks = await readInksOnGroundIn(page, [...inView, text, under]);
  await page.clickAt(text.left + text.width / 2, text.top + text.height / 2);
  await page.waitUntilAtRest();
  const opened = await measureLaidOutCard(page);
  return { scheme, isSet, beforeTap, beforeTapInks, opened, openedInks: await readQuoteInks(page, opened.lines.length) };
}

const measureContrast = ({ ink, ground }: InkOnGround): number => measureDistance(ink, ground);

/** Folded: the first two quotes are laid out and drawn, the rest nowhere; the
 * control is drawn, and under it the card's ground is blank to its foot. */
function expectTwoInView({ scheme, beforeTap, beforeTapInks }: SchemeSeen): void {
  expect(beforeTap.lines.map((l) => isDrawn(l.quote)), `${scheme}: which quotes are laid out before a tap`)
    .toEqual(beforeTap.lines.map((_, i) => i < 2));
  const [first, second, control, under] = beforeTapInks;
  for (const [what, ink] of [["the first quote", first!], ["the second quote", second!], ["the control", control!]] as const)
    expect(measureContrast(ink), `${scheme}: ${what} is drawn`).toBeGreaterThan(TEXT_CONTRAST_AT_LEAST);
  expect(measureContrast(under!), `${scheme}: the space under the control is blank`).toBeLessThan(BLANK_CONTRAST_AT_MOST);
}

/** Opened: every quote is laid out and drawn, and each quote of a path not
 * taken is drawn nearer its ground than every quote of the reader's own path. */
function expectOpenedAndDimmed({ scheme, opened, openedInks }: SchemeSeen): void {
  expect(opened.lines.every((l) => isDrawn(l.quote)), `${scheme}: a quote is still hidden after the tap`).toBe(true);
  expect(openedInks.length).toBe(opened.lines.length);
  for (const [i, { ink }] of openedInks.entries())
    expect(measureContrast(ink), `${scheme}: quote ${i + 1} is drawn`).toBeGreaterThan(TEXT_CONTRAST_AT_LEAST);
  const own = openedInks.filter((q) => !q.isNotTaken).map((q) => measureContrast(q.ink));
  const notTaken = openedInks.filter((q) => q.isNotTaken).map((q) => measureContrast(q.ink));
  expect(notTaken.length, `precondition, ${scheme}: the card quotes a path not taken`).toBeGreaterThan(0);
  expect(Math.max(...notTaken), `${scheme}: dimmed ${notTaken.map(Math.round)}, own ${own.map(Math.round)}`)
    .toBeLessThan(Math.min(...own) - DIMMED_BY_AT_LEAST);
}

describe.skipIf(skipped !== null)("More quotes on a phone, read from a screenshot's pixels", () => {
  it("the met shortage Blue Card shows two of its five quote lines under \"3 more quotes\"; one tap shows them all; a quote of a path not taken is dimmed — at 390 px, in the light and the dark scheme", async () => {
    const seen = await walkBuiltSite(async (site) => {
      const read: SchemeSeen[] = [];
      for (const scheme of COLOUR_SCHEMES) read.push(await readSchemeSeen(site, scheme));
      return read;
    }, PHONE);
    expect(seen.map((s) => s.scheme)).toEqual([...COLOUR_SCHEMES]);
    for (const s of seen) {
      expect(s.isSet, `precondition: the ${s.scheme} scheme is set`).toBe(true);
      expect(s.beforeTap.lines.length, `precondition, ${s.scheme}: the card's quote lines`).toBe(5);
      expect(s.beforeTap.control?.words, `${s.scheme}: the card's More quotes control`).toBe(sayMoreQuotes(3));
      expectTwoInView(s);
      expectOpenedAndDimmed(s);
    }
  }, 180000);
});
