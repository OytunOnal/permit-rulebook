import type { Dataset } from "permit-rulebook-data";
import { makeCountryPages } from "../src/lib/make-country-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import {
  drawFramedPage, makeInterviewFrame, type InterviewFrame, type PageInFrame,
} from "../src/lib/frame/framed-page.js";
import { reckonDatasetFacts } from "../src/lib/dataset-facts/reckon-dataset-facts.js";
import { datasetFactsReads } from "../src/lib/data-package.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";

/**
 * What the cases read of the frame, through its entry: the header, the footer
 * and the stylesheet are private to `src/lib/frame/`, so a case reads them off
 * a page the frame draws (#142).
 */

/**
 * A page with nothing of its own in the frame, but for what `page` hands it: the frame alone, as a document.
 * Its facts are the dataset's on the pinned watch state, unless `page` hands its own.
 */
export const drawFrameAlone = (dataset: Dataset, page: Partial<PageInFrame> = {}): string =>
  drawFramedPage(dataset, { title: "", content: "", facts: reckonDatasetFacts(datasetFactsReads, dataset, PINNED_WATCH_STATE), ...page });

/** The interview page's frame, on the dataset's facts on the pinned watch state. */
export const drawInterviewFrameAlone = (dataset: Dataset): InterviewFrame =>
  makeInterviewFrame(dataset, reckonDatasetFacts(datasetFactsReads, dataset, PINNED_WATCH_STATE));

/** The part of `html` from `open` to the end of the first `close` after it. Throws, naming the tag, where either is missing. */
function readPart(html: string, open: string, close: string): string {
  const start = html.indexOf(open);
  if (start < 0) throw new Error(`the page has no ${open}`);
  const end = html.indexOf(close, start);
  if (end < 0) throw new Error(`the page's ${open} has no ${close} after it`);
  return html.slice(start, end + close.length);
}

/** The site header in a page's HTML. Throws where it has none. */
export const readSiteHeader = (html: string): string => readPart(html, '<header class="site-head">', "</header>");

/** The site footer in a page's HTML. Throws where it has none. */
export const readSiteFooter = (html: string): string => readPart(html, '<footer class="site-foot">', "</footer>");

/** The day in a page's "Rules read" stamp. Throws where it has none. */
export function readStampedDay(html: string): string {
  const stamp = /<div class="stamps">[\s\S]*?<time datetime="([^"]*)"/.exec(html);
  if (!stamp) throw new Error("the page carries no stamp");
  return stamp[1]!;
}

/** The rules of a page's first `<style>`. Throws where it has none. */
export const readStyle = (html: string): string => readPart(html, "<style>", "</style>").slice("<style>".length, -"</style>".length);

/**
 * Every rule a route page, a country page and the data page carry, each line
 * once: the frame's sheet and each of the three pages' own rules, for a case
 * about what those pages draw between them.
 */
export function collectPagesRules(dataset: Dataset): string {
  const pages = [makeRoutePage(dataset, listRouteAddresses(dataset)[0]!, PINNED_WATCH_STATE), makeCountryPages(dataset, PINNED_WATCH_STATE)[0]!, makeDataPage(dataset, PINNED_WATCH_STATE)];
  return [...new Set(pages.flatMap((page) => readStyle(page.html).split("\n")))].join("\n");
}
