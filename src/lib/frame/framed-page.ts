// @level presentation
import type { Dataset } from "permit-rulebook-data";
import { escapeHtml } from "../escape-html.js";
import type { DatasetFacts } from "../dataset-facts/reckon-dataset-facts.js";
import type { PackageTypes } from "../data-package.js";
import { HOME_DESCRIPTION, HOME_PREVIEW_TITLE, sayPromise, RULES_READ } from "../copy/frame.js";
import { drawStampPair } from "../identity.js";
// Built from the dataset and the slugs, never from a page, so the frame imports no page.
import { listCountryLinks } from "../slug.js";
import { composeContentSecurityPolicy } from "./head/csp.js";
import { drawHeadMeta } from "./head/head-meta.js";
import { drawTrafficCounterTag } from "./body/traffic-counter-tag-html.js";
import { gatherFooterFacts } from "./body/gather-footer-facts.js";
import { FRAME_SHEET, convertToLineFeedEndings } from "./head/frame-sheet.js";
import { drawIconLinks } from "./head/draw-icon-links.js";
import { MENU_SCRIPT } from "./body/menu-script.js";
import { drawSiteFooter, type FooterPlace } from "./body/draw-site-footer.js";
import { drawSiteHeader } from "./body/draw-site-header.js";

/**
 * The frame: what every page of the site carries around its own content, the
 * same on every page — the head, the header, the footer and the menu.
 *
 * It is drawn here alone, so no page can drift from the others: a page built
 * as a string (route, country, data, feedback, 404 and the `/status` redirect)
 * hands over what differs and gets back the whole document; the interview,
 * which Astro builds, takes the frame's pieces and places them itself.
 */

/** Where a page stands: it marks the header and the footer, and gives the footer's JSON and check links. */
export type PagePlace = FooterPlace;

/** What a page hands the frame: everything that is its own. */
export interface PageInFrame {
  title: string;
  /** What a link preview says: none on the 404 and the status page. */
  meta?: { description: string; path: string; kind: "article" | "website" };
  /** The page's own head lines, right after the policy: data's ld+json, 404's robots, status's refresh. */
  headTags?: string[];
  /** The page's own style rules, after the frame's. */
  css?: string;
  place?: PagePlace;
  /** The page's own reckoning of the dataset's facts, which the footer prints: the frame reckons none. */
  facts: DatasetFacts<PackageTypes>;
  /** Everything between the header and the footer, the masthead included. */
  content: string;
  /** Inline scripts beyond the menu: feedback's copy script. */
  scripts?: string[];
}

/** A page built as a string, as the build writes it: where it is served, what it is called and says, and its document. */
export interface BuiltPage {
  path: string;
  title: string;
  description: string;
  html: string;
}

/** The document's head: the frame's lines with the page's own placed among them. */
function drawHead(page: PageInFrame): string {
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(page.title)}</title>`,
    composeContentSecurityPolicy(),
    ...(page.headTags ?? []),
    drawIconLinks(),
    ...(page.meta ? [drawHeadMeta({ title: page.title, ...page.meta })] : []),
    `<style>${FRAME_SHEET}${convertToLineFeedEndings(page.css ?? "")}</style>`,
  ].join("\n");
}

/** The header and the footer a page stands between, both marked for where it stands. */
function drawHeaderAndFooter(dataset: Dataset, place: PagePlace, facts: DatasetFacts<PackageTypes>): { header: string; footer: string } {
  const countries = listCountryLinks(dataset);
  return {
    header: drawSiteHeader(countries, place),
    footer: drawSiteFooter(countries, gatherFooterFacts(dataset, facts), place),
  };
}

/** The document's body: the page's content between the header and the footer, then the scripts. */
function drawFramedBody(dataset: Dataset, page: PageInFrame): string {
  const { header, footer } = drawHeaderAndFooter(dataset, page.place ?? {}, page.facts);
  const scripts = [MENU_SCRIPT, ...(page.scripts ?? [])].map((source) => `<script>${source}</script>\n`).join("");
  return `<div class="wrap">\n\n  ${header}\n\n  ${page.content}\n\n  ${footer}\n\n</div>\n${scripts}${drawTrafficCounterTag()}`;
}

/** A page built as a string, in the frame: the whole document. */
export function drawFramedPage(dataset: Dataset, page: PageInFrame): string {
  return `<!doctype html>\n<html lang="en">\n<head>\n${drawHead(page)}\n</head>\n<body>\n${drawFramedBody(dataset, page)}\n</body>\n</html>\n`;
}

/** The frame's pieces the interview page places in its own Astro head and body. */
export interface InterviewFrame {
  policy: string;
  icons: string;
  header: string;
  footer: string;
  menuScript: string;
  /**
   * The masthead's "Rules read" stamp, on the end of the read range, as every
   * page that is not a route's or a country's prints it. It carries the ids
   * the interview repaints it through as the reader moves.
   */
  stamp: string;
  /** The head's link-preview lines: the home page's title and description, and the promise on `facts`' counts. */
  meta: string;
  /** What closes the body, after the page's own script: the traffic counter's tag. */
  closing: string;
}

/**
 * The interview page's frame: its policy, icon links, link preview, header,
 * footer, menu script, stamp and closing tag, from `facts`, the page's own
 * reckoning.
 */
export function makeInterviewFrame(dataset: Dataset, facts: DatasetFacts<PackageTypes>): InterviewFrame {
  return {
    policy: composeContentSecurityPolicy(),
    icons: drawIconLinks(),
    meta: drawHeadMeta({
      title: HOME_PREVIEW_TITLE,
      description: HOME_DESCRIPTION,
      path: "/",
      kind: "website",
      preview: sayPromise(facts.counts),
    }),
    closing: drawTrafficCounterTag(),
    // The interview stands at the root, where "Check yours" leads.
    ...drawHeaderAndFooter(dataset, { here: "/" }, facts),
    menuScript: MENU_SCRIPT,
    stamp: drawStampPair(RULES_READ, facts.readRange.newest, { live: true }),
  };
}
