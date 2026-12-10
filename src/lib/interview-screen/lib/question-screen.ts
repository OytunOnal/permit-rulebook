// @level presentation
import type { Dataset, Profile, Question } from "permit-rulebook-data";
import type { Glossary } from "../../gloss.js";

/** Everything the question screen is a function of. */
export interface QuestionScreen {
  dataset: Dataset;
  /** The question on the table. */
  question: Question;
  /** Every answer on the record. */
  answers: Profile;
  /** Answered fields, in the order they were asked. */
  asked: string[];
  /** The answered field being reconsidered, from the ledger or from Back. */
  editing: string | null;
  /** How many questions this interview can still ask, this one included. */
  total: number;
  /** What the arrival said, already markup; nothing when nobody arrived. */
  arrival?: string;
  /** What the country picker just committed, said in words on the next screen. */
  justRecorded?: { field: string; label: string } | null;
  /** How many answers a returning reader's first paint brought back, when the
   * screen is the one they resume on; absent on every other screen (s20). The
   * line it draws is the sentence alone — the interview moves the ledger's "Start over"
   * in after it, so the control is the ledger's and there is never a second. */
  resumed?: number;
  /** Where the card's exits go; absent where it has neither, as on the
   * build's first paint, where nothing is behind and nothing is being edited. */
  exits?: QuestionExits;
  /** The screen's memory of what it has already explained; the card's words
   * and the asked-for line's route names spend from it like every route name
   * on the page. Absent on the build's first paint, where the card starts
   * one of its own. */
  glossary?: Glossary;
}

/** Where the question card's two exits go (#56, ruling 6). */
export interface QuestionExits {
  /** The question "← Back" goes to; null where none is behind, and no Back is drawn. */
  backTo: string | null;
  /** Where "Keep this answer" lands: a question, or the verdict; null off an
   * edit screen, and no Keep is drawn. */
  keepTo: { kind: "question"; field: string } | { kind: "verdict" } | null;
}
