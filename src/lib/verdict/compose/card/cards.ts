// @level presentation
/**
 * The blocks of a card that state what the dataset itself says: what else is
 * required, what the source qualifies, which threshold the person was measured
 * against, and the quotes behind all of it.
 *
 * They live here for the reason the reason lines do (`blocks/reason-lines.ts`):
 * what the page renders has to be readable by a test. The orientation year modelled "you have no job offer
 * yet" as a rule and failed people the Dutch immigration service does not fail
 * (2026-09-07); the rail labelled a route met through the €3,122 path with
 * €4,357 and drew the reader's own band below that line, so one card carried a
 * verdict and a picture of the same person failing (2026-09-07). Neither is
 * caught by reading the markup in the page — only by reading the markup.
 */

export type { VerdictScreen } from "./blocks/card-screen.js";
export type { ResultWithRouteStanding } from "./blocks/card-parts.js";
export { fullCardHtml, type CardLook } from "./blocks/full-card.js";
export { closedRowHtml, notYetRowHtml } from "./blocks/rows.js";
export { composeStepTitle, stepCardHtml, type StepWithPlace } from "./blocks/step-card.js";
export { noticeHtml } from "./blocks/notice-card.js";
