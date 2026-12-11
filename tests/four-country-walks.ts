/**
 * What the named-country headline suite and its browser walk
 * (`named-country-headline.test.ts`, `named-country-walk.test.ts`) read: the
 * shipped dataset, the four-country answers, the France researcher's words,
 * and the critique's two walks through question 3.
 */
import dataset from "permit-rulebook-data/data/dataset.json";
import {
  DESTINATION_FIELD, SITUATION_FIELD, joinOr, possessiveAtStartOf, type Dataset, type Profile,
} from "permit-rulebook-data";
import { SITUATION_COUNTRY_FIELD } from "../src/lib/situations.js";
import { answerWordsOf, countryNamed } from "./verdict-cards.js";

export const ds = dataset as unknown as Dataset;

/** The four-country answers for a situation and the country the reader named at question 3. */
export const fourCountry = (situation: string, country: string): Profile =>
  ({ [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: situation, [SITUATION_COUNTRY_FIELD]: country });

/** A route's name in the shipped dataset, by its id; an id the dataset lacks fails the case. */
function routeNamed(id: string): string {
  const route = ds.countries.flatMap((c) => c.routes).find((r) => r.id === id);
  if (!route) throw new Error(`no route ${id} in the dataset`);
  return route.name;
}

/** The France researcher's words, from the shipped dataset: the country, the
 * situation, the quoted route, and what France's scored routes take instead. */
export const frenchResearcherWords = {
  country: countryNamed("FR"),
  opening: possessiveAtStartOf("FR"),
  situation: answerWordsOf(SITUATION_FIELD, "research"),
  route: routeNamed("fr-talent-chercheur"),
  steps: joinOr([answerWordsOf(SITUATION_FIELD, "offer"), answerWordsOf(SITUATION_FIELD, "ict")]),
};

/** The critique's walk to nothing open: all four, research, France at
 * question 3, no qualification, a Turkish passport, no Dutch graduation, no
 * top-200 degree. */
export const WALKED_TO_NOTHING_OPEN: Profile = {
  ...fourCountry("research", "fr"), citizenship: "TR", qualification: "none", nl_recent_grad: "no", top200_grad: "no",
};
/** The same walk with a recognised degree, some German and the funds: Germany's Opportunity Card opens. */
export const WALKED_TO_A_GERMAN_ROUTE: Profile = {
  ...fourCountry("research", "fr"), citizenship: "TR", qualification: "degree", recognition_de: "recognized",
  nl_recent_grad: "no", top200_grad: "no", german: "a1", funds_eur_month: "band_1",
};
