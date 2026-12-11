import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { drawDatasetLd } from "../src/lib/dataset-ld.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { DATA_PATH } from "../src/lib/site.js";
import { FLAG_READ_WITHIN, FRESHNESS_HUMAN_HAND } from "../src/lib/copy/data-page.js";
import { buildCountryPages } from "../src/lib/country-page.js";
import { buildDataPage } from "../src/lib/data-page.js";
import { buildRoutePages } from "../src/lib/route-page/route-page.js";
import { LD_JSON_BLOCK, POLICY_TAG, drawHomeDocument } from "./reader-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { warnBuildNotTested, sayWhyNoBuild } from "./why-no-build.js";

/**
 * The data page tells a dataset index what it is holding.
 *
 * A search engine reads prose as prose: nothing in "23 routes, quoted and
 * dated" says licence, coverage, version or download. `schema.org/Dataset` is
 * the vocabulary that does, and Google's Dataset Search indexes it — the one
 * place this product's shape is an advantage rather than a niche.
 *
 * Every field is checked against the thing it claims, because a claim to a
 * crawler that the site cannot honour is worse than no claim: the download
 * URLs must be files the build actually emits, and the date must be the date
 * the page itself prints.
 */
const dataset = rawDataset as Dataset;
const resolveFromRoot = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
/** Why the built site cannot be read here, or null when it can. */
const noBuild = sayWhyNoBuild("dist/");
if (noBuild) warnBuildNotTested("the built downloads and the built pages' policy", noBuild);
const blockText = drawDatasetLd(dataset, DATA_PATH, reckonDatasetFacts(datasetFactsReads, dataset, PINNED_WATCH_STATE));
const block = JSON.parse(blockText) as Record<string, unknown>;

/** Checks the block names, describes, licenses and offers the dataset. */
function expectWhatADatasetIndexRequires(): void {
  expect(String(block.name).length).toBeGreaterThan(20);
  // Google asks for 50 characters or more; a description shorter than that
  // is a title wearing a description's name.
  expect(String(block.description).length).toBeGreaterThan(50);
  expect(block.license).toBe("https://creativecommons.org/licenses/by/4.0/");
  expect(block.isAccessibleForFree).toBe(true);
  expect(Array.isArray(block.distribution)).toBe(true);
}

/** Checks every download the block offers is a JSON file the build emits. */
function expectOnlyBuiltDownloads(): void {
  const distributions = block.distribution as { contentUrl: string; encodingFormat: string }[];
  expect(distributions.length).toBeGreaterThan(0);
  for (const distribution of distributions) {
    expect(distribution.encodingFormat).toBe("application/json");
    const path = new URL(distribution.contentUrl).pathname;
    expect(existsSync(resolveFromRoot(`dist${path}`)), `${distribution.contentUrl} is offered but not built`).toBe(true);
    JSON.parse(readFileSync(resolveFromRoot(`dist${path}`), "utf8")); // and it is JSON
  }
}

/**
 * The promise a crawler carries is the page's own: both sentences that say
 * how soon a flag is read compose that time from one constant, so neither
 * can move without the other (#62; Standards review of #64). The time is the
 * data repository's clock's, and is pinned with its source.
 */
function expectThePagesFlagPromise(): void {
  expect(String(block.description)).toContain(FLAG_READ_WITHIN);
  expect(FRESHNESS_HUMAN_HAND).toContain(FLAG_READ_WITHIN);
  // permit-rulebook-data, src/watch/overdue.ts: OVERDUE_AFTER_DAYS = 2.
  expect(FLAG_READ_WITHIN).toBe("within two days");
}

/**
 * The coverage is the dataset's countries, each typed `Place` and not
 * `Country`. `Country` is the more precise schema.org type and a `Place` by
 * inheritance — and Google's Dataset parser drops it: `spatialCoverage` is
 * read as Text or as `{"@type": "Place"}` and nothing else, and every day
 * since 2026-09-11 Search Console reported the field as an invalid object
 * type (export of 2026-09-16, site #11). A type the only reader discards
 * carries the only geographic fact this block has, so the block says `Place`
 * and keeps the name as a name (s18).
 */
function expectTheCountriesAsPlaces(): void {
  const places = block.spatialCoverage as { "@type": string; name: string }[];
  expect(places).toEqual(dataset.countries.map((country) => ({ "@type": "Place", name: country.name })));
  for (const place of places) expect(place["@type"], `${place.name} is typed ${place["@type"]}`).not.toBe("Country");
}

/** Checks the drawn data page carries the block, and that it parses. */
function expectTheBlockInTheDataPage(): void {
  const html = buildDataPage(dataset, PINNED_WATCH_STATE).html;
  const script = html.match(LD_JSON_BLOCK);
  expect(script, "the data page carries no Dataset block").not.toBeNull();
  JSON.parse(script![1]!);
}

/**
 * The block is a data block, not a program: the parser never prepares it and
 * `script-src` never sees it (measured — see `tests/csp.test.ts`). So the
 * policy this page ships is the same policy every other page ships, and that
 * is what is asserted here: structured data did not fork the site's one
 * security policy into two. Read off the build, the one place the policy is
 * written: the suite draws none.
 */
function expectTheHomePagesPolicyOnTheDataPage(): void {
  const readPolicy = (page: string) =>
    readFileSync(resolveFromRoot(page), "utf8").match(POLICY_TAG)?.[1] ?? "";
  expect(readPolicy("dist/index.html"), "precondition: the built home page carries a policy").not.toBe("");
  expect(readPolicy("dist/data/index.html")).toBe(readPolicy("dist/index.html"));
}

/** Checks the home, a country and a route page carry no structured data block. */
function expectNoBlockOffTheDataPage(): void {
  const pages = {
    "/": drawHomeDocument(PINNED_WATCH_STATE),
    "/germany": buildCountryPages(dataset, PINNED_WATCH_STATE).find((p) => p.path === "/germany")!.html,
    "/germany/eu-blue-card-general": buildRoutePages(dataset, PINNED_WATCH_STATE).find((p) => p.path === "/germany/eu-blue-card-general")!.html,
  };
  for (const [page, html] of Object.entries(pages))
    expect(html, page).not.toContain("application/ld+json");
}

describe("the data page's Dataset block", () => {
  it("is valid JSON that cannot close its own script element", () => {
    expect(blockText).not.toContain("<");
    expect(block["@context"]).toBe("https://schema.org");
    expect(block["@type"]).toBe("Dataset");
  });

  it("carries what a dataset index requires: a name, a description, a licence and a download", () => {
    expectWhatADatasetIndexRequires();
  });

  it.skipIf(noBuild !== null)("promises no download the build does not emit", () => {
    expectOnlyBuiltDownloads();
  });

  it("carries the page's own promise of how soon a flag is read", () => {
    expectThePagesFlagPromise();
  });

  it("states the same day and the same version as the page", () => {
    expect(block.dateModified).toBe(reckonDatasetFacts(datasetFactsReads, dataset, PINNED_WATCH_STATE).readRange.newest);
    expect(block.version).toBe(dataset.dataset_version);
  });

  it("covers the same countries as the page, each a Place — the type Google's parser reads", () => {
    expectTheCountriesAsPlaces();
  });

  it("is in the data page, as JSON", () => {
    expectTheBlockInTheDataPage();
  });

  it.skipIf(noBuild !== null)("the built data page ships the same policy as the built home page", () => {
    expectTheHomePagesPolicyOnTheDataPage();
  });

  it("is on the data page and nowhere else", () => {
    expectNoBlockOffTheDataPage();
  });
});
