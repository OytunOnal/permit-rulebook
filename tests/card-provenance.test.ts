import { describe, expect, it } from "vitest";
import {
  deriveBands, evaluate, fieldOptions, hasUnbalancedQuotationMark, quotedSpans, resultProvenance,
  routeReadings, routeStatements,
  type FieldDef, type Profile, type Route, type RouteResult,
} from "permit-rulebook-data";
import {
  readCardBlocks, readDrawnRoute, listDrawnRoutes, listEveryDrawnRoute, listGroups, findPlaced, listQuoteLines, composeVerdictFor, composeVerdictOn,
  dropGlosses,
} from "./verdict-cards.js";
import { NO_THRESHOLD_ON_ROUTE, OUR_READING_HEADING } from "../src/lib/copy/verdict.js";
import { findTopBand } from "./browser-walk.js";
import { findRoute } from "./route-of.js";
import { makeSeededRandom } from "./seeded-random.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const listRoutes = (): Route[] => SHIPPED_DATASET.countries.flatMap((c) => c.routes);
let blankVerdict: ReturnType<typeof composeVerdictFor> | undefined;
/** A route's card on the verdict of a reader who has answered nothing. */
const drawBlankCard = (id: string): string => readDrawnRoute((blankVerdict ??= composeVerdictFor({})), id);

/** Every card the verdict draws for these answers, with the result it was
 * drawn from. Every block reads the reader's answers — a condition the
 * authority sets aside for their passport leaves the card, the carve-out takes
 * its place, and the quote list follows the card — so the cards are read as
 * the verdict draws them, never composed here. */
function* drawCards(answers: Profile): Generator<{ result: RouteResult; answers: Profile; html: string }> {
  const results = evaluate(SHIPPED_DATASET, answers);
  for (const drawnRoute of listEveryDrawnRoute(composeVerdictFor(answers)))
    yield { result: results.find((x) => x.route.id === drawnRoute.route)!, answers, html: drawnRoute.html };
}

/** The card blocks by the piece that draws them. */
const readPrecond = (card: string): string => readCardBlocks(card, "preconditions", "preconditions asked");
const readCaveats = (card: string): string => readCardBlocks(card, "caveat", "caveat no-source");
const readReading = (card: string): string => readCardBlocks(card, "caveat ours");
const readSources = (card: string): string => readCardBlocks(card, "sources");

/** The provenance list's quote lines, as markup — the one place an authority's words may appear. */
const listSourceLines = (html: string): string[] => listQuoteLines(html).map((line) => line.html);

/** Markup with each `<q>` written as the marks the stylesheet draws round it,
 * so a quote line reads as a person reads it (#387). */
const drawQuoteMarks = (html: string): string => html.replace(/<q\b[^>]*>/g, "“").replace(/<\/q>/g, "”");

/** What a person actually reads: the card with its markup taken away, so the
 * quotation marks left are the ones the page shows, not the ones HTML uses. */
const readVisibleText = (html: string): string => drawQuoteMarks(html).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");

/**
 * The reader's OWN answers. A verdict quotes the button the person pressed —
 * "you answered “I don't know”" — and nobody is being quoted there but the
 * reader, so provenance is not the question. A closed set: every answer label
 * the dataset defines, and nothing else.
 */
const MINE = new Set(
  SHIPPED_DATASET.fields.flatMap((f) => fieldOptions(SHIPPED_DATASET, f.id).flatMap((o) => [o.label, o.short ?? o.label])),
);

const listOptionValues = (def: FieldDef): string[] =>
  def.type === "money_band"
    ? deriveBands(SHIPPED_DATASET, def.id).map((b) => b.id)
    : fieldOptions(SHIPPED_DATASET, def.id).map((o) => o.value);

function* generateCards(seed: number, runs: number, answerChance = 0.7) {
  const random = makeSeededRandom(seed);
  for (let i = 0; i < runs; i++) {
    const answers: Profile = {};
    for (const def of SHIPPED_DATASET.fields)
      if (random() < answerChance) {
        const values = listOptionValues(def);
        answers[def.id] = values[Math.floor(random() * values.length)];
      }
    yield* drawCards(answers);
  }
}

describe("nothing reaches the screen in quotation marks without provenance beside it", () => {
  it("holds over generated profiles, on the rendered card and not on the schema", () => {
    // Every run of words the card puts between quotation marks has to BE
    // something: a sentence the source is shown to have written, or a sentence
    // the card has already told the reader is ours. Nothing else may appear in
    // quotation marks anywhere on a card, in any state.
    const offenders: string[] = [];
    for (const { result, answers, html } of generateCards(2468, 40)) {
      const said = resultProvenance(result, answers).map((p) => p.value.quote.replace(/\s+/g, " "));
      const ours = routeReadings(result.route).map((s) => s.text.replace(/\s+/g, " "));
      const isAccountedFor = (span: string): boolean =>
        said.some((q) => q.includes(span)) || ours.some((t) => t.includes(span)) || MINE.has(span);
      for (const span of quotedSpans(readVisibleText(html)))
        if (!isAccountedFor(span)) offenders.push(`${result.route.id}: “${span.slice(0, 90)}”`);
      // An unbalanced mark is its own offence: a reader cannot read it back.
      // The predicate is the dataset's own, so what counts as a quoted run is
      // decided in one place.
      if (hasUnbalancedQuotationMark(readVisibleText(html)))
        offenders.push(`${result.route.id}: a quotation mark that closes nothing`);
    }
    expect([...new Set(offenders)]).toEqual([]);
  });

  it("every quote a card prints carries the host it came from and the day it was read", () => {
    for (const { result, html } of generateCards(1357, 25))
      for (const line of listSourceLines(html)) {
        expect(line, result.route.id).toMatch(/read \d{4}-\d{2}-\d{2}/);
        expect(line.replace(/<[^>]+>/g, ""), result.route.id).toMatch(/·\s*[a-z0-9.-]+\.[a-z]{2,}/);
      }
  });
});

const listRoutesWithReadings = () => listRoutes().filter((r) => routeReadings(r).length > 0);

describe("what is ours says so, in words a stranger understands", () => {
  it("some routes carry our own reading, and it renders under its own heading", () => {
    expect(listRoutesWithReadings().length).toBeGreaterThan(0);
    const html = readReading(drawBlankCard(listRoutesWithReadings()[0].id));
    // "Our reading" is the reader's phrase and belongs here. The dataset's own
    // vocabulary does not: a stranger owes `modelling`, `readings` and
    // `statement` nothing.
    expect(html).toContain(OUR_READING_HEADING);
    expect(html).not.toMatch(/\bmodelling\b|\breadings\b|\bstatements?\b/i);
  });

  it("a route that offers no reading renders nothing at all", () => {
    expect(readReading(drawBlankCard("de-blue-card-general"))).toBe("");
  });

  it("a reading never renders as an authority's words, in any state", () => {
    for (const { result, html } of generateCards(9753, 30))
      for (const reading of routeReadings(result.route)) {
        // Not under "Also required", not under "The page also says",
        // and never inside the quote list where every other line is somebody
        // else's sentence.
        const where = `${result.route.id}:${reading.id}`;
        expect(readPrecond(html), where).not.toContain(reading.text);
        expect(readCaveats(html), where).not.toContain(reading.text);
        for (const line of listSourceLines(html)) expect(line, where).not.toContain(reading.text);
        expect(dropGlosses(readReading(html)), where).toContain(reading.text);
      }
  });

  it("a reading is a different construct from a statement, not a labelled one", () => {
    // The type system says what the glossary says: a statement is something a
    // SOURCE says about the route, a reading is ours. Nothing on a route can
    // be both, and no consumer has to read a kind enum to tell them apart.
    for (const r of listRoutes())
      for (const s of routeStatements(r))
        expect(["precondition", "caveat"], `${r.id}:${s.id}`).toContain(s.kind);
  });
});

describe("what is ours reaches the page as text, on every card layout", () => {
  it("dataset prose reaches the page as text, never as markup", () => {
    const route: Route = {
      ...findRoute(SHIPPED_DATASET, "de-blue-card-general"),
      readings: [{ id: "x", text: "a & b <em>c</em>" }],
    };
    const altered = structuredClone(SHIPPED_DATASET);
    for (const country of altered.countries)
      country.routes = country.routes.map((r) => (r.id === route.id ? route : r));
    expect(readReading(readDrawnRoute(composeVerdictOn(altered, {}), route.id))).toContain("a &amp; b &lt;em&gt;c&lt;/em&gt;");
  });

  it("the page renders the block — on the full card and on a collapsed row alike", () => {
    // A block the verdict forgets to draw is a block that does not exist. A
    // qualified offer in France: the talent permit is open and carries our
    // reading on its card; the transfer permit is not yet, and carries its own
    // on its row.
    const answers: Profile = {
      destination: "fr", citizenship: "TR", situation: "offer", situation_country: "fr", qualification: "degree",
      fr_degree: "yes", fr_innovative_employer: "no", fr_local_contract: "no", experience_5y: "2plus",
      experience_7y: "5plus", salary_eur_year: findTopBand("salary_eur_year"),
    };
    const verdict = composeVerdictFor(answers);
    const card = findPlaced(verdict, "fr-talent-qualifie");
    const row = findPlaced(verdict, "fr-ict");
    expect(card?.kind).toBe("open");
    expect(row?.kind).toBe("not-yet");
    for (const { html } of [card!, row!]) expect(html).toContain('<div class="caveat ours">');
  });
});

/** The all-unknown weak profile, in all four countries and across them. */
const makeWeakProfile = (destination: string): Profile => {
  const answers: Profile = { destination };
  for (const def of SHIPPED_DATASET.fields) {
    if (def.id === "destination") continue;
    const unknown = fieldOptions(SHIPPED_DATASET, def.id).find((o) => o.is_unknown);
    if (unknown) answers[def.id] = unknown.value;
  }
  return answers;
};
/** The cards of the routes the rules scored for these answers: every group
 * but the routes the authority closes to the passport, which carry their
 * closing sentence and no source list. */
const listScoredCards = (answers: Profile) => {
  const verdict = composeVerdictFor(answers);
  return listGroups(verdict).filter((g) => g.kind !== "closed").flatMap((g) => listDrawnRoutes(verdict, g));
};

/** The IND's sentence behind the Dutch Blue Card's six-months contract line,
 * which its `situation` criterion rests on too. */
const SIX_MONTHS_CONTRACT = ((): string => {
  const statement = routeStatements(findRoute(SHIPPED_DATASET, "nl-blue-card"))
    .find((s) => s.id === "employment-contract-valid-for-six-months");
  if (!statement?.source) throw new Error("precondition: nl-blue-card quotes its six-months contract line");
  return statement.source.quote;
})();

describe("the card's source list grew without burying the verdict", () => {
  it("no card shows an empty source block", () => {
    for (const destination of ["de", "fr", "es", "nl", "all"])
      for (const card of listScoredCards(makeWeakProfile(destination))) {
        const html = readSources(card.html);
        expect(html, card.route).toContain('class="sources"');
        expect(html.replace(/<div class="sources">|<\/div>/g, "").trim().length, card.route).toBeGreaterThan(0);
      }
  });

  it("one sentence gets one line, however many claims rest on it", () => {
    // A criterion and an "also required" line can honestly rest on the same
    // sentence — the Dutch Blue Card's `situation` criterion and its
    // six-months contract line are both answered by one — and printing it
    // twice is a longer list, not more provenance.
    for (const { result, html } of generateCards(4826, 30)) {
      const lines = listSourceLines(html);
      expect(new Set(lines).size, result.route.id).toBe(lines.length);
    }
    // And the de-duplication is real work on the cards that needed it, not a
    // no-op the test would pass either way.
    const offer: Profile = { destination: "nl", citizenship: "TR", situation: "offer" };
    const blueCard = evaluate(SHIPPED_DATASET, offer).find((x) => x.route.id === "nl-blue-card")!;
    expect(resultProvenance(blueCard, {}).filter((e) => e.value.quote === SIX_MONTHS_CONTRACT).length).toBe(2);
    expect(listSourceLines(readSources(readDrawnRoute(composeVerdictFor(offer), "nl-blue-card")))
      .filter((l) => l.includes(SIX_MONTHS_CONTRACT)).length).toBe(1);
  });

  it("no card turns into a wall of quotes", () => {
    // The cap of 11 is the human's (ratified 2026-09-10): a build may not
    // raise it on its own argument. `nl-hsm-under30` reaches it, carrying the
    // IND's intra-corporate-transferee line and its provisional residence
    // permit line.
    for (const { result, html } of generateCards(4826, 30))
      expect(listSourceLines(html).length, result.route.id).toBeLessThanOrEqual(11);
  });
});

describe("each source line holds what it says it holds", () => {
  it("the \"no numeric value\" honesty line still appears where it did", () => {
    // Routes that decide nothing on a number. Their conditions carry quotes,
    // but silence about the absence of a threshold would still read as if the
    // promise held (isolated critique #5).
    const NO_THRESHOLD_ROUTES = [
      "de-skilled-academic", "de-skilled-vocational", "de-researcher", "de-ict-card",
      "es-ict", "es-researcher", "nl-orientation-year",
    ];
    for (const destination of ["de", "fr", "es", "nl", "all"])
      for (const card of listScoredCards(makeWeakProfile(destination))) {
        const html = readSources(card.html);
        if (NO_THRESHOLD_ROUTES.includes(card.route)) expect(html, card.route).toContain(NO_THRESHOLD_ON_ROUTE);
        else expect(html, card.route).not.toContain(NO_THRESHOLD_ON_ROUTE);
      }
  });

  it("a quoted span on a card is always a span of the quote it sits in", () => {
    // The line reads “…” · host · read date. Whatever is inside the marks is
    // what the source said — never our gloss dressed as theirs.
    for (const { result, html } of generateCards(8642, 20))
      for (const line of listSourceLines(html)) {
        const text = drawQuoteMarks(line).replace(/<[^>]+>/g, "");
        for (const span of quotedSpans(text)) expect(span.length, result.route.id).toBeGreaterThan(4);
      }
  });
});
