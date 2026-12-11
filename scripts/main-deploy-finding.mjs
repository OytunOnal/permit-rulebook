// @level main
/**
 * The deploy report's first step (#117, decision 13): prints the run's finding
 * as one JSON `RunFinding` on stdout, which the step writes to a file for the
 * data package's kept-issue CLI (`--finding-file`). `deploy-finding.mjs`
 * decides the finding; `cli-deploy-finding.mjs` words it.
 *
 *   JOB_RESULTS='{"build":"success",...}' RUN_URL=<url> node scripts/main-deploy-finding.mjs
 *
 * Both arrive as environment values, never as argv or in a script's body. A
 * missing value is read as empty, and `makeDeployFinding` turns either one
 * empty into unread, worded red: empty results are not JSON, and a green
 * needs a run to link.
 */
import { makeRunFinding } from "./cli-deploy-finding.mjs";
import { makeDeployFinding } from "./deploy-finding.mjs";

const finding = makeDeployFinding(process.env.JOB_RESULTS ?? "", process.env.RUN_URL ?? "");
process.stdout.write(`${JSON.stringify(makeRunFinding(finding))}\n`);
