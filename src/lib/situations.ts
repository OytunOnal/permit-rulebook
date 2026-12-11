// @level application
import { findCountryByAnswer } from "./countries.js";
import type { Answers, DataTypes, FieldIds } from "./data-types.js";

/**
 * What the written-state mark reads from the data package, handed over by
 * the caller (`data-package.ts`), so this file imports nothing outside the
 * project: the first two questions' ids, a field's options, which situation
 * answers each destination's scored routes take, whether a route is scored,
 * and a country's phrase within a sentence.
 */
export interface SituationReads<T extends DataTypes> {
  fieldIds: FieldIds;
  listFieldOptions: (dataset: T["Dataset"], id: string) => T["FieldOption"][];
  indexSituationsAsked: (dataset: T["Dataset"]) => Map<string, Set<string>>;
  isScored: (route: T["Route"]) => boolean;
  findCountryPhrase: (code: string) => string;
}

/**
 * A situation no scored route in the chosen country takes.
 *
 * France's five scored routes gate on an offer or a transfer; none takes a
 * hosting agreement, and a reader who picks it must not be shown a rejection
 * for a route that is merely absent. Which answers to the situation question a destination's scored
 * routes accept comes from the engine (`situationsAsked`, the same gates every
 * verdict reads), and the quoted route that would have asked comes from the
 * one field a quoted route may carry for it (`situations`). No list typed.
 *
 * Keyed by the destination ANSWER, not the country: "all" is an answer, and
 * under it nothing is marked, because every situation has a scored route
 * somewhere. The fallback answer is never marked either — "None of these yet"
 * is every country's not-yet path, and the not-yet list with its unlocking
 * steps is that answer's written state already. The mark is for a
 * situation a reader HAS that no scored route in that country takes.
 *
 * The reader who answered "all" is asked which country their offer, transfer
 * or agreement is in, and that question's options are the four one-country
 * destination answers. So the same set answers for it, keyed the other way
 * round — the situation is on the record, the option is the country — and
 * the same mark is drawn under France there.
 */
export interface WrittenStateMark<T extends DataTypes> {
  /** The country's phrase within a sentence, the data package's. */
  country: string;
  /** The quoted route that carries this situation, when one does, and its
   * country; the page that draws the mark builds its address. */
  quoted?: { country: T["Country"]; route: T["Route"] };
}

/** A situation answer under a destination answer: what a mark is found for. */
export interface DeclaredSituation {
  destination: string | undefined;
  situation: string;
}

/**
 * The mark for one situation answer under one destination answer, or nothing
 * where a scored route takes it, where the destination is not one country,
 * or where the answer is the fallback.
 */
export function findWrittenStateMark<T extends DataTypes>(
  reads: SituationReads<T>, dataset: T["Dataset"], declared: DeclaredSituation,
): WrittenStateMark<T> | null {
  const { destination, situation } = declared;
  if (destination === undefined) return null;
  const option = reads.listFieldOptions(dataset, reads.fieldIds.situation).find((o) => o.value === situation);
  const neverMarked = !option || option.is_fallback || option.is_unknown;
  if (neverMarked) return null;
  const asked = reads.indexSituationsAsked(dataset).get(destination);
  if (!asked || asked.has(situation)) return null;
  const country = findCountryByAnswer(dataset, destination);
  if (!country) return null;
  const quoted = country.routes.find((r) => !reads.isScored(r) && r.situations?.includes(situation));
  return {
    country: reads.findCountryPhrase(country.code),
    ...(quoted ? { quoted: { country, route: quoted } } : {}),
  };
}

/**
 * The third answer `situationsAsked` never walks: which country the offer,
 * transfer or agreement is in. Asked on the four-country path only, after the
 * situation, and answered with the same codes the destination is.
 */
export const SITUATION_COUNTRY_FIELD = "situation_country";

/** One option of one question: the question's field and the option's value. */
export interface QuestionOption {
  field: string;
  value: string;
}

/**
 * The mark under one option of one question, for the answers on the record —
 * or nothing, for every question but the two that carry one.
 *
 * Question 2 (the situation): the option is the situation, the destination is
 * declared. Question 3 (the country): the option is a destination answer, the
 * situation is declared. One derivation either way; the renderer asks this
 * and never chooses a key itself.
 */
export function findMarkUnder<T extends DataTypes>(
  reads: SituationReads<T>, dataset: T["Dataset"], under: { option: QuestionOption; answers: Answers },
): WrittenStateMark<T> | null {
  const { field, value } = under.option;
  const { answers } = under;
  const { destination, situation } = reads.fieldIds;
  if (field === situation) return findWrittenStateMark(reads, dataset, { destination: answers[destination], situation: value });
  if (field === SITUATION_COUNTRY_FIELD) {
    const declared = answers[situation];
    return declared === undefined ? null : findWrittenStateMark(reads, dataset, { destination: value, situation: declared });
  }
  return null;
}
