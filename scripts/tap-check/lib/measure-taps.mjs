// @level infrastructure
/**
 * The tap floor, measured rather than argued.
 *
 * `tests/route-page-frame.test.ts` holds the invariant the way a suite can: every
 * control carries one of the two declared tap classes, and both classes are
 * written in `--tap-min`. That is a check over markup and stylesheet, and it is
 * honest about being one. This is the other half — real layout, real fonts,
 * a real 390 px viewport, over every built page.
 *
 *   npm run build && npm run measure:taps
 *
 * `measureTaps` hands over each screen as it is measured and returns them all,
 * and judges and prints nothing: what fails a screen is `problems.mjs`'s,
 * the report's lines and exit code are `tap-report.mjs`'s, and
 * `main-measure-taps.mjs` runs them.
 *
 * The server and Chrome come from `browser.mjs`, and `close-on-exit.mjs` closes what
 * they open however the process leaves, so a throw halfway through leaves no
 * listener, Chrome or held port behind for the next run.
 *
 * It measures every page the build emits and every screen the page draws
 * from a record: the results screen exists only once drawn, and it carries the
 * most controls in the product.
 *
 * On each screen it also reads where the Strip wraps, and each Strip line
 * that starts with a separator dot. It counts each control a seed can
 * require (`required-controls.mjs`), and a result seeded to draw one fails
 * without it.
 *
 * A drawn screen is named after the result its record produces, so it must
 * end on the result screen: one that stops at a question, because the
 * interview asks something its record does not answer, would measure a
 * question card under a result's name. Each drawn screen says, through
 * `InterviewPage`, whether it is a result, and on a question screen which
 * question it asks. A result that
 * compares routes draws a Strip, so one found without it fails; only a result
 * a notice answers outright has none.
 *
 * What it cannot see: whether the page is alive at all. It counts elements,
 * so a dead interview measures as "0 controls under the floor".
 * `npm run smoke` is the check for that.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PHONE, walkSite } from "../../browser/browser.mjs";
// The interview's own door, not a copy of its record: a seed written by hand
// goes stale the day the format moves, and this script would then measure a
// screen the reader never sees.
import { InterviewPage } from "../../interview-page/interview-page.mjs";
import { readInPage } from "../../read-in-page.mjs";
import { REQUIRED_CONTROLS } from "./required-controls.mjs";
import {
  countRequiredControlsInPage, measureControlsInPage, measureStripLinesInPage, measureWidthsInPage, readResultBodyInPage, readTextInPage,
} from "./tap-probes.mjs";
import { SEEDS } from "./seeds.mjs";

const dist = join(fileURLToPath(new URL("../../..", import.meta.url)), "dist");

/** The token's own value, asserted against the stylesheet the page ships. */
const TAP_MIN = 44;

/** The selector of each control a seed can require, by its name, as `countRequiredControlsInPage` is handed them. */
const REQUIRED_SELECTORS = Object.fromEntries(REQUIRED_CONTROLS.map((c) => [c.name, c.selector]));

function listBuiltPages(dir) {
  const pages = [];
  (function walk(here) {
    for (const entry of readdirSync(here)) {
      const full = join(here, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".html")) pages.push(full);
    }
  })(dir);
  return pages.sort();
}

/**
 * The open page's measure, once it is at rest: the probes' fields, the
 * screen's name, the floor it was measured against, and `kind`, "built" for
 * a page the build emits or "drawn" for one the page draws from a record.
 */
async function measureAtRest(page, name, kind) {
  await page.waitUntilAtRest();
  const measured = {
    ...await readInPage(page, measureWidthsInPage),
    ...await readInPage(page, measureControlsInPage, TAP_MIN, String(readTextInPage)),
    ...await readInPage(page, measureStripLinesInPage, String(readTextInPage)),
    ...await readInPage(page, countRequiredControlsInPage, JSON.stringify(REQUIRED_SELECTORS)),
  };
  // 1 px over the viewport is fractional layout rounded up, not a page that scrolls sideways.
  return { name, kind, floorPx: TAP_MIN, ...measured, isOverflowing: measured.scrollWidth > measured.innerWidth + 1 };
}

/**
 * What a drawn screen shows of the interview `interview` drives on `page`:
 * `isResult`, whether it is the result screen; `isAnsweredByNotice`, whether
 * that result is one a notice answers outright; and `questionAskedIfAny`, the
 * question it shows instead, its progress line before it, else null.
 */
async function readDrawnScreen(page, interview) {
  const { screen, question, meta } = await interview.readScreen();
  const { drawsNotice, drawsFeedbackLine } = await readInPage(page, readResultBodyInPage);
  const isResult = screen === "results";
  return {
    isResult,
    isAnsweredByNotice: isResult && drawsNotice && !drawsFeedbackLine,
    // 120 characters name the question on one failure line; a long label's rest adds nothing.
    questionAskedIfAny: question === "" ? null : [meta, question].filter(Boolean).join(" ").slice(0, 120),
  };
}

/** Each page the build emitted, in its path's order: its name, its kind, and how the walk's page opens it at the site's address its `url` makes. */
const listBuiltScreens = ({ page, url }) => listBuiltPages(dist).map((file) => {
  const path = relative(dist, file).split("\\").join("/");
  // Through the walk's own url(): a site built for a subpath asks for
  // its assets there, and served at the root it measures as unstyled.
  return { name: path, kind: "built", open: () => page.goto(url(`/${path.replace(/index\.html$/, "")}`)) };
});

/** Each drawn screen: its name, its kind, the controls it is seeded to draw, how the interview on the walk's `site` opens it, its record seeded, and how what it shows of the interview is read. */
const drawnScreens = (site) => SEEDS.map(({ name, answers, requiredControls }) => {
  const interview = new InterviewPage(site);
  return {
    name,
    kind: "drawn",
    requiredControls,
    async open() {
      await interview.seed(answers);
      await interview.open();
    },
    readInterview: () => readDrawnScreen(site.page, interview),
  };
});

/** Each of `screens` opened on `page` and measured in turn, a drawn one's interview read too, handed to `onScreen` as it is measured; all of them returned. */
async function measureEach(page, screens, onScreen) {
  const measured = [];
  for (const { name, kind, requiredControls = [], open, readInterview = async () => ({}) } of screens) {
    await open();
    const screen = { ...await measureAtRest(page, name, kind), ...await readInterview(), requiredControls };
    onScreen(screen);
    measured.push(screen);
  }
  return measured;
}

/**
 * Serves `dist/` and measures every built page, then every drawn screen, in
 * Chrome on the phone screen. Each screen goes to `onScreen` the moment it is
 * measured, so a run that stops halfway has already handed over what it
 * measured; all of them come back at the end. Nothing here judges the pages'
 * errors, so the walk fails on them. With no `dist/`, `isBuilt` is false and
 * `screens` is empty; nothing is served.
 */
export async function measureTaps({ onScreen = () => {} } = {}) {
  if (!existsSync(dist)) return { isBuilt: false, viewportWidth: PHONE.viewport.width, screens: [] };
  const { returned: screens } = await walkSite({ site: { folder: dist }, screen: PHONE },
    (site) => measureEach(site.page, [...listBuiltScreens(site), ...drawnScreens(site)], onScreen));
  return { isBuilt: true, viewportWidth: PHONE.viewport.width, screens };
}
