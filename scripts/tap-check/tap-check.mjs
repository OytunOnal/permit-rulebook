// @level main
/**
 * The tap check, the one way in: `measureTaps` measures every screen a reader
 * can reach on a phone (`lib/measure-taps.mjs`), `findProblems` finds a measured
 * screen's problems (`lib/problems.mjs`), and `makeScreenLines` and
 * `makeTapReport` word each screen and the whole (`lib/tap-report.mjs`).
 * `scripts/main-measure-taps.mjs` runs them as `npm run measure:taps`.
 */
export { measureTaps } from "./lib/measure-taps.mjs";
export { findProblems } from "./lib/problems.mjs";
export { makeScreenLines, makeTapReport } from "./lib/tap-report.mjs";
