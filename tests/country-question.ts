import { DESTINATION_FIELD, SITUATION_FIELD, remainingQuestions } from "permit-rulebook-data";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** The country question, as the four-country path reaches it: third, after the situation. */
export const findCountryQuestion = () =>
  remainingQuestions(SHIPPED_DATASET, { [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: "research" })[0]!;
