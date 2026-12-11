import { describe, expect, it } from "vitest";
import {
  LANGUAGE_NAMES, evaluate, forEachCriterion,
  type Dataset, type Profile, type Route, type RouteStatement, type ThresholdCriterion,
} from "permit-rulebook-data";
import { PAGE_ALSO_SAYS, UNSOURCED_REASON_SAID, sayLanguageNote, sayLastCheckedOn, sayReadOn, saySameNumberNote } from "../src/lib/copy/quotes.js";
import {
  APPLIES_TO_YOU, DOES_NOT_APPLY_TO_YOU, NOT_CHECKED_HEADING, NO_OFFICIAL_WORDING_HEADING, WHAT_THIS_ROUTE_ASKS,
} from "../src/lib/copy/verdict.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { NOTE_SEPARATOR, readHost } from "../src/lib/quote.js";
import {
  readCardBlocks, readDrawnRoute, listEveryDrawnRoute, drawQuoteEnd, listQuoteLines, findStanding, composeVerdictOn, dropGlosses,
} from "./verdict-cards.js";
import { DUTCH_GRADUATE, findBand } from "./personas.js";
import { readPlainText } from "./text-of.js";
import { findRoute } from "./route-of.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** The card or row a route is drawn with on the verdict these answers read. */
const readDrawnRouteFor = (answers: Profile, id: string, data: Dataset = SHIPPED_DATASET): string => readDrawnRoute(composeVerdictOn(data, answers), id);

/** The verdict of a reader who has answered nothing: every route of every
 * country on the screen, each card drawn for no reader in particular. */
let blankVerdict: ReturnType<typeof composeVerdictOn> | undefined;
const composeBlankVerdictOnce = (): ReturnType<typeof composeVerdictOn> => (blankVerdict ??= composeVerdictOn(SHIPPED_DATASET, {}));
const readBlankDrawnRoute = (id: string): string => readDrawnRoute(composeBlankVerdictOnce(), id);

/** The status the engine gives a route on these answers. */
const readStatus = (answers: Profile, id: string): string => {
  const result = evaluate(SHIPPED_DATASET, answers).find((r) => r.route.id === id);
  if (!result) throw new Error(`${id} is not scored on these answers`);
  return result.status;
};

/** A reader the experienced-worker route, a route with one threshold, measures
 * on that threshold. */
const EXPERIENCED_WORKER: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", qualification: "degree",
  recognition_de: "recognized", occupation_shortage: "yes", experience_5y: "2plus", experience_7y: "3to5",
  salary_eur_year: findBand("salary_eur_year", 48000),
};

/** How much of a source list follows a quote's end: enough to hold its
 * line's marks, short of the next quote's. */
const QUOTE_ROW_LENGTH = 400;

/** The stretch of a source list from where the quote ending on `amount` ends. */
const readQuoteRowNear = (html: string, amount: string): string => {
  const at = html.indexOf(drawQuoteEnd(amount));
  return html.slice(at, at + QUOTE_ROW_LENGTH);
};

/** A card's blocks, by the piece that draws them: what else is required, and
 * what the source qualifies, sourced or not. */
const readPrecond = (card: string): string => readCardBlocks(card, "preconditions", "preconditions asked");
const readCaveats = (card: string): string => readCardBlocks(card, "caveat", "caveat no-source");
const readSourcedCaveat = (card: string): string => readCardBlocks(card, "caveat");
const readUnsourcedCaveat = (card: string): string => readCardBlocks(card, "caveat no-source");
const readRail = (card: string): string => readCardBlocks(card, "rail");
const readSources = (card: string): string => readCardBlocks(card, "sources");

/** The shipped dataset with one route replaced, so a card can carry what no
 * shipped route does. */
const replaceRoute = (route: Route): Dataset => {
  const altered = structuredClone(SHIPPED_DATASET);
  for (const country of altered.countries)
    country.routes = country.routes.map((r) => (r.id === route.id ? route : r));
  return altered;
};

/** The amounts a route's rail asks of a reader with these answers, as its
 * route standing carries them; none where it is measured on no band. */
const listAmountsTheRailAsks = (answers: Profile, id: string): number[] =>
  findStanding(composeVerdictOn(SHIPPED_DATASET, answers), id).measuredOn?.thresholds.map((t) => t.criterion.threshold.amount) ?? [];

/** A threshold of a shipped route, by the field it measures and its amount. */
function findThreshold(id: string, field: string, amount: number): ThresholdCriterion {
  let found: ThresholdCriterion | undefined;
  forEachCriterion(findRoute(SHIPPED_DATASET, id).criteria, (c) => {
    if (c.op !== "gte") return;
    const isThisOne = c.field === field && c.threshold.amount === amount;
    if (isThisOne) found = c;
  });
  if (!found) throw new Error(`${id} asks no ${field} of ${amount}`);
  return found;
}

/** A threshold's label as a card prints it; one with none fails the case. */
function readThresholdLabel(threshold: ThresholdCriterion): string {
  if (!threshold.threshold_label) throw new Error(`${threshold.field} has no label`);
  return escapeHtml(threshold.threshold_label);
}

/** A threshold's quote as a card prints it. */
const readThresholdQuote = (threshold: ThresholdCriterion): string => escapeHtml(threshold.threshold.quote);

/** The under-30 route's reduced salary threshold, a recent graduate's. */
const REDUCED = findThreshold("nl-hsm-under30", "salary_eur_month", 3122);
/** The under-30 route's full salary threshold. */
const FULL = findThreshold("nl-hsm-under30", "salary_eur_month", 4357);
/** The 30-plus route's full salary threshold, quoted from an English page. */
const THIRTY_PLUS_SALARY = findThreshold("nl-hsm-30plus", "salary_eur_month", 5942);
/** The Opportunity Card's living-costs threshold. */
const FUNDS = findThreshold("de-chancenkarte", "funds_eur_month", 1091);
/** The general Blue Card's salary threshold, quoted in German. */
const BLUE_CARD_SALARY = findThreshold("de-blue-card-general", "salary_eur_year", 50700);

/** A statement of a route, by its id; one the route lacks fails the case. */
function findStatement(route: Route, id: string): RouteStatement {
  const statement = route.statements?.find((s) => s.id === id);
  if (!statement) throw new Error(`${route.id} states no ${id}`);
  return statement;
}

/** A shipped route's statement as a card prints it. */
const readStatementText = (route: string, id: string): string => escapeHtml(findStatement(findRoute(SHIPPED_DATASET, route), id).text);

/** A shipped route's caveats as a card prints them. */
const listCaveatTexts = (route: string): string[] =>
  (findRoute(SHIPPED_DATASET, route).statements ?? []).filter((s) => s.kind === "caveat").map((s) => escapeHtml(s.text));

/** A recent Dutch graduate who already has a job offer. */
const GRADUATE_WITH_OFFER: Profile = {
  destination: "nl", citizenship: "TR", situation: "offer",
  nl_recent_grad: "yes", top200_grad: "no",
};

/** The orientation year with markup in its prose, which a card must print as text. */
const MARKUP_IN_PROSE: Route = {
  ...findRoute(SHIPPED_DATASET, "nl-orientation-year"),
  preconditions: ["<script>alert(1)</script>"],
  statements: [{
    id: "x", kind: "caveat", text: "a & b <em>c</em>",
    // On a listed host: a quote line labels its source link by the host's kind.
    source: { source_url: "https://ind.nl/quoted", quote: "quoted", retrieved_at: "2026-09-07" },
  }],
};

/** The orientation year's conditions are prose on the card, so the card is what these read. */
describe("the orientation year, on the card", () => {
  it("reaches a person who has a job offer", () => {
    expect(readStatus(GRADUATE_WITH_OFFER, "nl-orientation-year")).toBe("met");
  });

  it("states the condition the interview cannot ask, under the same heading as the rest", () => {
    const html = readPrecond(readBlankDrawnRoute("nl-orientation-year"));
    expect(html).toContain(NOT_CHECKED_HEADING);
    expect(html).toContain(readStatementText("nl-orientation-year", "no-second-orientation-year"));
    // Beside the plain lines, not in a block of its own.
    expect(html).toContain(readStatementText("nl-orientation-year", "the-research-finished-within-three-years"));
    expect(html.match(/class="preconditions"/g)).toHaveLength(1);
  });

  it("passes on the qualification the source puts on its own answer", () => {
    const html = readCaveats(readBlankDrawnRoute("nl-orientation-year"));
    expect(html).toContain(PAGE_ALSO_SAYS);
    // Not invented, and not a bar the reader can fail.
    expect(html).toContain(readStatementText("nl-orientation-year", "turkish-citizens-differ"));
    expect(html).not.toContain(NOT_CHECKED_HEADING);
  });

  it("a route that makes no such statement renders nothing at all", () => {
    expect(readCaveats(readBlankDrawnRoute("de-blue-card-general"))).toBe("");
    expect(readPrecond(readBlankDrawnRoute("de-chancenkarte"))).toBe("");
  });

  it("dataset prose reaches the page as text, never as markup", () => {
    const card = readDrawnRouteFor({}, MARKUP_IN_PROSE.id, replaceRoute(MARKUP_IN_PROSE));
    expect(readPrecond(card)).toContain("&lt;script&gt;");
    expect(readCaveats(card)).toContain("a &amp; b &lt;em&gt;c&lt;/em&gt;");
  });
});

/** A card met through one threshold must not draw its rail against another:
 * the verdict and the picture would disagree. */
describe("the rail names the threshold the reader was measured against", () => {
  it("met through the reduced path: the rail says €3,122, and never labels €4,357", () => {
    expect(readStatus(DUTCH_GRADUATE, "nl-hsm-under30")).toBe("met");
    // The reckoning: the one amount the rail asks is the reduced path's, as
    // the route standing carries it (ruling 7 on #322).
    expect(listAmountsTheRailAsks(DUTCH_GRADUATE, "nl-hsm-under30")).toEqual([3122]);
    // The words: the rail captions it with the reduced path's label alone.
    const html = readRail(readDrawnRouteFor(DUTCH_GRADUATE, "nl-hsm-under30"));
    expect(html).toContain(readThresholdLabel(REDUCED));
    expect(html).not.toContain(readThresholdLabel(FULL));
  });

  it("the caption under the number is the deciding path's own label", () => {
    expect(readRail(readDrawnRouteFor(DUTCH_GRADUATE, "nl-hsm-under30")))
      .toContain(`${WHAT_THIS_ROUTE_ASKS} — ${readThresholdLabel(REDUCED)} · `);
  });

  it("not met, with the reduced path out of reach: the rail says €4,357", () => {
    const profile = { ...DUTCH_GRADUATE, nl_recent_grad: "no" };
    expect(readStatus(profile, "nl-hsm-under30")).toBe("near");
    expect(listAmountsTheRailAsks(profile, "nl-hsm-under30")).toEqual([4357]);
    expect(readRail(readDrawnRouteFor(profile, "nl-hsm-under30"))).toContain(readThresholdLabel(FULL));
  });

  it("a route with one threshold is unaffected", () => {
    expect(listAmountsTheRailAsks(EXPERIENCED_WORKER, "de-experienced-worker")).toEqual([45630]);
  });
});

/** A reader who answers "I don't know" wherever it is offered, with the salary
 * question not yet reached: the under-30 route's salary choice is undecided. */
const UNDECIDED: Profile = {
  destination: "nl", citizenship: "third_country", situation: "offer",
  age_band: "u30", qualification: "degree", experience_5y: "2plus", experience_7y: "3to5",
};

/** The graduate's source list where the under-30 route carries a second choice
 * nobody has decided, the Opportunity Card's living-costs threshold: no shipped
 * route has two, and the mark is decided per entry, not per card. */
function drawSourcesWithAnUndecidedChoice(): string {
  const twoChoices = structuredClone(SHIPPED_DATASET);
  findRoute(twoChoices, "nl-hsm-under30").criteria.push({
    op: "any", label: "living costs", paths: [{ label: "the living-costs threshold", criteria: [FUNDS] }],
  });
  return readSources(readDrawnRouteFor(DUTCH_GRADUATE, "nl-hsm-under30", twoChoices));
}

/** A source list's quote line holding this markup, whole: a dimmed line wears
 * its extra class; a list with none fails the case. */
function findSourceRowHolding(html: string, markup: string): string {
  const row = listQuoteLines(html).find((line) => line.html.includes(markup));
  if (row === undefined) throw new Error(`no source row holds ${markup}`);
  return row.html;
}

describe("the source list says which quote applied to this reader", () => {
  it("both quotes still render — the other threshold exists and the reader may want it", () => {
    const html = readSources(readDrawnRouteFor(DUTCH_GRADUATE, "nl-hsm-under30"));
    for (const threshold of [REDUCED, FULL]) expect(html).toContain(drawQuoteEnd(readThresholdQuote(threshold)));
  });

  it("exactly one of them is marked as theirs, and the other as not", () => {
    const html = readSources(readDrawnRouteFor(DUTCH_GRADUATE, "nl-hsm-under30"));
    const reduced = readQuoteRowNear(html, readThresholdQuote(REDUCED));
    expect(reduced).toContain(APPLIES_TO_YOU);
    expect(reduced).not.toContain(DOES_NOT_APPLY_TO_YOU);
    expect(readQuoteRowNear(html, readThresholdQuote(FULL))).toContain(DOES_NOT_APPLY_TO_YOU);
  });

  it("an undecided route marks nothing — it has ruled the reader out of nothing", () => {
    expect(readStatus(UNDECIDED, "nl-hsm-under30")).toBe("hold");
    const html = readSources(readDrawnRouteFor(UNDECIDED, "nl-hsm-under30"));
    for (const threshold of [REDUCED, FULL]) expect(html).toContain(drawQuoteEnd(readThresholdQuote(threshold)));
    expect(html).not.toContain(DOES_NOT_APPLY_TO_YOU);
    expect(html).not.toContain(APPLIES_TO_YOU);
  });

  it("one settled choice on a card never marks a second one nobody has decided", () => {
    const html = drawSourcesWithAnUndecidedChoice();
    // The settled choice is still marked, both ways.
    expect(readQuoteRowNear(html, readThresholdQuote(REDUCED))).toContain(APPLIES_TO_YOU);
    expect(readQuoteRowNear(html, readThresholdQuote(FULL))).toContain(DOES_NOT_APPLY_TO_YOU);
    // The unsettled one is not marked at all: neither in words, nor by dimming.
    const fundsRow = findSourceRowHolding(html, readThresholdQuote(FUNDS));
    expect(fundsRow).not.toContain(APPLIES_TO_YOU);
    expect(fundsRow).not.toContain(DOES_NOT_APPLY_TO_YOU);
    expect(fundsRow.startsWith(`<div class="source"`), "an undecided row must not be dimmed as ruled out").toBe(true);
    // The ruled-out row still is dimmed, so the check above is not vacuous.
    expect(findSourceRowHolding(html, drawQuoteEnd(readThresholdQuote(FULL))).startsWith(`<div class="source unapplied"`)).toBe(true);
  });

  it("a route with a single threshold marks nothing — there is nothing to tell apart", () => {
    expect(readSources(readDrawnRouteFor(EXPERIENCED_WORKER, "de-experienced-worker"))).not.toContain(APPLIES_TO_YOU);
  });
});

/** A route whose caveat carries no quote. No shipped route has one, but the
 * exception exists, so the card has to render it honestly; the text is a real
 * caveat's, so what a reader would see is what is under test. */
const makeUnsourcedRoute = (): Route => ({
  ...findRoute(SHIPPED_DATASET, "es-blue-card"),
  statements: [{
    id: "reduced-also-for-shortage-occupations",
    kind: "caveat",
    text: "The lower salary can also apply to shortage occupations that fall in the managerial and professional groups of Spain’s occupation classification (CNO-2011 groups 1 and 2) — we do not check that list.",
    unsourced: {
      reason: "scanned-image",
      checked_at: "2026-09-07",
      note: "Orden PJC/44/2026 is published as a scan of the printed bulletin.",
    },
  }],
});

/** The card or row of the route above, on a reader who has answered nothing. */
const drawUnsourcedRoute = (): string => readDrawnRouteFor({}, "es-blue-card", replaceRoute(makeUnsourcedRoute()));

/** The unsourced caveat above: its text and its note, as a card prints them. */
function sayUnsourcedCaveat(): { text: string; note: string } {
  const statement = findStatement(makeUnsourcedRoute(), "reduced-also-for-shortage-occupations");
  if (!statement.unsourced?.note) throw new Error("the unsourced caveat carries no note");
  return { text: escapeHtml(statement.text), note: escapeHtml(statement.unsourced.note) };
}

/** Routes carrying a caveat that the reader may qualify for less. */
const CARRIERS = ["nl-hsm-30plus", "nl-hsm-under30", "de-experienced-worker", "es-blue-card"];

/** A sentence that says the reader may qualify for less is an aside on the
 * card, never something demanded of them. */
describe("nothing that says \"you may qualify for less\" renders as a requirement", () => {
  it("no caveat text ever appears under the \"Also required\" heading", () => {
    const drawnRoutes = listEveryDrawnRoute(composeBlankVerdictOnce());
    expect(drawnRoutes.length, "every scored route is on this screen, so every one is read").toBe(evaluate(SHIPPED_DATASET, {}).length);
    for (const { route, html } of drawnRoutes)
      for (const caveat of listCaveatTexts(route)) expect(dropGlosses(readPrecond(html)), route).not.toContain(caveat);
  });

  it("each moved line now renders as an aside instead", () => {
    for (const id of CARRIERS)
      for (const caveat of listCaveatTexts(id)) expect(dropGlosses(readCaveats(readBlankDrawnRoute(id))), id).toContain(caveat);
  });

  it("the card's aside is one block the page asks for, not two it glues", () => {
    // The card piece orders the blocks: sourced caveats first, unsourced straight after.
    for (const { route, html } of listEveryDrawnRoute(composeBlankVerdictOnce()))
      expect(readCaveats(html), route).toBe(readSourcedCaveat(html) + readUnsourcedCaveat(html));
    expect(readCaveats(drawUnsourcedRoute())).toContain(NO_OFFICIAL_WORDING_HEADING);
    expect(readCaveats(readBlankDrawnRoute("de-chancenkarte"))).toContain(`${PAGE_ALSO_SAYS}:`);
  });

  it("the reason there is no quote reaches the card as words, with the day we looked", () => {
    const html = readUnsourcedCaveat(drawUnsourcedRoute());
    expect(html).toContain(UNSOURCED_REASON_SAID["scanned-image"]);
    expect(html).toContain(sayLastCheckedOn("2026-09-07"));
  });

  it("the one with no quote says so, in the open, and says why", () => {
    const html = readUnsourcedCaveat(drawUnsourcedRoute());
    expect(html).toContain(NO_OFFICIAL_WORDING_HEADING);
    expect(dropGlosses(html)).toContain(sayUnsourcedCaveat().text);
    expect(html).toContain(sayUnsourcedCaveat().note);
    expect(dropGlosses(readSourcedCaveat(drawUnsourcedRoute())), "passed off as the page's words").not.toContain(sayUnsourcedCaveat().text);
  });

  it("the Opportunity Card's 20-hour limit is an aside about the permit, not a bar", () => {
    expect(readSourcedCaveat(readBlankDrawnRoute("de-chancenkarte"))).toContain(readStatementText("de-chancenkarte", "work-limited-to-twenty-hours"));
    expect(readPrecond(readBlankDrawnRoute("de-chancenkarte"))).toBe("");
  });
});

/** A reader with a German offer whose Blue Card card quotes German statute. */
const GERMAN_JOB_OFFER: Profile = {
  destination: "de", citizenship: "third_country", situation: "offer",
  qualification: "degree", recognition_de: "recognized", occupation_shortage: "yes",
  experience_5y: "2plus", experience_7y: "3to5", german: "b1", funds_eur_month: "band_1", salary_eur_year: "band_4",
};

/** The note under the Blue Card's salary quote: German, from its host. */
const sayGermanNote = (): string => sayLanguageNote(LANGUAGE_NAMES.de!, readHost(BLUE_CARD_SALARY.threshold.source_url));

/** A quote on the results card carries the language scaffolding a route page
 * does: a screen reader reads it in its own language, and a reader is told
 * which language it is and whose page it came from. */
describe("a quote on the results card is framed the way it is on a route page", () => {
  const readBlueCardSources = () => readSources(readDrawnRouteFor(GERMAN_JOB_OFFER, "de-blue-card-general"));

  it("carries the quote's own language, never the page's", () => {
    const html = readBlueCardSources();
    expect(html, "no German quote reached the card").toContain(readThresholdQuote(BLUE_CARD_SALARY));
    expect(html).toMatch(/lang="de"/);
    // Every quote on the card is tagged, not just the first: a `<q>`, as on a route page.
    const quotes = html.match(/<q\b[^>]*>/g) ?? [];
    expect(quotes.length).toBeGreaterThan(1);
    for (const q of quotes) expect(q, q).toContain("lang=");
  });

  it("says which language it is and whose page it came from", () => {
    expect(readBlueCardSources()).toContain(escapeHtml(sayGermanNote()));
  });

  it("the read date and the language note never run into each other", () => {
    const text = readPlainText(readBlueCardSources());
    const readDate = sayReadOn(BLUE_CARD_SALARY.threshold.retrieved_at);
    expect(text, text).not.toContain(`${readDate}${sayGermanNote()}`);
    expect(text, text).toContain(`${readDate}${NOTE_SEPARATOR}${sayGermanNote()}`);
  });

  it("and says so where the source spells a number its own way", () => {
    expect(readBlueCardSources()).toContain(saySameNumberNote("50.700", "50,700"));
  });

  it("an English source is not labelled as anything else", () => {
    const dutch: Profile = {
      destination: "nl", citizenship: "third_country", situation: "offer",
      salary_eur_month: "band_6", nl_recent_grad: "no", top200_grad: "no", age_band: "a30to35",
    };
    const html = readSources(readDrawnRouteFor(dutch, "nl-hsm-30plus"));
    for (const name of Object.values(LANGUAGE_NAMES).filter((n) => n !== LANGUAGE_NAMES.en))
      expect(html, name).not.toContain(escapeHtml(sayLanguageNote(name, readHost(THIRTY_PLUS_SALARY.threshold.source_url))));
  });
});
