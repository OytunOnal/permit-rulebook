import { describe, expect, it } from "vitest";
import {
  phraseAtStartOf, phraseOf, deriveBands, deriveQuestions, evaluate, fillRouteSlots, remainingQuestions, shortLabelOf, subjectOf,
} from "permit-rulebook-data";
import { decideArrival, type ArrivalFacts } from "../src/lib/arrival.js";
import { drawArrivalLine } from "../src/lib/arrival-line.js";
import { ABBREVIATIONS, createPageGlossary } from "../src/lib/gloss.js";
import {
  sayComingFromRouteLine, sayPlaceAsksMoreClause, sayPlaceOnRecordLine, sayPlaceOnRecordNowLine,
} from "../src/lib/copy/interview.js";
import { restore, serialize } from "../src/lib/record.js";
import { CAME_FROM_LINE } from "../src/lib/copy/verdict.js";
import type { Profile } from "permit-rulebook-data";
import { readPlainText } from "./text-of.js";
import { listEveryDrawnRoute, composeVerdictOn } from "./verdict-cards.js";
import { findRoute } from "./route-of.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import type { PageOnSite } from "../scripts/browser/browser.mjs";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { arrivalReads } from "../src/lib/data-package.js";

/**
 * A reader who has answered before, arriving from a country or a route page.
 *
 * The pre-scoped "Check yours" is the one call to action on 27 of the 29 pages,
 * and for anyone with a saved record it was dead: `/?country=fr` rendered the
 * German answers unchanged, with the word France nowhere on the screen
 * (isolated v1-gate critique, 2026-09-08, B2). "A link is not louder than a
 * declaration" was the old rule; it is louder than a STALE one, which is what a
 * record for another country becomes the moment the reader asks about this one.
 */
const germanRecord: Profile = {
  destination: "de", citizenship: "IN", situation: "offer", qualification: "degree",
  recognition_de: "recognized", occupation_shortage: "yes", experience_5y: "lt2", experience_7y: "3to5",
  // band_5 on the pooled ladder = €45,934.20 – under €50,700.
  salary_eur_year: "band_5", german: "b1", english: "c1", funds_eur_month: "band_1",
};

/** A reader with nothing on the record. */
const noRecord = { answers: {}, order: [] };
/** What an address that names nothing the dataset has does to that reader. */
const untouched = { record: { answers: {}, order: [] }, arrivalRouteId: null, line: null };

/** Checks a German record arriving in France is re-scoped to France, keeping the facts France reads. */
function expectGermanRecordAnswersAboutFrance() {
  const order = Object.keys(germanRecord);
  const { record, line } = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=fr", record: { answers: germanRecord, order } });
  expect(line?.movedFromAnotherCountry, "the move from Germany is not said as a move").toBe(true);
  expect(record.answers["destination"]).toBe("fr");
  // Facts France reads are hers still; facts only Germany reads are gone.
  expect(record.answers["citizenship"]).toBe("IN");
  expect(record.answers["qualification"]).toBe("degree");
  expect(record.answers["recognition_de"], "a German-only answer survived into France")
    .toBeUndefined();
  // The amount travels: one pooled ladder, so the band names the same euros.
  const bands = deriveBands(SHIPPED_DATASET, "salary_eur_year");
  expect(bands.find((b) => b.id === record.answers["salary_eur_year"])!.label)
    .toBe("\u20ac45,934.20 \u2013 under \u20ac50,700");
  // And the verdicts are French.
  expect(evaluate(SHIPPED_DATASET, record.answers).filter((r) => r.status !== "hold").every((r) => r.country === "FR"))
    .toBe(true);
}

describe("an arrival that names a country re-scopes the record", () => {
  it("the country in the link is where the record now stands", () => {
    // The arrival names a country; this is only the address it resolves to.
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=fr", record: noRecord }).record.answers["destination"]).toBe("fr");
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=fr-talent-blue-card", record: noRecord }).record.answers["destination"]).toBe("fr");
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=zz", record: noRecord })).toEqual(untouched);
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-does-not-exist", record: noRecord })).toEqual(untouched);
  });

  it("a German record arriving in France answers about France, keeping what it can", expectGermanRecordAnswersAboutFrance);

  it("arriving where the record already is changes nothing at all", () => {
    const order = Object.keys(germanRecord);
    const arrival = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=de", record: { answers: germanRecord, order } });
    expect(arrival.line).toBeNull();
    expect(arrival.record).toEqual({ answers: germanRecord, order });
  });

  it("the stored record keeps its version: nothing about what an answer means moved", () => {
    // The ladder is the one it always was, so a record written yesterday still
    // names the amounts it named. Written by the module's own `serialize`, so
    // a future format change cannot leave these tests reading a dead contract:
    // the record reads back only under the version it was written with.
    expect(restore(serialize({ destination: "de" }, ["destination"]), deriveQuestions(SHIPPED_DATASET)))
      .toEqual({ answers: { destination: "de" }, history: ["destination"] });
  });
});

describe("a route arrival, from the verdict", () => {
  it("the card of the route the reader came from is the one marked, and says so", () => {
    // The German record arriving from Germany's researcher page: the record
    // stands where it is, and the route the link names is the one marked.
    const verdict = composeVerdictOn(SHIPPED_DATASET, germanRecord, "de-researcher");
    const marked = listEveryDrawnRoute(verdict).filter((c) => c.html.includes("data-came-from="));
    expect(marked.map((c) => c.route), "no card is marked as the one the reader came from").toEqual(["de-researcher"]);
    expect(marked[0]!.html).toContain(`data-came-from="de-researcher"`);
    expect(readPlainText(marked[0]!.html)).toContain(findRoute(SHIPPED_DATASET, "de-researcher").name);
    expect(marked[0]!.html).toContain(CAME_FROM_LINE);
  });
});

const skipped = skipReason();

/** Opens `path` on the site with a saved German record, as the critique's reader arrived. */
async function openWithTheGermanRecord(site: PageOnSite, path: string): Promise<void> {
  await new InterviewPage(site).seed(germanRecord);
  await site.page.goto(site.url(path));
}

/**
 * In the page: clicks the page's own call to action, not the header's: both
 * say "Check yours", and the header's is the unscoped one. Returns its href.
 */
function clickCheckYours(): string | null {
  const link = [...document.querySelectorAll("a")].find((x) => /[?](country|route)=/.test(x.getAttribute("href") || ""));
  if (!link) throw new Error("no pre-scoped call to action on this page");
  link.click();
  return link.getAttribute("href");
}

// The pre-scoped "Check yours" clicked: the gesture both walks arrive by.
const CLICK_CHECK_YOURS = `(${clickCheckYours})()`;

/** In the page: the card marked as the one the reader came from, whether every
 * fold around it is open, and whether it is in view, as JSON. */
function readCameFromCard(): string {
  const card = document.querySelector<HTMLElement>("[data-came-from]");
  const box = card ? card.getBoundingClientRect() : null;
  const open = card ? [...document.querySelectorAll("details")].filter((d) => d.contains(card)).every((d) => d.open) : false;
  return JSON.stringify({ found: card ? card.dataset.cameFrom : null,
    inView: box ? box.top > -240 && box.top < window.innerHeight : false, open });
}

/** In the page: the address's query, each verdict's country, the lines of what was recorded, and the screen's
 * first words, as JSON. */
function readArrivedVerdicts(): string {
  return JSON.stringify({ url: location.search,
    countries: [...document.querySelectorAll("#main .country")].map((c) => c.textContent!.trim()),
    recorded: [...document.querySelectorAll(".recorded")].map((p) => p.textContent!.trim()),
    text: (document.getElementById("main")!.textContent || "").split(/\s+/).join(" ").slice(0, 300) });
}

/** Checks a German record following France's "Check yours" lands on French verdicts and a line saying so. */
async function expectFranceCheckYoursShowsFrance() {
  const seen = JSON.parse(await walkBuiltSite(async (site) => {
    const { page } = site;
    await openWithTheGermanRecord(site, "/france/");
    await page.evaluate(CLICK_CHECK_YOURS);
    await page.waitUntilNewDocumentDrawn();
    return page.evaluate(`(${readArrivedVerdicts})()`);
  }, { viewport: { width: 1100, height: 1000 }, mobile: false }) as string) as
    { url: string; countries: string[]; recorded: string[]; text: string };

  expect(seen.url).toBe("?country=fr");
  // Not one German verdict on a screen the reader asked about France.
  expect(seen.countries.filter((c) => c.includes(phraseOf("DE"))), seen.countries.join(" | ")).toEqual([]);
  expect(seen.recorded.join(" "), seen.text).toContain(phraseOf("FR"));
}

/** Checks a route arrival lands on that route's card: marked, unfolded and in view. */
async function expectRouteArrivalLandsOnItsCard() {
  const seen = JSON.parse(await walkBuiltSite(async (site) => {
    const { page } = site;
    await openWithTheGermanRecord(site, "/germany/researcher/");
    await page.evaluate(CLICK_CHECK_YOURS);
    await page.waitUntilNewDocumentDrawn();
    // The landing scrolls to the card, after the draw.
    await page.waitUntilAtRest();
    return page.evaluate(`(${readCameFromCard})()`);
  },{ viewport: { width: 1100, height: 1000 }, mobile: false }) as string) as
    { found: string | null; inView: boolean; open: boolean };

  // Which card is marked, and what it says, is the verdict's ("a route
  // arrival, from the verdict"); the page lands on it: every fold around
  // it opened, and the card in view.
  expect(seen.found, "no card is marked as the one the reader came from").toBe("de-researcher");
  expect(seen.open, "the group holding it is still collapsed").toBe(true);
  expect(seen.inView, "the card is out of view").toBe(true);
}

describe.skipIf(skipped !== null)("the walk the critique took, with a record in the browser", () => {
  it("a German record, /france/, Check yours: French verdicts and a line saying so", expectFranceCheckYoursShowsFrance, 180000);

  it("a route arrival scrolls to that route's card and marks it", expectRouteArrivalLandsOnItsCard, 180000);
});

/** The line as a reader reads it, on a screen whose glossary is fresh. */
const readLineText = (facts: ArrivalFacts): string => readPlainText(drawArrivalLine(SHIPPED_DATASET, facts, createPageGlossary()));
/** A complete record for one country, every question answered. */
const makeFullRecord = (code: string): { answers: Profile; order: string[] } => {
  // A complete interview for one country, answered the way a reader would.
  const answers: Profile = { destination: code.toLowerCase(), citizenship: "IN" };
  const order = ["destination", "citizenship"];
  for (let i = 0; i < 30; i++) {
    const next = remainingQuestions(SHIPPED_DATASET, answers)[0];
    if (!next) break;
    const pick = next.options.find((o) => !o.is_unknown && !o.is_fallback) ?? next.options[0]!;
    answers[next.field] = pick.value;
    order.push(next.field);
  }
  return { answers, order };
};

/**
 * The sentence the arrival prints, over every country pair.
 *
 * Two defects, both read off the live site (deploy 34263141644 and the Spec
 * review, 2026-09-08). It lower-cased the ledger label "IT work" into the
 * fragment "it work"; and it was built from the answers the move DROPPED, so a
 * reader arriving in France was told five German questions were coming back
 * when what actually followed were two French ones. The line reads forwards,
 * off the facts `decideArrival` returns: what survived, and how many questions
 * this country still has.
 */
describe("the arrival line says what actually happens next", () => {
  it("names only answers that survived and only questions that are actually coming", expectArrivalLineNamesOnlyWhatComes);

  it("uses a declared name for every field the interview can ask", expectArrivalLineUsesDeclaredNames);

  it("is built the way the ruling wrote it", expectArrivalLineBuiltAsRuled);

  it("France three times: a country's own page names the country once before it says anything else", () => {
    const order = Object.keys(germanRecord);
    const { line } = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=fr", record: { answers: germanRecord, order } });
    expect(line?.route, "a country's own page is not a route").toBeNull();
    const text = readLineText(line!);
    expect(text.slice(0, text.indexOf(".") + 1)).toBe(sayPlaceOnRecordNowLine(phraseAtStartOf("FR")));
  });

  it("the route's name is glossed with the screen's glossary, once", expectRouteNameGlossedOnce);

  it("is one status line, with the dataset's words escaped", () => {
    const facts = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-blue-card-general", record: noRecord }).line!;
    const route = { ...facts.route!, name: "EU Blue Card <general> & more" };
    const html = drawArrivalLine(SHIPPED_DATASET, { ...facts, route }, createPageGlossary());
    expect(html).toMatch(/^<p class="recorded" role="status">[^<]*<\/p>$/);
    expect(readPlainText(html)).toContain(route.name);
  });

  it("an arrival that changes nothing is not an event", () => {
    const record = makeFullRecord("DE");
    expect(decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?country=de", record }).line).toBeNull();
  });
});

/** Checks, over every country pair, that the line names only kept answers and the questions still coming. */
function expectArrivalLineNamesOnlyWhatComes() {
  for (const from of SHIPPED_DATASET.countries)
    for (const to of SHIPPED_DATASET.countries) {
      if (from.code === to.code) continue;
      const record = makeFullRecord(from.code);
      const { record: after, line } = decideArrival(arrivalReads, SHIPPED_DATASET, { search: `?country=${to.code.toLowerCase()}`, record });
      const where = `${from.code} → ${to.code}`;
      expect(line?.movedFromAnotherCountry, `${where}: the move is not said as a move`).toBe(true);

      // Every named answer is one the reader still has on the record.
      for (const field of line!.kept)
        expect(after.answers[field], `${where}: ${field} is named but not kept`).toBeDefined();
      expect(line!.kept, `${where}: the destination is not an answer that survived`)
        .not.toContain("destination");
      // The count is the questions the interview will actually ask next.
      expect(line!.asks, where).toBe(remainingQuestions(SHIPPED_DATASET, after.answers).length);

      // In the dataset's own words, with no field id in it.
      const text = readLineText(line!);
      expect(text, where).not.toMatch(/_/);
      for (const field of line!.kept)
        expect(text, `${where}: ${field}`).toContain(subjectOf(SHIPPED_DATASET, field));
      // And nothing the move dropped is named anywhere in it.
      for (const field of record.order.filter((f) => after.answers[f] === undefined))
        expect(text, `${where}: ${field} was dropped but is named`).not.toContain(subjectOf(SHIPPED_DATASET, field));
    }
}

/** Checks the line names every field by a declared name, in the case the dataset wrote it. */
function expectArrivalLineUsesDeclaredNames() {
  for (const def of SHIPPED_DATASET.fields) {
    const text = readLineText({ route: null, country: "DE", movedFromAnotherCountry: true, kept: [def.id], asks: 0 });
    // The subject with any route it names said in full (#159), or the short label.
    const declared = [def.subject && fillRouteSlots(def.subject, SHIPPED_DATASET), def.short_label].filter(Boolean);
    expect(declared.some((name) => text.includes(name!)), `${def.id}: "${text}" names it by no declared name`)
      .toBe(true);
    expect(text, def.id).not.toMatch(/_/);
  }
  // A name stands in the case the dataset wrote it: the subject as written, and never the
  // short label lower-cased, which turns an acronym into a fragment.
  const field = "occupation_it";
  const short = shortLabelOf(SHIPPED_DATASET, field);
  expect(short, "precondition: the short label has a capital to lose").not.toBe(short.toLowerCase());
  const itWork = readLineText({ route: null, country: "DE", movedFromAnotherCountry: true, kept: [field], asks: 0 });
  expect(itWork).toContain(subjectOf(SHIPPED_DATASET, field));
  expect(itWork).not.toContain(short.toLowerCase());
}

/** Checks each shape of the line against the copy module's sentences, as the ruling wrote them. */
function expectArrivalLineBuiltAsRuled() {
  // A move from a country's own page: the place on the record now, the
  // answers kept, and what the place still asks, said after them.
  const moved = readLineText({ route: null, country: "FR", movedFromAnotherCountry: true, kept: ["citizenship", "german"], asks: 2 });
  expect(moved.startsWith(sayPlaceOnRecordNowLine(phraseAtStartOf("FR")))).toBe(true);
  expect(moved).toContain(`${subjectOf(SHIPPED_DATASET, "citizenship")} and ${subjectOf(SHIPPED_DATASET, "german")}`);
  expect(moved.endsWith(`; ${sayPlaceAsksMoreClause(phraseOf("FR"), 2)}.`)).toBe(true);
  // Nothing kept: no clause about answers, and the count opens its clause.
  expect(readLineText({ route: null, country: "ES", movedFromAnotherCountry: true, kept: [], asks: 1 }))
    .toBe(`${sayPlaceOnRecordNowLine(phraseAtStartOf("ES"))} ${sayPlaceAsksMoreClause(phraseAtStartOf("ES"), 1)}.`);
  // A first arrival says where the record stands and no more: the reader has
  // answered nothing, and the question counter under the line already states
  // how many are coming.
  expect(readLineText({ route: null, country: "DE", movedFromAnotherCountry: false, kept: [], asks: 12 }))
    .toBe(sayPlaceOnRecordLine(phraseAtStartOf("DE")));
  const route = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-blue-card-general", record: noRecord }).line!.route!;
  expect(readLineText({ route, country: "DE", movedFromAnotherCountry: false, kept: [], asks: 12 }))
    .toBe(sayComingFromRouteLine(route.name, phraseOf("DE")));
}

/** Checks a route's name has its shorthand explained on the screen's first use, and not after. */
function expectRouteNameGlossedOnce() {
  const facts = decideArrival(arrivalReads, SHIPPED_DATASET, { search: "?route=de-blue-card-general", record: noRecord }).line!;
  // No route's name cites a single section of an act today; one that did
  // would have it explained on the screen's first use and not after.
  const route = { ...facts.route!, name: "EU Blue Card (§ 18g AufenthG)" };
  const [, words] = ABBREVIATIONS.find(([token]) => token === "AufenthG")!;
  const glossary = createPageGlossary();
  expect(readPlainText(drawArrivalLine(SHIPPED_DATASET, { ...facts, route }, glossary))).toContain(words);
  expect(readPlainText(drawArrivalLine(SHIPPED_DATASET, { ...facts, route }, glossary))).not.toContain(words);
}
