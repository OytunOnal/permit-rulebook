// @level presentation
import type { FieldOption } from "permit-rulebook-data";
import { LISTBOX_KEYS, applyKey, createStateFor, type ListboxKey, type ListboxState } from "./listbox.js";
import { buildView, type RowMarks, type SearchView } from "./view.js";

/** A key as the search reads it: an IME's composing Enter is the IME's. */
export interface SearchKey {
  key: string;
  isComposing: boolean;
}

/** Whether the search took the key, and the view to apply; no view when the
 * key was not the search's, or when it committed and the next screen draws. */
export interface KeyOutcome {
  handled: boolean;
  view: SearchView | null;
}

export interface CountrySearch {
  typeQuery(value: string): SearchView;
  pressKey(event: SearchKey): KeyOutcome;
  clickRow(value: string): void;
}

/** The list's key this event is, or null when it is the box's. Home and End
 * inside a text box move the caret; they are the list's only once a row is
 * highlighted, so typing still behaves like typing. */
function readListKey({ key, isComposing }: SearchKey, state: ListboxState): ListboxKey | null {
  const listKey = LISTBOX_KEYS.find((k) => k === key);
  if (isComposing || listKey === undefined) return null;
  const movesCaret = state.active < 0 && (listKey === "Home" || listKey === "End");
  return movesCaret ? null : listKey;
}

export function createCountrySearch(
  options: FieldOption[], marks: RowMarks, onCommit: (value: string, label: string) => void,
): CountrySearch {
  const list = { options, marks };
  let state: ListboxState = createStateFor("");
  return {
    typeQuery(value) {
      state = createStateFor(value);
      return buildView(list, state);
    },
    pressKey(event) {
      const listKey = readListKey(event, state);
      if (listKey === null) return { handled: false, view: null };
      const result = applyKey(options, state, listKey);
      state = result.state;
      if (!result.commit) return { handled: true, view: buildView(list, state) };
      onCommit(result.commit.value, result.commit.label);
      return { handled: true, view: null };
    },
    clickRow(value) {
      const option = options.find((o) => o.value === value);
      if (option) onCommit(option.value, option.label);
    },
  };
}
