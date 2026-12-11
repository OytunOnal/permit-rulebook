import { describe, expect, it } from "vitest";
import type { Profile } from "permit-rulebook-data";
import { DESK, PHONE, type BrowserPage, type Screen } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { walkBuiltSite, skipReason, warnNotWalked } from "./browser-walk.js";
import { measureDistance, readInksOnGroundIn, type InkOnGround, type Rgb, type TextBox } from "./screenshot-ink.js";

/**
 * What looks like a control on the results, and where the status badge
 * lives (#176; rulings 9 and 10 on #55): measured in Chrome, the places by
 * geometry, the colours and borders by a screenshot's pixels at each place,
 * in the light and the dark colour scheme set in turn.
 *
 * A step heading is ink, its step's name bold ink, never the colour of the
 * card's own link, and so is a country tally's count of its steps (the
 * human's ruling on #178); the strip's counters are a plain line, with no
 * border; a rail's tick carries no margin, so it sits on its amount. The
 * badge is on the card's first line, above the title, at every width and for
 * every title length: beside the country's name where the card carries it,
 * alone on that line where it does not.
 */
const skipped = skipReason();
if (skipped) warnNotWalked("THE VERDICT'S LOOK", skipped);

/** An offer in Spain, a recognised degree, the middle bands: Spain's two
 * open routes, one titled on one line at 390 and one on two. */
const SPAIN_JOB_OFFER: Profile = {
  destination: "es", citizenship: "IN", situation: "offer", qualification: "degree", qualification_recent: "no",
  recognition_de: "recognized", experience_5y: "2plus", experience_7y: "3to5", occupation_shortage: "yes",
  occupation_it: "no", salary_eur_year: "band_5", salary_eur_month: "band_3", german: "a1", english: "b2",
  age_band: "a30to35", funds_eur_month: "band_1",
};

/** The same reader asking about all four, the offer in Spain: the cards sit in
 * their country's section, which names the country once, on its summary row. */
const FOUR_SPAIN_JOB_OFFER: Profile = {
  ...SPAIN_JOB_OFFER, destination: "all", situation_country: "es", fr_degree: "no", fr_innovative_employer: "no",
  fr_local_contract: "no", nl_recent_grad: "no", top200_grad: "no", de_stay6m: "no", partner_ck: "no",
};

/** An offer in Berlin (persona P1, s23): steps the reader can take —
 * recognition, experience, German. Spain's reader above has none: what would
 * open more there is a hosting agreement, an arranged answer (#175). */
const GERMANY_JOB_OFFER: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "unknown", occupation_shortage: "yes", occupation_it: "yes", experience_5y: "lt2", experience_7y: "3to5", german: "a1",
  english: "c1", funds_eur_month: "band_1", salary_eur_year: "band_5", age_band: "a30to35", de_stay6m: "no",
  partner_ck: "no",
};

/** The same Berlin offer asking about all four: Germany's section counts its
 * steps on its summary row. */
const FOUR_GERMANY_JOB_OFFER: Profile = { ...GERMANY_JOB_OFFER, destination: "all", nl_recent_grad: "no", top200_grad: "no" };

interface Box { top: number; bottom: number }
interface CardGeometry {
  title: Box; titleLines: number; badge: Box;
  /** The country's chip, where the card carries it. */
  chip: Box | null;
}
interface Look {
  state: string;
  cards: CardGeometry[];
  /** Each rail tick: where it sits on its bar against where its own offset
   * puts it, in px from the bar's left edge. */
  railTicks: { at: number; placed: number }[];
}

/** In the page: the geometry a case below measures on a drawn results screen, read in one evaluation, as JSON. */
function readLook(): string {
  const readBox = (el: Element) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; };
  const countLines = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  };
  return JSON.stringify({
    state: document.getElementById("app")!.dataset.state,
    cards: [...document.querySelectorAll("#app article.route")].map((card) => {
      const title = card.querySelector("h3")!;
      const chip = card.querySelector(".country");
      return { title: readBox(title), titleLines: countLines(title), badge: readBox(card.querySelector(".badge")!), chip: chip ? readBox(chip) : null };
    }),
    railTicks: [...document.querySelectorAll("#app article.route .bar")].flatMap((bar) => {
      const edge = bar.getBoundingClientRect();
      return [...bar.querySelectorAll<HTMLElement>(".rail-tick")].map((tick) => ({
        at: tick.getBoundingClientRect().left - edge.left,
        placed: (parseFloat(tick.style.left) / 100) * edge.width,
      }));
    }),
  });
}

/** The colour schemes a colour is proven in, each set in turn. */
const COLOUR_SCHEMES = ["light", "dark"] as const;
type ColourScheme = (typeof COLOUR_SCHEMES)[number];

/** How far, in RGB, a text's ink may read from the colour it is drawn in:
 * room for a glyph's anti-aliasing, short of ink's nearest neighbours on this
 * screen (the muted grey about 75 away, the link's blue about 126). */
const INK_TOLERANCE = 40;
/** How far, in RGB, a counter's edge may read from the counter's own ground
 * where no border is drawn on it; the faintest border token, the line colour,
 * is about 51 from the page's ground. */
const BORDER_TOLERANCE = 10;
/** How far a text's ink must read from its ground for the text to count as
 * drawn: well short of the counters' colours, each over 150 from the page's
 * ground, and far above what an empty box reads. */
const DRAWN_AT_LEAST = 100;

/** The card's own link, "Read the rules of this route". */
const DOOR = "#app .scoped .door";
/** A step heading, whose lead ("With") is its own text. */
const STEP_HEADING = "#app article.unlock h3";
/** A step heading's step's name. */
const STEP_NAME = "#app article.unlock h3 b";
/** A strip's counter. */
const COUNTER = "#app .strip > span";
/** A country tally's count, its unlocking steps among them. */
const TALLY_COUNT = "#app .tally i";

/** What of an element is read: its whole text, the text node it opens on,
 * or its border box with a one-pixel strip along each of its four edges. */
type Part = "text" | "lead" | "edges";

/** In the page: the elements `selector` finds that are drawn, in order. */
function listDrawn(selector: string): Element[] {
  return [...document.querySelectorAll(selector)].filter((el) => el.getClientRects().length > 0);
}

/** In the page: how many of the elements `selector` finds are drawn. */
function countDrawn(selector: string, drawn: typeof listDrawn): number {
  return drawn(selector).length;
}

/** In the page: scrolls the `index`th drawn element `selector` finds to the middle of the screen. */
function scrollToMiddle(selector: string, index: number, drawn: typeof listDrawn): void {
  drawn(selector)[index]!.scrollIntoView({ block: "center" });
}

/** Which part of which element is read: the `index`th drawn element `selector` finds, and its `part`. */
interface PartOf {
  selector: string;
  index: number;
  part: Part;
}

/** In the page: the boxes of `target`'s part, as JSON. */
function readPartBoxes({ selector, index, part }: PartOf, drawn: typeof listDrawn): string {
  const el = drawn(selector)[index]!;
  const readTextBox = (node: Node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const { left, top, width, height } = range.getBoundingClientRect();
    return { left, top, width, height };
  };
  if (part === "text") return JSON.stringify([readTextBox(el)]);
  if (part === "lead") return JSON.stringify([readTextBox(el.firstChild!)]);
  const { left, top, width, height } = el.getBoundingClientRect();
  return JSON.stringify([
    { left, top, width, height },
    { left, top, width, height: 1 },
    { left: left + width - 1, top, width: 1, height },
    { left, top: top + height - 1, width, height: 1 },
    { left, top, width: 1, height },
  ]);
}

/** In the page: lays a swatch of the ink, `--color-ink`, over the screen's corner, and returns its box as JSON;
 * a second call takes it away. */
function toggleInkSwatch(): string {
  const old = document.getElementById("ink-swatch");
  if (old) { old.remove(); return "null"; }
  const swatch = document.createElement("div");
  swatch.id = "ink-swatch";
  swatch.style.cssText = "position:fixed;left:0;top:0;width:24px;height:24px;z-index:2147483647;background:var(--color-ink)";
  document.body.append(swatch);
  return JSON.stringify({ left: 0, top: 0, width: 24, height: 24 });
}

/** The ink as the screen draws it: the swatch's own colour, from a screenshot. */
async function readInkOnScreen(page: BrowserPage): Promise<Rgb> {
  const swatch = JSON.parse(await page.evaluate(`(${toggleInkSwatch})()`)) as TextBox;
  const [read] = await readInksOnGroundIn(page, [swatch]);
  await page.evaluate(`(${toggleInkSwatch})()`);
  return read!.ground;
}

/** How many of the elements `selector` finds are drawn. */
async function countDrawnElements(page: BrowserPage, selector: string): Promise<number> {
  return Number(await page.evaluate(`(${countDrawn})(${JSON.stringify(selector)}, ${listDrawn})`));
}

/** The ground and the ink over the boxes of `target`'s part, its element scrolled to the middle of the screen,
 * read from one screenshot. */
async function readInksOfPart(page: BrowserPage, target: PartOf): Promise<InkOnGround[]> {
  await page.evaluate(`(${scrollToMiddle})(${JSON.stringify(target.selector)}, ${target.index}, ${listDrawn})`);
  await page.waitUntilAtRest();
  const boxes = JSON.parse(await page.evaluate(`(${readPartBoxes})(${JSON.stringify(target)}, ${listDrawn})`)) as TextBox[];
  return readInksOnGroundIn(page, boxes);
}

/** The ground and the ink of the `part` of each drawn element `selector` finds, each read on its own. */
async function readInksOfEach(page: BrowserPage, selector: string, part: Part): Promise<InkOnGround[][]> {
  const read: InkOnGround[][] = [];
  for (let index = 0; index < await countDrawnElements(page, selector); index++)
    read.push(await readInksOfPart(page, { selector, index, part }));
  return read;
}

/** The ink of the text of the first drawn card link, or null where none is drawn. */
async function readLinkInk(page: BrowserPage): Promise<Rgb | null> {
  if (await countDrawnElements(page, DOOR) === 0) return null;
  return (await readInksOfPart(page, { selector: DOOR, index: 0, part: "text" }))[0]!.ink;
}

/** What one colour scheme showed: whether the page read it as set, the
 * screen's state, the ink as the screen draws it, and what `read` read. */
interface SchemeSeen<T> {
  scheme: ColourScheme;
  isSet: boolean;
  state: string;
  ink: Rgb;
  seen: T;
}

/** The results screen these answers draw, on `screen`, in each colour scheme set in turn, read by `read` once
 * drawn. */
async function readInEachScheme<T>(screen: Screen, answers: Profile, read: (page: BrowserPage) => Promise<T>): Promise<SchemeSeen<T>[]> {
  return await walkBuiltSite(async (site) => {
    const { page } = site;
    const interview = new InterviewPage(site);
    const out: SchemeSeen<T>[] = [];
    for (const scheme of COLOUR_SCHEMES) {
      await page.emulateMedia([{ name: "prefers-color-scheme", value: scheme }]);
      await interview.seed(answers, { done: true });
      await interview.open();
      await page.waitUntilAtRest();
      const isSet = Boolean(await page.evaluate(`matchMedia("(prefers-color-scheme: ${scheme})").matches`));
      const state = String(await page.evaluate(`document.getElementById("app").dataset.state`));
      out.push({ scheme, isSet, state, ink: await readInkOnScreen(page), seen: await read(page) });
    }
    return out;
  }, screen);
}

/** Asserts that each colour scheme was set, in turn, on a results screen. */
function expectEachSchemeOnResults(seen: SchemeSeen<unknown>[]): void {
  expect(seen.map((s) => s.scheme)).toEqual([...COLOUR_SCHEMES]);
  for (const { scheme, isSet, state } of seen) {
    expect(isSet, `precondition: the ${scheme} scheme is set`).toBe(true);
    expect(state, `${scheme}: the screen`).toBe("results");
  }
}

/** The results screens these answers draw, each a finished record so the page draws its verdict on arrival, read
 * once each is drawn. */
async function readLooks(screen: Screen, profiles: Profile[]): Promise<Look[]> {
  return await walkBuiltSite(async (site) => {
    const interview = new InterviewPage(site);
    const out: Look[] = [];
    for (const answers of profiles) {
      await interview.seed(answers, { done: true });
      await interview.open();
      out.push(JSON.parse(await site.page.evaluate(`(${readLook})()`)) as Look);
    }
    return out;
  }, screen);
}

/** Where a box's vertical centre is. */
const findCentre = (b: Box): number => (b.top + b.bottom) / 2;

describe.skipIf(skipped !== null)("verdict look — in the browser", () => {
  for (const [name, screen] of [["390x844", PHONE], ["1280x900", DESK]] as const) {
    it(`${name}: the badge is on the card's first line, above the title — on the country's name's line where the card carries it, alone above the title where it does not`, async () => {
      await expectBadgeOnTheCardsFirstLine(screen);
    }, 120_000);

    it(`${name}: a step heading and its step's name are ink, not the link's colour`, async () => {
      await expectStepHeadingsInInk(screen);
    }, 120_000);

    it(`${name}: the strip's counters have no border`, async () => {
      await expectCountersWithoutBorder(screen);
    }, 120_000);

    it(`${name}: a country's tally draws its unlocking-steps count in ink, not the link's colour`, async () => {
      await expectTallyCountsInInk(screen);
    }, 120_000);

    it(`${name}: a rail's tick carries no margin, so it sits on the amount it marks`, async () => {
      await expectRailTicksOnTheirAmounts(screen);
    }, 120_000);
  }
});

/** Checks, on this screen, each card's badge sits above its title, on the country's name's line where it carries one. */
async function expectBadgeOnTheCardsFirstLine(screen: Screen): Promise<void> {
  const [flat, sections] = await readLooks(screen, [SPAIN_JOB_OFFER, FOUR_SPAIN_JOB_OFFER]);
  for (const look of [flat!, sections!]) expect(look.state).toBe("results");
  // The precondition: cards with the chip, cards without, and at 390 a
  // one-line and a two-line title among the cards with it.
  const withChip = flat!.cards.filter((c) => c.chip !== null);
  const withoutChip = sections!.cards.filter((c) => c.chip === null);
  expect(withChip.length).toBeGreaterThan(0);
  expect(withoutChip.length).toBeGreaterThan(0);
  if (screen.viewport.width === 390) expect(new Set(withChip.map((c) => Math.min(c.titleLines, 2)))).toEqual(new Set([1, 2]));

  for (const card of [...withChip, ...withoutChip]) {
    expect(card.badge.bottom, "the badge is not above the title").toBeLessThanOrEqual(card.title.top + 0.5);
    if (!card.chip) continue;
    const centre = findCentre(card.badge);
    expect(centre, "the badge's centre is above the country's name's line").toBeGreaterThanOrEqual(card.chip.top);
    expect(centre, "the badge's centre is below the country's name's line").toBeLessThanOrEqual(card.chip.bottom);
  }
}

/** Asserts the link is drawn, and in a colour that is not ink, so a text in the link's colour fails. */
function expectLinkNotInInk(scheme: ColourScheme, link: Rgb | null, ink: Rgb): void {
  expect(link, `precondition, ${scheme}: a card's link is drawn`).not.toBeNull();
  expect(measureDistance(link!, ink), `precondition, ${scheme}: the link is drawn ${link}, the ink is ${ink}`)
    .toBeGreaterThan(INK_TOLERANCE);
}

/** Asserts `what` is drawn in ink. */
function expectInInk(what: string, read: InkOnGround, ink: Rgb): void {
  expect(measureDistance(read.ink, read.ground), `precondition: ${what} is drawn`).toBeGreaterThan(DRAWN_AT_LEAST);
  expect(measureDistance(read.ink, ink), `${what} is drawn ${read.ink}, the ink is ${ink}`).toBeLessThan(INK_TOLERANCE);
}

/** Checks, on this screen and in each colour scheme, each step heading and its step's name are drawn in ink, not
 * the link's colour. */
async function expectStepHeadingsInInk(screen: Screen): Promise<void> {
  const seen = await readInEachScheme(screen, GERMANY_JOB_OFFER, async (page) => ({
    link: await readLinkInk(page),
    headings: await readInksOfEach(page, STEP_HEADING, "lead"),
    names: await readInksOfEach(page, STEP_NAME, "text"),
  }));
  expectEachSchemeOnResults(seen);
  for (const { scheme, ink, seen: { link, headings, names } } of seen) {
    expect(headings.length, `precondition, ${scheme}: steps on the screen`).toBeGreaterThan(0);
    expect(names.length, `${scheme}: a step's name for each heading`).toBe(headings.length);
    expectLinkNotInInk(scheme, link, ink);
    for (const [i, [heading]] of headings.entries()) expectInInk(`${scheme}: step heading ${i + 1}`, heading!, ink);
    for (const [i, [name]] of names.entries()) expectInInk(`${scheme}: step ${i + 1}'s name`, name!, ink);
  }
}

/** Checks, on this screen and in each colour scheme, each country tally's counts are drawn in ink, not the link's
 * colour. */
async function expectTallyCountsInInk(screen: Screen): Promise<void> {
  const seen = await readInEachScheme(screen, FOUR_GERMANY_JOB_OFFER, async (page) => ({
    link: await readLinkInk(page),
    counts: await readInksOfEach(page, TALLY_COUNT, "text"),
  }));
  expectEachSchemeOnResults(seen);
  for (const { scheme, ink, seen: { link, counts } } of seen) {
    expect(counts.length, `precondition, ${scheme}: a tally that counts steps`).toBeGreaterThan(0);
    expectLinkNotInInk(scheme, link, ink);
    for (const [i, [count]] of counts.entries()) expectInInk(`${scheme}: tally count ${i + 1}`, count!, ink);
  }
}

/** Checks, on this screen and in each colour scheme, no edge of a strip's counter reads other than the counter's
 * own ground. */
async function expectCountersWithoutBorder(screen: Screen): Promise<void> {
  const seen = await readInEachScheme(screen, SPAIN_JOB_OFFER, (page) => readInksOfEach(page, COUNTER, "edges"));
  expectEachSchemeOnResults(seen);
  for (const { scheme, seen: counters } of seen) {
    expect(counters.length, `precondition, ${scheme}: counters on the strip`).toBeGreaterThan(0);
    for (const [i, [box, ...edges]] of counters.entries()) {
      expect(measureDistance(box!.ink, box!.ground), `precondition, ${scheme}: counter ${i + 1} is drawn`)
        .toBeGreaterThan(DRAWN_AT_LEAST);
      for (const [side, edge] of ["top", "right", "bottom", "left"].map((s, j) => [s, edges[j]!] as const))
        expect(measureDistance(edge.ground, box!.ground), `${scheme}: counter ${i + 1}'s ${side} edge reads ${edge.ground}`)
          .toBeLessThan(BORDER_TOLERANCE);
    }
  }
}

/** Checks, on this screen, each rail tick sits on the amount it marks, where a margin would move it off. */
async function expectRailTicksOnTheirAmounts(screen: Screen): Promise<void> {
  const [look] = await readLooks(screen, [GERMANY_JOB_OFFER]);
  expect(look!.state).toBe("results");
  expect(look!.railTicks.length, "precondition: a card draws a rail").toBeGreaterThan(0);
  for (const tick of look!.railTicks) {
    expect(Math.abs(tick.at - tick.placed), `the tick sits ${tick.at}px in, its amount at ${tick.placed}px`)
      .toBeLessThanOrEqual(0.5);
  }
}
