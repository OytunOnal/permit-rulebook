// @level presentation
import { noticeSources, type Notice } from "permit-rulebook-data";
import { type Glossary, glossed } from "../../gloss.js";
import { glossedLearnLinkText, linkLabelOf, quoteLineHtml } from "../../quote.js";
import { esc, escAttr } from "../../reason.js";
import { tapInline } from "../../tap.js";

/**
 * A notice, on a page with no reader.
 *
 * Same words as the results card, because they are the same dataset sentences,
 * and every side it stands on gets its quote — this is the block that has to
 * carry an authority disagreeing with another one without the page picking a
 * winner. The link at the foot is the page the notice sends the reader to,
 * never whichever source it leads with: a reader with an Algerian passport
 * needs their own fiche, not the Conseil d'État (s8).
 */
export function noticeSection(notice: Notice, seen: Glossary): string {
  const nextUrl = notice.learn ? notice.learn.url : notice.source.source_url;
  // The link's words are drawn where they are read, after the notice's own:
  // the page explains a token on its first use.
  const nextLabel = (): string => (notice.learn ? glossedLearnLinkText(notice.learn, seen) : linkLabelOf(nextUrl));
  return `
  <section class="notice-block ${escAttr(notice.kind)}" aria-labelledby="notice-${escAttr(notice.id)}">
    <h2 id="notice-${escAttr(notice.id)}">${esc(glossed(notice.title, seen))}</h2>
    <p class="plain">${esc(glossed(notice.body, seen))}</p>${
    noticeSources(notice).map((value) => `
      ${quoteLineHtml(value, {}, seen)}`).join("")}
    <p class="notice-next"><a ${tapInline()} href="${escAttr(nextUrl)}" target="_blank" rel="noopener">${
    esc(nextLabel())} &#8599;</a></p>
  </section>`;
}
