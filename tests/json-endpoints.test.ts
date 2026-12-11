import { describe, expect, it } from "vitest";
import type { APIContext } from "astro";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { GET as countriesGet } from "../src/pages/countries.json.js";
import { GET as datasetGet } from "../src/pages/dataset.json.js";
import { GET as routeGet, getStaticPaths } from "../src/pages/[country]/[route].json.js";
import { makeCountriesJson } from "../src/lib/make-data-page.js";

/**
 * The site's three JSON doors answer alike: the value pretty-printed with two
 * spaces, one trailing newline, served as UTF-8 JSON. A consumer diffing two
 * downloads, or a crawler reading the type, meets the same form at each.
 */
async function expectJsonAnswer(response: Response, value: unknown): Promise<void> {
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(await response.text()).toBe(`${JSON.stringify(value, null, 2)}\n`);
}

describe("json endpoints", () => {
  it("serves the dataset as pretty-printed UTF-8 JSON", async () => {
    await expectJsonAnswer(await datasetGet({} as APIContext), rawDataset);
  });

  it("serves the country vocabulary as pretty-printed UTF-8 JSON", async () => {
    await expectJsonAnswer(await countriesGet({} as APIContext), makeCountriesJson());
  });

  it("serves each route's data as pretty-printed UTF-8 JSON", async () => {
    const [first] = await getStaticPaths();
    if (first === undefined) throw new Error("getStaticPaths returned no route to serve");
    await expectJsonAnswer(await routeGet({ props: first.props } as unknown as APIContext), first.props.json);
  });
});
