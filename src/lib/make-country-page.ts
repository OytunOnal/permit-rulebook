// @level presentation
// A count reads as a word in a sentence — "two routes we hold the rules for"
// — and the dataset package spells it, so the site and the data cannot
// disagree about what two is called.
import {
  countedWords, phraseOf, phraseAtStartOf, isScored, joinAnd, scopeLine,
  type Country, type Dataset, type Route, type WatchState,
} from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { drawFramedPage, type BuiltPage } from "./frame/framed-page.js";
import {
  findCountryFacts, reckonDatasetFacts, findRouteFacts, type CountryFacts, type DatasetFacts,
} from "./dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads, type PackageTypes } from "./data-package.js";
import {
  composeGist, composeRouteFigure, composeWhoRoutesAreForSentence,
} from "./route-lines.js";
import { TAGLINE, capitalise, sayCheckYoursFor } from "./copy/frame.js";
import {
  ANSWERED_ON_THIS_DEVICE, LISTED_WITH_THEIR_REASONS, sayListedAndMore, LISTED_WITH_THE_REASONS, QUOTED_ONLY_HEADING, RESULT_NAMES_ASKED_ROUTES,
  RESULT_NAMES_FITTING_ROUTES, sayAskedRoutesLabel, sayCountryHeadline, sayCountryLedeOpen, sayCountryPageDescription,
  sayCountryPageTitle, sayDiscretionLeftOutLine, sayNotAskedBelowLine, sayNotAskedLede, sayNotAskedRoutesLabel,
} from "./copy/country-page.js";
import { sayReadOn } from "./copy/quotes.js";
import { EXCLUSIONS_URL, resolveSiteUrl } from "./site.js";
import { listCountryAddresses, composeCountryCheckPath, composeRoutePath, type CountryAddress } from "./slug.js";
// One set of elements for the identity, and one memory of what a page has
// already explained: a country page is a crawl landing page like any other.
import { drawRulesReadStampPair } from "./identity.js";
import { type Glossary, composePageGlossary } from "./gloss.js";
import COUNTRY_PAGE_RULES from "./country-page.css?raw";

/**
 * One page per country — the address a route page's crumb climbs to.
 *
 * It keeps no route page orphaned: one click from the home page's footer, one
 * click from here to any route.
 *
 * It is built as a string for the reason `make-route-page.ts` is: what ships has to
 * be readable by a test. It wears the frame that page wears, minus everything
 * a country has no business claiming — no stamp of its own, no rules, no
 * verdict vocabulary — and its own few rules sit beside it, in
 * `country-page.css`.
 *
 * A stranger arrives here from a search result, so this page explains what it
 * prints: the first "§" in its list of routes is glossed the way a route page
 * glosses its own heading: a landing page is not navigation, as a crumb is. It
 * carries the identity pair for the same reason, and stamps the day the dataset
 * itself was last read, because nothing on it is quoted.
 */

/**
 * What a link preview says about a country page: the routes it lists, by name,
 * capped so a description stays a description. The count is stated, so the
 * three names never read as the whole list; it is the reckoning's, `total`.
 */
function composeCountryDescription(country: Country, total: number): string {
  const shown = country.routes.slice(0, 3).map((r: Route) => r.name);
  const rest = total - shown.length;
  const listed = rest > 0 ? sayListedAndMore(joinAnd(shown), rest) : joinAnd(shown);
  return sayCountryPageDescription(total, phraseOf(country.code), listed);
}

/** What every card on one country index shares: the dataset, its reckoned
 * facts, the country, and the page's memory of what it has already explained. */
interface CountryCardContext {
  dataset: Dataset;
  facts: DatasetFacts<PackageTypes>;
  country: Country;
  glossary: Glossary;
}

/**
 * One card on a country index. The same card for a route the checker asks about
 * and one it does not — same name, same gist, same read date — minus the figure,
 * which a route with no rule to decide has no honest number for. Leaving the
 * figure's own "no salary threshold" on an unscored card would state as a fact
 * about the route something that is a fact about our dataset.
 */
function drawRouteCard(context: CountryCardContext, route: Route): string {
  const { dataset, facts, country, glossary } = context;
  const { printed, stamp } = findRouteFacts(facts, route);
  const figure = isScored(route) ? composeRouteFigure(dataset, route, printed) : undefined;
  return `
      <li><a class="card tap-min" href="${escapeAttribute(resolveSiteUrl(composeRoutePath(country, route)))}"><span class="name">${
    escapeHtml(glossary.section(route.name))}</span><p class="gist">${escapeHtml(glossary.prose(composeGist(route)))}</p><p class="meta">${
    figure ? `<span>${escapeHtml(figure.label)}${figure.value ? ` <b>${escapeHtml(figure.value)}</b>` : ""}</span>` : ""}<span>${
    escapeHtml(scopeLine(route, { reader: "not-answered" }))}</span><span class="read"><time datetime="${
    escapeAttribute(stamp)}">${escapeHtml(sayReadOn(stamp))}</time></span></p></a></li>`;
}

/**
 * The two lists a country page carries. The routes the checker asks about come
 * first, in the dataset's own order; the ones it does not ask about come below
 * them under a heading that offers nothing.
 */
interface ListedRoutes {
  scored: Route[];
  quotedOnly: Route[];
}

function splitListedRoutes(country: Country): ListedRoutes {
  return { scored: country.routes.filter(isScored), quotedOnly: country.routes.filter((r) => !isScored(r)) };
}

/** A link to the list of what the dataset leaves out, in the lede's inline link style. */
const drawExclusionsLink = (label: string): string =>
  `<a class="tap" href="${escapeAttribute(EXCLUSIONS_URL)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;

/** The lede under the headline: whom the routes are for, then where the ones not asked about went. */
function drawCountryLede(country: Country, quotedOnlyCount: number): string {
  const leftOut = quotedOnlyCount
    ? sayNotAskedBelowLine(escapeHtml(countedWords(quotedOnlyCount, "route")), drawExclusionsLink(LISTED_WITH_THE_REASONS))
    : sayDiscretionLeftOutLine(drawExclusionsLink(LISTED_WITH_THEIR_REASONS));
  return `${escapeHtml(sayCountryLedeOpen(phraseOf(country.code)))} ${escapeHtml(composeWhoRoutesAreForSentence(country))} ${leftOut}`;
}

/**
 * The masthead: the headline, the lede and the read stamp, each count and the
 * stamp from the country's own reckoned facts.
 *
 * The heading counts every route, then the ones the checker asks about: a
 * single total over a page whose last route has no verdict in it would promise
 * answers the page does not give. It counts in figures, as every label on the
 * product does; the ledes below it count in words, because they are sentences.
 *
 * The stamp is the newest of its route pages' stamps: the day the newest
 * sentence any of them prints was read.
 */
function drawCountryMasthead(country: Country, countryFacts: CountryFacts): string {
  const { counts, stamp } = countryFacts;
  const headline = sayCountryHeadline(phraseAtStartOf(country.code), counts.total, counts.scored);
  return `<div class="masthead-with-stamps">
    <div>
      <h1>${escapeHtml(headline)} <em>${escapeHtml(TAGLINE)}</em></h1>
      <p class="lede">${drawCountryLede(country, counts.quotedOnly)}</p>
    </div>
    ${drawRulesReadStampPair(stamp)}
  </div>`;
}

/** The section under the routes the checker asks about: the ones it does not, counted by the reckoning. */
function drawQuotedOnlySection(context: CountryCardContext, quotedOnly: Route[]): string {
  const count = findCountryFacts(context.facts, context.country).counts.quotedOnly;
  return `<section class="quoted-only" aria-labelledby="quoted-only-h">
      <h2 class="label" id="quoted-only-h">${escapeHtml(QUOTED_ONLY_HEADING)}</h2>
      <p class="lede">${escapeHtml(sayNotAskedLede(capitalise(countedWords(count, "route")), count))}</p>
      <ul class="routes" aria-label="${escapeAttribute(sayNotAskedRoutesLabel(phraseOf(context.country.code)))}">${
    quotedOnly.map((route) => drawRouteCard(context, route)).join("")}
      </ul>
    </section>`;
}

/** The way on: the interview, scoped to this country, and what its result names. */
function drawCountryCta(country: Country, quotedOnlyCount: number): string {
  return `<div class="cta cta-country">
      <a class="btn tap-min" href="${escapeAttribute(resolveSiteUrl(composeCountryCheckPath(country)))}">${escapeHtml(sayCheckYoursFor(country.name))}</a>
      <span class="note">${escapeHtml(ANSWERED_ON_THIS_DEVICE)} ${quotedOnlyCount
    ? RESULT_NAMES_ASKED_ROUTES
    : RESULT_NAMES_FITTING_ROUTES}</span>
    </div>`;
}

/** The page's main: the routes the checker asks about, the ones it does not, and the way on. */
function drawCountryMain(dataset: Dataset, facts: DatasetFacts<PackageTypes>, country: Country): string {
  const { scored, quotedOnly } = splitListedRoutes(country);
  const quotedOnlyCount = findCountryFacts(facts, country).counts.quotedOnly;
  // One page, one memory of what it has already explained. A stranger meets
  // "§" here as readily as on a route page — this is a landing page too.
  const cardContext: CountryCardContext = { dataset, facts, country, glossary: composePageGlossary() };
  return `<main>
    <ul class="routes" aria-label="${escapeAttribute(sayAskedRoutesLabel(phraseOf(country.code)))}">${
    scored.map((route) => drawRouteCard(cardContext, route)).join("")}
    </ul>${quotedOnlyCount ? `

    ${drawQuotedOnlySection(cardContext, quotedOnly)}` : ""}

    ${drawCountryCta(country, quotedOnlyCount)}
  </main>`;
}

/**
 * One country page. Its stamp and its counts come from `state`'s reckoning of
 * the dataset's facts, which the footer prints too: the live state, which is
 * what the build does, or a copy that carries another run.
 */
export function makeCountryPage(dataset: Dataset, address: CountryAddress, state: WatchState): BuiltPage {
  const { country, path } = address;
  const facts = reckonDatasetFacts(datasetFactsReads, dataset, state);
  const countryFacts = findCountryFacts(facts, country);
  const title = sayCountryPageTitle(phraseOf(country.code));
  const metaDescription = composeCountryDescription(country, countryFacts.counts.total);
  const content = `${drawCountryMasthead(country, countryFacts)}

  ${drawCountryMain(dataset, facts, country)}`;
  const html = drawFramedPage(dataset, {
    title, meta: { description: metaDescription, path, kind: "website" }, css: COUNTRY_PAGE_RULES, facts, content,
    place: { countryPath: path, current: "page", checkPath: composeCountryCheckPath(country) },
  });
  return { path, title, description: metaDescription, html };
}

/** Every country page this dataset produces. */
export function makeCountryPages(dataset: Dataset, state: WatchState): BuiltPage[] {
  return listCountryAddresses(dataset).map((address) => makeCountryPage(dataset, address, state));
}
