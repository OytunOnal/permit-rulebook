import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { datasetLd } from "../src/lib/dataset-ld.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { DATA_PATH, watchState } from "../src/lib/site.js";
import { FLAG_READ_WITHIN, FRESHNESS_HUMAN_HAND } from "../src/lib/copy/data-page.js";
import { countryPages } from "../src/lib/country-page.js";
import { dataPage } from "../src/lib/data-page.js";
import { interviewPage } from "../src/lib/interview-page.js";
import { routePages } from "../src/lib/route-page/route-page.js";
import { watchStateAt } from "./watch-state-at.js";
import { warnBuildNotTested, whyNoBuild } from "./why-no-build.js";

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
const ds = dataset as Dataset;
const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
// Nothing dated is read off these pages; the pinned run only keeps a data update from moving them.
const FROZEN = watchStateAt("2026-09-15");
/** Why the built site cannot be read here, or null when it can. */
const noBuild = whyNoBuild("dist/");
if (noBuild) warnBuildNotTested("the built downloads and the built pages' policy", noBuild);

describe("the data page's Dataset block", () => {
  const raw = datasetLd(ds, DATA_PATH);
  const ld = JSON.parse(raw) as Record<string, unknown>;

  it("is valid JSON that cannot close its own script element", () => {
    expect(raw).not.toContain("<");
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@type"]).toBe("Dataset");
  });

  it("carries what a dataset index requires: a name, a description, a licence and a download", () => {
    expect(String(ld.name).length).toBeGreaterThan(20);
    // Google asks for 50 characters or more; a description shorter than that
    // is a title wearing a description's name.
    expect(String(ld.description).length).toBeGreaterThan(50);
    expect(ld.license).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(ld.isAccessibleForFree).toBe(true);
    expect(Array.isArray(ld.distribution)).toBe(true);
  });

  it.skipIf(noBuild !== null)("promises no download the build does not emit", () => {
    const dist = ld.distribution as { contentUrl: string; encodingFormat: string }[];
    expect(dist.length).toBeGreaterThan(0);
    for (const d of dist) {
      expect(d.encodingFormat).toBe("application/json");
      const path = new URL(d.contentUrl).pathname;
      expect(existsSync(root(`dist${path}`)), `${d.contentUrl} is offered but not built`).toBe(true);
      JSON.parse(readFileSync(root(`dist${path}`), "utf8")); // and it is JSON
    }
  });

  /**
   * The promise a crawler carries is the page's own: both sentences that say
   * how soon a flag is read compose that time from one constant, so neither
   * can move without the other (#62; Standards review of #64). The time is the
   * data repository's clock's, and is pinned with its source.
   */
  it("carries the page's own promise of how soon a flag is read", () => {
    expect(String(ld.description)).toContain(FLAG_READ_WITHIN);
    expect(FRESHNESS_HUMAN_HAND).toContain(FLAG_READ_WITHIN);
    // permit-rulebook-data, src/watch/overdue.ts: OVERDUE_AFTER_DAYS = 2.
    expect(FLAG_READ_WITHIN).toBe("within two days");
  });

  it("states the same day and the same version as the page", () => {
    expect(ld.dateModified).toBe(reckonDatasetFacts(ds, watchState).readRange.newest);
    expect(ld.version).toBe(ds.dataset_version);
  });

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
  it("covers the same countries as the page, each a Place — the type Google's parser reads", () => {
    const places = ld.spatialCoverage as { "@type": string; name: string }[];
    expect(places).toEqual(ds.countries.map((c) => ({ "@type": "Place", name: c.name })));
    for (const p of places) expect(p["@type"], `${p.name} is typed ${p["@type"]}`).not.toBe("Country");
  });

  it("is in the data page, as JSON", () => {
    const html = dataPage(ds, FROZEN).html;
    const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(block, "the data page carries no Dataset block").not.toBeNull();
    JSON.parse(block![1]!);
  });

  /**
   * The block is a data block, not a program: the parser never prepares it and
   * `script-src` never sees it (measured — see `tests/csp.test.ts`). So the
   * policy this page ships is the same policy every other page ships, and that
   * is what is asserted here: structured data did not fork the site's one
   * security policy into two. Read off the build, the one place the policy is
   * written: the suite draws none.
   */
  it.skipIf(noBuild !== null)("the built data page ships the same policy as the built home page", () => {
    const policyOf = (page: string) =>
      readFileSync(root(page), "utf8").match(/Content-Security-Policy" content="([^"]*)"/)?.[1] ?? "";
    expect(policyOf("dist/index.html"), "precondition: the built home page carries a policy").not.toBe("");
    expect(policyOf("dist/data/index.html")).toBe(policyOf("dist/index.html"));
  });

  it("is on the data page and nowhere else", () => {
    const home = interviewPage(ds, FROZEN);
    const pages = {
      "/": home.head + home.body + home.closing,
      "/germany": countryPages(ds, FROZEN).find((p) => p.path === "/germany")!.html,
      "/germany/eu-blue-card-general": routePages(ds, FROZEN).find((p) => p.path === "/germany/eu-blue-card-general")!.html,
    };
    for (const [page, html] of Object.entries(pages))
      expect(html, page).not.toContain("application/ld+json");
  });
});
