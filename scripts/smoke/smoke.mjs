// @level main
/**
 * The smoke check, the one way in: `smoke` walks the built site and the dev
 * server in a real browser and returns what each page load showed
 * (`lib/run-smoke.mjs`), `parseSmokeOptions` reads a run's arguments, and
 * `makeSmokeReport` and `makeSmokeRefusalReport` word its page loads or its
 * `SmokeRefusal` (`lib/cli-smoke.mjs`), whose reasons and page-load kinds are
 * named once (`lib/smoke-reasons.mjs`). `findWhyNotOurDevServer` is the dev
 * server's guard against walking a process it did not start
 * (`lib/dev-server.mjs`). `scripts/main-smoke.mjs` runs them as `npm run smoke`.
 *
 * The entry wires the walk to the frame's words in the copy module, which the
 * walk, an adapter on the same ring as the copy, may not import itself.
 *
 * @typedef {import("./lib/run-smoke.mjs").PageLoad} PageLoad
 */
import { CHECK_YOURS, RULES_READ, THE_DATA } from "../../src/lib/copy/frame.ts";
import { smokeAgainst } from "./lib/run-smoke.mjs";

/** The frame's words the checks look for on the screen, as the copy module spells them. */
const FRAME_WORDS = Object.freeze({ rulesRead: RULES_READ, checkYours: CHECK_YOURS, theData: THE_DATA });

/** Walks the surfaces `options` names (`buildDirectory`, `surfaces`) and returns what each page load showed. */
export const smoke = (options) => smokeAgainst(FRAME_WORDS, options);

export { CHECKS, DEFAULT_SURFACES } from "./lib/run-smoke.mjs";
export { parseSmokeOptions, makeSmokeRefusalReport, makeSmokeReport } from "./lib/cli-smoke.mjs";
export { PAGE_LOAD_KINDS, SMOKE_REASONS, SmokeRefusal } from "./lib/smoke-reasons.mjs";
export { findWhyNotOurDevServer } from "./lib/dev-server.mjs";
