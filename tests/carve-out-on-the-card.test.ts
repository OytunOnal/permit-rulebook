import { describe, expect, it } from "vitest";
import { WHO_THIS_DOES_NOT_BIND } from "../src/lib/copy/route-page.js";
import { scopeLine, type Dataset, type Profile } from "permit-rulebook-data";
import { NOT_CHECKED_HEADING, NOT_REQUIRED_FOR_YOUR_PASSPORT, ROUTE_DOOR } from "../src/lib/copy/verdict.js";
import { sayReadOn } from "../src/lib/copy/quotes.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { buildRoutePages } from "../src/lib/route-page/route-page.js";
import { readCardBlocks, readDrawnRoute, findPlaced, composeVerdictFor, composeVerdictOn, dropGlosses } from "./verdict-cards.js";
import { findResult, findRoute, findStatement } from "./route-of.js";
import { drawRoutePageAt } from "./route-page-at.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** A statement as the dataset writes it. A card explains a shorthand on its
 * first use on the screen (#156), so the blocks below are read without the
 * explainers. */
const statementText = (route: string, statement: string): string =>
  findStatement(SHIPPED_DATASET, route, statement).text;

const carveOutText = (route: string, statement: string): string =>
  findStatement(SHIPPED_DATASET, route, statement).except!.text;

/** A route's card on the verdict these answers read, on the shipped dataset
 * or on one a test writes. */
const cardFor = (answers: Profile, route: string, data: Dataset = SHIPPED_DATASET): string =>
  readDrawnRoute(composeVerdictOn(data, answers), route);
/** What else the card says is required, and what it says the passport is not
 * required to do — each read without the explainers. */
const precondOf = (answers: Profile, route: string): string =>
  dropGlosses(readCardBlocks(cardFor(answers, route), "preconditions", "preconditions asked"));
const carveOutOf = (answers: Profile, route: string, data: Dataset = SHIPPED_DATASET): string =>
  dropGlosses(readCardBlocks(cardFor(answers, route, data), "caveat carveout"));

/**
 * The reader: a job offer in the Netherlands, a salary above
 * the highly-skilled-migrant threshold, and everything else the interview asks
 * answered, so the route comes out met and the card is the full one.
 */
const turkish: Profile = {
  destination: "nl", citizenship: "TR", situation: "offer",
  salary_eur_month: "band_6", age_band: "a30to35", nl_recent_grad: "no", top200_grad: "no",
};
const japanese: Profile = { ...turkish, citizenship: "JP" };

/** The id of the Dutch highly skilled migrant route's sponsor condition, the
 * one a Turkish passport is released from. */
const SPONSOR_ID = "employer-must-be-a-recognised-sponsor";
/** That condition as the dataset writes it, so no case types its words. */
const SPONSOR = statementText("nl-hsm-30plus", SPONSOR_ID);
/** The carve-out that releases a Turkish passport from it, with its own quote
 * and read day. */
const SPONSOR_CARVE_OUT = findStatement(SHIPPED_DATASET, "nl-hsm-30plus", SPONSOR_ID).except!;

/**
 * On the screens a reader actually sees, the product asks which passport a
 * reader would apply with. A condition the IND does not apply to this reader
 * is not one of the conditions stated to them, and the sentence that says so
 * takes its place — carrying its own quote, like every other value.
 */
describe("the card for a Turkish passport on the Dutch highly skilled migrant route", () => {
  it("shows the route as it does today — a carve-out changes what is stated, never what is scored", () => {
    expect(findResult(SHIPPED_DATASET, turkish, "nl-hsm-30plus").status).toBe("met");
    expect(findResult(SHIPPED_DATASET, japanese, "nl-hsm-30plus").status).toBe("met");
  });

  it("does not state the recognised-sponsor condition to this reader", () => {
    const html = precondOf(turkish, "nl-hsm-30plus");
    expect(html).not.toContain(SPONSOR);
    // The conditions that DO bind are untouched: a carve-out releases one
    // sentence, never the block it sits in.
    expect(html).toContain(NOT_CHECKED_HEADING);
    expect(html).toContain(statementText("nl-hsm-30plus", "salary-must-match-the-market-rate"));
  });

  it("does not count a condition that does not bind this reader among the ones stated", () => {
    const route = findRoute(SHIPPED_DATASET, "nl-hsm-30plus");
    const line = readCardBlocks(cardFor(turkish, "nl-hsm-30plus"), "scoped");
    expect(line).toContain(scopeLine(route, { reader: "answered", profile: turkish }));
    expect(line).not.toContain(scopeLine(route, { reader: "answered", profile: {} }));
    // Every card links on to the page that states the rules in full.
    expect(line).toContain(ROUTE_DOOR);
  });
});

describe("the carve-out block on the Dutch highly skilled migrant route's card", () => {
  it("puts the carve-out in its place, with the IND's own sentence and the day it was read", () => {
    const html = carveOutOf(turkish, "nl-hsm-30plus");
    expect(html).toContain(NOT_REQUIRED_FOR_YOUR_PASSPORT);
    expect(html).toContain(carveOutText("nl-hsm-30plus", SPONSOR_ID));
    // The quote itself goes where every quote on a card goes.
    const quotes = readCardBlocks(cardFor(turkish, "nl-hsm-30plus"), "sources");
    expect(quotes).toContain(escapeHtml(SPONSOR_CARVE_OUT.source.quote));
    expect(quotes).toContain(sayReadOn(SPONSOR_CARVE_OUT.source.retrieved_at));
  });

  it("still tells this reader the application needs a provisional residence permit", () => {
    // Turkey is not among the passports the IND exempts (ten named in the
    // carve-out; the eleventh entry on the IND's list is the EU/EEA class).
    expect(precondOf(turkish, "nl-hsm-30plus")).toContain(statementText("nl-hsm-30plus", "mvv-needed"));
    expect(carveOutOf(turkish, "nl-hsm-30plus")).not.toContain(carveOutText("nl-hsm-30plus", "mvv-needed"));
  });

  it("states the sponsor condition to a Japanese passport, and drops the MVV line", () => {
    expect(precondOf(japanese, "nl-hsm-30plus")).toContain(SPONSOR);
    expect(carveOutOf(japanese, "nl-hsm-30plus")).not.toContain(carveOutText("nl-hsm-30plus", SPONSOR_ID));
    expect(precondOf(japanese, "nl-hsm-30plus")).not.toContain(statementText("nl-hsm-30plus", "mvv-needed"));
    expect(carveOutOf(japanese, "nl-hsm-30plus")).toContain(carveOutText("nl-hsm-30plus", "mvv-needed"));
  });
});

describe("the Dutch highly skilled migrant route's page", () => {
  it("shows both halves on the route page, which has no reader", () => {
    const html = drawRoutePageAt(SHIPPED_DATASET, "highly-skilled-migrant-30-or-older");
    // The condition, as it stands for everybody.
    expect(html).toContain(SPONSOR);
    expect(html).toContain(escapeHtml(findStatement(SHIPPED_DATASET, "nl-hsm-30plus", SPONSOR_ID).source!.quote));
    // And, under it, who it does not bind — its own words, its own quote, its
    // own read date.
    expect(html).toContain(WHO_THIS_DOES_NOT_BIND);
    expect(html).toContain(escapeHtml(SPONSOR_CARVE_OUT.source.quote));
    expect(html).toContain(sayReadOn(SPONSOR_CARVE_OUT.source.retrieved_at));
  });
});

describe("every card block reads the reader's passport", () => {
  it("escapes what it prints, like every other block", () => {
    const altered = structuredClone(SHIPPED_DATASET);
    findStatement(altered, "nl-hsm-30plus", SPONSOR_ID).except!.text = "a & b <em>c</em>";
    expect(carveOutOf(turkish, "nl-hsm-30plus", altered)).toContain("a &amp; b &lt;em&gt;c&lt;/em&gt;");
  });

  it("says nothing where nothing is carved out", () => {
    // A German route names no passport at all, and a reader who has not
    // answered the passport question is bound by everything.
    expect(carveOutOf({ ...turkish, destination: "de" }, "de-blue-card-general")).toBe("");
    expect(carveOutOf({}, "nl-hsm-30plus")).toBe("");
    expect(precondOf({}, "nl-hsm-30plus"))
      .toContain(SPONSOR);
  });
});

/**
 * The IND names three routes a Turkish passport needs no recognised sponsor
 * for, and each gets the same walk. A block the page forgets to call is a
 * block that does not exist, so the results page is read for the call, on both
 * card layouts.
 */
describe("the other two permits the IND names, and the page that calls the block", () => {
  const SPONSORED: [string, string][] = [
    ["nl-hsm-30plus", "employer-must-be-a-recognised-sponsor"],
    ["nl-hsm-under30", "employer-must-be-a-recognised-sponsor"],
    ["nl-researcher", "the-institute-must-be-a-recognised-sponsor"],
  ];

  for (const [route, statement] of SPONSORED)
    it(`${route}: a Turkish passport is released from the sponsor condition, a Japanese one is not`, () => {
      const condition = statementText(route, statement);
      expect(precondOf(turkish, route)).not.toContain(condition);
      expect(carveOutOf(turkish, route)).toContain(carveOutText(route, statement));
      expect(precondOf(japanese, route)).toContain(condition);
      expect(carveOutOf(japanese, route)).not.toContain(carveOutText(route, statement));
    });

  it("the results page calls the carve-out block on both card layouts", () => {
    // The Turkish reader's open card for 30 or older and not-yet row for
    // under 30 both say what the IND releases them from.
    const verdict = composeVerdictFor(turkish);
    const card = findPlaced(verdict, "nl-hsm-30plus");
    const row = findPlaced(verdict, "nl-hsm-under30");
    expect(card?.kind).toBe("open");
    expect(row?.kind).toBe("not-yet");
    for (const { html } of [card!, row!]) expect(html).toContain('<div class="caveat carveout">');
  });

  it("a route page shows who the provisional residence permit does not bind", () => {
    const page = buildRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE).find((p) => p.path.includes("/netherlands/") && p.path.includes("researcher"));
    expect(page, "no Dutch researcher page was built").toBeDefined();
    expect(page!.html).toContain(WHO_THIS_DOES_NOT_BIND);
    // Its own words, after the condition above it has explained the MVV.
    expect(page!.html).toContain(carveOutText("nl-researcher", "mvv-needed"));
    expect(page!.html).toContain(carveOutText("nl-researcher", "the-institute-must-be-a-recognised-sponsor"));
  });
});
