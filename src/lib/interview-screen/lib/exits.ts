// @level presentation
import { shortLabelOf } from "permit-rulebook-data";
import { KEEP_TO_RESULT_LINE, composeBackToLine, composeKeepNextLine } from "../../copy/interview.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import type { QuestionScreen } from "./question-screen.js";

/** The ids of the card's two exits, which the interview hangs their gestures on. */
export const EXIT_IDS = { back: "back", keep: "done" } as const;

/** The two exits, each saying where it goes by the question's short label:
 * Back, where there is a question behind, and Keep, on an edit. */
export function renderExits({ dataset, exits }: QuestionScreen): string {
  const backTo = exits?.backTo ?? null;
  const keepTo = exits?.keepTo ?? null;
  const keepLine = keepTo?.kind === "question" ? composeKeepNextLine(shortLabelOf(dataset, keepTo.field)) : KEEP_TO_RESULT_LINE;
  return `${backTo === null ? "" : `<button class="back" id="${escapeAttribute(EXIT_IDS.back)}">${
    escapeHtml(composeBackToLine(shortLabelOf(dataset, backTo)))}</button>`}
          ${keepTo === null ? "" : `<button class="back" id="${escapeAttribute(EXIT_IDS.keep)}">${escapeHtml(keepLine)}</button>`}`;
}
