// @level presentation
import { shortLabelOf } from "permit-rulebook-data";
import { backToLine, keepNextLine, keepToResultLine } from "../../copy/interview.js";
import { esc, escAttr } from "../../reason.js";
import type { QuestionScreen } from "./question-screen.js";

/** The ids of the card's two exits, which the interview hangs their gestures on. */
export const EXIT_IDS = { back: "back", keep: "done" } as const;

/** The two exits, each saying where it goes by the question's short label:
 * Back, where there is a question behind, and Keep, on an edit. */
export function exitsHtml({ dataset, exits }: QuestionScreen): string {
  const backTo = exits?.backTo ?? null;
  const keepTo = exits?.keepTo ?? null;
  const keepLine = keepTo?.kind === "question" ? keepNextLine(shortLabelOf(dataset, keepTo.field)) : keepToResultLine;
  return `${backTo === null ? "" : `<button class="back" id="${escAttr(EXIT_IDS.back)}">${
    esc(backToLine(shortLabelOf(dataset, backTo)))}</button>`}
          ${keepTo === null ? "" : `<button class="back" id="${escAttr(EXIT_IDS.keep)}">${esc(keepLine)}</button>`}`;
}
