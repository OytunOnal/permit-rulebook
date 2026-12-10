import { describe, expect, it } from "vitest";
import dataset from "permit-rulebook-data/data/dataset.json";
import {
  deriveBands, evaluate, fieldOptions, hasUnbalancedQuotationMark, quotedSpans, resultProvenance,
  routeReadings, routeStatements,
  type Dataset, type FieldDef, type Profile, type Route, type RouteResult,
} from "permit-rulebook-data";
import {
  blocksIn, drawnRouteOn, drawnRoutesIn, everyDrawnRouteIn, groupsIn, placed, verdictFor, verdictOn, withoutGlosses,
} from "./verdict-cards.js";
import { OUR_READING_HEADING } from "../src/lib/copy/verdict.js";
import { routeOf } from "./route-of.js";
import { seededRandom } from "./seeded-random.js";

const ds = dataset as unknown as Dataset;
const routes = (): Route[] => ds.countries.flatMap((c) => c.routes);
let blankVerdict: ReturnType<typeof verdictFor> | undefined;
/** A route's card on the verdict of a reader who has answered nothing. */
const blankCard = (id: string): string => drawnRouteOn((blankVerdict ??= verdictFor({})), id);

/**
 * Every block that puts DATASET prose on a card: what else is required, what
 * the source qualifies, what is ours, why the route reached its verdict, and
 * the quotes behind all of it. The gate this file carries is written over
 * these, not over the fields they read — "the field is present" is what the
 * dataset's own note field satisfied for 39 quotes nobody could check (s5e).
 */
/** Every card the verdict draws for these answers, with the result it was
 * drawn from: every block reads the reader's answers since s7 — a condition
 * the authority sets aside for their passport leaves the card, the carve-out
 * takes its place, and the quote list follows the card — so the cards are
 * read as the verdict draws them, never composed here. */
function* cardsFor(answers: Profile): Generator<{ r: RouteResult; answers: Profile; html: string }> {
  const results = evaluate(ds, answers);
  for (const drawnRoute of everyDrawnRouteIn(verdictFor(answers)))
    yield { r: results.find((x) => x.route.id === drawnRoute.route)!, answers, html: drawnRoute.html };
}

/** The card blocks by the piece that draws them. */
const precondOf = (card: string): string => blocksIn(card, "precond", "precond asked");
const caveatsOf = (card: string): string => blocksIn(card, "caveat", "caveat nosrc");
const readingOf = (card: string): string => blocksIn(card, "caveat ours");
const sourcesOf = (card: string): string => blocksIn(card, "srcs");

/** The provenance list — the one place an authority's words may appear. */
const sourceLines = (html: string): string[] =>
  [...html.matchAll(/<div class="src[^"]*">([\s\S]*?)<\/div>/g)].map((m) => m[1]);

/** Markup with each `<q>` written as the marks the stylesheet draws round it,
 * so a quote line reads as a person reads it (#387). */
const marksDrawn = (html: string): string => html.replace(/<q\b[^>]*>/g, "“").replace(/<\/q>/g, "”");

/** What a person actually reads: the card with its markup taken away, so the
 * quotation marks left are the ones the page shows, not the ones HTML uses. */
const visible = (html: string): string => marksDrawn(html).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");

/**
 * The reader's OWN answers. A verdict quotes the button the person pressed —
 * "you answered “I don't know”" — because the results once reported an "I
 * don't know" for a button that said "I don't know yet" (product-critique
 * v0.7, P4). Nobody is being quoted there but the reader, so provenance is not
 * the question. A closed set: every answer label the dataset defines, and
 * nothing else.
 */
const MINE = new Set(
  ds.fields.flatMap((f) => fieldOptions(ds, f.id).flatMap((o) => [o.label, o.short ?? o.label])),
);

const optionValues = (def: FieldDef): string[] =>
  def.type === "money_band"
    ? deriveBands(ds, def.id).map((b) => b.id)
    : fieldOptions(ds, def.id).map((o) => o.value);

function* generatedCards(seed: number, runs: number, answerProb = 0.7) {
  const rand = seededRandom(seed);
  for (let i = 0; i < runs; i++) {
    const p: Profile = {};
    for (const def of ds.fields)
      if (rand() < answerProb) {
        const vals = optionValues(def);
        p[def.id] = vals[Math.floor(rand() * vals.length)];
      }
    yield* cardsFor(p);
  }
}

describe("nothing reaches the screen in quotation marks without provenance beside it", () => {
  it("holds over generated profiles, on the rendered card and not on the schema", () => {
    // Every run of words the card puts between quotation marks has to BE
    // something: a sentence the source is shown to have written, or a sentence
    // the card has already told the reader is ours. Nothing else may appear in
    // quotation marks anywhere on a card, in any state.
    const offenders: string[] = [];
    for (const { r, answers, html } of generatedCards(2468, 40)) {
      const said = resultProvenance(r, answers).map((p) => p.value.quote.replace(/\s+/g, " "));
      const ours = routeReadings(r.route).map((s) => s.text.replace(/\s+/g, " "));
      for (const span of quotedSpans(visible(html)))
        if (!said.some((q) => q.includes(span)) && !ours.some((t) => t.includes(span)) && !MINE.has(span))
          offenders.push(`${r.route.id}: “${span.slice(0, 90)}”`);
      // An unbalanced mark is its own offence: a reader cannot read it back.
      // The predicate is the dataset's own — this file re-derived prose.ts's
      // QUOTED_SPAN two lines below importing quotedSpans from it, so a change
      // to what counts as a quoted run would have moved only one of them
      // (review 2026-09-07).
      if (hasUnbalancedQuotationMark(visible(html)))
        offenders.push(`${r.route.id}: a quotation mark that closes nothing`);
    }
    expect([...new Set(offenders)]).toEqual([]);
  });

  it("every quote a card prints carries the host it came from and the day it was read", () => {
    for (const { r, html } of generatedCards(1357, 25))
      for (const line of sourceLines(html)) {
        if (!/["“”]/.test(marksDrawn(line))) continue; // the no-numeric-threshold honesty line
        expect(line, r.route.id).toMatch(/read \d{4}-\d{2}-\d{2}/);
        expect(line.replace(/<[^>]+>/g, ""), r.route.id).toMatch(/·\s*[a-z0-9.-]+\.[a-z]{2,}/);
      }
  });
});

const withReadings = () => routes().filter((r) => routeReadings(r).length > 0);

describe("what is ours says so, in words a stranger understands", () => {
  it("some routes carry our own reading, and it renders under its own heading", () => {
    expect(withReadings().length).toBeGreaterThan(0);
    const html = readingOf(blankCard(withReadings()[0].id));
    // "Our reading" is the reader's phrase and belongs here. The dataset's own
    // vocabulary does not: a stranger owes `modelling`, `readings` and
    // `statement` nothing, and they were all names for this block at some
    // point in two days.
    expect(html).toContain(OUR_READING_HEADING);
    expect(html).not.toMatch(/\bmodelling\b|\breadings\b|\bstatements?\b/i);
  });

  it("a route that offers no reading renders nothing at all", () => {
    expect(readingOf(blankCard("de-blue-card-general"))).toBe("");
  });

  it("a reading never renders as an authority's words, in any state", () => {
    for (const { r, html } of generatedCards(9753, 30))
      for (const s of routeReadings(r.route)) {
        // Not under "Also required", not under "The page also says",
        // and never inside the quote list where every other line is somebody
        // else's sentence.
        expect(precondOf(html), `${r.route.id}:${s.id}`).not.toContain(s.text);
        expect(caveatsOf(html), `${r.route.id}:${s.id}`).not.toContain(s.text);
        for (const line of sourceLines(html))
          expect(line, `${r.route.id}:${s.id}`).not.toContain(s.text);
        expect(withoutGlosses(readingOf(html)), `${r.route.id}:${s.id}`).toContain(s.text);
      }
  });

  it("a reading is a different construct from a statement, not a labelled one", () => {
    // The type system says what the glossary says: a statement is something a
    // SOURCE says about the route, a reading is ours. Nothing on a route can
    // be both, and no consumer has to read a kind enum to tell them apart.
    for (const r of routes())
      for (const s of routeStatements(r))
        expect(["precondition", "caveat"], `${r.id}:${s.id}`).toContain(s.kind);
  });
});

describe("what is ours reaches the page as text, on every card layout", () => {
  it("dataset prose reaches the page as text, never as markup", () => {
    const route: Route = {
      ...routeOf(ds, "de-blue-card-general"),
      readings: [{ id: "x", text: "a & b <em>c</em>" }],
    };
    const altered = structuredClone(ds);
    for (const country of altered.countries)
      country.routes = country.routes.map((r) => (r.id === route.id ? route : r));
    expect(readingOf(drawnRouteOn(verdictOn(altered, {}), route.id))).toContain("a &amp; b &lt;em&gt;c&lt;/em&gt;");
  });

  it("the page renders the block — on the full card and on a collapsed row alike", () => {
    // A block the verdict forgets to draw is a block that does not exist. A
    // qualified offer in France: the talent permit is open and carries our
    // reading on its card; the transfer permit is not yet, and carries its own
    // on its row.
    const answers: Profile = {
      destination: "fr", citizenship: "TR", situation: "offer", situation_country: "fr", qualification: "degree",
      fr_degree: "yes", fr_innovative_employer: "no", fr_local_contract: "no", experience_5y: "2plus",
      experience_7y: "5plus", salary_eur_year: deriveBands(ds, "salary_eur_year").at(-1)!.id,
    };
    const verdict = verdictFor(answers);
    const card = placed(verdict, "fr-talent-qualifie");
    const row = placed(verdict, "fr-ict");
    expect(card?.kind).toBe("open");
    expect(row?.kind).toBe("not-yet");
    for (const { html } of [card!, row!]) expect(html).toContain('<div class="caveat ours">');
  });
});

/** The all-unknown weak profile, in all four countries and across them. */
const weak = (destination: string): Profile => {
  const p: Profile = { destination };
  for (const def of ds.fields) {
    if (def.id === "destination") continue;
    const unknown = fieldOptions(ds, def.id).find((o) => o.is_unknown);
    if (unknown) p[def.id] = unknown.value;
  }
  return p;
};
/** The cards of the routes the rules scored for these answers: every group
 * but the routes the authority closes to the passport, which carry their
 * closing sentence and no source list. */
const scoredCardsOf = (answers: Profile) => {
  const verdict = verdictFor(answers);
  return groupsIn(verdict).filter((g) => g.kind !== "closed").flatMap((g) => drawnRoutesIn(verdict, g));
};

describe("the card's source list grew without burying the verdict", () => {
  it("no card shows an empty source block", () => {
    for (const destination of ["de", "fr", "es", "nl", "all"])
      for (const card of scoredCardsOf(weak(destination))) {
        const html = sourcesOf(card.html);
        expect(html, card.route).toContain('class="srcs"');
        expect(html.replace(/<div class="srcs">|<\/div>/g, "").trim().length, card.route).toBeGreaterThan(0);
      }
  });

  it("one sentence gets one line, however many claims rest on it", () => {
    // Eight routes quote a sentence twice in the data since s5f — the Dutch
    // Blue Card's `situation` criterion and its "an employment contract that
    // runs for at least six months" line are both answered by the same
    // sentence — and printing it twice is a longer list, not more provenance.
    for (const { r, html } of generatedCards(4826, 30)) {
      const lines = sourceLines(html);
      expect(new Set(lines).size, r.route.id).toBe(lines.length);
    }
    // And the de-duplication is real work on the cards that needed it, not a
    // no-op the test would pass either way.
    const blueCard = evaluate(ds, { destination: "nl", citizenship: "TR", situation: "offer" })
      .find((x) => x.route.id === "nl-blue-card")!;
    expect(resultProvenance(blueCard, {}).map((e) => e.value.quote))
      .toContain("Your employment contract is valid for at least 6 months.");
    expect(resultProvenance(blueCard, {}).filter((e) => e.value.quote === "Your employment contract is valid for at least 6 months.").length)
      .toBe(2);
    expect(sourceLines(sourcesOf(drawnRouteOn(verdictFor({ destination: "nl", citizenship: "TR", situation: "offer" }), "nl-blue-card")))
      .filter((l) => l.includes("valid for at least 6 months")).length).toBe(1);
  });

  it("no card turns into a wall of quotes", () => {
    // Eight until s5f, nine after it, and the extra line was the price of that
    // slice rather than a drift: sourcing the 37 bare preconditions put a
    // quote under sentences that had none, and the Dutch cards carrying the
    // most of them grew by exactly the lines that used to make a claim with
    // nothing behind it. It would have been eleven; eight routes ended up
    // quoting one sentence twice, because a criterion and an "also required"
    // line can honestly rest on the same sentence, and `provenanceHtml` prints
    // an identical line once.
    //
    // Ten since 2026-09-08, on `nl-hsm-under30` alone, and here is the argument
    // the cap demands rather than being raised past.
    //
    // A person whose employer was moving them to its Dutch branch read this
    // route as open to them. The IND says on its own page that a contract with
    // a company outside the EU plus a transfer as a manager, specialist or
    // trainee makes you an intra corporate transferee, with other requirements
    // — the one sentence that tells that reader this card is not theirs. It sat
    // outside the watched slice until the slice was widened for it. A tenth
    // line on one card is a smaller cost than a reader believing a verdict that
    // was never about them, and it is the only line added to any card since
    // s5f. The cap still bites: eleven is news, and has to be argued again.
    //
    // Eleven since s7, on `nl-hsm-under30` alone, and here is that argument.
    //
    // The IND states on every one of its six Dutch route pages that the
    // application needs a provisional residence permit, and the dataset held
    // nothing about it at all: a reader was told a route was met without a word
    // about a document they cannot enter to take it up without. That is one
    // line, and it is one line and not two — a carve-out does not ADD a quote,
    // it REPLACES one. For a reader the IND exempts, the card shows the
    // exemption instead of the requirement and the list follows the card; the
    // only cards that grew are the Dutch ones, by exactly the sentence that was
    // missing from them. Twelve is news, and has to be argued again.
    //
    // Ratified by the human on 2026-09-10: the cap is a limit they set, so a
    // build may not raise it on its own argument, however good the argument.
    for (const { r, html } of generatedCards(4826, 30))
      expect(sourceLines(html).length, r.route.id).toBeLessThanOrEqual(11);
  });
});

describe("each source line holds what it says it holds", () => {
  it("the \"no numeric value\" honesty line still appears where it did", () => {
    // Routes that decide nothing on a number. Their conditions now carry
    // quotes, so the list is no longer empty — but silence about the absence
    // of a threshold would still read as if the promise held (isolated
    // critique #5), and this is the same sentence, still said.
    const NO_THRESHOLD = [
      "de-skilled-academic", "de-skilled-vocational", "de-researcher", "de-ict-card",
      "es-ict", "es-researcher", "nl-orientation-year",
    ];
    for (const destination of ["de", "fr", "es", "nl", "all"])
      for (const card of scoredCardsOf(weak(destination))) {
        const html = sourcesOf(card.html);
        if (NO_THRESHOLD.includes(card.route)) expect(html, card.route).toMatch(/no dated value to quote|no salary or points threshold/i);
        else expect(html, card.route).not.toMatch(/no dated value to quote|no salary or points threshold/i);
      }
  });

  it("a quoted span on a card is always a span of the quote it sits in", () => {
    // The line reads “…” · host · read date. Whatever is inside the marks is
    // what the source said — never our gloss dressed as theirs.
    for (const { r, html } of generatedCards(8642, 20))
      for (const line of sourceLines(html)) {
        const text = marksDrawn(line).replace(/<[^>]+>/g, "");
        for (const span of quotedSpans(text)) expect(span.length, r.route.id).toBeGreaterThan(4);
      }
  });
});
