// @level domain

/**
 * What these lookups read of a dataset: its countries, each by its code. A
 * shape and not the data package's types, so the domain level imports nothing
 * outside the project; the caller's dataset gives its own country type back.
 */
type CodedCountries<C extends { code: string }> = { countries: readonly C[] };

/**
 * The dataset's country for a code. Every route the engine names carries a
 * country of the dataset, so a code the dataset lacks is a fault, and it
 * throws: a screen never draws a bare code where a country's name belongs.
 */
export function findCountry<C extends { code: string }>(dataset: CodedCountries<C>, code: string): C {
  const country = dataset.countries.find((c) => c.code === code);
  if (!country) throw new Error(`no country ${JSON.stringify(code)} in the dataset`);
  return country;
}

/**
 * The dataset's country for a destination answer, the country's code in lower
 * case; undefined for an answer no one country gives, such as "all", since an
 * answer is the reader's and not every answer is a country.
 */
export function findCountryByAnswer<C extends { code: string }>(dataset: CodedCountries<C>, answer: string): C | undefined {
  return dataset.countries.find((c) => c.code.toLowerCase() === answer);
}
