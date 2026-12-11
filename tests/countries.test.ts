import { describe, expect, it } from "vitest";
import { findCountry } from "../src/lib/countries.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * One lookup for a country's name, on the question card and on the verdict:
 * a code the dataset lacks throws rather than drawing the bare code.
 */
describe("a country is looked up by its code", () => {
  it("each of the dataset's codes finds its own country", () => {
    for (const country of SHIPPED_DATASET.countries) expect(findCountry(SHIPPED_DATASET, country.code)).toBe(country);
  });

  it("a code the dataset lacks throws", () => {
    const missing = "XX";
    expect(SHIPPED_DATASET.countries.some((c) => c.code === missing), "the dataset has the code this case calls missing").toBe(false);
    expect(() => findCountry(SHIPPED_DATASET, missing)).toThrow(/XX/);
  });
});
