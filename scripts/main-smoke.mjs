// @level main
/**
 * `npm run smoke`: through the smoke check, `smoke/smoke.mjs`, reads the
 * surfaces from the arguments, walks them, prints the report it makes of the
 * page loads, or of its `SmokeRefusal` to walk, and exits with its code.
 * Any other error is thrown on, its stack kept.
 */
import { printReport } from "./print-report.mjs";
import { smoke, parseSmokeOptions, makeSmokeRefusalReport, makeSmokeReport, SmokeRefusal } from "./smoke/smoke.mjs";

/** The report of the walk `args` ask for, or of its `SmokeRefusal`. */
async function makeRunReport(args) {
  try {
    return makeSmokeReport(await smoke(parseSmokeOptions(args)));
  } catch (error) {
    if (!(error instanceof SmokeRefusal)) throw error;
    return makeSmokeRefusalReport(error);
  }
}

const report = await makeRunReport(process.argv.slice(2));
printReport(report);
process.exit(report.exitCode);
