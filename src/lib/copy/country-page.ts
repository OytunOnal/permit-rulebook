// @level presentation
/**
 * A country page's own words (`lib/country-page.ts`).
 *
 * Every word a reader reads lives in this folder, one file per screen or
 * part (CODING_STANDARDS.md, Rules).
 */
import { PRODUCT_NAME } from "./frame.js";

/**
 * A country page's heading: what the reader can do there, before answering
 * anything. `country` is the country's phrase where it opens a sentence.
 */
export const composeCountryHeadline = (country: string, total: number, asked: number): string =>
  `${country}: ${total} ${total === 1 ? "route" : "routes"}. The checker asks about ${asked}.`;

/**
 * The country page's words for the routes the checker does not ask about: the
 * section heading, the lede's sentences, the lists' labels and the note under
 * the button. The heading is the scope line's own verb, cut down to what a
 * heading carries, so the heading, the card under it and the page it opens
 * say the same thing.
 */
export const QUOTED_ONLY_HEADING = "Quoted here, not checked";
export const LISTED_WITH_THE_REASONS = "listed with the reasons"; // the lede's link to what is left out, after the routes not asked about
/** `routes` is the count in words ("two routes"); `door` the link, already HTML. */
export const composeNotAskedBelowLine = (routes: string, door: string): string =>
  `Below them, ${routes} the checker does not ask about; what is left out altogether is ${door}.`;
/** `routes` is the count in words, opening the sentence ("Two routes"). */
export const composeNotAskedLede = (routes: string, count: number): string =>
  `${routes} we hold the rules for and the checker does not ask about. Each page states them as the authority does, `
  + `with the day we read them, and asks you nothing; the checker never offers ${count === 1 ? "it" : "them"}.`;
export const composeAskedRoutesLabel = (country: string): string => `The routes in ${country} the checker asks about`;
export const composeNotAskedRoutesLabel = (country: string): string => `Routes in ${country} the checker does not ask about`;
export const RESULT_NAMES_ASKED_ROUTES = // the note under the button where some routes are not asked about
  "The result names which of the routes the checker asks about fit; the ones it does not ask about never appear in it.";

/**
 * The rest of a country page's own words: its title, what a link preview
 * reads about it, the lede's opening, the line for a country whose routes the
 * checker asks about all of, and the note under the button there. `country` is
 * the country's phrase within a sentence; `door` a link, already HTML.
 */
export const composeCountryPageTitle = (country: string): string => `Work permits in ${country} · ${PRODUCT_NAME}`;
/** `listed` names the routes, the first few and how many more. */
export const composeCountryPageDescription = (count: number, country: string, listed: string): string =>
  `The ${count} work-permit routes we hold rules for in ${country}: ${listed} — each with the authority's own `
  + "sentence for every value and the day it was read.";
export const composeCountryLedeOpen = (country: string): string =>
  `Every employment route ${country} publishes that a rule can decide, each on its own page with the authority's `
  + "sentences and the day we read them.";
export const LISTED_WITH_THEIR_REASONS = "listed with their reasons"; // the lede's link to the discretion routes left out
export const composeDiscretionLeftOutLine = (door: string): string => `Routes that turn on an official's discretion are ${door}, not here.`;
export const RESULT_NAMES_FITTING_ROUTES = "The result names which of these routes fit."; // the note under the button where all are asked about
export const ANSWERED_ON_THIS_DEVICE = "Answered on this device only."; // the note under the button, before what the result names
/**
 * A route card's figure label, by what the route turns on: what money means on
 * it, as its field says, its points, or no number at all; and the word before
 * the lowest of several amounts.
 */
export const FUNDS_TO_SHOW = "funds to show"; // a threshold on funds: what you must be able to show you have
export const SALARY_THRESHOLD = "salary threshold"; // any other threshold: what a job pays you
export const POINTS_NEEDED = "points needed"; // a points route's label
export const NO_SALARY_THRESHOLD = "no salary threshold"; // a route that asks for no number
export const LOWEST_OF_SEVERAL = "from "; // before the lowest of several amounts

/** A link preview's list of routes, cut short: the first few, `listed`, and how many more. */
export const composeListedAndMore = (listed: string, more: number): string => `${listed} and ${more} more`;
