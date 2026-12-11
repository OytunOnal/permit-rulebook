// @level presentation
import { phraseOf, joinAnd, reckonAskingRoutes, type Dataset, type OpenRoute, type Profile } from "permit-rulebook-data";
import { ASKED_FOR, ASKED_FOR_COUNTS_JOIN, composeAskedForFirstCount, composeAskedForNextCount, renderAskedForRoute } from "../../copy/interview.js";
import { countryOf } from "../../countries.js";
import { type Glossary, pageGlossary } from "../../gloss.js";
import { escapeHtml, escapeAttribute } from "../../escape-html.js";
import type { QuestionScreen } from "./question-screen.js";

/** Up to this many routes the asked-for line names; above it, it counts. */
const NAMED_UP_TO = 2;

/**
 * The asked-for line (#139; GLOSSARY.md): the routes the question is asked
 * for, drawn when they are fewer than the open routes.
 *
 * Both lists are the engine's own asking reckoning, so the line can never
 * name a route that does not read the answer; this only compares them and
 * draws names or counts. The question is reckoned without its own answer, so
 * a question reopened with the pencil names what it would be asked for had
 * it not been answered (spec #133, decision 7).
 */
export function renderAskedForLine({ dataset, answers, question, glossary }: QuestionScreen): string {
  const unanswered: Profile = { ...answers };
  delete unanswered[question.field];
  const { asked_for: askedFor, open } = reckonAskingRoutes(dataset, unanswered, question.field);
  if (askedFor.length === 0 || askedFor.length === open.length) return "";
  const body = askedFor.length <= NAMED_UP_TO
    ? renderNamedRoutes(dataset, askedFor, glossary ?? pageGlossary())
    : renderCountedRoutes(askedFor);
  return `<p class="asked-for" data-asked-for>${escapeHtml(ASKED_FOR)} ${body}</p>`;
}

/** Each route by its card's name, through the screen's "§" expansion, and
 * its country's name; each name carries its route's mark. */
function renderNamedRoutes(dataset: Dataset, routes: OpenRoute[], glossary: Glossary): string {
  return joinAnd(routes.map(({ route, country }) => renderAskedForRoute(
    `<span data-route="${escapeAttribute(route.id)}" data-country="${escapeAttribute(country)}">${escapeHtml(glossary.section(route.name))}</span>`,
    escapeHtml(countryOf(dataset, country).name),
  )));
}

/** How many routes per country, in the dataset's order of countries; each
 * count carries its country's mark. */
function renderCountedRoutes(routes: OpenRoute[]): string {
  const perCountry = new Map<string, number>();
  for (const { country } of routes) perCountry.set(country, (perCountry.get(country) ?? 0) + 1);
  return [...perCountry].map(([country, count], i) => {
    const place = phraseOf(country);
    const words = i === 0 ? composeAskedForFirstCount(count, place) : composeAskedForNextCount(count, place);
    return `<span data-country="${escapeAttribute(country)}" data-routes="${escapeAttribute(String(count))}">${escapeHtml(words)}</span>`;
  }).join(ASKED_FOR_COUNTS_JOIN);
}
