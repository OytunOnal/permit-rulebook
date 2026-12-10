// @level presentation
import { escapeAttribute } from "../../escape-html.js";
import { PRODUCT_NAME, TAGLINE } from "../../copy/frame.js";
import { SOCIAL_CARD_PATH, absolute } from "../../site.js";

/**
 * The head a page shares with every other page: the description a search
 * result reads, the canonical address, and the card a link preview draws.
 *
 * It was written out three times — the route page, the country page, the data
 * page — with the same eleven tags and three chances to drift (Standards
 * review, 2026-09-08). The title and the description are the page's own; the
 * rest is the product's, and the product says it once.
 */
export function headMeta(o: {
  title: string;
  description: string;
  path: string;
  /** `article` for a route page, `website` for an index. */
  kind?: "article" | "website";
  /**
   * What a link preview says, where it is not the tagline and the description.
   * The interview's is its own promise, written for the person who has not
   * clicked yet (Standards review, 2026-09-08 — it used to hand-write thirteen
   * tags to say so).
   */
  preview?: string;
}): string {
  const preview = o.preview ?? `${TAGLINE} ${o.description}`;
  return [
    `<meta name="description" content="${escapeAttribute(o.description)}">`,
    `<link rel="canonical" href="${escapeAttribute(absolute(o.path))}">`,
    `<meta property="og:site_name" content="${escapeAttribute(PRODUCT_NAME)}">`,
    `<meta property="og:title" content="${escapeAttribute(o.title)}">`,
    `<meta property="og:description" content="${escapeAttribute(preview)}">`,
    `<meta property="og:type" content="${escapeAttribute(o.kind ?? "website")}">`,
    `<meta property="og:url" content="${escapeAttribute(absolute(o.path))}">`,
    `<meta property="og:image" content="${escapeAttribute(absolute(SOCIAL_CARD_PATH))}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeAttribute(o.title)}">`,
    `<meta name="twitter:description" content="${escapeAttribute(preview)}">`,
    `<meta name="twitter:image" content="${escapeAttribute(absolute(SOCIAL_CARD_PATH))}">`,
  ].join(String.fromCharCode(10));
}
