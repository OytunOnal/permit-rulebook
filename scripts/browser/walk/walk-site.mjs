// @level infrastructure
import { serve } from "../static-server/static-server.mjs";
import { composeAbsoluteUrl, readSiteBase } from "../../read-site-base.mjs";
import { openBrowser } from "./open-browser/open-browser.mjs";

export { DESK, PHONE } from "./screens/screens.mjs";
export { TRAFFIC_COUNTER_COPY, TRAFFIC_COUNTER_REPORTS, TRAFFIC_COUNTER_SCRIPT } from "./traffic-counter/traffic-counter.mjs";
export { ERRORS_KEPT } from "./walk-log/walk-log.mjs";

/**
 * @typedef {import("../tab/open-tab.mjs").BrowserPage} BrowserPage
 * @typedef {import("./screens/screens.mjs").Screen} Screen
 * @typedef {import("./walk-log/walk-log.mjs").WalkError} WalkError
 * @typedef {import("../tab/open-tab.mjs").LayoutShifts} LayoutShifts
 */

/**
 * A site a walk opens: a folder served for the walk (the built site's `dist/`,
 * or fixture pages), with the static server's options; or a live site's root
 * address, under which the walk makes every address (`/germany/` given as the
 * root would make `/germany/france/` of `/france/`).
 *
 * @typedef {{ folder: string, delayJsMs?: number, htmlInPieces?: { before: string, heldMs: number } | null }
 *   | { address: string }} Site
 */

/**
 * @typedef {object} Walk
 * @property {Site} site
 * @property {Screen} screen `DESK` or `PHONE`.
 * @property {boolean} [network] Keep the list of the page's requests.
 * @property {import("./traffic-counter/traffic-counter.mjs").TrafficCounter} [trafficCounter] What
 *   answers the traffic counter's script inside the browser: an empty script (`"stub"`, the
 *   default), or the committed copy of Cloudflare's script (`"cloudflare's copy"`), for a walk
 *   that checks what the counter sends. Either way its reports get an empty reply there, and no
 *   walk loads the counter from Cloudflare.
 * @property {boolean} [scrollbars] Show the platform's scrollbars.
 * @property {boolean} [errorsExpected] Return the pages' errors rather than fail on them.
 * @property {string | null} [shiftRegion] A selector whose shifts are marked; a live walk names none.
 */

/**
 * What a walker is handed: the page, and what makes the site's addresses from its paths.
 *
 * @typedef {object} PageOnSite
 * @property {BrowserPage} page
 * @property {(path: string) => string} url
 */

/**
 * @template T
 * @typedef {object} Walked
 * @property {T} returned What the walker returned.
 * @property {LayoutShifts} shifts The shifts of the page on screen when the walk ended, with its address.
 * @property {WalkError[]} errors The walk's errors, across its navigations and tabs, each with its address: the first 100.
 * @property {number} errorsLeftOut How many more errors there were, not kept.
 */

/** The options a walk leaves out, at their defaults; `trafficCounter`'s is the traffic counter's own. */
const WALK_DEFAULTS = { network: false, scrollbars: false, errorsExpected: false, shiftRegion: null };

/** The width a page laid out at, or null on a tab that has opened no page yet. */
const LAID_OUT_WIDTH = 'location.href === "about:blank" ? null : innerWidth';

/** The site `site` names, open for the walk: its origin, what makes its addresses, and what closes it. */
async function openSite(site) {
  if ("address" in site) {
    const { origin } = new URL(site.address);
    return { origin, url: (path) => composeAbsoluteUrl(origin, readSiteBase(site.address), path), close: () => {} };
  }
  const { folder, ...serving } = site;
  const server = await serve(folder, serving);
  return { origin: server.origin, url: server.url, close: server.close };
}

/** The width check's failure: a page laid out at another width than its screen's, both named. */
export class WidthFailure extends Error {}

/**
 * The width check of a walk on `screen`, read on the page a tab shows: the
 * failure naming both widths when that page laid out at another width, or
 * null; null too on a tab that has opened no page.
 */
function makeWidthCheck(screen) {
  const findWidthFailure = (width) => (width === null || width === screen.viewport.width ? null
    : new WidthFailure(`the page laid out at innerWidth ${width}, not the screen's ${screen.viewport.width}`));
  return async (page) => findWidthFailure(await page.evaluate(LAID_OUT_WIDTH));
}

/**
 * `page`, every page it draws checked by `checkWidth`: `goto` and
 * `waitUntilNewDocumentDrawn` fail with its failure once the page has drawn,
 * and a tab it opens is checked the same way.
 */
function checkWidthOnDraw(page, checkWidth) {
  const checkWidthOnceDrawn = async (drawn) => {
    await drawn;
    const failure = await checkWidth(page);
    if (failure) throw failure;
  };
  return {
    ...page,
    goto: (url) => checkWidthOnceDrawn(page.goto(url)),
    waitUntilNewDocumentDrawn: () => checkWidthOnceDrawn(page.waitUntilNewDocumentDrawn()),
    openTab: async () => checkWidthOnDraw(await page.openTab(), checkWidth),
  };
}

/** The errors `walkLog` holds as the lines of a failure: each one kept under its address, then how many more there were. */
function describeErrors(walkLog) {
  const errors = walkLog.readErrors();
  const leftOut = walkLog.countErrorsLeftOut();
  const lines = errors.map((e) => `  ${e.address}: ${e.message}`);
  if (leftOut > 0) lines.push(`  and ${leftOut} more, not kept`);
  return `the walk's pages threw or logged ${errors.length + leftOut} error(s):\n${lines.join("\n")}`;
}

/** Fails with the errors `walkLog` holds, each under its address, unless there is none. */
function failOnErrors(walkLog) {
  if (walkLog.readErrors().length > 0) throw new Error(describeErrors(walkLog));
}

/**
 * Adds the walk's errors, each under its address, to `failure`'s message: the
 * walker's own failure, or its width check's, would otherwise hide the error
 * that broke the page. The failure keeps its class, so an assertion's diff
 * still shows.
 */
function addTheWalksErrors(failure, walkLog) {
  if (walkLog.readErrors().length > 0 && failure instanceof Error) failure.message += `\n${describeErrors(walkLog)}`;
  return failure;
}

/** What `walker` returns on `site`; its failure carries the errors `walkLog` holds. */
async function runWalker(walker, site, walkLog) {
  try {
    return await walker(site);
  } catch (failure) {
    throw addTheWalksErrors(failure, walkLog);
  }
}

/** What the walk measured once `walker` has returned `returned`, read from the browser's `walkLog`, after its width and errors are checked. */
async function measureAtTheEnd(walkLog, returned, { checkWidth, errorsExpected }) {
  const onScreen = walkLog.findTabOnScreen();
  const widthFailure = await checkWidth(onScreen);
  if (widthFailure) throw addTheWalksErrors(widthFailure, walkLog);
  if (!errorsExpected) failOnErrors(walkLog);
  return { returned, shifts: await onScreen.readLayoutShifts(), errors: walkLog.readErrors(), errorsLeftOut: walkLog.countErrorsLeftOut() };
}

/** The walk in a browser opened for it, on the site `opened`: its origin, and what makes its addresses. */
async function walkInBrowser(walk, opened, walker) {
  const options = { ...WALK_DEFAULTS, ...walk };
  const browser = await openBrowser(options, opened.origin);
  try {
    const checkWidth = makeWidthCheck(options.screen);
    const returned = await runWalker(walker, { page: checkWidthOnDraw(browser.page, checkWidth), url: opened.url }, browser.walkLog);
    return await measureAtTheEnd(browser.walkLog, returned, { checkWidth, errorsExpected: options.errorsExpected });
  } finally {
    browser.close();
  }
}

/**
 * The browser walk: opens `walk.site` at `walk.screen` in a fresh profile,
 * hands `walker` the page and the site's addresses, and returns what it
 * measured. The traffic counter's requests are answered inside the browser,
 * as `walk.trafficCounter` asks; a request to any other origin than the
 * site's own, from the page or from a tab or worker it opens, is refused
 * there, and is one of the walk's errors, under its address. It fails, naming both widths, when a page it draws is not
 * the screen's width, and, listing them, on the pages' errors unless
 * `walk.errorsExpected`. A failure of the walker's own, or of the width,
 * lists the pages' errors under its message.
 *
 * @template T
 * @param {Walk} walk
 * @param {(site: PageOnSite) => Promise<T>} walker
 * @returns {Promise<Walked<T>>}
 */
export async function walkSite(walk, walker) {
  const opened = await openSite(walk.site);
  try {
    return await walkInBrowser(walk, opened, walker);
  } finally {
    opened.close();
  }
}
