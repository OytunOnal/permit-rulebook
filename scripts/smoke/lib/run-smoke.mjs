// @level infrastructure
/**
 * Does the site actually run?
 *
 * On 2026-09-07 the interview rendered nothing at all — the client script threw
 * on import, `/` showed an empty "You declared" box and no question — and every
 * one of 111 tests passed, because they run in Node, while `measure:taps`
 * reported "0 controls under the floor" because it counts elements and a dead
 * page has none. This is the check that class of failure cannot survive: load
 * the built pages in a real browser and assert both that nothing threw and that
 * the things a reader comes for are on the screen.
 *
 * Both surfaces are walked, and the difference between them is the whole
 * point: `astro dev` serves the module graph unbundled, the production build
 * does not. The failure above appeared ONLY in dev — Rollup dropped the
 * offending module from `dist/` as unused, so the built site looked healthy
 * while the site a developer opens was dead. A smoke test that only loaded
 * `dist/` would have missed it exactly as the rest of the suite did.
 *
 *   npm run build && npm run smoke
 *
 * `smokeAgainst` walks the surfaces it is given and returns what each page
 * load showed, its failures as reasons `smoke-reasons.mjs` declares, and
 * prints nothing; with no build to walk it throws a `SmokeRefusal`. The
 * report's words, lines and exit code are `cli-smoke.mjs`'s; the module's
 * entry, `../smoke.mjs`, offers both, and `scripts/main-smoke.mjs` runs them.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PHONE, walkSite } from "../../browser/browser.mjs";
import { startDev } from "./dev-server.mjs";
import { InterviewPage } from "../../interview-page/interview-page.mjs";
import { readInPage } from "../../read-in-page.mjs";
import { siteBase } from "../../site-base.mjs";
import { PAGE_LOAD_KINDS, SMOKE_REASONS, SmokeRefusal } from "./smoke-reasons.mjs";

const dist = join(fileURLToPath(new URL("../../..", import.meta.url)), "dist");

// A stamp's date as the pages write it, the whole string: year, month and day, ISO 8601.
const ISO_DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
// The fewest rule cards the checked route page draws: it has 5 today, so a page that drew only a part of them fails.
const MIN_RULE_CARDS = 3;
// The fewest route cards Germany's page draws: it has 9 today, so one route retired passes and a page drawn short fails.
const MIN_ROUTE_CARDS = 8;
// The fewest facts the data page lists: it has 7 today, so a fact or two reworded away passes and an empty list fails.
const MIN_FACTS = 5;

// The four functions below run in the page, not here: `readInPage` carries
// their source text into it, so each reads nothing from this module.

/** The interview's first screen, its question card aside: whether the declaration panel is drawn, and the
 * masthead's stamp in plain words, "" while it is hidden. */
function readFirstScreenInPage() {
  const box = document.querySelector(".stamps");
  const isStampShown = box !== null && !box.hasAttribute("hidden");
  return {
    ledger: document.getElementById("decl-list") !== null,
    stamp: isStampShown
      ? box.querySelector(".stamp").innerHTML.replace(/<[^>]*>/g, " ").split(/[^!-~]+/).filter(Boolean).join(" ")
      : "",
  };
}

/** A route page: its stamp's date, how many rule cards it draws, and where its call to action leads. */
function readRoutePageInPage() {
  return {
    stamp: document.querySelector(".stamp time")?.getAttribute("datetime") ?? "",
    rules: document.querySelectorAll("article.rule").length,
    cta: document.querySelector(".cta a.btn")?.getAttribute("href") ?? "",
  };
}

/** A country page: the header's words and the one it marks, how many route cards it draws, the first route's
 * name, and its stamp's date. */
function readCountryPageInPage() {
  return {
    nav: [...document.querySelectorAll(".site-head .nav a")].map((a) => a.textContent.trim()),
    here: document.querySelector('.site-head .nav a[aria-current="page"]')?.textContent?.trim() ?? "",
    cards: document.querySelectorAll(".routes a.card").length,
    first: document.querySelector(".routes .name")?.textContent?.trim() ?? "",
    stamp: document.querySelector(".stamp time")?.getAttribute("datetime") ?? "",
  };
}

/** The data page: its heading, how many facts it lists, where its downloads lead, and the header's marked words. */
function readDataPageInPage() {
  return {
    heading: document.querySelector("h1")?.textContent?.trim() ?? "",
    facts: document.querySelectorAll(".facts div").length,
    downloads: [...document.querySelectorAll("nav[aria-label='Downloads'] a")].map((a) => a.getAttribute("href")),
    marked: [...document.querySelectorAll('.site-head .nav a[aria-current]')].map((a) => a.textContent.trim()),
  };
}

/**
 * What each page must be true of. Every assertion is something a reader sees;
 * the frame's words it looks for are `frameWords`, as the copy module spells
 * them, handed in by the module's entry.
 *
 * @typedef {{ rulesRead: string, checkYours: string, theData: string }} FrameWords
 */
export const CHECKS = [
  {
    path: "/",
    /** The question on the screen and how many answers a reader can reach (a button, a row, or the search box),
     * as the interview reads them, and what the first screen shows beside them. */
    async read(site) {
      const { question, answers, search } = await new InterviewPage(site).readScreen();
      const options = answers.length + (search === null ? 0 : 1);
      return { question, options, ...await readInPage(site.page, readFirstScreenInPage) };
    },
    expect(v, { rulesRead }) {
      const failures = [];
      if (!v.question) failures.push({ reason: SMOKE_REASONS.noQuestion });
      if (v.options < 1) failures.push({ reason: SMOKE_REASONS.noAnswers });
      if (!v.ledger) failures.push({ reason: SMOKE_REASONS.noDeclarationPanel });
      // The pair is on the first screen too, and on the questions it states the
      // date the rules were last read (human, 2026-09-08). It was hidden until a
      // record existed, which left this masthead lopsided.
      if (!v.stamp.startsWith(`${rulesRead} `) || !ISO_DATE.test(v.stamp.slice(rulesRead.length + 1)))
        failures.push({ reason: SMOKE_REASONS.stampNotRulesReadDate, stamp: v.stamp });
      return failures;
    },
  },
  {
    path: "/germany/eu-blue-card-general/",
    read: ({ page }) => readInPage(page, readRoutePageInPage),
    expect(v) {
      const failures = [];
      if (!ISO_DATE.test(v.stamp)) failures.push({ reason: SMOKE_REASONS.stampNotADate, stamp: v.stamp });
      if (v.rules < MIN_RULE_CARDS) failures.push({ reason: SMOKE_REASONS.tooFewRuleCards, rules: v.rules });
      // Under a base the interview is at `${base}/`, not `/` — the link is
      // right and an assertion written at the root is what is wrong.
      const interview = `${siteBase()}/?route=`;
      if (!v.cta.startsWith(interview))
        failures.push({ reason: SMOKE_REASONS.callToActionOutsideInterview, cta: v.cta, interview });
      return failures;
    },
  },
  {
    path: "/germany/",
    read: ({ page }) => readInPage(page, readCountryPageInPage),
    expect(v, { checkYours, theData }) {
      const failures = [];
      // The header is the site's own orientation: four countries, the checker
      // and the data page, on every page (site map, 2026-09-08).
      for (const label of ["Germany", "France", "Spain", "Netherlands", checkYours, theData])
        if (!v.nav.includes(label)) failures.push({ reason: SMOKE_REASONS.headerLacks, label });
      if (v.here !== "Germany") failures.push({ reason: SMOKE_REASONS.headerMarksAnotherCountry, here: v.here });
      if (v.cards < MIN_ROUTE_CARDS) failures.push({ reason: SMOKE_REASONS.tooFewRouteCards, cards: v.cards });
      if (!v.first) failures.push({ reason: SMOKE_REASONS.firstRouteUnnamed });
      if (!ISO_DATE.test(v.stamp)) failures.push({ reason: SMOKE_REASONS.stampNotADate, stamp: v.stamp });
      return failures;
    },
  },
  {
    path: "/data/",
    read: ({ page }) => readInPage(page, readDataPageInPage),
    expect(v, { theData }) {
      const failures = [];
      if (!v.heading.startsWith(theData)) failures.push({ reason: SMOKE_REASONS.headingNotTheData, heading: v.heading });
      if (v.facts < MIN_FACTS) failures.push({ reason: SMOKE_REASONS.tooFewFacts, facts: v.facts });
      if (!v.downloads.some((h) => h.endsWith("/dataset.json")))
        failures.push({ reason: SMOKE_REASONS.datasetNotOffered });
      // The header marks this page's own word, and nothing else (#303).
      if (v.marked.join() !== theData) failures.push({ reason: SMOKE_REASONS.headerMarksAnotherPage, marked: v.marked });
      return failures;
    },
  },
];

/**
 * One way a page load failed: a reason `SMOKE_REASONS` declares, with the
 * values its words need beside it.
 *
 * @typedef {{ reason: string } & Record<string, any>} Failure
 */

/**
 * What one page load showed.
 *
 * @typedef {object} PageLoad
 * @property {string} surface "dev" or "dist".
 * @property {string} path The check's path; for errors at an address no check opened, that address; for errors past the walk's cap, which keep no address, `*`.
 * @property {string} kind What the page load is, one of `PAGE_LOAD_KINDS`.
 * @property {Record<string, any>} value What the check's probe read; its fields are the probe's own, so they differ per check.
 * @property {string[]} thrown What the page threw or logged: the walk's errors at its address.
 * @property {Failure[]} failures Every reason the page load failed; none when it passed.
 */

/** Makes the failure of `message`, an error the page threw or logged. */
const makeThrownFailure = (message) => ({ reason: SMOKE_REASONS.pageThrew, message });

/**
 * What `check` read on the page the walk's `site` shows and how it failed
 * against `frameWords`, or why the page could not be read.
 */
async function probeRead(site, check, frameWords) {
  let value;
  try {
    value = await check.read(site);
  } catch (e) {
    return { value: {}, failures: [{ reason: SMOKE_REASONS.pageUnreadable, message: e.message }] };
  }
  return { value, failures: check.expect(value, frameWords) };
}

/**
 * Each check's address, what it read there and how it failed against
 * `frameWords`, opened on the walk's page in the order of `CHECKS`.
 */
async function probeEveryCheck(site, frameWords) {
  const { page, url } = site;
  const reads = [];
  for (const check of CHECKS) {
    const address = new URL(url(check.path)).href;
    await page.goto(address);
    await page.waitUntilAtRest();
    reads.push({ check, address, ...await probeRead(site, check, frameWords) });
  }
  return reads;
}

/** The messages of `errors`, each address with the messages that came at it. */
function messagesByAddress(errors) {
  const byAddress = new Map();
  for (const { address, message } of errors) byAddress.set(address, [...(byAddress.get(address) ?? []), message]);
  return byAddress;
}

/** Makes the page load of a check on `surface`, from what its probe read and found failing and from `thrown`, its page's errors. */
function makeCheckLoad({ check, value, failures }, surface, thrown) {
  return {
    surface, path: check.path, kind: PAGE_LOAD_KINDS.check, value, thrown,
    failures: [...failures, ...thrown.map(makeThrownFailure)],
  };
}

/** Makes a page load of its own for `thrown`, the errors at `address`, which none of the checks opened. */
function makeUnplacedLoad(address, surface, thrown) {
  return { surface, path: address, kind: PAGE_LOAD_KINDS.unplaced, value: {}, thrown, failures: thrown.map(makeThrownFailure) };
}

/**
 * Makes a page load of its own for the `leftOut` errors that came after the walk had
 * kept its cap: the walk counts them but keeps neither their messages nor their
 * addresses, so a page whose errors all fell past the cap would otherwise read
 * as having thrown none.
 */
function makePastTheCapLoad(leftOut, surface) {
  return {
    surface, path: "*", kind: PAGE_LOAD_KINDS.pastTheCap, value: {}, thrown: [],
    failures: [{ reason: SMOKE_REASONS.errorsPastTheCap, count: leftOut }],
  };
}

/**
 * Every check on `site`, named `surface` in its results and judged against
 * `frameWords`. Each page's errors
 * are the walk's at its address; errors at an address no check opened (a
 * redirect, the blank tab before the first page) are a page load of their
 * own, so none is dropped and no check is blamed for one; so are the errors
 * past the walk's cap, which no page can be named for.
 *
 * @returns {Promise<PageLoad[]>}
 */
async function walk(site, surface, frameWords) {
  const { returned: reads, errors, errorsLeftOut } =
    await walkSite({ site, screen: PHONE, errorsExpected: true }, (walked) => probeEveryCheck(walked, frameWords));
  const thrownAt = messagesByAddress(errors);
  const opened = new Set(reads.map((read) => read.address));
  const unplaced = [...thrownAt].filter(([address]) => !opened.has(address));
  return [
    ...reads.map((read) => makeCheckLoad(read, surface, thrownAt.get(read.address) ?? [])),
    ...unplaced.map(([address, thrown]) => makeUnplacedLoad(address, surface, thrown)),
    ...(errorsLeftOut > 0 ? [makePastTheCapLoad(errorsLeftOut, surface)] : []),
  ];
}

/**
 * Walk every check on both surfaces. `dev` is where an unbundled module graph
 * is exercised; `dist` is what a visitor gets. Neither substitutes for the
 * other, and the bug this exists for showed only on the first.
 */
/** In CI the deployable artifact is dist/, so that is what is walked; the dev
 * surface is a local developer check (human ruling, 2026-09-08). */
export const DEFAULT_SURFACES = process.env.CI ? ["dist"] : ["dev", "dist"];

/**
 * Smoke's walk, judged against `frameWords`, the frame's words as the copy
 * module spells them; the module's entry hands them in as `smoke`.
 *
 * @param {FrameWords} frameWords
 */
export async function smokeAgainst(frameWords, { buildDirectory = dist, surfaces = DEFAULT_SURFACES } = {}) {
  const results = [];
  if (surfaces.includes("dev")) {
    const dev = await startDev();
    try { results.push(...await walk({ address: dev.url("/") }, "dev", frameWords)); } finally { dev.close(); }
  }
  if (surfaces.includes("dist")) {
    if (!existsSync(buildDirectory)) throw new SmokeRefusal(SMOKE_REASONS.noBuild, { buildDirectory });
    results.push(...await walk({ folder: buildDirectory }, "dist", frameWords));
  }
  return results;
}
