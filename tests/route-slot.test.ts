import { describe, expect, it } from "vitest";
import {
  deriveQuestions, fillRouteSlots, hostKindOf, type Dataset, type Profile,
} from "permit-rulebook-data";
import { sayConsolidatedTextOn } from "../src/lib/copy/quotes.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { makeRoutePage } from "../src/lib/route-page/make-route-page.js";
import { listRouteAddresses } from "../src/lib/slug.js";
import { copyOfDataset } from "./copy-of-dataset.js";
import { readBuiltPages, listHeadings, drawQuestionCards } from "./reader-pages.js";
import { readCardBlocks, readDrawnRoute, composeVerdictOn } from "./verdict-cards.js";
import { warnBuildNotTested, sayWhyNoBuild } from "./why-no-build.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** Why the built pages cannot be read here, or null when they can. */
const noBuild = sayWhyNoBuild("dist/");
if (noBuild) warnBuildNotTested("the route slots on the built pages", noBuild);

/**
 * #159 — a question names a route through its slot, which says what the route is.
 *
 * The dataset writes `{route:<route id>}` where a question names a route, and
 * the data package fills it. Wherever the site prints a question's label, help
 * or subject, it prints the filled text: the reader reads the route's country,
 * its name and what it is, and never the slot.
 */

/** The written form of a route slot, as the contract declares it. */
const SLOT_OPENING = "{route:";

/** The spouse question, which names the Opportunity Card. */
const SPOUSE = "partner_ck";

/** The spouse question's card, drawn by the renderer every question card is
 * drawn with: no walk of `drawQuestionCards` reaches the spouse question, so it
 * is drawn here on its own. */
const drawSpouseCard = (): string => drawQuestionCard({
  dataset: SHIPPED_DATASET, question: deriveQuestions(SHIPPED_DATASET).find((q) => q.field === SPOUSE)!,
  answers: {}, asked: [], editing: null, total: 10,
});

describe("the spouse question's card", () => {
  it("shows the slot filled", () => {
    const label = SHIPPED_DATASET.fields.find((f) => f.id === SPOUSE)!.label;
    expect(label, "the spouse question names no route through a slot").toContain(SLOT_OPENING);
    expect(listHeadings(drawSpouseCard())).toContain(fillRouteSlots(label, SHIPPED_DATASET));
  });

  it("draws its learn link to the card's own page with its host's label", () => {
    const learn = SHIPPED_DATASET.fields.find((f) => f.id === SPOUSE)!.learn!;
    const link = /<p class="qlearn">[\s\S]*?<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(drawSpouseCard());
    expect(link, "the spouse card draws no learn link").not.toBeNull();
    expect(link![1]).toBe(learn.url);
    // An authority's page: the label as written, and no consolidated-text kind after it.
    expect(hostKindOf(learn.url)).toBe("authority");
    expect(link![2]).toBe(fillRouteSlots(learn.label, SHIPPED_DATASET));
    expect(link![2]).not.toContain(sayConsolidatedTextOn(new URL(learn.url).host.replace(/^www\./, "")));
  });
});

describe("no reader sees a route slot", () => {
  it("on any question card a walk meets", () => {
    const cards = drawQuestionCards();
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(card.html, card.where).not.toContain(SLOT_OPENING);
  });

  it.skipIf(noBuild !== null)("on any page the build draws", () => {
    for (const page of readBuiltPages()) expect(page.html, page.where).not.toContain(SLOT_OPENING);
  });
});

/**
 * A written dataset whose shortage question names a route in its label and in
 * its help. The help is printed on the question card, in a results card's
 * learn box and on the route page's asks block; the label on the card and the
 * asks block.
 */
const SHORTAGE = "occupation_shortage";
// A slot naming the Opportunity Card, written into the label and help so each case can see it drawn filled.
const SLOT = `${SLOT_OPENING}de-chancenkarte}`;

function composeDatasetWithShortageSlots(): Dataset {
  const slotted = copyOfDataset();
  const field = slotted.fields.find((f) => f.id === SHORTAGE)!;
  field.label = `Is your occupation on the shortage list, which ${SLOT} does not read?`;
  field.learn!.label = `Check the shortage groups, which ${SLOT} does not read`;
  return slotted;
}

/** Deniz, unsure whether his occupation is on Germany's shortage list. */
const UNSURE: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "recognized", occupation_it: "no", occupation_shortage: "unknown", experience_5y: "lt2",
  experience_7y: "lt3", salary_eur_year: "band_0", german: "none", english: "none", funds_eur_month: "band_0",
  age_band: "a30to35", de_stay6m: "no", partner_ck: "no",
};

describe("a slot in a question's label or help is drawn filled", () => {
  const filled = fillRouteSlots(SLOT, SHIPPED_DATASET);

  it("on its question card", () => {
    const slotted = composeDatasetWithShortageSlots();
    const question = deriveQuestions(slotted).find((q) => q.field === SHORTAGE)!;
    const html = drawQuestionCard({ dataset: slotted, question, answers: {}, asked: [], editing: null, total: 10 });
    expect(html).not.toContain(SLOT_OPENING);
    expect(html.split(filled).length - 1, "the label and the help, each filled").toBe(2);
  });

  it("in a results card's learn box", () => {
    const slotted = composeDatasetWithShortageSlots();
    const html = readCardBlocks(readDrawnRoute(composeVerdictOn(slotted, UNSURE), "de-blue-card-shortage"), "learn");
    expect(html, "the shortage card draws no learn box").not.toBe("");
    expect(html).not.toContain(SLOT_OPENING);
    expect(html).toContain(filled);
  });

  it("on the route page's asks block", () => {
    const slotted = composeDatasetWithShortageSlots();
    const address = listRouteAddresses(slotted).find((a) => a.route.id === "de-blue-card-shortage")!;
    const { html } = makeRoutePage(slotted, address, PINNED_WATCH_STATE);
    expect(html).not.toContain(SLOT_OPENING);
    expect(html).toContain(filled);
  });
});
