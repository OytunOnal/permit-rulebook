/**
 * What both halves of s26's suite (`named-country-headline.test.ts`, `s26-walk.test.ts`)
 * read: the four-country answers, and the critique's two walks through
 * question 3.
 */
import { DESTINATION_FIELD, SITUATION_FIELD, type Profile } from "permit-rulebook-data";
import { SITUATION_COUNTRY_FIELD } from "../src/lib/situations.js";

/** The four-country answers for a situation and the country the reader named at question 3. */
export const fourCountry = (situation: string, country: string): Profile =>
  ({ [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: situation, [SITUATION_COUNTRY_FIELD]: country });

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
