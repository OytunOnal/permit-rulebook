import { describe, expect, it } from "vitest";
import {
  CONSOLIDATED_TEXT_HOSTS, deriveQuestions, isScored, routeStatements, scopeLine,
  type Dataset, type Profile, type Route,
} from "permit-rulebook-data";
import { OFFICIAL_PAGE, sayConsolidatedTextOn, sayThisRouteOn } from "../src/lib/copy/quotes.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses, type RouteAddress } from "../src/lib/slug.js";
import type { PageOnSite } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { skipReason, warnNotWalked, walkBuiltSite } from "./browser-walk.js";
import { copyOfDataset } from "./copy-of-dataset.js";
import { readBuiltPages } from "./reader-pages.js";
import { readPlainText } from "./text-of.js";
import { warnBuildNotTested, sayWhyNoBuild } from "./why-no-build.js";
import { findRoute } from "./route-of.js";
import { readCardBlocks, readDrawnRoute, composeVerdictFor, composeVerdictOn } from "./verdict-cards.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * #158 — a link to a consolidated text says so.
 *
 * A quote read at buzer.de is not the authority's page, and its link may not
 * say "Official page". The labels are the copy module's: the authority label,
 * and "Consolidated text on <host>"; the hosts that take the second are the
 * data package's consolidated-text list. Every link a reader page prints to
 * such a host carries that label, and none carries the authority label.
 */

interface Link { href: string; text: string; where: string }

/** The bare host a consolidated-text link names, or undefined for any other link. */
function findConsolidatedHost(href: string): string | undefined {
  let host: string;
  try { host = new URL(href.split("&amp;").join("&")).host; } catch { return undefined; }
  return CONSOLIDATED_TEXT_HOSTS.includes(host) ? host.replace(/^www\./, "") : undefined;
}

/** Every link in a piece of markup, its text with the tags inside it dropped. */
const listLinks = (html: string, where: string): Link[] =>
  [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: /href="([^"]*)"/.exec(m[1])?.[1] ?? "", text: m[2].replace(/<[^>]*>/g, ""), where,
  }));

/** The decision, over every link given: the ones to a consolidated text, each
 * carrying its label and not the authority's. Hands back how many it held. */
function countCheckedConsolidatedLinks(links: Link[]): number {
  const held = links.flatMap((l) => {
    const host = findConsolidatedHost(l.href);
    return host ? [{ ...l, host }] : [];
  });
  for (const l of held) {
    expect(l.text, `${l.where}: ${l.href}`).toContain(sayConsolidatedTextOn(l.host));
    expect(l.text, `${l.where}: ${l.href}`).not.toContain(OFFICIAL_PAGE);
  }
  return held.length;
}

const skipped = skipReason();
if (skipped) warnNotWalked("#158's pages", skipped);

const noBuild = sayWhyNoBuild("dist/");
if (noBuild) warnBuildNotTested("#158's built pages", noBuild);

describe.skipIf(noBuild !== null)("every page the build draws", () => {
  it("every link to a consolidated text carries that label, and none the authority's", () => {
    const pages = readBuiltPages();
    expect(pages.length, "no built page").toBeGreaterThan(0);
    const held = countCheckedConsolidatedLinks(pages.flatMap((p) => listLinks(p.html, p.where)));
    // The German statutes are read at buzer.de, so the route pages link there.
    expect(held, "no built page links to a consolidated text").toBeGreaterThan(0);
  });
});

describe("every question card", () => {
  it("a learn link to a consolidated text carries that label, and not the authority's", () => {
    const links = deriveQuestions(SHIPPED_DATASET).flatMap((question) => listLinks(drawQuestionCard({
      dataset: SHIPPED_DATASET, question, answers: {}, asked: [], editing: null, total: 10,
    }), question.field));
    // The shortage question's learn link opens the statute at buzer.de.
    expect(countCheckedConsolidatedLinks(links), "no question card links to a consolidated text").toBeGreaterThan(0);
  });
});

describe("a notice that names no page of its own links its source by its kind", () => {
  /** The shipped dataset with one route's notice quoted from a consolidated
   * text and given no learn link: the label must come from the source's host. */
  const composeDatasetWithConsolidatedNotice = (): { dataset: Dataset; route: string } => {
    const altered = copyOfDataset();
    const notice = altered.notices!.find((n) => (n.routes ?? []).length > 0)!;
    notice.source.source_url = `https://${CONSOLIDATED_TEXT_HOSTS[0]}/18g_AufenthG.htm`;
    delete notice.learn;
    return { dataset: altered, route: notice.routes![0]! };
  };

  it("on the results card", () => {
    const { dataset: altered } = composeDatasetWithConsolidatedNotice();
    // Every notice the dataset carries, on the verdict of a passport it stands for.
    const links = ["TR", "DZ", "IT"].flatMap((citizenship) =>
      listLinks(composeVerdictOn(altered, { destination: "all", citizenship }).notices, citizenship));
    expect(countCheckedConsolidatedLinks(links)).toBeGreaterThan(0);
  });

  it("on the route page it stands on", () => {
    const { dataset: altered, route } = composeDatasetWithConsolidatedNotice();
    const address = listRouteAddresses(altered).find((a) => a.route.id === route)!;
    expect(countCheckedConsolidatedLinks(listLinks(makeRoutePage(altered, address, PINNED_WATCH_STATE).html, route))).toBeGreaterThan(0);
  });
});

describe("a card's link to its route's Authority's route page names the site it opens", () => {
  it("on the row of a route the authority closes, where its Authority's route page is a consolidated text, and claims no official page", () => {
    // The intra-corporate transfer, closed to an Algerian passport; its
    // Authority's route page moved, in this written result, to a
    // consolidated-text host. The link names that host, as every link to an
    // Authority's route page does (#401, ruling 2), and never says "Official
    // page".
    const answers: Profile = { destination: "fr", citizenship: "DZ", situation: "ict", situation_country: "fr" };
    const altered = structuredClone(SHIPPED_DATASET);
    const authorityRoutePageUrl = `https://${CONSOLIDATED_TEXT_HOSTS[0]}/21_AufenthG.htm`;
    findRoute(altered, "fr-ict").info_url = authorityRoutePageUrl;
    const html = readDrawnRoute(composeVerdictOn(altered, answers), "fr-ict");
    expect(html, "fr-ict is not closed to this reader").not.toBe("");
    const toItsPage = listLinks(html, "fr-ict").filter((l) => l.href === authorityRoutePageUrl);
    expect(toItsPage.map((l) => l.text)).toEqual([sayThisRouteOn(findConsolidatedHost(authorityRoutePageUrl)!)]);
    expect(toItsPage[0]!.text).not.toContain(OFFICIAL_PAGE);
  });
});

/**
 * #151's fix round, ruling 1: the words that introduce quotes claim no
 * "official" page where the quotes stand on a consolidated text (GLOSSARY,
 * Consolidated text: "never 'Official page'").
 */
const CLAIMS_OFFICIAL = /\bofficial\b/i;

/** Each caveat a route quotes from a consolidated text. */
const listConsolidatedCaveats = (route: Route) => routeStatements(route)
  .filter((s) => s.kind === "caveat" && s.source && findConsolidatedHost(s.source.source_url));

/** Checks each route page's scope paragraph, in our own words, claims no official page. */
function expectScopeParagraphsClaimNoOfficialPage(quotingConsolidated: { address: RouteAddress; html: string }[]): void {
  expect(quotingConsolidated.length, "precondition: a route page quotes a consolidated text").toBeGreaterThan(0);
  for (const { address, html } of quotingConsolidated) {
    const section = /<section class="scope"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    expect(section, `${address.path}: no scope paragraph`).not.toBe("");
    // Our own words in it: without the route's scope line and its authored reason.
    const ours = readPlainText(section)
      .split(address.route.scope.reason).join(" ")
      .split(scopeLine(address.route, { reader: "not-answered" })).join(" ");
    expect(ours, address.path).not.toMatch(CLAIMS_OFFICIAL);
  }
}

describe("no word claims an official page over a consolidated text (#151's fix round, ruling 1)", () => {
  const pages = listRouteAddresses(SHIPPED_DATASET).map((address) => ({ address, html: makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE).html }));
  const quotingConsolidated = pages.filter(({ html }) => listLinks(html, "").some((l) => findConsolidatedHost(l.href)));

  it("a route page that quotes a consolidated text says in its scope paragraph where its quotes come from without 'official'", () => {
    expectScopeParagraphsClaimNoOfficialPage(quotingConsolidated);
  });

  it("a route page's block of quotes from a consolidated text is headed without 'official'", () => {
    let held = 0;
    for (const { address, html } of quotingConsolidated) {
      const blocks = [...html.matchAll(/<div class="precond"><b>([^<]*)<\/b>/g)];
      blocks.forEach((m, i) => {
        const body = html.slice(m.index!, blocks[i + 1]?.index ?? html.length);
        if (!listLinks(body, "").some((l) => findConsolidatedHost(l.href))) return;
        held++;
        expect(m[1], address.path).not.toMatch(CLAIMS_OFFICIAL);
      });
    }
    expect(held, "precondition: a route page heads a block of consolidated-text quotes").toBeGreaterThan(0);
  });

  it("a results card's caveats quoted from a consolidated text are headed without 'official'", () => {
    // A route the checker quotes but does not score is never a results card.
    const routes = SHIPPED_DATASET.countries.flatMap((c) => c.routes).filter((r) => isScored(r) && listConsolidatedCaveats(r).length > 0);
    expect(routes.length, "precondition: a route quotes a caveat from a consolidated text").toBeGreaterThan(0);
    // Each card as the verdict of a reader who has answered nothing draws it.
    const blank = composeVerdictFor({});
    for (const route of routes) {
      const heading = /<div class="caveat"><b>([^<]*)<\/b>/.exec(readCardBlocks(readDrawnRoute(blank, route.id), "caveat"))?.[1];
      expect(heading, route.id).toBeDefined();
      expect(heading, route.id).not.toMatch(CLAIMS_OFFICIAL);
    }
  });
});

/** Deniz, unsure whether his occupation is on Germany's shortage list: his
 * shortage Blue Card is on hold with the learn link to the statute open. */
const UNSURE: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "recognized", occupation_it: "no", occupation_shortage: "unknown", experience_5y: "lt2",
  experience_7y: "lt3", salary_eur_year: "band_0", german: "none", english: "none", funds_eur_month: "band_0",
  age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
};

/** In the page: the results screen's links as the browser draws them, so the walk sees what a reader sees, as JSON. */
function readResultLinksInPage(): string {
  return JSON.stringify([...document.querySelectorAll("#main a")].map((a) => ({ href: a.getAttribute("href"), text: a.textContent })));
}
// The results screen's links, read in the page.
const RESULT_LINKS = `(${readResultLinksInPage})()`;

describe.skipIf(skipped !== null)("the results screen, as drawn", () => {
  it("every link to a consolidated text carries that label, and none the authority's", async () => {
    const seen = await walkBuiltSite(async (site: PageOnSite) => {
      const interview = new InterviewPage(site);
      await interview.seed(UNSURE);
      await interview.open();
      return {
        state: (await interview.readScreen()).screen,
        links: (JSON.parse(await site.page.evaluate(RESULT_LINKS)) as Link[]).map((l) => ({ ...l, where: "results" })),
      };
    }, { viewport: { width: 1100, height: 1200 }, mobile: false });

    expect(seen.state).toBe("results");
    expect(countCheckedConsolidatedLinks(seen.links), "the results screen links to no consolidated text").toBeGreaterThan(0);
  }, 180000);
});
