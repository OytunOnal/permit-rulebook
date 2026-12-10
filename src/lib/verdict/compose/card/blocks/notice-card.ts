// @level presentation
import { noticeSources, type Notice } from "permit-rulebook-data";
import { type Glossary, glossed } from "../../../../gloss.js";
import { glossedLearnLinkText, quoteLineHtml } from "../../../../quote.js";
import { escapeHtml, escapeAttribute } from "../../../../escape-html.js";

/**
 * A notice, on the results screen.
 *
 * It is drawn here for the reason every other block is: a test reads the
 * markup, and a notice has more to get wrong than a title and a body. A
 * notice may stand on several authorities —
 * the Algerian talent question reports two of them disagreeing and a third
 * page saying what the reader gets instead — so every side is printed, each
 * quote framed with its own language, and the link at the foot is the page the
 * notice sends the reader to rather than whichever source it leads with (s8).
 * A notice with no such page has no foot link: its first quote line already
 * links its leading source (#401, ruling 4).
 */
export function noticeHtml(notice: Notice, seen: Glossary = new Set()): string {
  const title = escapeHtml(glossed(notice.title, seen));
  const body = escapeHtml(glossed(notice.body, seen));
  const sources = noticeSources(notice).map((value) => quoteLineHtml(value, { trimLong: true }, seen)).join("");
  const learnLinkHtml = notice.learn
    ? `<a class="next" href="${escapeAttribute(notice.learn.url)}" target="_blank" rel="noopener">${
      escapeHtml(glossedLearnLinkText(notice.learn, seen))}</a>`
    : "";
  return `
        <article class="notice ${escapeAttribute(notice.kind)}">
          <h3>${title}</h3>
          <p class="why">${body}</p>
          <div class="foot">
            <div class="srcs">${sources}</div>
            ${learnLinkHtml}
          </div>
        </article>`;
}
