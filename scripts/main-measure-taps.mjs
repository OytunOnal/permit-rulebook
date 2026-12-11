// @level main
/**
 * `npm run measure:taps`: measures with the tap check, `tap-check/tap-check.mjs`,
 * prints each screen's lines from its problems as it is measured and then the
 * report it makes of the whole, and exits with its code.
 */
import { measureTaps, findProblems, makeScreenLines, makeTapReport } from "./tap-check/tap-check.mjs";
import { printReport } from "./print-report.mjs";

const measured = await measureTaps({ onScreen: (screen) => printReport({ out: makeScreenLines(screen, findProblems(screen)) }) });
const report = makeTapReport(measured);
printReport(report);
process.exit(report.exitCode);
