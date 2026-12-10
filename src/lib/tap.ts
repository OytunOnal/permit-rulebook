// @level presentation
import { escapeHtml, escapeAttribute } from "./escape-html.js";

// ---------------------------------------------------------------------------
// The ways an interactive element reaches the tap floor
// ---------------------------------------------------------------------------

/**
 * `tap-min` for anything that owns a box — a button, a crumb, a row in the
 * data door. `tap` for a link inside a sentence, where a taller line would
 * open a hole in the prose: it takes the height in vertical padding and gives
 * it back in negative margin. `route-link` for a link about the route on a
 * line of its own, the door and the link to the authority's route page: its
 * look, in the quote line's sheet, is a block at least `--tap-min` tall
 * (#401, ruling 17).
 *
 * Every `<a>` and `<button>` on a generated page carries exactly one of them,
 * which is what makes the invariant checkable without a browser: the v0.7
 * critique measured 34/22/20 px controls, the token was written for it, and the
 * first mock designed afterwards broke it on seven of sixteen controls.
 */
export const TAP_CLASSES = ["tap", "tap-min", "route-link"] as const;

export const tapMin = (extra = ""): string => `class="${escapeAttribute(extra ? `${extra} ` : "")}tap-min"`;
export const tapInline = (extra = ""): string => `class="${escapeAttribute(extra ? `${extra} ` : "")}tap"`;

/** A link that leaves the site, the way every outbound link on it does: in a new tab, marked `out`. */
export const outboundLinkHtml = (href: string, label: string): string =>
  `<a ${tapMin("out")} href="${escapeAttribute(href)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;
