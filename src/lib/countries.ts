// @level domain
import type { Country, Dataset } from "permit-rulebook-data";

/**
 * The dataset's country for a code. Every route the engine names carries a
 * country of the dataset, so a code the dataset lacks is a fault, and it
 * throws: a screen never draws a bare code where a country's name belongs.
 */
export function countryOf(dataset: Dataset, code: string): Country {
  const country = dataset.countries.find((c) => c.code === code);
  if (!country) throw new Error(`no country ${JSON.stringify(code)} in the dataset`);
  return country;
}

/**
 * The dataset's country for a destination answer, the country's code in lower
 * case; undefined for an answer no one country gives, such as "all", since an
 * answer is the reader's and not every answer is a country.
 */
export function findCountryByAnswer(dataset: Dataset, answer: string): Country | undefined {
  return dataset.countries.find((c) => c.code.toLowerCase() === answer);
}
