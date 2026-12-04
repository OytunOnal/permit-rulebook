// @level domain
import {
  DUTCH_OFFER_ON_FOUR, FRENCH_OFFER_NO_STEPS, FRENCH_OFFER_TWO_STEPS, GERMAN_OFFER_ON_FOUR, GERMAN_OFFER_ON_ONE,
} from "../../seeded-results.mjs";

/**
 * Screens the page draws rather than the build emits, each with the record
 * that produces it. A record is written, the page is reloaded, and what the
 * reader actually taps is measured. Each record answers every question the
 * interview asks on the way, so the page reloads onto the result. A third
 * entry names the controls of `REQUIRED_CONTROLS` the result draws, so they
 * are among the controls measured: one drawn without them fails.
 */
export const SEEDS = [
  ["/ (results, one country)", GERMAN_OFFER_ON_ONE],
  ["/ (results, all four countries)", GERMAN_OFFER_ON_FOUR, ["Steps line", "More quotes control"]],
  // Short Tallies draw one-line country headers here, and a job offer in the
  // Netherlands gathers Germany's routes into a Fold, so the floor is measured
  // on one-line country headers and on a Fold's header; its Steps line links
  // to two countries' steps.
  ["/ (results, all four countries, job offer in the Netherlands)", DUTCH_OFFER_ON_FOUR, ["Steps line", "More quotes control"]],
  // The Algerian notice's Learn link, a foot link longer than a phone's line,
  // wraps here; its Steps line is a one-country result's single link.
  ["/ (results, France, Algerian passport)", FRENCH_OFFER_TWO_STEPS, ["Steps line", "More quotes control"]],
  // A reader who does not know whether the employer is innovative meets the
  // talent card's Learn link, which wraps here.
  ["/ (results, France, a Learn link)", FRENCH_OFFER_NO_STEPS],
];
