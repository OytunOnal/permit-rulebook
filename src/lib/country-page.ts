// @level presentation
// A count reads as a word in a sentence — "two routes we hold the rules for"
// — and the dataset package spells it, so the site and the data cannot
// disagree about what two is called (Standards review, 2026-09-08).
import {
  countedWords, phraseOf, phraseAtStartOf, isScored, joinAnd, scopeLine,
  type Country, type Dataset, type Route, type WatchState,
} from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { framedPageHtml } from "./frame/framed-page.js";
import {
  countryFactsOf, reckonDatasetFacts, routeFactsOf, type CountryFacts, type DatasetFacts,
} from "./dataset-facts/reckon-dataset-facts.js";
import {
  gist, routeFigure, whoRoutesAreForSentence,
} from "./route-lines.js";
import { TAGLINE, capitalise, checkYoursFor } from "./copy/frame.js";
import {
  ANSWERED_ON_THIS_DEVICE, LISTED_WITH_THEIR_REASONS, listedAndMore, LISTED_WITH_THE_REASONS, QUOTED_ONLY_HEADING, RESULT_NAMES_ASKED_ROUTES,
  RESULT_NAMES_FITTING_ROUTES, askedRoutesLabel, countryHeadline, countryLedeOpen, countryPageDescription,
  countryPageTitle, discretionLeftOutLine, notAskedBelowLine, notAskedLede, notAskedRoutesLabel,
} from "./copy/country-page.js";
import { readOn } from "./copy/quotes.js";
import { EXCLUSIONS_URL, url, watchState } from "./site.js";
import { countryAddresses, countryCheckPath, routePath, type CountryAddress } from "./slug.js";
// One set of elements for the identity, and one memory of what a page has
// already explained: a country page is a crawl landing page like any other
// (Standards and Spec review, 2026-09-08).
import { rulesRead } from "./identity.js";
import { type Glossary, glossSection, glossed } from "./gloss.js";
import COUNTRY_PAGE_RULES from "./country-page.css?raw";

/**
 * One page per country — the address a route page's crumb climbs to.
 *
 * The isolated product critique of 2026-09-08 (B2) requested `/germany/` from
 * the live host and got a 404, while `/germany/eu-blue-card-general` answered
 * 200. Every route page was orphaned: the home page linked none of them, no
 * sitemap named them, and the only way to one was another route page's "also
 * in" list or a URL you already held. This is the missing floor of the site —
 * one click from the home page's footer, one click from here to any route.
 *
 * It is built as a string for the reason `route-page.ts` is: what ships has to
 * be readable by a test. It wears the frame that page wears, minus everything
 * a country has no business claiming — no stamp of its own, no rules, no
 * verdict vocabulary — and its own few rules sit beside it, in
 * `country-page.css`.
 *
 * A stranger arrives here from a search result, so this page explains what it
 * prints: the first "§" in its list of routes is glossed the way a route page
 * glosses its own heading (Spec review, 2026-09-08 — it used to keep the short
 * form on the grounds that a list is navigation, which is true of a crumb and
 * not of a landing page). It carries the identity pair for the same reason, and
 * stamps the day the dataset itself was last read, because nothing on it is
 * quoted (human amendment to decision 12, 2026-09-08).
 */

export interface CountryPage {
  path: string;
  title: string;
  description: string;
  html: string;
}

/**
 * What a link preview says about a country page: the routes it lists, by name,
 * capped so a description stays a description. The count is stated, so the
 * three names never read as the whole list; it is the reckoning's, `total`.
 */
function description(country: Country, total: number): string {
  const shown = country.routes.slice(0, 3).map((r: Route) => r.name);
  const rest = total - shown.length;
  const listed = rest > 0 ? listedAndMore(joinAnd(shown), rest) : joinAnd(shown);
  return countryPageDescription(total, phraseOf(country.code), listed);
}

/** What every card on one country index shares: the dataset, its reckoned
 * facts, the country, and the page's memory of what it has already explained. */
interface CountryCardContext {
  dataset: Dataset;
  facts: DatasetFacts;
  country: Country;
  seen: Glossary;
}

/**
 * One card on a country index. The same card for a route the checker asks about
 * and one it does not — same name, same gist, same read date — minus the figure,
 * which a route with no rule to decide has no honest number for. Leaving the
 * figure's own "no salary threshold" on an unscored card would state as a fact
 * about the route something that is a fact about our dataset (s9).
 */
function routeCard(context: CountryCardContext, route: Route): string {
  const { dataset, facts, country, seen } = context;
  const { printed, stamp } = routeFactsOf(facts, route);
  const figure = isScored(route) ? routeFigure(dataset, route, printed) : undefined;
  return `
      <li><a class="card tap-min" href="${escapeAttribute(url(routePath(country, route)))}"><span class="name">${
    escapeHtml(glossSection(route.name, seen))}</span><p class="gist">${escapeHtml(glossed(gist(route), seen))}</p><p class="meta">${
    figure ? `<span>${escapeHtml(figure.label)}${figure.value ? ` <b>${escapeHtml(figure.value)}</b>` : ""}</span>` : ""}<span>${
    escapeHtml(scopeLine(route, { reader: "not-answered" }))}</span><span class="read"><time datetime="${
    escapeAttribute(stamp)}">${escapeHtml(readOn(stamp))}</time></span></p></a></li>`;
}

/**
 * The two lists a country page carries. The routes the checker asks about come
 * first, in the dataset's own order; the ones it does not ask about come below
 * them under a heading that offers nothing (s9).
 */
interface ListedRoutes {
  scored: Route[];
  quotedOnly: Route[];
}

function listedRoutesOf(country: Country): ListedRoutes {
  return { scored: country.routes.filter(isScored), quotedOnly: country.routes.filter((r) => !isScored(r)) };
}

/** A link to the list of what the dataset leaves out, in the lede's inline link style. */
const exclusionsLinkHtml = (label: string): string =>
  `<a class="tap" href="${escapeAttribute(EXCLUSIONS_URL)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`;

/** The lede under the headline: whom the routes are for, then where the ones not asked about went. */
function countryLedeHtml(country: Country, quotedOnlyCount: number): string {
  const leftOut = quotedOnlyCount
    ? notAskedBelowLine(escapeHtml(countedWords(quotedOnlyCount, "route")), exclusionsLinkHtml(LISTED_WITH_THE_REASONS))
    : discretionLeftOutLine(exclusionsLinkHtml(LISTED_WITH_THEIR_REASONS));
  return `${escapeHtml(countryLedeOpen(phraseOf(country.code)))} ${escapeHtml(whoRoutesAreForSentence(country))} ${leftOut}`;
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
 * sentence any of them prints was read (human amendment to decision 12,
 * 2026-09-08).
 */
function countryMastheadHtml(country: Country, countryFacts: CountryFacts): string {
  const { counts, stamp } = countryFacts;
  const headline = countryHeadline(phraseAtStartOf(country.code), counts.total, counts.scored);
  return `<div class="masthead-with-stamps">
    <div>
      <h1>${escapeHtml(headline)} <em>${escapeHtml(TAGLINE)}</em></h1>
      <p class="lede">${countryLedeHtml(country, counts.quotedOnly)}</p>
    </div>
    ${rulesRead(stamp)}
  </div>`;
}

/** The section under the routes the checker asks about: the ones it does not, counted by the reckoning. */
function quotedOnlySectionHtml(context: CountryCardContext, quotedOnly: Route[]): string {
  const count = countryFactsOf(context.facts, context.country).counts.quotedOnly;
  return `<section class="quoted-only" aria-labelledby="quoted-only-h">
      <h2 class="label" id="quoted-only-h">${escapeHtml(QUOTED_ONLY_HEADING)}</h2>
      <p class="lede">${escapeHtml(notAskedLede(capitalise(countedWords(count, "route")), count))}</p>
      <ul class="routes" aria-label="${escapeAttribute(notAskedRoutesLabel(phraseOf(context.country.code)))}">${
    quotedOnly.map((route) => routeCard(context, route)).join("")}
      </ul>
    </section>`;
}

/** The way on: the interview, scoped to this country, and what its result names. */
function countryCtaHtml(country: Country, quotedOnlyCount: number): string {
  return `<div class="cta cta-country">
      <a class="btn tap-min" href="${escapeAttribute(url(countryCheckPath(country)))}">${escapeHtml(checkYoursFor(country.name))}</a>
      <span class="note">${escapeHtml(ANSWERED_ON_THIS_DEVICE)} ${quotedOnlyCount
    ? RESULT_NAMES_ASKED_ROUTES
    : RESULT_NAMES_FITTING_ROUTES}</span>
    </div>`;
}

/** The page's main: the routes the checker asks about, the ones it does not, and the way on. */
function countryMainHtml(dataset: Dataset, facts: DatasetFacts, country: Country): string {
  const { scored, quotedOnly } = listedRoutesOf(country);
  const quotedOnlyCount = countryFactsOf(facts, country).counts.quotedOnly;
  // One page, one memory of what it has already explained. A stranger meets
  // "§" here as readily as on a route page — this is a landing page too.
  const cardContext: CountryCardContext = { dataset, facts, country, seen: new Set() };
  return `<main>
    <ul class="routes" aria-label="${escapeAttribute(askedRoutesLabel(phraseOf(country.code)))}">${
    scored.map((route) => routeCard(cardContext, route)).join("")}
    </ul>${quotedOnlyCount ? `

    ${quotedOnlySectionHtml(cardContext, quotedOnly)}` : ""}

    ${countryCtaHtml(country, quotedOnlyCount)}
  </main>`;
}

/**
 * One country page. Its stamp and its counts come from `state`'s reckoning of
 * the dataset's facts, which the footer prints too: the live state, which is
 * what the build does, or a copy that carries another run.
 */
export function countryPage(dataset: Dataset, address: CountryAddress, state: WatchState = watchState): CountryPage {
  const { country, path } = address;
  const facts = reckonDatasetFacts(dataset, state);
  const countryFacts = countryFactsOf(facts, country);
  const title = countryPageTitle(phraseOf(country.code));
  const metaDescription = description(country, countryFacts.counts.total);
  const content = `${countryMastheadHtml(country, countryFacts)}

  ${countryMainHtml(dataset, facts, country)}`;
  const html = framedPageHtml(dataset, {
    title, meta: { description: metaDescription, path, kind: "website" }, css: COUNTRY_PAGE_RULES, facts, content,
    place: { countryPath: path, current: "page", checkPath: countryCheckPath(country) },
  });
  return { path, title, description: metaDescription, html };
}

/** Every country page this dataset produces. */
export function countryPages(dataset: Dataset, state: WatchState = watchState): CountryPage[] {
  return countryAddresses(dataset).map((address) => countryPage(dataset, address, state));
}
