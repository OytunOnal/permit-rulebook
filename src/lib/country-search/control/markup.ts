// @level presentation
import type { FieldOption, Question } from "permit-rulebook-data";
import { ANSWER_ON_FILE, PASSPORT_CLASSES_HINT, SEARCH_BOX_LABEL, SEARCH_BOX_PLACEHOLDER } from "../../copy/interview.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { QUERY_MAX_LENGTH } from "./listbox.js";

/** Whether this question's options carry a country class. The card says so
 * once in a hint; the list the search draws says it row by row. */
export const hasClasses = (question: Question): boolean => question.options.some((o) => o.implies !== undefined);

/** The ids of the search's box and its list, which its mount and the interview's focus look them up by. */
export const COUNTRY_SEARCH_IDS = { box: "cfilter", list: "clist" } as const;

/**
 * The box and its empty list, as the question card draws them: the passport on
 * file stands in the box and is named under it. The indentation is the card's,
 * so the card reads the same whichever file drew it.
 */
export function renderCountrySearch(question: Question, declared: FieldOption | undefined): string {
  const hint = hasClasses(question) ? `<p class="hint">${escapeHtml(PASSPORT_CLASSES_HINT)}</p>` : "";
  return `
            <div class="csearch">
              <span class="mag" aria-hidden="true">⌕</span>
              <input type="text" id="${escapeAttribute(COUNTRY_SEARCH_IDS.box)}" autocomplete="off" spellcheck="false" maxlength="${escapeAttribute(String(QUERY_MAX_LENGTH))}"
                role="combobox" aria-expanded="false" aria-autocomplete="list"
                aria-label="${escapeAttribute(SEARCH_BOX_LABEL)}" aria-controls="${escapeAttribute(COUNTRY_SEARCH_IDS.list)}" placeholder="${escapeAttribute(SEARCH_BOX_PLACEHOLDER)}"
                value="${escapeAttribute(declared?.label ?? "")}">
            </div>
            <div class="clist" id="${escapeAttribute(COUNTRY_SEARCH_IDS.list)}" role="listbox" aria-label="${escapeAttribute(question.label)}"></div>
            <p class="recorded" id="crecorded"${declared ? "" : " hidden"}>${escapeHtml(ANSWER_ON_FILE)} <b>${escapeHtml(declared?.label ?? "")}</b></p>
            ${hint}`;
}
