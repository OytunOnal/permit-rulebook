import { describe, expect, it } from "vitest";
import {
  ABBREVIATION_WORDS, DATA_LICENCE_FULL, DATA_LICENCE_NAME, DISCLAIMER, PRODUCT_NAME,
} from "../src/lib/copy/frame.js";
import { ROUTE_PAGE_ADDENDUM, ROUTE_PAGE_UNSCORED_ADDENDUM } from "../src/lib/copy/route-page.js";
import {
  criterionPhrase, formatEURPer, periodOf, scopeLine, isScored, thresholdsUnder, type Criterion,
} from "permit-rulebook-data";
import { buildRoutePage, buildRoutePages } from "../src/lib/route-page/route-page.js";
import { composeWhoRoutesAreForSentence } from "../src/lib/route-lines.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { collectPagesRules } from "./frame-alone.js";
import { readPlainText } from "./text-of.js";
import { ONE_PAGE_PER_ROUTE } from "./one-page-per-route.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * What a reader reads on a route page: it describes and never rules on them,
 * says whom it is for and what it covers, and spells its rules and citations
 * in the reader's words.
 */

const pages = buildRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE);

/**
 * The pages for routes the product states and does not score. They are route
 * pages in every other respect, and a handful of cases below are about the
 * results-shaped furniture they deliberately lack (s9).
 */
const unscoredPaths = new Set(
  listRouteAddresses(SHIPPED_DATASET).filter((a) => !isScored(a.route)).map((a) => a.path),
);

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * INVARIANT 2 — no generated page contains a verdict word, and no element
   * outside the read-date emphasis and the hero accent resolves to a verdict
   * colour. A route page describes; it never rules on the reader.
   */
  it("no page rules on the reader, in word", () => {
    /**
     * The vocabulary a verdict is delivered in — the three status words the
     * results screen uses, and the second person applied to any of them.
     *
     * Not every occurrence of "approved" is a verdict: Spain's Blue Card
     * summary says that an application the large-companies unit does not answer
     * in twenty working days "counts as approved", which is a fact about an
     * administrative silence and not a judgement of the reader. What may never
     * appear is the product ruling: this page has no answers behind it, so it
     * has nothing to rule with.
     */
    const forbidden = [
      "criteria met", "criteria are met", "within reach", "not yet", "you qualify",
      "you may qualify", "you do not qualify", "you are eligible", "you are not eligible",
      "looks open", "your eligibility", "you appear to meet",
    ];
    for (const page of pages) {
      const said = `${readPlainText(page.html)} ${page.title} ${page.description}`.toLowerCase();
      for (const word of forbidden)
        expect(said, `${page.path}: "${word}"`).not.toContain(word);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("no page rules on the reader, in colour", () => {
    // The soft verdict tints are never painted at all.
    for (const token of ["--color-met-soft", "--color-near-soft"]) {
      const uses = [...collectPagesRules(SHIPPED_DATASET).matchAll(new RegExp(`var\\(${token}\\)`, "g"))];
      expect(uses.length, token).toBe(0);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * INVARIANT 3 — every route carries exactly one scope statement, and the page
   * says it in the plain words rather than the dataset's key.
   */
  it("every page states its scope in plain words", () => {
    for (const page of pages) {
      const text = readPlainText(page.html);
      const route = listRouteAddresses(SHIPPED_DATASET).find((a) => a.path === page.path)!.route;
      // The reader's words, counted for this route, in the form for a page
      // with no answers (#151).
      expect(text, page.path).toContain(scopeLine(route, { reader: "not-answered" }));
      expect(text, page.path).toContain(route.scope.reason);
      // The key never reaches a reader.
      expect(text, page.path).not.toContain(route.scope.value);
      expect(text.toLowerCase(), page.path).not.toContain("fully modelled");
    }
  });

  it("one call to action, pre-scoped to this route — and none at all where there is nothing to check", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = buildRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const callsToAction = [...page.html.matchAll(/href="\/\?route=([a-z0-9-]+)"/g)].map((m) => m[1]);
      // A route the interview never offers is a route no page may offer to
      // check: the way on from one of these is the country's own interview,
      // which the shared header and footer carry (s9).
      expect(callsToAction, page.path).toEqual(isScored(address.route) ? [address.route.id] : []);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("says who the page is for before the first rule", () => {
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = buildRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      const text = readPlainText(page.html);
      const whoFor = composeWhoRoutesAreForSentence(address.country);
      expect(text, page.path).toContain(whoFor);
      // Before the rules, not after the last of them. Anchored on the section
      // rather than on the first rule card, because a route the product does
      // not score has statements and no cards (s9).
      expect(page.html.indexOf(whoFor.slice(0, 40))).toBeLessThan(page.html.indexOf('<section class="rules"'));
    }
  });

  it("the disclaimer is one sentence, from one source, on every page", () => {
    for (const page of pages) {
      const text = readPlainText(page.html);
      expect(text, page.path).toContain(DISCLAIMER);
      // Each page carries the addendum written for what it is: the scored
      // pages say they describe rather than decide, and the ones the checker
      // does not ask about say it never rules on them at all (s9).
      expect(text, page.path).toContain(
        unscoredPaths.has(page.path)
          ? ROUTE_PAGE_UNSCORED_ADDENDUM
          : ROUTE_PAGE_ADDENDUM,
      );
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * What a search result says about a route page: its figures, then what else
   * the route asks. Who the route is or is not for, and a rule that turns on a
   * number, are never listed by their phrase: the figures already say the
   * numbers, and a not-for card listed there would read as a condition to meet.
   * France's intra-corporate transfer page carries the not-for card that would
   * become a third item on a slip.
   */
  it("a page's description names its figures, and none of its for, not-for or threshold cards by their phrase", () => {
    const isUnlisted = (c: Criterion): boolean =>
      thresholdsUnder(c).length > 0 || ("field" in c && c.field === "citizenship");
    let figures = 0;
    const unlisted: string[] = [];
    for (const address of listRouteAddresses(SHIPPED_DATASET)) {
      const page = buildRoutePage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
      for (const thresholdCriterion of address.route.criteria.flatMap(thresholdsUnder)) {
        const { threshold, field } = thresholdCriterion;
        expect(page.description, page.path).toContain(formatEURPer(threshold.amount, periodOf(SHIPPED_DATASET, field)));
        figures += 1;
      }
      for (const unlistedCriterion of address.route.criteria.filter(isUnlisted)) {
        const phrase = criterionPhrase(SHIPPED_DATASET, unlistedCriterion).toLowerCase();
        expect(page.description.toLowerCase(), `${page.path}: "${phrase}"`).not.toContain(phrase);
        unlisted.push(`${page.path} ${unlistedCriterion.op}`);
      }
    }
    // The scan found its subject: figures on the pages, and the not-for card it is meant to catch.
    expect(figures).toBeGreaterThan(0);
    expect(unlisted).toContain("/france/ict-seconded-employee not-in");
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  it("no modelling vocabulary reaches a reader, in our own words", () => {
    // A verbatim quote is the authority's sentence and may not be edited — the
    // Dutch immigration service writes "the reduced salary criterion applies in
    // these 3 cases", and rewriting that to suit our glossary would be
    // inventing a source. The rule is about OUR words, so the quotes come out
    // before the scan.
    for (const page of pages) {
      const ours = readPlainText(page.html.replace(/<q[^>]*>[\s\S]*?<\/q>/g, " ")).toLowerCase();
      for (const word of ["modelled", "modeled", "modelling", "criterion", "criteria", "field id", "pipeline"])
        expect(ours, `${page.path}: ${word}`).not.toContain(word);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * "§" is in the name of every German route, so it greets a stranger before
   * any prose does: the sign is read as a reader reads it, and a citation's
   * number is said once.
   */
  it("prints the section symbol bare, and never restates a citation's number", () => {
    const german = pages.filter((page) => page.path.startsWith("/germany/"));
    expect(german.length).toBeGreaterThan(0);
    for (const page of german) {
      const text = readPlainText(page.html);
      expect((text.match(/§/g) ?? []).length, page.path).toBeGreaterThan(0);
      // No page explains the sign in words.
      expect(text, page.path).not.toContain("§ = section");
      // The stutter is a § citation followed by its own number restated in
      // words — "(§ 18b, section 18b)" or "§ 18g AufenthG (section 18g of the
      // Residence Act)". Prose may say "section 18g of the Residence Act" on
      // its own — the shortage page's door does, a link naming the law without
      // the symbol — so the shape is the citation's number, then that same
      // number after "section", close by.
      expect(text, page.path).not.toMatch(/§ ([0-9]+[a-z]?)\b[^§]{0,24}\bsections? \1\b/);
      // Never inside a quote: what a source said is verbatim by contract.
      for (const q of page.html.matchAll(/<blockquote[^>]*>([^]*?)<[/]blockquote>/g))
        expect(q[1], page.path).not.toContain("section ");
    }
    // A route's name is the name it is known by: the citation in it stands
    // as written, in the H1 and in the list of neighbours alike.
    const readRouteNameAt = (path: string): string =>
      listRouteAddresses(SHIPPED_DATASET).find((address) => address.path === path)!.route.name;
    const academic = pages.find((page) => page.path === "/germany/skilled-worker-academic")!;
    expect(readPlainText(academic.html)).toContain(readRouteNameAt("/germany/skilled-worker-academic"));
    expect(readPlainText(academic.html)).not.toContain("(§ 18b;");
    expect(readPlainText(academic.html)).not.toContain("(§ 18b (section");
    expect(readPlainText(academic.html)).toContain(readRouteNameAt("/germany/skilled-worker-vocational"));
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * R8 — no abbreviation goes unexplained on first use.
   */
  it("expands an abbreviation the first time a page uses it, and not after", () => {
    const germanBlueCardPage = pages.find((page) => page.path === "/germany/eu-blue-card-general")!;
    const text = readPlainText(germanBlueCardPage.html);
    // Where a section citation names its act, the act is said after it, in
    // the one form an abbreviation takes, and without the sign's words.
    const residenceActExpanded = `AufenthG (${ABBREVIATION_WORDS.AufenthG})`;
    expect(text).toMatch(new RegExp(`§ [0-9]+[a-z]? ${residenceActExpanded.replace(/[()]/g, "\\$&")}`));
    // Once, not on every citation on the page: the short form stands afterwards.
    expect(text.split(residenceActExpanded).length - 1).toBe(1);
    expect(text.split("AufenthG").length - 1).toBeGreaterThan(1);
    const experiencedWorkerPage = pages.find((page) => page.path === "/germany/experienced-worker")!;
    expect(readPlainText(experiencedWorkerPage.html)).toContain(`BeschV (${ABBREVIATION_WORDS.BeschV})`);
    // One page of each country carries the licence spelled out before its short form.
    for (const path of [
      "/germany/eu-blue-card-general", "/france/eu-blue-card",
      "/spain/eu-blue-card", "/netherlands/orientation-year",
    ]) {
      const page = pages.find((candidate) => candidate.path === path)!;
      const said = readPlainText(page.html);
      expect(said, path).toContain(DATA_LICENCE_FULL);
      expect(said.indexOf(DATA_LICENCE_FULL), path)
        .toBeLessThan(said.lastIndexOf(DATA_LICENCE_NAME));
    }
    // And the seal says what it stands for.
    for (const page of pages) {
      expect(page.html, page.path).toContain(`title="${PRODUCT_NAME}"`);
      expect(page.html, page.path).toContain(`aria-label="${PRODUCT_NAME}"`);
    }
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * R9 — a rule card never restates its own heading and stops.
   */
  it("no rule card is one sentence that only restates its heading", () => {
    for (const page of pages) {
      const cards = [...page.html.matchAll(/<article class="rule">([\s\S]*?)<\/article>/g)].map((m) => m[1]);
      // A rule card is what a criterion renders as, so a route with no
      // criteria has none — and must have none (s9).
      if (unscoredPaths.has(page.path)) expect(cards.length, page.path).toBe(0);
      else expect(cards.length, page.path).toBeGreaterThan(0);
      for (const card of cards) {
        const heading = /<h2>([^<]*)<\/h2>/.exec(card)?.[1] ?? "";
        const hasEvidence = card.includes("<q") || card.includes("rail-list") || card.includes('class="asks"');
        expect(hasEvidence, `${page.path}: "${heading}" says nothing its heading did not`).toBe(true);
      }
    }
    // The block that carries it names the question the interview will ask.
    const germanBlueCardPage = pages.find((page) => page.path === "/germany/eu-blue-card-general")!;
    expect(readPlainText(germanBlueCardPage.html)).toContain(SHIPPED_DATASET.fields.find((field) => field.id === "situation")!.label);
  });

  it("the rail's labels are a list, at every width — they cannot collide", () => {
    const withRail = pages.filter((p) => p.html.includes("rail-list"));
    expect(withRail.length).toBeGreaterThan(10);
    // No positioned label survives anywhere: the class the collision lived on
    // is not rendered and not styled.
    for (const page of pages) expect(page.html, page.path).not.toContain('class="lbl"');
  });
});

describe(ONE_PAGE_PER_ROUTE, () => {
  /**
   * A quoted card whose disjunction has an unquoted path lists that path's
   * question under "What the checker asks": a quote on one path does not
   * quote the rules of another. The Spanish and Dutch Blue Cards' salary
   * rules each have a path that asks a question no quote covers.
   */
  it("a quoted card lists the unquoted rules of its disjunction's paths: the Spanish and Dutch Blue Cards", () => {
    const pathQuestions = [
      { path: "/spain/eu-blue-card", field: "qualification_recent" },
      { path: "/netherlands/eu-blue-card", field: "qualification" },
    ];
    for (const { path, field } of pathQuestions) {
      const page = pages.find((p) => p.path === path);
      expect(page, `no page at ${path}`).toBeDefined();
      const listed = `<li>${escapeHtml(SHIPPED_DATASET.fields.find((f) => f.id === field)!.label)}</li>`;
      const asking = [...page!.html.matchAll(/<article class="rule">([\s\S]*?)<\/article>/g)]
        .map((m) => m[1])
        .filter((card) => (/<div class="asks">([\s\S]*?)<\/div>/.exec(card)?.[1] ?? "").includes(listed));
      expect(asking.length, `${path}: cards that ask ${field}`).toBe(1);
      // The card that asks it is quoted: the block speaks for its path.
      expect(asking[0]!.includes("<q") || asking[0]!.includes("rail-list"), path).toBe(true);
    }
  });
});
