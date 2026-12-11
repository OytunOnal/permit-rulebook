import { describe, expect, it } from "vitest";
import { sayLanguageNote, sayReadOn, saySameNumberNote } from "../src/lib/copy/quotes.js";
import {
  LANGUAGE_NAMES, forEachCriterion, formatEUR, formatEURPer, noticeSources, provenancedValuesOf, quoteLanguage,
  routeStatements, statementSources, type Criterion, type Dataset, type Notice, type Route,
} from "permit-rulebook-data";
import { makeRoutePage, makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { listRouteAddresses, composeRoutePath } from "../src/lib/slug.js";
// The frame round a quote lives with the quote, not with the page that shows
// one: the results card puts the same words round the same sentence.
import { NOTE_SEPARATOR, composeSeparatorNote } from "../src/lib/quote.js";
import { readPlainText } from "./text-of.js";
import { copyOfDataset } from "./copy-of-dataset.js";
import { findNoPermitNeededNotice } from "./no-permit-needed-notice.js";
import { findAuthorityRoutePageLinks } from "./authority-route-page-links.js";
import { PRIYA_EXPLORING_ALL } from "./personas.js";
import { findRoute } from "./route-of.js";
import { listEveryDrawnRoute, composeVerdictFor } from "./verdict-cards.js";
import { ONE_PAGE_PER_ROUTE } from "./one-page-per-route.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A route page holds the dataset's figures and sentences, each as the dataset
 * holds it, and nothing typed beside them.
 */

const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);

/** A criterion that holds a threshold: the salary floor a route sets. */
type GteCriterion = Extract<Criterion, { op: "gte" }>;

/**
 * What a route page may print of its country's thresholds: each amount as the
 * site formats it (its own, and the neighbouring ones its rail places it
 * against), and each threshold's quote, which prints beside it in the
 * authority's own notation ("€5.942,00" on the IND's page), verbatim.
 */
function readCountryThresholds(routes: Route[]): { allowed: Set<string>; quotes: string[] } {
  const allowed = new Set<string>();
  const quotes: string[] = [];
  for (const r of routes)
    forEachCriterion(r.criteria, (c) => {
      if (c.op !== "gte") return;
      allowed.add(formatEUR(c.threshold.amount));
      quotes.push(c.threshold.quote);
    });
  return { allowed, quotes };
}

/** The notices the dataset says are about `route`. */
const listNoticesOn = (d: Dataset, route: Route): Notice[] => (d.notices ?? []).filter((n) => (n.routes ?? []).includes(route.id));

describe(ONE_PAGE_PER_ROUTE, () => {
  it("renders a page for every route, at an address a person can read", () => {
    // 29: the 23 routes the product scores, plus the 6 it quotes, dates and
    // does not score. Every one of them is a page like any other.
    expect(pages.length).toBe(29);
    expect(listRouteAddresses(SHIPPED_DATASET).length).toBe(29);
    const germany = SHIPPED_DATASET.countries.find((c) => c.code === "DE")!;
    const blueCard = germany.routes.find((r) => r.id === "de-blue-card-general")!;
    // The address names the country as a person names it and the route as
    // the authority names it — never the dataset's own keys.
    expect(composeRoutePath(germany, blueCard)).toBe("/germany/eu-blue-card-general");
    expect(new Set(pages.map((p) => p.path)).size).toBe(29);
    for (const p of pages) expect(p.path, p.path).toMatch(/^\/[a-z-]+\/[a-z0-9-]+$/);
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * INVARIANT 1 — every amount and every quote on every generated page equals
   * the dataset's, over all routes. The page cannot drift from the source of
   * truth, because nothing on it is typed.
   */
  it("every amount and every quote on every page is the dataset's", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const text = readPlainText(page.html);
      const route = address.route;
      let checked = 0;
      forEachCriterion(route.criteria, (c) => {
        for (const entry of provenancedValuesOf(c)) {
          expect(text, `${route.id}: quote missing`).toContain(entry.value.quote.replace(/\s+/g, " "));
          expect(text, `${route.id}: read date missing`).toContain(entry.value.retrieved_at);
          checked++;
          // `continue`, not `return`: this is a callback, and returning from it
          // would abandon every later value of the same criterion, such as a
          // points criterion's table quote.
          if (entry.amount === undefined) continue;
          const field = "field" in c ? c.field : "";
          const period = SHIPPED_DATASET.fields.find((f) => f.id === field)?.period;
          expect(text, `${route.id}: amount missing`).toContain(formatEURPer(entry.amount, period));
        }
      });
      for (const s of routeStatements(route))
        if (s.source) {
          expect(text, `${route.id}: statement quote missing`).toContain(s.source.quote.replace(/\s+/g, " "));
          checked++;
        }
      expect(checked, route.id).toBeGreaterThan(0);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("a changed threshold changes the page — the test only passes when they agree", () => {
    const moved = copyOfDataset();
    const germany = moved.countries.find((c) => c.code === "DE")!;
    const route = germany.routes.find((r) => r.id === "de-blue-card-general")!;
    const salary = route.criteria.find((c): c is GteCriterion => c.op === "gte")!;
    salary.threshold.amount = 51234;
    const address = listRouteAddresses(moved).find((a) => a.route.id === "de-blue-card-general")!;
    const text = readPlainText(makeRoutePage(moved, address, PINNED_WATCH_STATE).html);
    expect(text).toContain("€51,234/year");
    expect(text).not.toContain("€50,700/year");
  });

  it("every quote is tagged with the language it is in, and framed", () => {
    for (const page of pages) {
      const quotes = [...page.html.matchAll(/<q([^>]*)>/g)].map((m) => m[1]);
      expect(quotes.length, page.path).toBeGreaterThan(0);
      for (const attrs of quotes) expect(attrs, page.path).toMatch(/lang="[a-z]{2}"/);
    }
    // And the frame says which language, in the reader's words.
    const de = pages.find((p) => p.path === "/germany/eu-blue-card-general")!;
    const salary = findRoute(SHIPPED_DATASET, "de-blue-card-general").criteria.find((c): c is GteCriterion => c.op === "gte")!;
    const frame = sayLanguageNote(LANGUAGE_NAMES.de!, "arbeitsagentur.de");
    expect(readPlainText(de.html)).toContain(frame);
    // And it is separated from the date it follows, wherever a quote renders (F2).
    expect(readPlainText(de.html)).toContain(`${sayReadOn(salary.threshold.retrieved_at)}${NOTE_SEPARATOR}${frame}`);
  });

  it("says once where the source spells a number differently from the page", () => {
    expect(composeSeparatorNote(50700, "welches im Jahr 2026 50.700 Euro beträgt"))
      .toBe(saySameNumberNote("50.700", "50,700"));
    // No note where the source agrees with the page, or never spells it.
    expect(composeSeparatorNote(50700, "at least 50,700 euro")).toBe("");
    expect(composeSeparatorNote(50700, "the general threshold applies")).toBe("");
    const de = pages.find((p) => p.path === "/germany/eu-blue-card-general")!;
    expect(readPlainText(de.html)).toContain(saySameNumberNote("50.700", "50,700"));
  });
});

/**
 * INVARIANT 1, the other direction — nothing on a page is a number or a
 * sentence somebody typed. `toContain` only proves the dataset reached the
 * page; this proves nothing else did.
 */
describe(ONE_PAGE_PER_ROUTE, () => {
  it("every amount printed on a page is an amount the dataset holds for it", () => {
    let amountsRead = 0;
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const body = page.html.slice(page.html.indexOf("</style>"));
      // A digit has to follow the sign: French writes the sign after the number
      // ("39 582 \u20ac."), and a pattern that allows no digit matches the full stop.
      const printed = new Set([...body.matchAll(/\u20ac\d[\d.,]*\d|\u20ac\d/g)].map((m) => m[0]));
      const { allowed, quotes: thresholdQuotes } = readCountryThresholds(address.country.routes);
      // Everything the dataset itself says in words, for this route. An amount
      // inside a quote is the authority's and verbatim; one inside a statement,
      // a reading or the scope reason is the curator's, written beside the
      // value it talks about. Both are dataset content under the other
      // repository's gates. What may NOT appear is a number this template made.
      const prose = [
        address.route.summary ?? "", address.route.scope.reason,
        ...routeStatements(address.route).flatMap((st) => [st.text, st.source?.quote ?? ""]),
        ...(address.route.readings ?? []).map((r) => r.text),
        findNoPermitNeededNotice(SHIPPED_DATASET).body, findNoPermitNeededNotice(SHIPPED_DATASET).source.quote,
        ...thresholdQuotes,
      ].join(" ");
      for (const amount of printed) {
        if (prose.includes(amount)) continue;
        expect(allowed, `${page.path} prints ${amount}, which the dataset does not hold for it`)
          .toContain(amount.replace(/\/(year|month)$/, ""));
      }
      amountsRead += printed.size;
    }
    expect(amountsRead, "precondition: the scan reads an amount on some page").toBeGreaterThan(0);
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("every quoted sentence on a page is a quote the dataset holds for it", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = makeRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const quoted = [...page.html.matchAll(/<q[^>]*>([\s\S]*?)<\/q>/g)].map((m) => m[1]);
      const held = new Set<string>();
      forEachCriterion(address.route.criteria, (c) => {
        for (const e of provenancedValuesOf(c)) held.add(escapeHtml(e.value.quote));
      });
      // Both halves of a statement: its own words, and — where the authority
      // names the passports it does not bind — the carve-out's. A page
      // with no reader shows both, so it holds both.
      for (const st of routeStatements(address.route))
        for (const value of statementSources(st)) held.add(escapeHtml(value.quote));
      held.add(escapeHtml(findNoPermitNeededNotice(SHIPPED_DATASET).source.quote));
      // And every side of a notice the dataset says is about THIS route: the
      // Algerian talent question stands on two authorities disagreeing and on
      // the page that says what the reader gets instead, and all three are
      // printed on the four pages that raise it — a page is never quieter
      // than a card. The scoping is the dataset's, not the page's: a
      // notice held for another route is still a sentence this page may not
      // print.
      for (const n of listNoticesOn(SHIPPED_DATASET, address.route))
        for (const value of noticeSources(n)) held.add(escapeHtml(value.quote));
      expect(quoted.length, page.path).toBeGreaterThan(0);
      for (const q of quoted)
        expect(held, `${page.path} quotes a sentence the dataset does not hold for it`).toContain(q);
    }
  });
});

/** A link's markup without what is its route's own, its address and its
 * words: what every route's link shares. */
const readMarkupAround = (link: string): string => link.replace(/\bhref="[^"]*"/, 'href=""').replace(/>[^<]*</, "><");

/** A route page's header: its route's name, the lede under it and the read stamp. */
const readMasthead = (html: string): string => /<header class="masthead\b[^"]*">[\s\S]*?<\/header>/.exec(html)?.[0] ?? "";

describe("a route page links to its authority's route page in its header", () => {
  it("every route page carries, in its header under the summary, exactly one link to its route's authority's route page, as the result card draws it", () => {
    const onCards = listEveryDrawnRoute(composeVerdictFor(PRIYA_EXPLORING_ALL)).flatMap((drawn) => {
      const route = findRoute(SHIPPED_DATASET, drawn.route);
      return findAuthorityRoutePageLinks(drawn.html, route.info_url).map((link) => readMarkupAround(link.markup));
    });
    const cardMarkup = [...new Set(onCards)];
    expect(onCards.length, "precondition: the results screen draws the link").toBeGreaterThan(0);
    expect(cardMarkup.length, `precondition: the card draws the link one way: ${cardMarkup.join(" | ")}`).toBe(1);
    const addresses = listRouteAddresses(SHIPPED_DATASET);
    expect(pages.length, "precondition: every route page is read").toBe(addresses.length);
    const offenders: string[] = [];
    addresses.forEach(({ route }, i) => {
      const { html, path } = pages[i]!;
      const header = readMasthead(html);
      const inHeader = findAuthorityRoutePageLinks(header, route.info_url);
      const onPage = findAuthorityRoutePageLinks(html, route.info_url);
      const afterSummary = header.indexOf("</p>", header.indexOf('class="lede"'));
      if (inHeader.length !== 1 || onPage.length !== 1) offenders.push(`${path}: ${inHeader.length} in its header, ${onPage.length} on the page`);
      else if (inHeader[0]!.at < afterSummary) offenders.push(`${path}: before the end of its summary`);
      else if (readMarkupAround(inHeader[0]!.markup) !== cardMarkup[0]) offenders.push(`${path}: ${inHeader[0]!.markup} where the card draws ${cardMarkup[0]}`);
    });
    expect(offenders).toEqual([]);
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * S2 — an attribute value carrying a quotation mark does not close the
   * attribute. Nothing in the dataset carries one today, which is exactly why
   * this is pinned before something does.
   */
  it("a quotation mark in a name or a URL cannot break out of an attribute", () => {
    const hostile = copyOfDataset();
    const country = hostile.countries[0];
    const route = country.routes[0];
    route.name = 'EU Blue Card "general" <b>';
    const gte = route.criteria.find((c) => c.op === "gte");
    // On a listed host: a source's host is on a list, or the data gate refuses it (#158).
    if (gte && gte.op === "gte") gte.threshold.source_url = 'https://www.bamf.de/a"b';
    const page = makeRoutePage(hostile, listRouteAddresses(hostile)[0], PINNED_WATCH_STATE);
    // The name reaches the attributes escaped, and no bare quote survives inside one.
    for (const attr of [...page.html.matchAll(/(?:href|content|title|aria-label)="([^"]*)"/g)])
      expect(attr[1], attr[0]).not.toContain("<");
    expect(page.html).toContain("&quot;");
    expect(page.html).not.toContain('href="https://www.bamf.de/a"b"');
    expect(page.html).toContain("&lt;b&gt;");
  });

  it("every source on every page can name its language", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const route: Route = address.route;
      forEachCriterion(route.criteria, (c) => {
        for (const e of provenancedValuesOf(c))
          expect(quoteLanguage(e.value.source_url), `${route.id}: ${e.value.source_url}`).toBeTruthy();
      });
    }
  });
});
