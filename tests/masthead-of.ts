/**
 * What both halves of the five slips' suite (`five-slips.test.ts`, `five-slips-walk.test.ts`) read:
 * a route page's masthead as its markup carries it, the H1 a route page gives
 * itself, and the 404's sentence as a key.
 */
import { NOT_FOUND_START } from "../src/lib/copy/not-found.js";
import { composePageGlossary } from "../src/lib/gloss.js";
import { escapeHtml } from "../src/lib/escape-html.js";

/** The masthead's own markup, from its opening tag to its close. */
export const readMasthead = (html: string): string => {
  const start = html.indexOf('<header class="masthead');
  return start < 0 ? "" : html.slice(start, html.indexOf("</header>", start));
};

/** The 404's sentence as a key: case-folded, without its "Or" and its full
 * stop, so a hidden heading that says the same thing in other clothes counts
 * as the second carrier it is. */
export const NOT_FOUND_SENTENCE_KEY = NOT_FOUND_START.toLowerCase().replace(/^or\s+/, "").replace(/[.]$/, "");

/** The H1 a route page gives itself: its name, glossed once, escaped as it ships. */
export const drawRouteName = (route: { name: string }): string => escapeHtml(composePageGlossary().section(route.name));

/** The masthead's H1 and the element after it, as the markup carries them. */
export const readMastheadHeader = (html: string): { h1: string; next: string } | null => {
  const m = /<h1>([^<]*)<\/h1>\s*<p class="tagline">([^<]*)<\/p>/.exec(readMasthead(html));
  return m ? { h1: m[1]!, next: m[2]! } : null;
};
