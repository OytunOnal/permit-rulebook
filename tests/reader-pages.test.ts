import { describe, expect, it } from "vitest";
import { phraseOf, phraseAtStartOf, countryVocabulary, type Notice } from "permit-rulebook-data";
import { listCountryAddresses, listRouteAddresses } from "../src/lib/slug.js";
import { DESK, PHONE, type PageOnSite } from "../scripts/browser/browser.mjs";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { sayWhyNoBuild } from "./why-no-build.js";
import { LIVE_WATCH_STATE, PINNED_WATCH_STATE } from "./watch-state-at.js";
import { isArrowOnLastWordLine, isAsWideAsTextAndArrow, type CardLink } from "./card-link.js";
import {
  CARD_AUTHORITY_LINK, CARD_DOOR, DEFAULT_PASSPORT, EVERY_DESTINATION, POLICY_TAG, listAuthorityLinks, readBuiltPages, drawPages, readDrawnResults, readDrawnScreens, listFailures, listFootLinks, listHeadings,
  listLearnLinks, listNoticePassports, listNoticesDrawnOnNone, openOnAFullCard, openWithRecord, drawQuestionCards, sayResultsWhere, listScreensToOpen, listSentences, listUnknowingWalks,
  listWalks, type CardLinkOnScreen, type ReaderPage,
} from "./reader-pages.js";
import { composePrintedLinkScript, type PrintedLink } from "./printed-link.js";
import { measureDistance, readInksOnGroundAt, readInksOnGroundIn, type InkOnGround } from "./screenshot-ink.js";
import { listWidenedFailures, readWidenedScreens } from "./widened-screen.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A country's name opens a sentence with a capital (#152; #151, ruling 6).
 *
 * The phrases are the country list's: every name whose phrase inside a
 * sentence differs from its phrase at a sentence's start ("the Netherlands",
 * "The Netherlands"). No heading and no sentence on any page the reader meets
 * may open with the first.
 */

// The phrases no heading or sentence may open with: the in-sentence form of each name that changes at a sentence's start.
const LOWER_OPENINGS = countryVocabulary.countries
  .filter((c) => phraseOf(c.code) !== phraseAtStartOf(c.code))
  .map((c) => phraseOf(c.code));

/** The in-sentence phrase a text opens with, or undefined. */
const lowerOpening = (text: string): string | undefined =>
  LOWER_OPENINGS.find((p) => text.startsWith(p) && !/\p{L}/u.test(text.charAt(p.length)));

/** Every heading and sentence of the pages that opens with a country's
 * in-sentence phrase, with where it was read. */
function lowerOpened(pages: ReaderPage[]): string[] {
  return pages.flatMap(({ where, html }) =>
    [...listHeadings(html), ...listSentences(html)]
      .filter((text) => lowerOpening(text) !== undefined)
      .map((text) => `${where}: ${text}`));
}

/** A name that takes an article, standing in a sentence without it. */
const BARE_NAMES = countryVocabulary.countries
  .filter((c) => phraseOf(c.code) !== c.name)
  .map((c) => ({ name: c.name, bare: new RegExp(`(?<![Tt]he )\\b${c.name}\\b`, "u") }));

/** Every heading and sentence of the pages that names such a country without
 * its article. A heading's parts between " · " that are a name alone are
 * labels, and a label keeps the bare name. */
function findArticleDropped(pages: ReaderPage[]): string[] {
  const names = new Set(BARE_NAMES.map(({ name }) => name));
  return pages.flatMap(({ where, html }) =>
    [...listHeadings(html).flatMap((h) => h.split(" · ")), ...listSentences(html)]
      .filter((text) => !names.has(text) && BARE_NAMES.some(({ bare }) => bare.test(text)))
      .map((text) => `${where}: ${text}`));
}

describe("the walk's own precondition", () => {
  it("the list holds names that take an article, so the check below can fail", () => {
    expect(LOWER_OPENINGS).toContain("the Netherlands");
    expect(lowerOpening("the Netherlands: 7 routes.")).toBe("the Netherlands");
    expect(lowerOpening("The Netherlands: 7 routes.")).toBeUndefined();
    expect(findArticleDropped([{ where: "a page", html: "<p>Netherlands's route.</p>" }])).toHaveLength(1);
    expect(findArticleDropped([{ where: "a page", html: "<p>The Netherlands' route, in the Netherlands.</p>" }])).toEqual([]);
  });

  it("names each Notice no screen draws, so the phone case's precondition can fail", () => {
    const ids = (SHIPPED_DATASET.notices ?? []).map((n) => n.id);
    expect(ids.length).toBeGreaterThan(1);
    expect(listNoticesDrawnOnNone([])).toEqual(ids);
    const first = {
      where: "a screen", html: "", noticeHeadings: [SHIPPED_DATASET.notices![0]!.title], footLinks: [], authorityLinks: [], learnLinks: [], failure: null,
    };
    expect(listNoticesDrawnOnNone([first])).toEqual(ids.slice(1));
  });

  it("walks every interview a reader can give, for every destination answer", () => {
    expect(new Set(listWalks().map((w) => w.answers["destination"])).size).toBe(SHIPPED_DATASET.countries.length + 1);
  });
});

const noBuild = sayWhyNoBuild("dist/");
if (noBuild) warnNotWalked("the built pages", noBuild);

describe.skipIf(noBuild !== null)("the files the build writes", () => {
  it("draws the home page, each country page, each route page and /data/", () => {
    const where = new Set(readBuiltPages().map((p) => p.where));
    const expected = [
      "/index.html", "/data/index.html",
      ...listCountryAddresses(SHIPPED_DATASET).map((a) => `${a.path}/index.html`),
      ...listRouteAddresses(SHIPPED_DATASET).map((a) => `${a.path}/index.html`),
    ];
    for (const path of expected) expect(where, path).toContain(path);
  });

  it("ships each page but the home page as its builder draws it, with the policy the build adds", () => {
    // Drawn on the watch's live state, the one the build draws on. The home
    // page's placement is first-paint-html's case; the policy's words are csp's.
    const built = new Map(readBuiltPages().map((p) => [p.where, p.html]));
    const drawn = drawPages(LIVE_WATCH_STATE).filter((p) => p.where !== "/");
    expect(drawn.length, "the builders drew too few pages").toBeGreaterThan(25);
    for (const { where, html } of drawn) {
      const file = where === "/404" ? "/404.html" : `${where}/index.html`;
      expect(built.get(file)?.replace(POLICY_TAG, ""), file).toBe(html);
    }
  });
});

describe("every page its builder draws", () => {
  const pages = drawPages(PINNED_WATCH_STATE);

  it("opens every heading and sentence led by a country's name with a capital", () => {
    expect(pages.length, "the builders drew too few pages").toBeGreaterThan(25);
    expect(lowerOpened(pages)).toEqual([]);
  });

  it("names a country with its article wherever its name falls in a heading or a sentence", () => {
    expect(pages.length, "the builders drew too few pages").toBeGreaterThan(25);
    expect(findArticleDropped(pages)).toEqual([]);
  });
});

describe("every question card the interview draws", () => {
  it("opens every heading and sentence led by a country's name with a capital", () => {
    const cards = drawQuestionCards();
    expect(cards.length).toBeGreaterThan(0);
    expect(lowerOpened(cards)).toEqual([]);
  });

  it("names a country with its article wherever its name falls in a heading or a sentence", () => {
    expect(findArticleDropped(drawQuestionCards())).toEqual([]);
  });
});

/** The passport whose Notice carries a foot link too long for a phone's line. */
const ALGERIAN_PASSPORT = "DZ";
/** The Notice that names `passport`, read from the dataset so its title and
 * label stay the data's. Throws where none does. */
function findNoticeNaming(passport: string): Notice {
  const notice = (SHIPPED_DATASET.notices ?? []).find((n) => n.when.value === passport);
  if (!notice) throw new Error(`precondition: a Notice names the passport ${passport}`);
  return notice;
}

/** A card link as a failure names it: where, on which card, and how it lays out. */
const sayFailureLine = (link: CardLinkOnScreen): string => {
  const arrow = link.arrowFromLastWord;
  const arrowAt = arrow === null ? "its ↗ nowhere"
    : `its ↗ ${arrow.right.toFixed(1)} px right of its last word and ${arrow.down.toFixed(1)} px down from its line`;
  const fits = link.fitsItsLine ? "its label fits its line" : "its label does not fit its line";
  return `${link.where}, "${link.label}" on "${link.card}": ${fits}, ${link.lines} line(s), ${arrowAt}, ${
    link.width.toFixed(2)} px wide for ${link.textWidth.toFixed(2)} px of text and a ${link.arrowWidth.toFixed(2)} px ↗`;
};

/** Whether a link lays out as the desk draws it. Where its label fits its
 * line: on one line, its ↗ right after its last word, as wide as its text and
 * its ↗. Where it does not, as in a wider font than this machine's: its ↗
 * on its last word's line. */
const isLaidOutForTheDesk = (link: CardLink): boolean =>
  link.fitsItsLine
    ? link.lines === 1 && isArrowOnLastWordLine(link) && isAsWideAsTextAndArrow(link)
    : isArrowOnLastWordLine(link);

/** One word longer than a phone's line, as a label holding a URL would be. */
const LONG_WORD = "Unbreakable".repeat(12);

/** In the page: how results drawing a Learn link lay out once every card
 * link's label is `label`: the page's width and scroll width, how many foot
 * links, links to a route's authority's route page and Learn links took it,
 * and the furthest right edge among them, as JSON. A screen with no Learn link
 * is left as it is and counts none. */
function layOutWithLongLabels(label: string): string {
  for (const folded of document.querySelectorAll<HTMLDetailsElement>("#main details:not([open])")) folded.open = true;
  const foot = [...document.querySelectorAll("#main .foot > a.next")];
  const authority = [...document.querySelectorAll("#main a.authority-route-page")];
  const learn = [...document.querySelectorAll("#main .learn a")];
  if (learn.length === 0) return JSON.stringify({ innerWidth, scrollWidth: 0, foot: 0, authority: 0, learn: 0, furthestRight: 0 });
  const links = [...foot, ...authority, ...learn];
  for (const link of links) link.textContent = label;
  const furthestRight = Math.max(...links.map((link) => link.getBoundingClientRect().right));
  return JSON.stringify({
    innerWidth, scrollWidth: document.documentElement.scrollWidth,
    foot: foot.length, authority: authority.length, learn: learn.length, furthestRight,
  });
}

/** The lay-out with every card link's label LONG_WORD: the expression the case evaluates. */
const WITH_LONG_LABELS = `(${layOutWithLongLabels})(${JSON.stringify(LONG_WORD)})`;

/** How a results screen laid out with LONG_WORD for every card link's label. */
interface LongLabelsLaidOut {
  where: string;
  innerWidth: number;
  scrollWidth: number;
  foot: number;
  authority: number;
  learn: number;
  furthestRight: number;
}

/** The two colour schemes a reader's device may ask for, each set explicitly. */
const COLOUR_SCHEMES = ["light", "dark"] as const;

/** A route page's link, in its header, to its authority's route page. */
const PAGE_AUTHORITY_LINK = ".masthead a.authority-route-page";

/** How far, in RGB, two inks read off a screenshot may be and still be one
 * colour: room for the glyph edges' blending, far less than the 148 between
 * the door's blue and the quote links' red. */
const INK_TOLERANCE = 40;

/** What screenshots showed under one colour scheme: whether the page read the
 * scheme as set, a full card's door's ink, and the ink of a link to an
 * authority's route page, or null where the page read draws none. */
interface SchemeRead {
  scheme: (typeof COLOUR_SCHEMES)[number];
  isSet: boolean;
  door: InkOnGround;
  authority: InkOnGround | null;
}

/** The ink and the ground of the text of the first element `selector` finds,
 * scrolled to the middle of the screen and read from a screenshot. */
async function readInkOnScreen(site: PageOnSite, selector: string): Promise<InkOnGround> {
  await site.page.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: "center" })`);
  await site.page.waitUntilAtRest();
  const [ink] = await readInksOnGroundAt(site.page, [selector]);
  return ink!;
}

/** In each colour scheme, set in turn: opens a full card and reads its door's
 * ink, then reads a link to an authority's route page by `authorityLinkInkOf`,
 * which may open another page. */
const readInksInEachScheme = (authorityLinkInkOf: (site: PageOnSite) => Promise<InkOnGround | null>): Promise<SchemeRead[]> =>
  walkBuiltSite(async (site) => {
    const read: SchemeRead[] = [];
    for (const scheme of COLOUR_SCHEMES) {
      await site.page.emulateMedia([{ name: "prefers-color-scheme", value: scheme }]);
      await openOnAFullCard(site, CARD_AUTHORITY_LINK);
      const isSet = Boolean(await site.page.evaluate(`matchMedia("(prefers-color-scheme: ${scheme})").matches`));
      const door = await readInkOnScreen(site, CARD_DOOR);
      read.push({ scheme, isSet, door, authority: await authorityLinkInkOf(site) });
    }
    return read;
  }, DESK);

/** Asserts that each colour scheme was set and read, and that in each the
 * link to an authority's route page on `where` is drawn in the door's ink. */
function expectInTheDoorsInk(seen: SchemeRead[], where: string): void {
  expect(seen.map((s) => s.scheme)).toEqual([...COLOUR_SCHEMES]);
  for (const { scheme, isSet, door, authority } of seen) {
    expect(isSet, `precondition: the ${scheme} scheme is set`).toBe(true);
    expect(measureDistance(door.ink, door.ground), `precondition, ${scheme}: the door's text is read`).toBeGreaterThan(100);
    expect(authority, `${scheme}: ${where} draws no link to its authority's route page`).not.toBeNull();
    expect(measureDistance(authority!.ink, door.ink), `${scheme}: the link is drawn ${authority!.ink}, the door ${door.ink}`)
      .toBeLessThan(INK_TOLERANCE);
  }
}

/** What paper shows of a link to an authority's route page: where it was
 * read, whether the page was laid out for print, the link as
 * composePrintedLinkScript's script reads it, and the ink where its address starts. */
interface PaperRead {
  where: string;
  isPrint: boolean;
  link: PrintedLink;
  addressStart: InkOnGround;
}

/** The link `selector` finds, scrolled to the middle of the screen and read
 * as paper prints it, the page already laid out for print. Throws, naming
 * `where`, when the page draws none. */
async function readOnPaper(site: PageOnSite, selector: string, where: string): Promise<PaperRead> {
  const isPrint = Boolean(await site.page.evaluate('matchMedia("print").matches'));
  await site.page.evaluate(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: "center" })`);
  await site.page.waitUntilAtRest();
  const link = JSON.parse(await site.page.evaluate(composePrintedLinkScript(selector))) as PrintedLink | null;
  if (!link) throw new Error(`${where} draws no link to its authority's route page`);
  const [addressStart] = await readInksOnGroundIn(site.page, [link.addressStart]);
  return { where, isPrint, link, addressStart: addressStart! };
}

/** The desk case's body: every card link on the guarded results laid out as the desk draws it. */
async function expectCardLinksLaidOutForTheDesk(): Promise<void> {
  const screens = await walkBuiltSite((site) => readDrawnResults(site, guardedWalks), DESK);
  expect(listFailures(screens)).toEqual([]);
  expect(listFootLinks(screens, findNoticeNaming(ALGERIAN_PASSPORT)), "the Algerian notice's foot link is on none of the screens").not.toEqual([]);
  expect(listAuthorityLinks(screens), "no screen draws a link to an authority's route page").not.toEqual([]);
  expect(listLearnLinks(screens), "no screen draws a Learn link").not.toEqual([]);
  const links = [...listFootLinks(screens), ...listAuthorityLinks(screens), ...listLearnLinks(screens)];
  expect(links.filter((link) => link.fitsItsLine), "no link's label fits its line").not.toEqual([]);
  expect(links.filter((link) => !isLaidOutForTheDesk(link)).map(sayFailureLine)).toEqual([]);
}

/** The route page ink case's body: its authority link in a full card's door's ink, in each scheme. */
async function expectRoutePageLinkInTheDoorsInk(): Promise<void> {
  const routePage = listRouteAddresses(SHIPPED_DATASET)[0]!.path;
  const seen = await readInksInEachScheme(async (site) => {
    await openWithRecord(site, routePage, null);
    const isDrawn = Boolean(await site.page.evaluate(`Boolean(document.querySelector(${JSON.stringify(PAGE_AUTHORITY_LINK)}))`));
    return isDrawn ? readInkOnScreen(site, PAGE_AUTHORITY_LINK) : null;
  });
  expectInTheDoorsInk(seen, routePage);
}

/** The print case's body: on a full card and a route page, the authority link's address printed once after its words. */
async function expectAddressPrintedOnceAfterTheWords(): Promise<void> {
  const routePage = listRouteAddresses(SHIPPED_DATASET)[0]!.path;
  const read = await walkBuiltSite(async (site) => {
    await site.page.emulatePrint();
    await openOnAFullCard(site, CARD_AUTHORITY_LINK);
    const onCard = await readOnPaper(site, CARD_AUTHORITY_LINK, "the full card");
    await openWithRecord(site, routePage, null);
    return [onCard, await readOnPaper(site, PAGE_AUTHORITY_LINK, routePage)];
  }, DESK);
  expect(read.map((r) => r.where)).toEqual(["the full card", routePage]);
  for (const { where, isPrint, link, addressStart } of read) {
    expect(isPrint, `precondition, ${where}: laid out for print`).toBe(true);
    expect(link.addressWidth, `precondition, ${where}: its address is measured`).toBeGreaterThan(0);
    expect(Math.abs(link.widthPastWords - link.addressWidth),
      `${where}: ${link.widthPastWords.toFixed(2)} px past its words, where its address once takes ${link.addressWidth.toFixed(2)} px`)
      .toBeLessThan(0.5);
    expect(measureDistance(addressStart.ink, addressStart.ground), `${where}: nothing is drawn where its address starts`)
      .toBeGreaterThan(100);
  }
}

/** The walks the desk case guards: the Algerian reader's, every destination at once, and a reader who does not know. */
const guardedWalks = [...listWalks(ALGERIAN_PASSPORT), ...listWalks().filter((w) => w.answers["destination"] === EVERY_DESTINATION), ...listUnknowingWalks()];
/** The walks the phone case takes: every passport a Notice names, the default one, and a reader who does not know. */
const phoneWalks = [...[DEFAULT_PASSPORT, ...listNoticePassports()].flatMap((passport) => listWalks(passport)), ...listUnknowingWalks()];
const WALK_FLOOR_MS = 120_000; // the browser and the site started, as one browser case's own limit (asked-for.test.ts)
const WALK_MS_PER_SCREEN = 10_000; // about 0.3 s a screen alone (232 phone screens in 72 s, 2026-12-11), held some thirty times over for a loaded run
const limitForScreens = (screens: number): number => WALK_FLOOR_MS + WALK_MS_PER_SCREEN * screens;
const notWalked = skipReason();
if (notWalked) warnNotWalked("the results and the arrival line", notWalked);

describe.skipIf(notWalked !== null)("every screen the module draws", () => {
  it("opens every heading and sentence led by a country's name with a capital, and names it with its article, on the results and the arrival line", async () => {
    const screens = await walkBuiltSite(readDrawnScreens, DESK);
    expect(listFailures(screens)).toEqual([]);
    expect(screens.every((s) => s.html.includes('id="main"')), "a screen drew no box").toBe(true);
    expect(lowerOpened(screens)).toEqual([]);
    expect(findArticleDropped(screens)).toEqual([]);
  }, limitForScreens(listScreensToOpen().length));

  it("lays out every foot link, link to an authority's route page and Learn link whose label fits its line on one line at the desk, as wide as its text and its ↗, and every other with its ↗ on its last word's line, on the Algerian reader's results, on the results for every destination at once and on the results of a reader who does not know", expectCardLinksLaidOutForTheDesk, limitForScreens(guardedWalks.length));

  it("draws a result card's link to its authority's route page in its door's colour, read from a screenshot's pixels, in the light and the dark colour scheme", async () => {
    const seen = await readInksInEachScheme((site) => readInkOnScreen(site, CARD_AUTHORITY_LINK));
    expectInTheDoorsInk(seen, "the full card");
  }, limitForScreens(2 * listWalks().length));

  it("draws a route page's link to its authority's route page in a card's door's colour, read from a screenshot's pixels, in the light and the dark colour scheme", expectRoutePageLinkInTheDoorsInk, limitForScreens(2 * (listWalks().length + 1)));

  it("prints a link to an authority's route page with its address after its words, once, on a full result card and on a route page", expectAddressPrintedOnceAfterTheWords, limitForScreens(listWalks().length + 1));
});

describe.skipIf(notWalked !== null)("every screen the module draws, on a phone", () => {
  it("draws every Notice, lays out every screen at the phone's width, its text as drawn and widened, and wraps the Algerian notice's foot link and a Learn link with each ↗ on its last word's line", async () => {
    const { screens, widened } = await walkBuiltSite(async (site) => ({
      screens: await readDrawnScreens(site, phoneWalks),
      widened: await readWidenedScreens(site, phoneWalks),
    }), PHONE);
    // Soft, so a Notice drawn only on screens wider than the phone, which are
    // read for nothing, is named beside those screens' failures.
    expect.soft(listNoticesDrawnOnNone(screens), "a Notice no screen draws").toEqual([]);
    expect.soft(listFailures(screens)).toEqual([]);
    expect(widened.length, "the wide pass drew another set of screens").toBe(screens.length);
    expect.soft(listWidenedFailures(widened, PHONE.viewport.width)).toEqual([]);
    const algerianLinks = listFootLinks(screens, findNoticeNaming(ALGERIAN_PASSPORT));
    expect(algerianLinks).not.toEqual([]);
    expect.soft(algerianLinks.filter((link) => link.lines < 2 || !isArrowOnLastWordLine(link)).map(sayFailureLine)).toEqual([]);
    const wrappedLearnLinks = listLearnLinks(screens).filter((link) => link.lines > 1);
    expect(wrappedLearnLinks, "no screen draws a Learn link that wraps").not.toEqual([]);
    expect.soft(wrappedLearnLinks.filter((link) => !isArrowOnLastWordLine(link)).map(sayFailureLine)).toEqual([]);
  }, limitForScreens(2 * listScreensToOpen(phoneWalks).length));

  it("breaks a label of one word longer than the line within the screen, under a card's door and in its Learn box", async () => {
    const laidOut = await walkBuiltSite(async (site) => {
      const screens: LongLabelsLaidOut[] = [];
      for (const walk of listUnknowingWalks()) {
        await openWithRecord(site, "/", walk);
        screens.push({ where: sayResultsWhere(walk), ...(JSON.parse(await site.page.evaluate(WITH_LONG_LABELS)) as Omit<LongLabelsLaidOut, "where">) });
      }
      return screens;
    }, PHONE);
    const withBoth = laidOut.filter((s) => s.authority > 0 && s.learn > 0);
    expect(withBoth, "no screen draws a link to an authority's route page and a Learn link").not.toEqual([]);
    const phone = PHONE.viewport.width;
    expect(withBoth.filter((s) => s.innerWidth !== phone || s.scrollWidth > phone || s.furthestRight > phone)).toEqual([]);
  }, limitForScreens(listUnknowingWalks().length));
});
