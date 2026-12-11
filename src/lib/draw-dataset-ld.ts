// @level presentation
import type { Dataset } from "permit-rulebook-data";
import type { DatasetFacts } from "./dataset-facts/reckon-dataset-facts.js";
import type { PackageTypes } from "./data-package.js";
import { COUNTRIES_JSON_PATH, DATASET_JSON_PATH, REPO_DATA, composeAbsoluteUrl } from "./site.js";
import { DATA_LICENCE_NAME, OWNER } from "./copy/frame.js";
import {
  COUNTRIES_DOWNLOAD_NAME, DATASET_KEYWORDS, sayDatasetDescription, sayDatasetName, sayWholeDatasetDownloadName,
} from "./copy/data-page.js";

/**
 * The data page's structured description of the dataset, for the machines that
 * read one.
 *
 * Why this and nothing else: the product publishes an open dataset, and a
 * dataset has its own index (Google's Dataset Search) that reads
 * `schema.org/Dataset` and nothing simpler. A search engine cannot infer a
 * licence, a coverage or a download from prose.
 *
 * Every field below is a fact this repository already holds — the licence the
 * LICENSE file grants, the countries in the dataset, the version it carries,
 * the dataset's newest read day, and the two endpoints the build actually
 * emits. Nothing is asserted for the crawler's benefit that a reader could not
 * check on the same page.
 *
 * The canonical licence URL is Creative Commons' own, not our copy of the text:
 * the identifier is what a machine matches on, and a link to a file in a
 * repository identifies nothing.
 */
const CC_BY_4 = "https://creativecommons.org/licenses/by/4.0/";

/**
 * The countries the dataset covers, as places. `Place`, not `Country`.
 * `Country` is the exact schema.org type and a `Place` by inheritance, but
 * Google's Dataset parser reads `spatialCoverage` as Text or as
 * `{"@type": "Place"}` and flags anything else as an invalid object type. A
 * type the reader discards takes the only geographic fact here with it; `Place`
 * keeps the name a name.
 */
function listCoveredPlaces(countries: string[]): { "@type": "Place"; name: string }[] {
  return countries.map((name) => ({ "@type": "Place", name }));
}

/** The two endpoints the build emits, as downloads of the dataset. */
function listDatasetDownloads(): Record<string, string>[] {
  return [
    {
      "@type": "DataDownload",
      name: sayWholeDatasetDownloadName(DATA_LICENCE_NAME),
      encodingFormat: "application/json",
      contentUrl: composeAbsoluteUrl(DATASET_JSON_PATH),
    },
    {
      "@type": "DataDownload",
      name: COUNTRIES_DOWNLOAD_NAME,
      encodingFormat: "application/json",
      contentUrl: composeAbsoluteUrl(COUNTRIES_JSON_PATH),
    },
  ];
}

/**
 * The Dataset block of the page at `path`. `facts` is that page's own
 * reckoning of the dataset's facts, so the block and the page print one day
 * and one count.
 */
export function drawDatasetLd(dataset: Dataset, path: string, facts: DatasetFacts<PackageTypes>): string {
  // The end of the read range: the day the page's "Rules read" stamp prints.
  const read = facts.readRange.newest;
  const countries = dataset.countries.map((c) => c.name);
  // Both numbers, for the same reason the page above prints both: a route the
  // product scores and a route it quotes without scoring are two different
  // things to anyone consuming this, and one total would let the second pass
  // as the first.
  const { counts } = facts;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: sayDatasetName(countries.join(", ")),
    // Words, so the copy module's: a person reads them in the index's result,
    // and the last sentence says, as the page does, that the dataset is no
    // longer updated.
    description: sayDatasetDescription(counts),
    url: composeAbsoluteUrl(path),
    sameAs: REPO_DATA,
    version: dataset.dataset_version,
    license: CC_BY_4,
    isAccessibleForFree: true,
    creator: { "@type": "Person", name: OWNER },
    dateModified: read,
    keywords: [...DATASET_KEYWORDS, ...countries],
    spatialCoverage: listCoveredPlaces(countries),
    distribution: listDatasetDownloads(),
  };
  // Two characters can end a script element early from inside a string; the
  // dataset's own text is a stranger to this file, and this is the one place
  // JSON meets HTML.
  return JSON.stringify(ld, null, 2).replace(/</g, "\\u003c");
}
