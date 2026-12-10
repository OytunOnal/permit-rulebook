// @level presentation
/**
 * The blocks of a card that state what the dataset itself says: what else is
 * required, what the source qualifies, which threshold the person was measured
 * against, and the quotes behind all of it.
 *
 * They live here for the reason the reason lines do (`blocks/reason-lines.ts`):
 * what the page renders has to be readable by a test. A card whose verdict and
 * rail disagree, or a rule that fails people the authority does not fail, is
 * caught only by reading the markup.
 */

export type { VerdictScreen } from "./blocks/card-screen.js";
export type { ResultWithRouteStanding } from "./blocks/card-parts.js";
export { fullCardHtml, type CardLook } from "./blocks/full-card.js";
export { closedRowHtml, notYetRowHtml } from "./blocks/rows.js";
export { composeStepTitle, stepCardHtml, type StepWithPlace } from "./blocks/step-card.js";
export { noticeHtml } from "./blocks/notice-card.js";
