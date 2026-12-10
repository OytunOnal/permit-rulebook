// @level presentation
/**
 * Markup escaping: every word the site draws as HTML, the dataset's prose
 * above all, goes through here on its way into text or an attribute.
 */

/** Dataset prose reaches the screen as text, never as markup. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * The same, for a value going inside an attribute.
 *
 * `escapeHtml` leaves quotation marks alone, which is right in text and wrong in an
 * attribute: a route name or a source URL carrying a `"` closes the attribute
 * and everything after it becomes markup. It was used in fifteen attribute
 * positions on the route page (Standards review, 2026-09-07). Nothing in the
 * dataset carries one today, which is exactly why this had to be fixed before
 * something does.
 */
export function escapeAttribute(s: string): string {
  return escapeHtml(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * A sentence drawn as text with one run of its words made a link: the
 * sentence and the words escaped, the address escaped for its attribute. The
 * anchor goes in through a function, so a `$` in the words or the address is
 * never read as a replacement pattern.
 */
export function sentenceWithLinkHtml(sentence: string, linked: string, href: string): string {
  const anchor = `<a href="${escapeAttribute(href)}">${escapeHtml(linked)}</a>`;
  return escapeHtml(sentence).replace(escapeHtml(linked), () => anchor);
}
