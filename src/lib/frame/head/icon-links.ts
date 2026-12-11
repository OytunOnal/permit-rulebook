// @level presentation
import { escapeAttribute } from "../../escape-html.js";
import { resolveSiteUrl } from "../../site.js";

/** The icon links, identical in every document's head. */
export function drawIconLinks(): string {
  return [
    `<link rel="icon" href="${escapeAttribute(resolveSiteUrl("/favicon.ico"))}" sizes="16x16 32x32 64x64">`,
    `<link rel="icon" href="${escapeAttribute(resolveSiteUrl("/favicon.svg"))}" type="image/svg+xml">`,
    // A search engine picks the icon it can read at its own size: Google asks
    // for a square that is a multiple of 48px, and the .ico's largest is 64.
    `<link rel="icon" href="${escapeAttribute(resolveSiteUrl("/favicon-96.png"))}" type="image/png" sizes="96x96">`,
    `<link rel="apple-touch-icon" href="${escapeAttribute(resolveSiteUrl("/favicon-180.png"))}">`,
  ].join("\n");
}
