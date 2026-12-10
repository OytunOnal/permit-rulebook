import { describe, expect, it } from "vitest";
import dataset from "permit-rulebook-data/data/dataset.json";
import { phraseAtStartOf, isScored, scopeLine, scopeWords, routeStatements, type Dataset } from "permit-rulebook-data";
import { routePage, routePages } from "../src/lib/route-page/route-page.js";
import { countryPage } from "../src/lib/country-page.js";
import { dataPage } from "../src/lib/data-page.js";
import { indexedPaths } from "../src/lib/sitemap.js";
import { countryAddresses, routeAddresses, routePath } from "../src/lib/slug.js";
import { arrivalOf } from "../src/lib/scope.js";
import { ANSWER_HEADING, NO_FIGURE, WHERE_DO_YOU_STAND } from "../src/lib/copy/route-page.js";
import {
  NO_SALARY_THRESHOLD, QUOTED_ONLY_HEADING, SALARY_THRESHOLD, countryHeadline,
} from "../src/lib/copy/country-page.js";
import { PRODUCT_NAME } from "../src/lib/copy/frame.js";
import { watchStateAt, PINNED_WATCH_STATE } from "./watch-state-at.js";

const ds = dataset as unknown as Dataset;
const pages = routePages(ds, watchStateAt("2026-09-10"));

const textOf = (html: string): string =>
  html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8599;/g, " ")
    .replace(/&middot;/g, "·").replace(/&#183;/g, "·")
    .replace(/\s+/g, " ");

const unscoredAddresses = () => routeAddresses(ds).filter((a) => !isScored(a.route));

/** What the interview makes of an address, for a reader with nothing on the record. */
const arrivalAt = (search: string) => arrivalOf(ds, search, { answers: {}, order: [] });

/**
 * s9 — the five routes this product states and will not score, on the site.
 *
 * A page in this state looks like every other route page — the name, the rules
 * as the authority states them, each with its quote, its source and the day it
 * was read, the same header and the same footer — and carries none of the
 * results-shaped furniture it has no answers for. What it adds is the sentence
 * saying why, before the first rule, so a reader knows what they are reading
 * before they read it.
 */
describe("s9 — a route page that quotes the rules and offers no verdict", () => {
  // Five in s9; six since s19, when France's researcher card — the route a
  // reader with a hosting agreement was shown "Nothing open" for — entered as
  // the sixth, through the same mechanism.
  it("there are six of them, each with a page at an address a person can read", () => {
    const unscored = unscoredAddresses();
    expect(unscored.length).toBe(6);
    expect(pages.length).toBe(29);
    for (const a of unscored) expect(a.path, a.route.id).toMatch(/^\/[a-z-]+\/[a-z0-9-]+$/);
    expect(unscored.map((a) => a.path).sort()).toEqual([
      "/france/employee-card",
      "/france/talent-researcher",
      "/germany/self-employment-and-freelance-work",
      "/netherlands/single-permit-for-paid-employment",
      "/spain/employee-general-regime",
      "/spain/international-teleworker",
    ]);
  });

  it("its scope line says quoted and dated, and that the checker does not ask about it", () => {
    const notAsked = scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "not-answered" });
    for (const a of unscoredAddresses()) {
      const text = textOf(routePage(ds, a, watchStateAt("2026-09-10")).html);
      expect(scopeLine(a.route, { reader: "not-answered" }), a.route.id).toBe(notAsked);
      expect(text, a.route.id).toContain(notAsked);
    }
  });

  it("says why, in our own words, under the heading and before any rule", () => {
    for (const a of unscoredAddresses()) {
      const page = routePage(ds, a, watchStateAt("2026-09-10"));
      const reason = a.route.scope.reason;
      expect(textOf(page.html), a.route.id).toContain(reason.replace(/\s+/g, " "));
      // Before the first thing the authority says, not after the last.
      const said = page.html.indexOf(reason.slice(0, 40));
      const rules = page.html.indexOf('<section class="rules"');
      expect(said, a.route.id).toBeGreaterThan(-1);
      expect(said, a.route.id).toBeLessThan(rules);
      // And after the page's own name — this is the sentence under the
      // heading, not a banner above it.
      expect(said, a.route.id).toBeGreaterThan(page.html.indexOf("<h1>"));
    }
  });

  it("every rule on it is quoted, sourced and dated", () => {
    for (const a of unscoredAddresses()) {
      const text = textOf(routePage(ds, a, watchStateAt("2026-09-10")).html);
      const quoted = routeStatements(a.route).filter((s) => s.source);
      expect(quoted.length, a.route.id).toBeGreaterThan(0);
      for (const s of quoted) {
        expect(text, `${a.route.id}:${s.id}`).toContain(s.source!.quote.replace(/\s+/g, " "));
        expect(text, `${a.route.id}:${s.id}`).toContain(s.source!.retrieved_at);
      }
    }
  });

  /**
   * Nothing on the page invites a verdict. The
   * interview never offers these routes, so the page must not either — and a
   * reader who does walk on from here lands where every other arrival lands,
   * on the interview scoped to this country.
   */
  it("nothing on it invites a verdict on this route", () => {
    for (const a of unscoredAddresses()) {
      const html = routePage(ds, a, watchStateAt("2026-09-10")).html;
      const text = textOf(html);
      expect(html, a.route.id).not.toContain(`?route=${a.route.id}`);
      expect(text, a.route.id).not.toContain(WHERE_DO_YOU_STAND);
      expect(text, a.route.id).not.toContain(ANSWER_HEADING);
      expect(text, a.route.id).not.toContain(NO_FIGURE);
      // No rule cards: a rule card is what a criterion renders as, and this
      // route has none.
      expect(html.includes('<article class="rule">'), a.route.id).toBe(false);
      // The way on is the country's own interview, as it is from anywhere else.
      expect(html, a.route.id).toContain(`?country=${a.country.code.toLowerCase()}`);
    }
  });

  /**
   * No page links `?route=` for one of these, but a stale or hand-typed one
   * would otherwise name the route in the interview's opening sentence and sort
   * it first among results it can never appear in.
   */
  it("the interview does not take a scoped arrival from a route it never scores", () => {
    for (const a of unscoredAddresses()) {
      const fromRoute = arrivalAt(`?route=${a.route.id}`);
      expect(fromRoute.scopedRouteId, a.route.id).toBe(null);
      expect(fromRoute.line?.route, a.route.id).toBe(null);
      // The country arrival the page actually offers still works.
      expect(arrivalAt(`?country=${a.country.code.toLowerCase()}`).line?.country, a.route.id)
        .toBe(a.country.code);
    }
    // And a route it does score is still taken.
    expect(arrivalAt("?route=de-blue-card-general").scopedRouteId).toBe("de-blue-card-general");
  });

  it("it is the same document every other route page is", () => {
    for (const a of unscoredAddresses()) {
      const page = routePage(ds, a, watchStateAt("2026-09-10"));
      const html = page.html;
      for (const tag of [
        'property="og:title"', 'property="og:description"', 'rel="canonical"', 'rel="icon"',
      ]) expect(html, `${a.route.id}: ${tag}`).toContain(tag);
      expect(html, a.route.id).toContain(PRODUCT_NAME);
      expect(html, a.route.id).toContain("last run");
      expect(page.readDate, a.route.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.json.route, a.route.id).toEqual(a.route);
      expect(indexedPaths(ds, PINNED_WATCH_STATE), a.route.id).toContain(a.path);
    }
  });
});

/**
 * The country page. The heading over them promises nothing: they are listed,
 * not offered.
 */
describe("s9 — a country page lists them, below the ones it scores", () => {
  const pageFor = (code: string) => {
    const address = countryAddresses(ds).find((a) => a.country.code === code)!;
    return { address, page: countryPage(ds, address, PINNED_WATCH_STATE) };
  };

  it("lists 23 scored routes and six that are quoted and not scored", () => {
    let scored = 0;
    let quotedOnly = 0;
    for (const { country } of countryAddresses(ds)) {
      const { page } = pageFor(country.code);
      for (const route of country.routes) {
        expect(page.html, `${country.code}: ${route.id}`)
          .toContain(`href="${routePath(country, route)}/"`);
        if (isScored(route)) scored++; else quotedOnly++;
      }
    }
    expect(scored).toBe(23);
    expect(quotedOnly).toBe(6);
  });

  it("the country heading counts in figures, both halves of it", () => {
    // It read "five routes scored, 1 quoted" — one count spelled and the
    // other not, in the same breath (human, 2026-09-11). The ledes beneath it
    // stay in words; a heading is a label, and labels here count in figures.
    for (const { country } of countryAddresses(ds)) {
      const { page } = pageFor(country.code);
      const h1 = page.html.match(/<h1>([^<]*)/)![1]!;
      const scored = country.routes.filter(isScored).length;
      expect(h1, country.code).toContain(
        countryHeadline(phraseAtStartOf(country.code), country.routes.length, scored));
      for (const word of ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"])
        expect(h1.toLowerCase(), `${country.code} spells ${word}`).not.toMatch(new RegExp(`\b${word}\b`));
    }
  });
  it("the heading over them promises nothing, and sits below the scored ones", () => {
    for (const { country } of countryAddresses(ds)) {
      const unscored = country.routes.filter((r) => !isScored(r));
      const { page } = pageFor(country.code);
      const heading = page.html.indexOf(QUOTED_ONLY_HEADING);
      expect(heading, country.code).toBeGreaterThan(-1);
      // Below every route the page does score.
      for (const route of country.routes.filter(isScored))
        expect(page.html.indexOf(`href="${routePath(country, route)}/"`), `${country.code}: ${route.id}`)
          .toBeLessThan(heading);
      // And above every route it does not.
      for (const route of unscored)
        expect(page.html.indexOf(`href="${routePath(country, route)}/"`), `${country.code}: ${route.id}`)
          .toBeGreaterThan(heading);
      // The line under the heading carries the scope line's own words, so the
      // section and the cards inside it say the same thing.
      expect(textOf(page.html), country.code).toContain(
        scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "not-answered" }));
    }
  });

  it("an unscored card offers no figure it has no rule for", () => {
    const { page } = pageFor("DE");
    const after = page.html.slice(page.html.indexOf(QUOTED_ONLY_HEADING));
    expect(after).not.toContain(NO_SALARY_THRESHOLD);
    expect(after).not.toContain(SALARY_THRESHOLD);
  });
});

/** Step 6: `/data` counts them for what they are. */
describe("s9 — the data page states both counts", () => {
  const page = dataPage(ds, PINNED_WATCH_STATE);
  const text = textOf(page.html);

  it("says both counts, in the words the reader gets", () => {
    const all = ds.countries.flatMap((c) => c.routes);
    const scored = all.filter(isScored).length;
    const quoted = all.length - scored;
    expect(text).toContain(`${scored} routes scored against your answers`);
    expect(text).toContain(`${quoted} more quoted and dated but not scored`);
    expect(text).toContain(`${scored} scored, ${quoted} quoted and dated but not scored`);
  });

  it("the counts come from the dataset, not from a number somebody typed", () => {
    const routes = ds.countries.flatMap((c) => c.routes);
    const scored = routes.filter(isScored).length;
    const quotedOnly = routes.length - scored;
    expect(text).toContain(`${scored} routes scored against your answers`);
    expect(text).toContain(`${quotedOnly} more quoted and dated but not scored`);
    expect(page.description).toContain(`${scored} routes scored`);
    expect(page.description).toContain(`${quotedOnly} quoted and dated but not scored`);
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
    const arrival = arrivalAt("?route=fr-salarie");
    expect(arrival.scopedRouteId).toBe(null);
    expect(arrival.line?.route).toBe(null);
    expect(arrival.line?.country).toBe("FR");
    expect(arrival.record.answers["destination"]).toBe("fr");
  });

  it("still refuses a route that does not exist", () => {
    expect(arrivalAt("?route=nowhere-at-all")).toEqual(
      { record: { answers: {}, order: [] }, scopedRouteId: null, line: null });
  });

  it("leaves a scored route to the arrival that knows about verdicts", () => {
    const arrival = arrivalAt("?route=fr-ict");
    expect(arrival.scopedRouteId).toBe("fr-ict");
    expect(arrival.line?.route?.id).toBe("fr-ict");
    expect(arrival.record.answers["destination"]).toBe("fr");
  });
});
