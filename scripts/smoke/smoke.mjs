// @level main
/**
 * The smoke check, the one way in: `smoke` walks the built site and the dev
 * server in a real browser and returns what each page load showed
 * (`lib/run-smoke.mjs`), `smokeOptionsOf` reads a run's arguments, and
 * `smokeReportOf` and `smokeRefusalReportOf` word its page loads or its
 * `SmokeRefusal` (`lib/cli-smoke.mjs`), whose reasons and page-load kinds are
 * named once (`lib/smoke-reasons.mjs`). `notOurDevServer` is the dev
 * server's guard against walking a process it did not start
 * (`lib/dev-server.mjs`). `scripts/main-smoke.mjs` runs them as `npm run smoke`.
 *
 * @typedef {import("./lib/run-smoke.mjs").PageLoad} PageLoad
 */
export { CHECKS, DEFAULT_SURFACES, smoke } from "./lib/run-smoke.mjs";
export { smokeOptionsOf, smokeRefusalReportOf, smokeReportOf } from "./lib/cli-smoke.mjs";
export { PAGE_LOAD_KINDS, SMOKE_REASONS, SmokeRefusal } from "./lib/smoke-reasons.mjs";
export { notOurDevServer } from "./lib/dev-server.mjs";
