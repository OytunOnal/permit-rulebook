// @level main
/**
 * `npm run measure:taps`: measures with `tap-check/lib/measure-taps.mjs`, prints each
 * screen's lines as it is measured and then the report `tap-check/lib/tap-report.mjs`
 * makes of the whole, and exits with its code.
 */
import { screenLinesOf, tapReportOf } from "./tap-check/lib/tap-report.mjs";
import { measureTaps } from "./tap-check/lib/measure-taps.mjs";
import { printReport } from "./print-report.mjs";

const measured = await measureTaps({ onScreen: (screen) => printReport({ out: screenLinesOf(screen) }) });
const report = tapReportOf(measured);
printReport(report);
process.exit(report.exitCode);
