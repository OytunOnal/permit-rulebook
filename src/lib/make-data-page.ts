// @level presentation
import {
  phraseOf, countryVocabulary, unreadClause,
  type Country, type Dataset, type WatchState,
} from "permit-rulebook-data";
import { escapeHtml, escapeAttribute } from "./escape-html.js";
import { drawFramedPage, type BuiltPage } from "./frame/framed-page.js";
import {
  CHECKS_HEADING, COUNTRIES_JSON_LINK, NO_LONGER_UPDATED_CLAIM, DATASET_VERSION, DATA_HEADLINE,
  DATA_LEDE_CLOSE_TAIL, DATA_PAGE_TITLE, DOWNLOADS_LABEL, FRESHNESS_HUMAN_HAND, GATES_LEAD, HOLDS_HEADING,
  LAST_CHECKED, NEWEST_VALUE_CHANGED, PROSE_OURS_TAIL, PROSE_PROVENANCE, QUOTED_VALUES, QUOTE_FIDELITY,
  QUOTE_FIDELITY_LINE, ROUTES_TERM, SCHEMA_VALIDATION, SCHEMA_VALIDATION_LINE, SCHEMA_VERSION, SENTENCES_OF_OURS,
  SERVED_ON_ITS_OWN, STATUS_ALIAS_LEDE, STATUS_ALIAS_TITLE, TAKE_HEADING, TRAFFIC_COUNTER_NOTE, TRANSLATION_POLICY, WATCH_COVERAGE,
  WATCH_COVERAGE_LINE, WHOLE_DATASET_AS_JSON, sayCountryAsJsonLabel, sayDataLedeClose, sayDataLedeOpen, sayDataMetaDescription,
  drawMovedHeading, sayProseProvenanceCounts, sayProseProvenanceLine, sayQuotedValuesCount, sayRoutesCount,
  sayStatusAliasDescription,
} from "./copy/data-page.js";
import {
  DATASET_ON_GITHUB, DATA_LICENCE_FULL, LAST_RUN, TAGLINE, THE_DATA, formatDatasetDay, sayReuseUnder,
} from "./copy/frame.js";
import { WRONG_DOOR_LABEL } from "./copy/feedback.js";
import { sayReadOn } from "./copy/quotes.js";
import {
  COUNTRIES_JSON_PATH, DATASET_JSON_PATH, DATA_PATH, FEEDBACK_PATH, REPO_DATA, STATUS_PATH, composeAbsoluteUrl, resolveSiteUrl,
} from "./site.js";
import {
  reckonDatasetFacts, findRouteFacts, type DatasetFacts, type WatchRun,
} from "./dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads, type PackageTypes } from "./data-package.js";
import { drawRulesReadStampPair } from "./identity.js";
import { composeRouteJsonPath } from "./slug.js";
import { drawDatasetLd } from "./draw-dataset-ld.js";
import DATA_PAGE_RULES from "./data-page.css?raw";

/**
 * The data page — the header's "The data", and the footer's.
 *
 * The page that proves the liveness, one step from anywhere: what the dataset
 * holds today, what checks it, where to download it, and where to say it is
 * wrong.
 *
 * `/status` still answers, because a URL that has been shared is a promise.
 */

/** What the data page's sections draw from: the dataset and its reckoned facts. */
interface DataPageContext {
  dataset: Dataset;
  facts: DatasetFacts<PackageTypes>;
}

/**
 * The masthead: the headline, the lede and the read stamp. The stamp takes the
 * end of the read range, every sentence of every notice included, since this
 * page hands the whole dataset over: a notice re-read today is a page read
 * today. The footer's range ends on the same reckoned day, so the two cannot
 * disagree (#323).
 */
function drawDataMasthead(context: DataPageContext): string {
  const { facts: { counts, readRange } } = context;
  return `<div class="masthead-with-stamps">
    <div>
      <h1>${escapeHtml(DATA_HEADLINE)} <em>${escapeHtml(TAGLINE)}</em></h1>
      <p class="lede">${escapeHtml(sayDataLedeOpen(counts.scored, counts.quotedOnly, counts.countries))} ${
    // The last words are the door, in the page's inline link style: the lede
    // is prose, so `tap` and not the button's `tap-min`.
    sayDataLedeClose(`<a class="tap" href="${escapeAttribute(resolveSiteUrl(FEEDBACK_PATH))}">${escapeHtml(DATA_LEDE_CLOSE_TAIL)}</a>`)}</p>
    </div>
    ${drawRulesReadStampPair(readRange.newest)}
  </div>`;
}

/** One fact that is a day: its term, and the day marked up as a date. */
const drawDayFact = (term: string, day: string): string =>
  `<div><dt>${escapeHtml(term)}</dt><dd><time datetime="${escapeAttribute(day)}">${escapeHtml(day)}</time></dd></div>`;

/**
 * The dataset's dates: its version, its schema, the newest value changed, and
 * the watch's last run.
 *
 * `changed` is the newest `retrieved_at` among VALUES and nothing else, which
 * is the only date the word "changed" allows: re-reading a notice is not a
 * value moving. It is narrower than the masthead's read date and can only ever
 * be older. When the two coincide, that is no reason to print either one for
 * the other.
 *
 * One date format on a page: `dataset_version` is stamped with dots, so its
 * visible text, like its `datetime` attribute and the footer, takes
 * `formatDatasetDay`'s dashed form. The version string in the dataset is untouched.
 */
function drawDatesFacts(dataset: Dataset, facts: DatasetFacts<PackageTypes>): string {
  const { newestValueChanged: changed, watchRun: { lastRun } } = facts;
  return `<dl class="facts facts-dates">
        ${drawDayFact(DATASET_VERSION, formatDatasetDay(dataset.dataset_version))}
        <div><dt>${escapeHtml(SCHEMA_VERSION)}</dt><dd>${escapeHtml(dataset.schema_version)}</dd></div>
        ${drawDayFact(NEWEST_VALUE_CHANGED, changed)}${
    // The run, stated as its own fact beside the one it is not — and taken
    // from the same `lastRun` the sentence below prints, so no render can show
    // a page whose list and whose prose disagree about the last check. A run
    // the state does not have prints nothing at all, as that sentence does.
    lastRun ? `
        ${drawDayFact(LAST_CHECKED, lastRun)}` : ""
  }
      </dl>`;
}

/** What the dataset holds today: its dates, then its counts. */
function drawHoldsSection(context: DataPageContext): string {
  const { dataset, facts } = context;
  const { counts } = facts;
  return `<section class="answer" aria-labelledby="holds-h">
      <h2 class="label" id="holds-h">${escapeHtml(HOLDS_HEADING)}</h2>
      ${drawDatesFacts(dataset, facts)}
      <dl class="facts facts-counts">
        <div><dt>${escapeHtml(QUOTED_VALUES)}</dt><dd>${escapeHtml(sayQuotedValuesCount(counts.quotedValues))}</dd></div>
        <div><dt>${escapeHtml(SENTENCES_OF_OURS)}</dt><dd>${counts.prose.ours}, ${escapeHtml(PROSE_OURS_TAIL)}</dd></div>
      </dl>
      <dl class="facts facts-wide">
        <div><dt>${escapeHtml(ROUTES_TERM)}</dt><dd>${escapeHtml(sayRoutesCount(counts.scored, counts.quotedOnly, counts.countries))}</dd></div>
      </dl>
    </section>`;
}

/** The dataset's upkeep: no longer updated, the watch's last run and, where it missed sources, the exception. */
function drawUpkeep(run: WatchRun<PackageTypes>): string {
  const { lastRun } = run;
  const clause = unreadClause(run.unread);
  return `${escapeHtml(NO_LONGER_UPDATED_CLAIM)}${
    lastRun ? ` — ${escapeHtml(LAST_RUN)} <b><time datetime="${escapeAttribute(lastRun)}">${escapeHtml(lastRun)}</time></b>` : ""
  }.${
    // The exception, on the day there is one and on no other: an unread
    // source can back values on live pages. The date it names is the
    // sources', so it is marked up like every other date on the site — which
    // is why the clause hands it over apart from its words.
    clause ? ` ${escapeHtml(clause.before)}<b><time datetime="${escapeAttribute(clause.since)}">${
      escapeHtml(clause.since)}</time></b>${escapeHtml(clause.after)}` : ""
  } ${escapeHtml(FRESHNESS_HUMAN_HAND)}`;
}

/** What checks the dataset: the four gates, the counter, the translation policy and its upkeep. */
function drawChecksSection(context: DataPageContext): string {
  const { facts } = context;
  const { prose } = facts.counts;
  return `<section class="rules" aria-labelledby="checks-h">
      <h2 class="label" id="checks-h">${escapeHtml(CHECKS_HEADING)}</h2>
      <p>${escapeHtml(GATES_LEAD)}</p>
      <ul class="checks">
        <li><b>${escapeHtml(SCHEMA_VALIDATION)}</b> — ${escapeHtml(SCHEMA_VALIDATION_LINE)}</li>
        <li><b>${escapeHtml(QUOTE_FIDELITY)}</b> — ${escapeHtml(QUOTE_FIDELITY_LINE)}</li>
        <li><b>${escapeHtml(WATCH_COVERAGE)}</b> — ${escapeHtml(WATCH_COVERAGE_LINE)}</li>
        <li><b>${escapeHtml(PROSE_PROVENANCE)}</b> — ${
    escapeHtml(sayProseProvenanceLine(sayProseProvenanceCounts(prose.with_provenance, prose.ours, prose.declared_unsourced)))}</li>
      </ul>
      <p class="lede">${escapeHtml(TRAFFIC_COUNTER_NOTE)}</p>
      <p class="lede">${escapeHtml(TRANSLATION_POLICY)}</p>
      <p class="lede">${drawUpkeep(facts.watchRun)}</p>
    </section>`;
}

/** One country's routes, each as its own JSON with its route page's stamp. */
function drawCountryJsonLinks(facts: DatasetFacts<PackageTypes>, country: Country): string {
  return `
      <nav class="jsonlinks" aria-label="${escapeAttribute(sayCountryAsJsonLabel(phraseOf(country.code)))}">
        <b class="label">${escapeHtml(phraseOf(country.code))}</b>${country.routes.map((route) => `
        <a class="tap-min" href="${escapeAttribute(resolveSiteUrl(composeRouteJsonPath(country, route)))}">${escapeHtml(route.name)}<small>${
    escapeHtml(sayReadOn(findRouteFacts(facts, route).stamp))}</small></a>`).join("")}
      </nav>`;
}

/** Where to take the dataset: the downloads, the licence, and every route's own JSON. */
function drawTakeSection(context: DataPageContext): string {
  const { dataset, facts } = context;
  return `<section class="data" aria-labelledby="take-h">
      <h2 class="label" id="take-h">${escapeHtml(TAKE_HEADING)}</h2>
      <nav aria-label="${escapeAttribute(DOWNLOADS_LABEL)}">
        <a class="tap-min" href="${escapeAttribute(resolveSiteUrl(DATASET_JSON_PATH))}">${escapeHtml(WHOLE_DATASET_AS_JSON)}</a>
        <a class="tap-min" href="${escapeAttribute(resolveSiteUrl(COUNTRIES_JSON_PATH))}">${escapeHtml(COUNTRIES_JSON_LINK)}</a>
        <a class="tap-min" href="${escapeAttribute(REPO_DATA)}" target="_blank" rel="noopener">${escapeHtml(DATASET_ON_GITHUB)}</a>
        <a class="tap-min" href="${escapeAttribute(resolveSiteUrl(FEEDBACK_PATH))}">${escapeHtml(WRONG_DOOR_LABEL)}</a>
      </nav>
      <p class="lede">${escapeHtml(sayReuseUnder(DATA_LICENCE_FULL))} ${escapeHtml(SERVED_ON_ITS_OWN)}</p>
      ${dataset.countries.map((country) => drawCountryJsonLinks(facts, country)).join("")}
    </section>`;
}

/**
 * The watch's last run and the sources it could not read are the two facts on
 * this page that move without a person, and they come from `state`, the
 * watch's state the page is built on: the live one, which is what the build
 * does, or a copy that carries another run, so a render can be asked about a
 * run other than today's.
 */
export function makeDataPage(dataset: Dataset, state: WatchState): BuiltPage {
  const facts = reckonDatasetFacts(datasetFactsReads, dataset, state);
  const { counts } = facts;
  const context: DataPageContext = { dataset, facts };
  const title = DATA_PAGE_TITLE;
  const metaDescription = sayDataMetaDescription(counts.scored, counts.quotedOnly, counts.countries);
  // The one page that IS the dataset says so in the vocabulary a dataset
  // index reads. It is a data block, not a program — but the policy names it
  // anyway, so nothing in this site's head is unaccounted for.
  const ld = drawDatasetLd(dataset, DATA_PATH, facts);
  const content = `${drawDataMasthead(context)}

  <main>
    ${drawHoldsSection(context)}

    ${drawChecksSection(context)}

    ${drawTakeSection(context)}
  </main>`;
  const html = drawFramedPage(dataset, {
    title, meta: { description: metaDescription, path: DATA_PATH, kind: "website" },
    headTags: [`<script type="application/ld+json">${ld}</script>`], css: DATA_PAGE_RULES,
    place: { here: DATA_PATH }, facts, content,
  });
  return { path: DATA_PATH, title, description: metaDescription, html };
}

/**
 * The old address, kept working.
 *
 * `/status` is linked from nowhere on the site, but a URL that has been shared
 * is a promise: it says where the page went, links there, and sends a
 * browser after it. A static host has no redirect to offer, so the page is the
 * redirect — and it names its destination in words, for a reader whose browser
 * ignores the refresh. Its stamp and its footer come from `state`'s reckoning
 * of the dataset's facts, the page's it points to.
 */
export function makeStatusAlias(dataset: Dataset, state: WatchState): BuiltPage {
  const facts = reckonDatasetFacts(datasetFactsReads, dataset, state);
  const target = resolveSiteUrl(DATA_PATH);
  const title = STATUS_ALIAS_TITLE;
  const content = `<header class="masthead masthead-with-stamps">
    <div>
      <h1>${drawMovedHeading(`<a class="tap" href="${escapeAttribute(target)}">${escapeHtml(THE_DATA)}</a>`)} <em>${escapeHtml(TAGLINE)}</em></h1>
      <p class="lede">${escapeHtml(STATUS_ALIAS_LEDE)}</p>
    </div>
    ${drawRulesReadStampPair(facts.readRange.newest)}
  </header>`;
  const headTags = [
    `<meta http-equiv="refresh" content="0; url=${escapeAttribute(target)}">`,
    `<link rel="canonical" href="${escapeAttribute(composeAbsoluteUrl(DATA_PATH))}">`,
    '<meta name="robots" content="noindex, follow">',
  ];
  return {
    path: STATUS_PATH,
    title,
    description: sayStatusAliasDescription(composeAbsoluteUrl(DATA_PATH)),
    html: drawFramedPage(dataset, { title, headTags, facts, content }),
  };
}

/** The vocabulary the passport question is built from, as the site serves it. */
export const makeCountriesJson = (): unknown => countryVocabulary;
