// @level presentation
import {
  scopeLine, phraseOf, possessiveAtStartOf, criterionPhrase, formatEURPer,
  isScored, joinAnd, periodOf, shortLabelOf, thresholdsUnder,
  type Country, type Dataset, type Route, type WatchState,
} from "permit-rulebook-data";
// One module explains an abbreviation, so the route page and the results card
// say the same words for the same token.
import { type Glossary, composePageGlossary } from "../gloss.js";
// One set of elements for the identity the shared CSS places.
import { drawRulesReadStampPair } from "../identity.js";
import { drawFramedPage, type BuiltPage } from "../frame/framed-page.js";
import { escapeHtml, escapeAttribute } from "../escape-html.js";
import {
  FEEDBACK_PATH, REPO_DATA, composeAbsoluteUrl, resolveSiteUrl,
} from "../site.js";
import {
  reckonDatasetFacts, findRouteFacts, type PrintedQuotes, type RouteFacts, type RuleCardKind,
} from "../dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads, type PackageTypes } from "../data-package.js";
import {
  ROUTE_PAGE_ADDENDUM,
  ASKED_SCOPE_HEADING, BESIDE_THE_RULES, CHECK_ON_THIS_DEVICE, DATA_BEHIND_THIS_PAGE, EVERY_CONDITION_SOURCED,
  EVERY_NUMBER_SOURCED, GENERATED_FROM_DATASET,
  NOT_ASKED_SCOPE_HEADING, ROUTE_PAGE_UNSCORED_ADDENDUM, ROUTE_TAGLINE, RULES_HEADING, WHERE_DO_YOU_STAND,
  sayAlsoInHeading, sayAskedRouteDescription, sayRereadState, sayEveryConditionQuoted, sayEveryNumberQuoted, sayNotAskedRouteDescription,
  drawOnThisRoute, sayThresholdInDescription,
} from "../copy/route-page.js";
import {
  CHECK_YOUR_OWN_SITUATION, DATASET_ON_GITHUB, DATA_LICENCE_FULL, DATA_LICENCE_NAME, PRODUCT_NAME, ROUTE_AS_JSON,
  sayCheckYoursFor, sayReuseUnder,
} from "../copy/frame.js";
import { WRONG_DOOR_LABEL } from "../copy/feedback.js";
import {
  composeCountryCheckPath, composeCountryPath, listRouteAddresses, composeRouteCheckPath, composeRouteJsonPath, composeRoutePath, type RouteAddress,
} from "../slug.js";
import { composeGist, composeWhoRoutesAreForSentence } from "../route-lines.js";
import { drawAuthorityRoutePageLink } from "../quote.js";
import { drawNoticeSection } from "./blocks/notices.js";
import { drawAnswerBlock } from "./blocks/route-figure.js";
import { drawRuleCard, type RulePage } from "./blocks/draw-rule-card.js";
import { drawStatedBlocks } from "./blocks/draw-stated-blocks.js";
import { composeTapMinClassAttribute } from "../tap.js";
import ROUTE_PAGE_RULES from "./route-page.css?raw";

/**
 * One page per route, generated from the dataset and never typed.
 *
 * The whole document is built here, as a string, for the reason the verdict
 * module and `reason.ts` exist: what ships has to be readable by a test. The
 * invariants this slice carries — every amount and quote equals the
 * dataset's, no verdict word or verdict colour anywhere, every interactive
 * element reaches the tap minimum — are properties of the rendered page, not
 * of the template that made it, and a check that reads the template is
 * passed by moving a string.
 *
 * The page it renders is `docs/roadkeeper/design/s6-route-page.html`: the
 * rail's labels are a list that cannot collide at any width, every control
 * reaches `--tap-min`, no badge and no verdict colour, quotes are `<q>` with
 * their language tagged and a note where the source's notation differs from the
 * page's, and one date format throughout.
 */

function drawNeighbours(country: Country, route: Route, glossary: Glossary): string {
  const others = country.routes.filter((r) => r !== route);
  if (!others.length) return "";
  return `
    <nav class="neighbours" aria-labelledby="also-here">
      <h2 class="label" id="also-here">${escapeHtml(sayAlsoInHeading(phraseOf(country.code)))}</h2>
      <ul>${others.map((r) => `
        <li><a ${composeTapMinClassAttribute()} href="${escapeAttribute(resolveSiteUrl(composeRoutePath(country, r)))}">${escapeHtml(r.name)}<small>${
    escapeHtml(glossary.prose(composeGist(r)))}</small></a></li>`).join("")}
      </ul>
    </nav>`;
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

export interface RoutePage extends BuiltPage {
  jsonPath: string;
  readDate: string;
  /** The route as the dataset holds it, plus where it came from. The data door
   * hands over the record, not a re-typing of it. */
  json: Record<string, unknown>;
}

// The kinds a description never lists by their phrase: a threshold's figure is
// already said, the page's lede already says who the route is for, and a
// not-for card listed beside the conditions would read as one the reader could
// meet.
const UNLISTED_KINDS: ReadonlySet<RuleCardKind<PackageTypes>["name"]> = new Set(["threshold", "for", "not-for"]);

function composeRouteDescription(dataset: Dataset, address: RouteAddress, printed: PrintedQuotes<PackageTypes>): string {
  const { country, route } = address;
  // A route the checker does not ask about has no criteria to describe, and
  // the other routes' sentence would come out as the country's name, the
  // route's name and an empty list. What a search result should promise is
  // what the page actually is.
  if (!isScored(route)) return sayNotAskedRouteDescription(possessiveAtStartOf(country.code), route.name);
  const bits = route.criteria.flatMap(thresholdsUnder).map((t) =>
    sayThresholdInDescription(formatEURPer(t.threshold.amount, periodOf(dataset, t.field)),
      shortLabelOf(dataset, t.field).toLowerCase()));
  for (const { criterion, kind } of printed.cards) {
    if (bits.length >= 3) break;
    if (UNLISTED_KINDS.has(kind.name)) continue;
    bits.push(criterionPhrase(dataset, criterion));
  }
  return sayAskedRouteDescription(possessiveAtStartOf(country.code), route.name, joinAnd(bits));
}

/**
 * One route page.
 *
 * The day the watch last re-read every source is the single value on this
 * page that moves without anyone editing anything, and what that run could not
 * read moves with it. Both come from `state`, the watch's state the page is
 * built on, an argument rather than a read inside the footer so that a render
 * over a frozen dataset is genuinely frozen and the fingerprint case hashes a
 * page that cannot change by itself. A render about another run is
 * handed a copy of the state that carries that run.
 */
export function makeRoutePage(dataset: Dataset, address: RouteAddress, state: WatchState): RoutePage {
  const facts = reckonDatasetFacts(datasetFactsReads, dataset, state);
  const { country, route } = address;
  const routeFacts = findRouteFacts(facts, route);
  const read = routeFacts.stamp;
  const title = `${route.name} · ${country.name} · ${PRODUCT_NAME}`;
  const metaDescription = composeRouteDescription(dataset, address, routeFacts.printed);
  const path = address.path;
  const jsonPath = composeRouteJsonPath(country, route);
  // One page, one memory of which abbreviations it has already expanded. The
  // heading claims the section symbol before any citation can: it is where the
  // page states its own name, and a German route's name carries "§" whether
  // the reader has met the symbol before or not. The trail
  // above it repeats the name for navigation and is not a use; a neighbouring
  // route's name is a cross-reference and keeps the short form.
  const glossary = composePageGlossary();
  const page: RulePage = { dataset, country, route, glossary };
  const content = `${drawRouteMasthead(page, read)}

  <div class="page">
  ${drawMain(page, routeFacts)}
  ${drawAside(page, jsonPath)}
  </div>`;
  const html = drawFramedPage(dataset, {
    title, meta: { description: metaDescription, path, kind: "article" }, css: ROUTE_PAGE_RULES, facts, content,
    place: { countryPath: composeCountryPath(country), current: "true", jsonPath, checkPath: composeCountryCheckPath(country) },
  });
  return { path, jsonPath, title, description: metaDescription, readDate: read, html, json: makeRouteRecord(dataset, address, read) };
}

/** Every route page this dataset produces. 23 at launch. */
export function makeRoutePages(dataset: Dataset, state: WatchState): RoutePage[] {
  return listRouteAddresses(dataset).map((a) => makeRoutePage(dataset, a, state));
}

/** The masthead: the route's name, the tagline, the lede, the link to the
 * route's authority's route page as the result card draws it (#401)
 * and the read stamp. */
function drawRouteMasthead(page: RulePage, read: string): string {
  const { country, route, glossary } = page;
  const heading = glossary.section(route.name);
  const scored = isScored(route);
  // The H1 is the name and nothing after it: a name that ends in a bracket,
  // then a sentence, does not read as one heading. The tagline is its own line
  // under it; the <title> and the social card do not carry it.
  return `<header class="masthead masthead-with-stamps">
    <div>
      <h1>${escapeHtml(heading)}</h1>
      <p class="tagline">${escapeHtml(ROUTE_TAGLINE)}</p>
      <p class="lede">${route.summary ? `${escapeHtml(glossary.prose(route.summary))} ` : ""}${escapeHtml(scored ? EVERY_NUMBER_SOURCED : EVERY_CONDITION_SOURCED)} ${
    escapeHtml(composeWhoRoutesAreForSentence(country))} ${escapeHtml(scored ? ROUTE_PAGE_ADDENDUM : ROUTE_PAGE_UNSCORED_ADDENDUM)}</p>
      ${drawAuthorityRoutePageLink(route)}
    </div>
    ${drawRulesReadStampPair(read)}
  </header>`;
}

/** The main column: what sits above the rules, then the rules and the blocks stated beside them. */
function drawMain(page: RulePage, routeFacts: RouteFacts<PackageTypes>): string {
  const { route, glossary } = page;
  return `<main>${drawAboveTheRules(page, routeFacts)}

  <section class="rules" aria-labelledby="rules-h">
    <h2 class="visually-hidden" id="rules-h">${escapeHtml(RULES_HEADING)}</h2>${
    routeFacts.printed.cards.map((card) => drawRuleCard(page, card)).join("")}${
    drawStatedBlocks(route, glossary)}
  </section>


  </main>`;
}

/**
 * What a reader meets before the rules: on a route the checker scores, the
 * answer block, the notices, the way into the checker and the scope; on one it
 * does not, the scope alone.
 */
function drawAboveTheRules(page: RulePage, routeFacts: RouteFacts<PackageTypes>): string {
  const { dataset, country, route, glossary } = page;
  // The footer counts every unread source a reader is looking at; the
  // sentence under the scope heading speaks for this page's own.
  const missed = routeFacts.unread.length;
  return isScored(route) ? `
${drawAnswerBlock(dataset, route, routeFacts.printed)}${routeFacts.printed.notices.map((n) => drawNoticeSection(n, glossary)).join("")}
  <section class="cta" aria-labelledby="cta-h">
    <h2 class="visually-hidden" id="cta-h">${escapeHtml(CHECK_YOUR_OWN_SITUATION)}</h2>
    <p><strong>${escapeHtml(WHERE_DO_YOU_STAND)}</strong> ${escapeHtml(CHECK_ON_THIS_DEVICE)}</p>
    <a ${composeTapMinClassAttribute("btn")} href="${escapeAttribute(resolveSiteUrl(composeRouteCheckPath(route)))}">${escapeHtml(sayCheckYoursFor(country.name, route.name))}</a>
  </section>

  <section class="scope" aria-labelledby="scope-h">
    <b id="scope-h">${escapeHtml(ASKED_SCOPE_HEADING)}</b>
    <p>${escapeHtml(sayEveryNumberQuoted(sayRereadState(missed)))} ${
    drawOnThisRoute(escapeHtml(scopeLine(route, { reader: "not-answered" })))} ${escapeHtml(route.scope.reason)}</p>
  </section>` : `
  <section class="scope" aria-labelledby="scope-h">
    <b id="scope-h">${escapeHtml(NOT_ASKED_SCOPE_HEADING)}</b>
    <p><strong>${escapeHtml(scopeLine(route, { reader: "not-answered" }))}</strong>. ${escapeHtml(route.scope.reason)} ${escapeHtml(sayEveryConditionQuoted(sayRereadState(missed)))}</p>
  </section>`;
}

/** The aside: the data behind the page, and the country's other routes. */
function drawAside(page: RulePage, jsonPath: string): string {
  const { country, route, glossary } = page;
  return `<aside aria-label="${escapeAttribute(BESIDE_THE_RULES)}">
  <section class="data" aria-labelledby="data-h">
    <h2 class="label" id="data-h">${escapeHtml(DATA_BEHIND_THIS_PAGE)}</h2>
    <p>${escapeHtml(GENERATED_FROM_DATASET)} ${escapeHtml(sayReuseUnder(DATA_LICENCE_FULL))}</p>
    <nav aria-label="${escapeAttribute(DATA_BEHIND_THIS_PAGE)}">
      <a ${composeTapMinClassAttribute()} href="${escapeAttribute(resolveSiteUrl(jsonPath))}">${escapeHtml(ROUTE_AS_JSON)}</a>
      <a ${composeTapMinClassAttribute()} href="${escapeAttribute(REPO_DATA)}" target="_blank" rel="noopener">${escapeHtml(DATASET_ON_GITHUB)}</a>
      <a ${composeTapMinClassAttribute()} href="${escapeAttribute(resolveSiteUrl(FEEDBACK_PATH))}">${escapeHtml(WRONG_DOOR_LABEL)}</a>
    </nav>
  </section>
${drawNeighbours(country, route, glossary)}
  </aside>`;
}

/** The route as the dataset holds it, plus where it came from: what the data door hands over. */
function makeRouteRecord(dataset: Dataset, address: RouteAddress, read: string): Record<string, unknown> {
  const { country, route } = address;
  return {
    country: { code: country.code, name: country.name },
    route,
    page: composeAbsoluteUrl(address.path),
    dataset_version: dataset.dataset_version,
    schema_version: dataset.schema_version,
    licence: DATA_LICENCE_NAME,
    source: REPO_DATA,
    rules_read: read,
  };
}
