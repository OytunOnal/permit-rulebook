// @level presentation
/**
 * The tap measure's report: each screen's lines as it is measured, from the
 * problems `findProblems` in `problems.mjs` finds on it, then the total and the
 * exit code, from what `measureTaps` in `measure-taps.mjs` returns. It reads,
 * runs and prints nothing; `main-measure-taps.mjs` prints what it returns.
 */
import { findProblems } from "./problems.mjs";
import { REQUIRED_CONTROLS } from "./required-controls.mjs";

/** The ok line's note on how the Strip wrapped, said only where the screen draws one. */
const makeStripNote = (screen) =>
  screen.stripLineCounts.length === 0 ? "" : `, Strip on ${screen.stripLineCounts.join("+")} line(s), none starting with a dot`;

/** The ok line's note on each control a seed can require, said only for the ones the screen draws. */
const makeRequiredControlsNote = (screen) => REQUIRED_CONTROLS
  .filter(({ name }) => screen.requiredControlCounts[name] > 0)
  .map(({ name, note }) => `, ${screen.requiredControlCounts[name]} ${note} among them`)
  .join("");

/** One problem's line under a screen's `FAIL`, by its kind. */
function makeProblemLine(problem) {
  switch (problem.kind) {
    case "under-floor": return `     under the floor: ${problem.heightPx}px · ${problem.words}`;
    case "overflow": return `     horizontal overflow: ${problem.pxPastViewport}px`;
    case "strip-line-opens-on-dot": return `     Strip line starts with a dot: ${problem.separator} ${problem.words}`;
    case "short-of-result": return `     not a result: stops at ${problem.questionAskedIfAny ?? "a screen with no question card"}`;
    case "comparison-without-strip": return "     no Strip on a result that compares routes";
    case "missing-control": return `     no ${problem.controlName} on a result seeded to draw one`;
    default: throw new Error(`add a line for the problem kind "${problem.kind}" to makeScreenLines in scripts/tap-check/lib/tap-report.mjs: it has none`);
  }
}

/** A screen's lines, from `problems`, its problems: one `ok` when there are none, else a `FAIL` and a line for each. */
export function makeScreenLines(screen, problems) {
  if (problems.length === 0)
    return [`ok   ${screen.name} — ${screen.innerWidth}px, ${screen.controls} controls${makeRequiredControlsNote(screen)}, none under ${screen.floorPx}px, no overflow${makeStripNote(screen)}`];
  const tapMin = screen.kind === "built" ? ` · --tap-min ${screen.tapMin}` : "";
  return [
    `FAIL ${screen.name}`,
    `     viewport ${screen.innerWidth}px · scrollWidth ${screen.scrollWidth}px · ${screen.controls} controls${tapMin}`,
    ...problems.map(makeProblemLine),
  ];
}

/**
 * What the command prints once every screen's lines are out, `out` to stdout
 * and `err` to stderr, and the code it exits with: 0 when no screen has a
 * problem, 1 when one has, 2 when there was no `dist/` to measure.
 */
export function makeTapReport(measured) {
  if (!measured.isBuilt) return { out: [], err: ["run npm run build first: no dist/ to measure"], exitCode: 2 };
  const { screens, viewportWidth } = measured;
  const failures = screens.filter((screen) => findProblems(screen).length > 0).length;
  const overflows = screens.filter((screen) => screen.isOverflowing).length;
  return {
    out: [`\n${screens.length} screens at ${viewportWidth} px — ${failures} with a problem (${overflows} overflowing)`],
    err: [],
    exitCode: failures === 0 ? 0 : 1,
  };
}
