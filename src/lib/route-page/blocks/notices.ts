// @level presentation
import { noticeSources, type Notice } from "permit-rulebook-data";
import type { Glossary } from "../../gloss.js";
import { composeGlossedLearnLinkText, composeLinkLabel, drawQuoteLine } from "../../quote.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import { composeTapInlineClassAttribute } from "../../tap.js";

/**
 * A notice, on a page with no reader.
 *
 * Same words as the results card, because they are the same dataset sentences,
 * and every side it stands on gets its quote — this is the block that has to
 * carry an authority disagreeing with another one without the page picking a
 * winner. The link at the foot is the page the notice sends the reader to,
 * never whichever source it leads with: a reader with an Algerian passport
 * needs their own fiche, not the Conseil d'État.
 */
export function drawNoticeSection(notice: Notice, glossary: Glossary): string {
  const nextUrl = notice.learn ? notice.learn.url : notice.source.source_url;
  // The link's words are drawn where they are read, after the notice's own:
  // the page explains a token on its first use.
  const composeNextLabel = (): string => (notice.learn ? composeGlossedLearnLinkText(notice.learn, glossary) : composeLinkLabel(nextUrl));
  return `
  <section class="notice-block ${escapeAttribute(notice.kind)}" aria-labelledby="notice-${escapeAttribute(notice.id)}">
    <h2 id="notice-${escapeAttribute(notice.id)}">${escapeHtml(glossary.prose(notice.title))}</h2>
    <p class="plain">${escapeHtml(glossary.prose(notice.body))}</p>${
    noticeSources(notice).map((value) => `
      ${drawQuoteLine(value, {}, glossary)}`).join("")}
    <p class="notice-next"><a ${composeTapInlineClassAttribute()} href="${escapeAttribute(nextUrl)}" target="_blank" rel="noopener">${
    escapeHtml(composeNextLabel())} &#8599;</a></p>
  </section>`;
}
