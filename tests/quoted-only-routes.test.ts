import { describe, expect, it } from "vitest";
import {
  phraseAtStartOf, isScored, scopeLine, scopeWords, routeStatements, type Country, type Route,
} from "permit-rulebook-data";
import { makeRoutePage, makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { makeCountryPage } from "../src/lib/make-country-page.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { listIndexedPaths } from "../src/lib/sitemap.js";
import { listCountryAddresses, listRouteAddresses, composeRoutePath, type RouteAddress } from "../src/lib/slug.js";
import { decideArrival } from "../src/lib/arrival.js";
import { ANSWER_HEADING, NO_FIGURE, WHERE_DO_YOU_STAND } from "../src/lib/copy/route-page.js";
import {
  NO_SALARY_THRESHOLD, QUOTED_ONLY_HEADING, SALARY_THRESHOLD, sayCountryHeadline,
} from "../src/lib/copy/country-page.js";
import { sayDataLedeOpen, sayDataMetaDescription, sayRoutesCount } from "../src/lib/copy/data-page.js";
import { LAST_RUN, PRODUCT_NAME } from "../src/lib/copy/frame.js";
import { composeWatchState, PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { arrivalReads } from "../src/lib/data-package.js";

const WATCH_STATE = composeWatchState("2026-09-10"); // one run for every page, so a data update does not move them
const pages = makeRoutePages(SHIPPED_DATASET, WATCH_STATE);

/** The route page at an address, drawn against the one pinned watch state. */
const drawRoutePageOn = (address: RouteAddress) => makeRoutePage(SHIPPED_DATASET, address, WATCH_STATE);

const readCollapsedText = (html: string): string =>
  html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8599;/g, " ")
    .replace(/&middot;/g, "·").replace(/&#183;/g, "·")
    .replace(/\s+/g, " ");

const listUnscoredAddresses = () => listRouteAddresses(SHIPPED_DATASET).filter((address) => !isScored(address.route));

/** What the interview makes of an address, for a reader with nothing on the record. */
const decideArrivalAt = (search: string) => decideArrival(arrivalReads, SHIPPED_DATASET, { search, record: { answers: {}, order: [] } });

/**
 * The routes this product states and will not score, on the site.
 *
 * A page in this state looks like every other route page — the name, the rules
 * as the authority states them, each with its quote, its source and the day it
 * was read, the same header and the same footer — and carries none of the
 * results-shaped furniture it has no answers for. What it adds is the sentence
 * saying why, before the first rule, so a reader knows what they are reading
 * before they read it.
 */
describe("the routes it quotes and does not score", () => {
  it("there are six of them, each with a page at an address a person can read", () => {
    const unscored = listUnscoredAddresses();
    // Six: the six paths below, the dataset's routes it states and does not score.
    expect(unscored.length).toBe(6);
    // 29: every route in the dataset, the 23 it scores and these six.
    expect(pages.length).toBe(29);
    for (const address of unscored) expect(address.path, address.route.id).toMatch(/^\/[a-z-]+\/[a-z0-9-]+$/);
    expect(unscored.map((address) => address.path).sort()).toEqual([
      "/france/employee-card",
      "/france/talent-researcher",
      "/germany/self-employment-and-freelance-work",
      "/netherlands/single-permit-for-paid-employment",
      "/spain/employee-general-regime",
      "/spain/international-teleworker",
    ]);
  });
});

describe("a route page that quotes the rules and offers no verdict", () => {
  it("its scope line says quoted and dated, and that the checker does not ask about it", () => {
    const notAsked = scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "not-answered" });
    for (const address of listUnscoredAddresses()) {
      expect(scopeLine(address.route, { reader: "not-answered" }), address.route.id).toBe(notAsked);
      expect(readCollapsedText(drawRoutePageOn(address).html), address.route.id).toContain(notAsked);
    }
  });

  it("says why, in our own words, under the heading and before any rule", () => {
    for (const address of listUnscoredAddresses()) {
      const page = drawRoutePageOn(address);
      const reason = address.route.scope.reason;
      expect(readCollapsedText(page.html), address.route.id).toContain(reason.replace(/\s+/g, " "));
      // Before the first thing the authority says, not after the last.
      const said = page.html.indexOf(reason.slice(0, 40));
      expect(said, address.route.id).toBeGreaterThan(-1);
      expect(said, address.route.id).toBeLessThan(page.html.indexOf('<section class="rules"'));
      // And after the page's own name — the sentence under the heading, not a banner above it.
      expect(said, address.route.id).toBeGreaterThan(page.html.indexOf("<h1>"));
    }
  });

  it("every rule on it is quoted, sourced and dated", () => {
    for (const address of listUnscoredAddresses()) {
      const text = readCollapsedText(drawRoutePageOn(address).html);
      const quoted = routeStatements(address.route).filter((statement) => statement.source);
      expect(quoted.length, address.route.id).toBeGreaterThan(0);
      for (const statement of quoted) {
        expect(text, `${address.route.id}:${statement.id}`).toContain(statement.source!.quote.replace(/\s+/g, " "));
        expect(text, `${address.route.id}:${statement.id}`).toContain(statement.source!.retrieved_at);
      }
    }
  });
});

describe("a route page with no verdict invites none", () => {
  /**
   * Nothing on the page invites a verdict. The
   * interview never offers these routes, so the page must not either — and a
   * reader who does walk on from here lands where every other arrival lands,
   * on the interview scoped to this country.
   */
  it("nothing on it invites a verdict on this route", () => {
    for (const address of listUnscoredAddresses()) {
      const { html } = drawRoutePageOn(address);
      const text = readCollapsedText(html);
      expect(html, address.route.id).not.toContain(`?route=${address.route.id}`);
      for (const words of [WHERE_DO_YOU_STAND, ANSWER_HEADING, NO_FIGURE])
        expect(text, address.route.id).not.toContain(words);
      // No rule cards: a rule card is what a criterion renders as, and this route has none.
      expect(html.includes('<article class="rule">'), address.route.id).toBe(false);
      // The way on is the country's own interview, as it is from anywhere else.
      expect(html, address.route.id).toContain(`?country=${address.country.code.toLowerCase()}`);
    }
  });

  /**
   * No page links `?route=` for one of these, but a stale or hand-typed one
   * would otherwise name the route in the interview's opening sentence and sort
   * it first among results it can never appear in.
   */
  it("the interview does not take a scoped arrival from a route it never scores", () => {
    for (const address of listUnscoredAddresses()) {
      const fromRoute = decideArrivalAt(`?route=${address.route.id}`);
      expect(fromRoute.arrivalRouteId, address.route.id).toBe(null);
      expect(fromRoute.line?.route, address.route.id).toBe(null);
      // The country arrival the page actually offers still works.
      expect(decideArrivalAt(`?country=${address.country.code.toLowerCase()}`).line?.country, address.route.id)
        .toBe(address.country.code);
    }
    // And a route it does score is still taken.
    expect(decideArrivalAt("?route=de-blue-card-general").arrivalRouteId).toBe("de-blue-card-general");
  });
});

describe("a route page with no verdict is otherwise like every route page", () => {
  it("it is the same document every other route page is", () => {
    for (const address of listUnscoredAddresses()) {
      const page = drawRoutePageOn(address);
      for (const tag of [
        'property="og:title"', 'property="og:description"', 'rel="canonical"', 'rel="icon"',
      ]) expect(page.html, `${address.route.id}: ${tag}`).toContain(tag);
      expect(page.html, address.route.id).toContain(PRODUCT_NAME);
      expect(page.html, address.route.id).toContain(LAST_RUN);
      expect(page.readDate, address.route.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.json.route, address.route.id).toEqual(address.route);
      expect(listIndexedPaths(SHIPPED_DATASET, PINNED_WATCH_STATE), address.route.id).toContain(address.path);
    }
  });
});

/** The country page at a country code, with its address. */
const buildCountryPageFor = (code: string) => {
  const address = listCountryAddresses(SHIPPED_DATASET).find((candidate) => candidate.country.code === code)!;
  return { address, page: makeCountryPage(SHIPPED_DATASET, address, PINNED_WATCH_STATE) };
};

/** Where a country page links a route's page, or -1 where it does not. */
const findLinkIndex = (html: string, country: Country, route: Route): number =>
  html.indexOf(`href="${composeRoutePath(country, route)}/"`);

/**
 * The country page. The heading over them promises nothing: they are listed,
 * not offered.
 */
describe("a country page lists them, below the ones it scores", () => {
  it("lists 23 scored routes and six that are quoted and not scored", () => {
    let scored = 0;
    let quotedOnly = 0;
    for (const { country } of listCountryAddresses(SHIPPED_DATASET)) {
      const { page } = buildCountryPageFor(country.code);
      for (const route of country.routes) {
        expect(findLinkIndex(page.html, country, route), `${country.code}: ${route.id}`).toBeGreaterThan(-1);
        if (isScored(route)) scored++; else quotedOnly++;
      }
    }
    // Of the dataset's 29 routes, six it states and does not score (the paths above); it scores the rest.
    expect(scored).toBe(23);
    expect(quotedOnly).toBe(6);
  });

  it("the heading over them promises nothing, and sits below the scored ones", () => {
    for (const { country } of listCountryAddresses(SHIPPED_DATASET)) {
      const { page } = buildCountryPageFor(country.code);
      const heading = page.html.indexOf(QUOTED_ONLY_HEADING);
      expect(heading, country.code).toBeGreaterThan(-1);
      // Below every route the page does score, and above every route it does not.
      for (const route of country.routes) {
        const link = findLinkIndex(page.html, country, route);
        if (isScored(route)) expect(link, `${country.code}: ${route.id}`).toBeLessThan(heading);
        else expect(link, `${country.code}: ${route.id}`).toBeGreaterThan(heading);
      }
      // The line under the heading carries the scope line's words, so section and cards say the same.
      expect(readCollapsedText(page.html), country.code).toContain(
        scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "not-answered" }));
    }
  });

  it("an unscored card offers no figure it has no rule for", () => {
    const { page } = buildCountryPageFor("DE");
    const after = page.html.slice(page.html.indexOf(QUOTED_ONLY_HEADING));
    expect(after).not.toContain(NO_SALARY_THRESHOLD);
    expect(after).not.toContain(SALARY_THRESHOLD);
  });
});

describe("a country page's heading", () => {
  it("the country heading counts in figures, both halves of it", () => {
    // The ledes beneath it stay in words; a heading is a label, and labels here count in figures.
    for (const { country } of listCountryAddresses(SHIPPED_DATASET)) {
      const { page } = buildCountryPageFor(country.code);
      const h1 = page.html.match(/<h1>([^<]*)/)![1]!;
      const scored = country.routes.filter(isScored).length;
      expect(h1, country.code).toContain(
        sayCountryHeadline(phraseAtStartOf(country.code), country.routes.length, scored));
      for (const word of ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"])
        expect(h1.toLowerCase(), `${country.code} spells ${word}`).not.toMatch(new RegExp(String.raw`\b${word}\b`));
    }
  });
});

/** `/data` counts them for what they are, from the dataset, not from a number somebody typed. */
describe("the data page states both counts", () => {
  const page = makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE);
  const text = readCollapsedText(page.html);

  it("says both counts, in the words the reader gets", () => {
    const all = SHIPPED_DATASET.countries.flatMap((country) => country.routes);
    const scored = all.filter(isScored).length;
    const quoted = all.length - scored;
    const countries = SHIPPED_DATASET.countries.length;
    expect(text).toContain(sayDataLedeOpen(scored, quoted, countries));
    expect(text).toContain(sayRoutesCount(scored, quoted, countries));
    expect(page.description).toBe(sayDataMetaDescription(scored, quoted, countries));
  });
});

/**
 * The reader who came from a page with no verdict on it.
 *
 * The arrival takes no route it does not score — there is no verdict to scope
 * to — and keeps the route's country: a reader who pressed the button on the
 * French employee card's page lands on the interview scoped to France, not on
 * an interview about nowhere.
 */
describe("arriving from a route that is not scored", () => {
  it("lands the reader in the route's country, with no route on the record", () => {
    const arrival = decideArrivalAt("?route=fr-salarie");
    expect(arrival.arrivalRouteId).toBe(null);
    expect(arrival.line?.route).toBe(null);
    expect(arrival.line?.country).toBe("FR");
    expect(arrival.record.answers["destination"]).toBe("fr");
  });

  it("still refuses a route that does not exist", () => {
    expect(decideArrivalAt("?route=nowhere-at-all")).toEqual(
      { record: { answers: {}, order: [] }, arrivalRouteId: null, line: null });
  });

  it("leaves a scored route to the arrival that knows about verdicts", () => {
    const arrival = decideArrivalAt("?route=fr-ict");
    expect(arrival.arrivalRouteId).toBe("fr-ict");
    expect(arrival.line?.route?.id).toBe("fr-ict");
    expect(arrival.record.answers["destination"]).toBe("fr");
  });
});
