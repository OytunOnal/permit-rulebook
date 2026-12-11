// @level presentation
import type { Dataset, WatchState } from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { drawFramedPage, type BuiltPage } from "./frame/framed-page.js";
import { listCountryLinks } from "./slug.js";
import { reckonDatasetFacts } from "./dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "./data-package.js";
import {
  NOT_FOUND_COUNTRIES_HEADING, NOT_FOUND_HEADLINE, NOT_FOUND_LEDE, NOT_FOUND_START, NOT_FOUND_START_NOTE, NOT_FOUND_TITLE,
} from "./copy/not-found.js";
import { CHECK_YOUR_OWN_SITUATION, TAGLINE } from "./copy/frame.js";
import { NOT_FOUND_PATH, resolveSiteUrl } from "./site.js";
// One set of elements for the identity the shared CSS places.
import { drawRulesReadStampPair } from "./identity.js";

/**
 * The page a wrong address lands on.
 *
 * Without it a mistyped URL, a shared link that lost a character or a route
 * whose slug changed ends on GitHub Pages' own error page: another company's
 * branding, no masthead, no way back.
 *
 * GitHub Pages serves `/404.html` for any unknown path when the site carries
 * one, so this is that file, in the product's own design: the masthead with the
 * identity pair, one sentence, and the two ways on — the interview, and the
 * four countries. Nothing else; a person who is lost needs a door, not a page.
 *
 * The second door's heading is the sentence the reader sees, drawn as a
 * sentence (`.cta-text`, in the shared sheet), and the section is labelled by
 * it, so a screen reader reads it once, as it is seen.
 *
 * The pair is drawn by `identity.css`, reached through the route page's own
 * stylesheet. This module states none of its geometry, for the reason
 * `tests/identity-written-once.test.ts` gives: a second definition is how one product grows
 * two identities.
 */

/** The 404, its stamp and its footer from `state`'s reckoning of the dataset's facts; it has no description, as it has no link preview. */
export function buildNotFoundPage(dataset: Dataset, state: WatchState): Omit<BuiltPage, "description"> {
  const facts = reckonDatasetFacts(datasetFactsReads, dataset, state);
  const title = NOT_FOUND_TITLE;
  const read = facts.readRange.newest;
  const countries = listCountryLinks(dataset);

  const content = `<header class="masthead masthead-with-stamps">
    <div>
      <h1>${escapeHtml(NOT_FOUND_HEADLINE)} <em>${escapeHtml(TAGLINE)}</em></h1>
      <p class="lede">${escapeHtml(NOT_FOUND_LEDE)}</p>
    </div>
    ${drawRulesReadStampPair(read)}
  </header>

  <main>
    <nav class="neighbours" aria-labelledby="countries-h">
      <h2 class="label" id="countries-h">${escapeHtml(NOT_FOUND_COUNTRIES_HEADING)}</h2>
      <ul>${countries.map((link) => `
        <li><a class="tap-min" href="${escapeAttribute(resolveSiteUrl(link.path))}">${escapeHtml(link.label)}</a></li>`).join("")}
      </ul>
    </nav>

    <section class="cta" aria-labelledby="cta-h">
      <div class="cta-text">
        <h2 id="cta-h">${escapeHtml(NOT_FOUND_START)}</h2>
        <p>${escapeHtml(NOT_FOUND_START_NOTE)}</p>
      </div>
      <a class="btn tap-min" href="${escapeAttribute(resolveSiteUrl("/"))}">${escapeHtml(CHECK_YOUR_OWN_SITUATION)}</a>
    </section>
  </main>`;

  const html = drawFramedPage(dataset, {
    title, headTags: ['<meta name="robots" content="noindex">'], facts, content,
  });
  return { path: NOT_FOUND_PATH, title, html };
}
