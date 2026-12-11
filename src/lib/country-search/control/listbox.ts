// @level presentation
import {
  phraseOf, findTerritory, matchOptions, territoryPhraseOf, territoryPhraseAtStartOf, type FieldOption,
} from "permit-rulebook-data";
import { NO_COUNTRY_MATCHES, NO_COUNTRY_MATCHES_STATUS, composeTerritoryLine } from "../../copy/interview.js";

/**
 * The selection semantics of the country control, as a pure state machine.
 * Its rule is one sentence: **Enter commits the highlighted option and
 * nothing else**. It lives away from the DOM because that sentence is a
 * promise with a property test behind it.
 */
export interface ListboxState {
  /** What is in the search box. */
  query: string;
  /** Index into the shown rows; -1 when nothing is highlighted. */
  active: number;
  /** Whether the list is on screen. Escape closes it without committing. */
  open: boolean;
}

/** The keys the list answers; any other key is the search box's. */
export const LISTBOX_KEYS = ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"] as const;

export type ListboxKey = (typeof LISTBOX_KEYS)[number];

/** How many rows the list draws at once. */
export const SHOWN_LIMIT = 60;

/**
 * The longest query the search takes. Every name a country is found by is
 * shorter; past that, each keystroke would fold and match text no name can
 * hold (#25).
 */
export const QUERY_MAX_LENGTH = 64;

/**
 * A fresh state for a query — which is the whole of what typing does: the
 * list is re-ranked and the highlight returns to the top of it. An untouched
 * box highlights nothing: on an empty
 * needle the first row is the first country in the alphabet, and a habitual
 * Enter would answer "Afghanistan" for someone who never chose it.
 */
export function createStateFor(query: string): ListboxState {
  const bounded = query.slice(0, QUERY_MAX_LENGTH);
  return { query: bounded, active: bounded.trim() ? 0 : -1, open: true };
}

/** The rows on screen, in the order the matcher ranks them (exact name first). */
export function listShownOptions(options: FieldOption[], state: ListboxState): FieldOption[] {
  if (!state.query.trim()) return [];
  return matchOptions(options, state.query).slice(0, SHOWN_LIMIT);
}

/** The row the highlight is on — the only row Enter can ever commit. */
export function findActiveOption(options: FieldOption[], state: ListboxState): FieldOption | undefined {
  if (!state.open || state.active < 0) return undefined;
  return listShownOptions(options, state)[state.active];
}

export interface KeyResult {
  state: ListboxState;
  /** Set only by Enter, and only ever to the option that was highlighted. */
  commit?: FieldOption;
}

export function applyKey(options: FieldOption[], state: ListboxState, key: ListboxKey): KeyResult {
  const rows = listShownOptions(options, state);
  const last = rows.length - 1;
  const movesHighlight = key !== "Escape" && key !== "Enter";
  if (movesHighlight && rows.length === 0) return { state };
  switch (key) {
    case "ArrowDown":
      return { state: { ...state, open: true, active: Math.min(state.active + 1, last) } };
    case "ArrowUp":
      return { state: { ...state, open: true, active: Math.max(state.active - 1, 0) } };
    case "Home":
      return { state: { ...state, open: true, active: 0 } };
    case "End":
      return { state: { ...state, open: true, active: last } };
    case "Escape":
      // Closes, and commits nothing — the answer on file is untouched.
      return { state: { ...state, open: false, active: -1 } };
    case "Enter": {
      const option = findActiveOption(options, state);
      return option ? { state, commit: option } : { state };
    }
  }
}

/**
 * What the list says when the query matches no row. A dependent territory is
 * never a row — its people hold another country's passport — so typing one
 * is answered with that passport, named by the dataset; any other query is
 * told how to search. The live region reads the territory's line whole, since
 * it is the answer, and the short form of the other.
 */
export function composeNoMatchLine(query: string): { line: string; status: string } {
  const found = findTerritory(query);
  if (!found) return { line: NO_COUNTRY_MATCHES, status: NO_COUNTRY_MATCHES_STATUS };
  const line = composeTerritoryLine(
    { atStart: territoryPhraseAtStartOf(found.territory), inSentence: territoryPhraseOf(found.territory) },
    phraseOf(found.country.code), found.country.name,
  );
  return { line, status: line };
}

/** The DOM id of a row, for `aria-activedescendant`. */
export const composeRowId = (index: number): string => `copt-${index}`;
