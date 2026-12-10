// @level presentation
import type { Dataset, Profile } from "permit-rulebook-data";
import type { Glossary } from "../../../../gloss.js";

/**
 * The screen a card's blocks are drawn on, which every block takes whole: the
 * dataset, the reader's answers, and the screen's memory of what it has
 * already explained. A block drawn without a memory is a screen of its own.
 */
export interface CardScreen {
  dataset: Dataset;
  answers: Profile;
  glossary?: Glossary;
}

/**
 * What every card of one verdict is drawn on: the dataset, the answers, the
 * route the reader came from, and the screen's one memory of which
 * abbreviations it has explained — a card drawn first explains, the ones
 * after it do not.
 */
export type VerdictScreen = CardScreen & {
  glossary: Glossary;
  cameFrom: string | null;
};
