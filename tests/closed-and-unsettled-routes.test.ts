import { describe, expect, it } from "vitest";
import { NOT_FOR_KIND, sayNotOpenTo } from "../src/lib/copy/route-page.js";
import { sayReadOn } from "../src/lib/copy/quotes.js";
import { escapeHtml, escapeAttribute } from "../src/lib/escape-html.js";
import { readHost } from "../src/lib/quote.js";
import {
  closedBy, countryAdjective, criterionPhrase, evaluate, isClosed, noticeSources, notices, phraseOf,
  type Criterion, type Dataset, type Notice, type Profile,
} from "permit-rulebook-data";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import {
  NOTHING_OPEN_HEADLINE, RULES_MET, STATUS_LABEL, UNSETTLED_SECTION_LINE, sayFigureGapSentence, sayUnsettledHeadline,
} from "../src/lib/copy/verdict.js";
import { drawVerdict, type Verdict, type VerdictGroup } from "../src/lib/verdict/verdict.js";
import { findTopBand } from "./browser-walk.js";
import { listCountrySections, readDrawnRoute, listGroups, findPlaced, listRouteIds, composeVerdictFor, composeVerdictOn } from "./verdict-cards.js";
import { findResult, findRoute } from "./route-of.js";
import { drawRoutePageAt } from "./route-page-at.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const findNotice = (id: string): Notice => SHIPPED_DATASET.notices!.find((n) => n.id === id)!;
// The notice an Algerian passport is shown over France's talent routes: every case reads its words from it.
const OPEN_QUESTION = findNotice("fr-dz-talent-open-question");

type NotInCriterion = Extract<Criterion, { op: "not-in" }>;
/** The rule fr-ict's own page closes the permit to a passport by, as this dataset writes it. */
const findClosingRule = (seen: Dataset): NotInCriterion => {
  const closing = findRoute(seen, "fr-ict").criteria.find((c) => c.op === "not-in");
  if (closing?.op !== "not-in") throw new Error("fr-ict holds no not-in rule closing it to a passport");
  return closing;
};

// The opening of a card's line on a money shortfall ("Needs €… or more on …"), which a closed route never takes.
const NEEDS_OPENING = sayFigureGapSentence({ kind: "money", shortfall: { kind: "open-below", line: "€0", band: "" }, field: "" })
  .split("€0")[0]!;

/** A qualified job offer in France, answered in full. */
const makeOfferWithPassport = (citizenship: string): Profile => ({
  destination: "fr", citizenship, situation: "offer", situation_country: "fr",
  qualification: "degree", fr_degree: "yes", fr_innovative_employer: "no", fr_local_contract: "no",
  experience_5y: "2plus", experience_7y: "5plus", salary_eur_year: findTopBand("salary_eur_year"),
});

/** The same reader, moved to France by their group — the profile fr-ict is for. */
const makeTransferProfile = (citizenship: string): Profile => ({
  ...makeOfferWithPassport(citizenship), situation: "ict", salary_eur_month: findTopBand("salary_eur_month"),
});

/** The four French talent pages, by the address a person reads them at. */
const TALENT_PAGES = [
  "/france/talent-qualified-employee",
  "/france/eu-blue-card",
  "/france/talent-employee-of-an-innovative-company",
  "/france/talent-employee-on-assignment",
];
// The transfer card's page: the route page whose own rule closes the permit to an Algerian passport.
const ICT_PAGE = "/france/ict-seconded-employee";

function expectClosingReasonInAuthoritysWords() {
  const algerian = makeTransferProfile("DZ");
  const html = readDrawnRoute(composeVerdictFor(algerian), "fr-ict");
  const closing = closedBy(findResult(SHIPPED_DATASET, algerian, "fr-ict"))[0].criterion;
  expect(closing.op).toBe("not-in");
  if (closing.op !== "not-in") throw new Error("fr-ict's closing criterion is not a not-in");
  // Our plain English…
  expect(html).toContain(closing.text);
  // …and the page's own sentence under it, tagged as the French it is.
  expect(html).toContain(closing.source.quote);
  expect(html).toContain('lang="fr"');
  expect(html).toContain(sayReadOn(closing.source.retrieved_at));
  expect(html).toContain(readHost(closing.source.source_url));
  // Never a shortfall, and never a promise of "not yet".
  expect(html).not.toContain(STATUS_LABEL.hold);
  expect(html).not.toContain(NEEDS_OPENING);
}

function expectClosedRoutesFiledApart() {
  // Both layouts draw it — a block the verdict forgets to draw is a block
  // that does not exist — and the route is filed once, under the heading that
  // tells the truth about it, and never also under one that invites the
  // reader back.
  for (const answers of [makeTransferProfile("DZ"), { ...makeTransferProfile("DZ"), destination: "all" }]) {
    const verdict = composeVerdictFor(answers);
    expect(findPlaced(verdict, "fr-ict")?.kind, answers.destination).toBe("closed");
    const filings = listGroups(verdict).filter((g) => listRouteIds(g).includes("fr-ict"));
    expect(filings.length, answers.destination).toBe(1);
  }
  const results = evaluate(SHIPPED_DATASET, makeTransferProfile("DZ"));
  const closed = results.filter(isClosed).map((x) => x.route.id);
  expect(closed, "the transfer card is not filed as closed").toContain("fr-ict");
  // The page draws its three verdict groups from what is left after the
  // closed ones are taken out, so the two partitions must be complementary:
  // a route in both would be told "never yours" and "not yet" on one screen.
  const open = results.filter((x) => !isClosed(x)).map((x) => x.route.id);
  expect(open, "a closed route is still among the ones the page groups").not.toContain("fr-ict");
  expect(open.length + closed.length, "the two partitions do not add up").toBe(results.length);
}

/**
 * An Algerian passport, on the screens a reader sees.
 *
 * Two different things hold for it. The intra-corporate transfer card's own
 * page shuts the passport out, so the card is never offered to it — a reader
 * acts on a route, so that is the heavier one. And on the four talent cards
 * the sources conflict with each other, which is a third thing again: the
 * product answers it neither by hiding the routes nor by showing them quietly.
 */
describe("a route the authority closes is not a result", () => {
  it("keeps it out of open, within reach and not yet", () => {
    const algerian = makeTransferProfile("DZ");
    expect(isClosed(findResult(SHIPPED_DATASET, algerian, "fr-ict"))).toBe(true);
    // Every other French route this reader gets is a result like any other.
    for (const r of evaluate(SHIPPED_DATASET, algerian).filter((x) => x.country === "FR" && x.route.id !== "fr-ict"))
      expect(isClosed(r), r.route.id).toBe(false);
    expect(isClosed(findResult(SHIPPED_DATASET, makeTransferProfile("TR"), "fr-ict"))).toBe(false);
  });

  it("says why in the authority's own words, with the sentence and the day it was read", expectClosingReasonInAuthoritysWords);

  it("escapes what it prints, like every other block", () => {
    const algerian = makeTransferProfile("DZ");
    const altered = structuredClone(SHIPPED_DATASET);
    findClosingRule(altered).text = "a & b <em>c</em>";
    expect(readDrawnRoute(composeVerdictOn(altered, algerian), "fr-ict")).toContain("a &amp; b &lt;em&gt;c&lt;/em&gt;");
  });

  it("the results page files them apart from the three verdicts, on both card layouts", expectClosedRoutesFiledApart);
});

/** The open-question notice card a verdict draws; a verdict drawing none fails the case. */
const readOpenQuestionCard = (verdict: Verdict): string => {
  const card = /<article class="notice open-question">[\s\S]*?<\/article>/.exec(verdict.notices);
  if (!card) throw new Error("the verdict draws no open-question notice");
  return card[0];
};

function expectEverySideFramed() {
  const card = readOpenQuestionCard(composeVerdictFor(makeOfferWithPassport("DZ")));
  for (const source of noticeSources(OPEN_QUESTION)) {
    // A long quote is shown to its first sentence and carried whole on the
    // element: the evidence stays complete either way, so the card is read
    // for one or the other and never for neither.
    if (!card.includes(escapeHtml(source.quote))) {
      expect(card, `${source.source_url}: the whole passage is not on the element`)
        .toContain(`title="${escapeAttribute(source.quote)}"`);
      expect(card, `${source.source_url}: the passage is not begun on the card`)
        .toContain(escapeHtml(source.quote.slice(0, 40)));
    }
    expect(card, source.source_url).toContain(source.legal_basis!);
    expect(card, source.source_url).toContain(readHost(source.source_url));
    expect(card, source.source_url).toContain(sayReadOn(source.retrieved_at));
  }
  // French from a French court, English from EUR-Lex — one voice per quote.
  expect(card).toContain('lang="fr"');
  expect(card).toContain('lang="en"');
}

describe("the notice carries the open question without answering it", () => {
  it("stands for an Algerian passport and for nobody else", () => {
    expect(notices(SHIPPED_DATASET, makeOfferWithPassport("DZ")).map((n) => n.id)).toContain(OPEN_QUESTION.id);
    for (const passport of ["TR", "JP", "eu_eea_ch"])
      expect(notices(SHIPPED_DATASET, makeOfferWithPassport(passport)).map((n) => n.id), passport).not.toContain(OPEN_QUESTION.id);
  });

  it("prints the question in the dataset's words, and never the page's own", () => {
    const card = readOpenQuestionCard(composeVerdictFor(makeOfferWithPassport("DZ")));
    expect(card).toContain(OPEN_QUESTION.title);
    expect(card).toContain(OPEN_QUESTION.body);
    // It says an authority disagrees with another; it says so as a question.
    expect(card).toContain('class="notice open-question"');
  });

  it("shows every side, each quote framed with its language, host and read date", expectEverySideFramed);

  it("sends the reader on to the page that is theirs, not to the court", () => {
    const card = readOpenQuestionCard(composeVerdictFor(makeOfferWithPassport("DZ")));
    expect(card).toContain(OPEN_QUESTION.learn!.url.replace(/&/g, "&amp;"));
    expect(card).toContain(OPEN_QUESTION.learn!.label);
  });

  it("the results page still calls the block that renders it", () => {
    const verdict = composeVerdictFor(makeOfferWithPassport("DZ"));
    const body = drawVerdict(verdict);
    expect(body).toContain(readOpenQuestionCard(verdict));
    expect(body).toContain('class="notice open-question"');
  });
});

describe("a page is never quieter than a card", () => {
  it("states on the transfer card's page who the permit is not open to", () => {
    const html = drawRoutePageAt(SHIPPED_DATASET, ICT_PAGE);
    const closing = findClosingRule(SHIPPED_DATASET);
    expect(html).toContain(NOT_FOR_KIND);
    expect(html).toContain(sayNotOpenTo(criterionPhrase(SHIPPED_DATASET, closing)));
    expect(html).toContain(closing.source.quote);
    expect(html).toContain(sayReadOn(closing.source.retrieved_at));
  });

  it("carries the unsettled question on all four talent pages, in the notice's own words", () => {
    for (const address of TALENT_PAGES) {
      const html = drawRoutePageAt(SHIPPED_DATASET, address);
      expect(html, address).toContain(OPEN_QUESTION.title);
      expect(html, address).toContain(OPEN_QUESTION.body);
      for (const source of noticeSources(OPEN_QUESTION))
        expect(html, `${address}: ${source.source_url}`).toContain(source.quote);
      expect(html, address).toContain(OPEN_QUESTION.learn!.label);
    }
  });

  it("does not carry it on a page it is not about", () => {
    // The transfer card is settled — its own page says so — and a German page
    // has nothing to do with the Franco-Algerian agreement at all.
    expect(drawRoutePageAt(SHIPPED_DATASET, ICT_PAGE)).not.toContain(OPEN_QUESTION.title);
    expect(drawRoutePageAt(SHIPPED_DATASET, "/germany/eu-blue-card-general")).not.toContain(OPEN_QUESTION.title);
  });

  it("counts the notice's read dates in the stamp of the pages that carry it", () => {
    // The page prints every side of the notice, so a side read after
    // everything else on the page moves the stamp; on a page it is not about,
    // it moves nothing.
    const REREAD = "2026-12-12";
    const bent = structuredClone(SHIPPED_DATASET);
    const notice = (bent.notices ?? []).find((n) => n.id === OPEN_QUESTION.id)!;
    noticeSources(notice).at(-1)!.retrieved_at = REREAD;
    for (const built of makeRoutePages(bent, PINNED_WATCH_STATE))
      expect(built.readDate === REREAD, built.path).toBe(TALENT_PAGES.includes(built.path));
  });
});

/** The Algerian reader with a qualified offer: France alone, and all four. */
const flat = composeVerdictFor(makeOfferWithPassport("DZ"));
const several = composeVerdictFor({ ...makeOfferWithPassport("DZ"), destination: "all" });
const layouts = [["one country", flat], ["four countries", several]] as const;
// The talent routes this reader meets the rules of, whose passport question the notice leaves open.
const UNSETTLED = ["fr-talent-qualifie", "fr-talent-blue-card"];
/** The groups France's routes are drawn in, on either layout. */
const listFranceGroups = (verdict: Verdict): VerdictGroup[] =>
  verdict.layout.kind === "countries"
    ? verdict.layout.sections.find((s) => s.country === "FR")!.groups
    : listGroups(verdict);

function expectUnsettledAfterEveryMet() {
  const ORDER = ["open", "unsettled", "within-reach", "steps", "not-yet", "closed"];
  for (const [name, verdict] of layouts) {
    const kinds = listFranceGroups(verdict).map((g) => g.kind);
    expect(kinds, name).toContain("unsettled");
    expect(kinds, name).toEqual([...kinds].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)));
    for (const id of UNSETTLED) expect(findPlaced(verdict, id)?.kind, `${name}: ${id}`).toBe("unsettled");
  }
}

function expectUnsettledCountedInSummaryAndHeadline() {
  // The unsettled routes are out of "met" and still counted: the headline
  // names them, never says nothing is open above a section holding one, and
  // the summary's tally carries them.
  expect(flat.action.kind).toBe("compare");
  expect(flat.action.masthead.announced).toBe(sayUnsettledHeadline(2));
  expect(flat.action.masthead.announced).not.toBe(NOTHING_OPEN_HEADLINE);
  if (flat.layout.kind !== "one-country") throw new Error("the France reader drew country sections");
  expect(flat.layout.strip.unsettled).toBe(2);
  // A closed route is counted on the summary too, apart from the three verdicts.
  const closing = composeVerdictFor(makeTransferProfile("DZ"));
  if (closing.layout.kind !== "one-country") throw new Error("the France reader drew country sections");
  expect(closing.layout.strip.closed).toBe(1);
}

/**
 * The results screen has two layouts, and a fix applied to one of them is a
 * fix for half the readers: both partition the routes the same way, so a
 * reader looking at more than one country is never told the French talent
 * routes are open.
 */
describe("both layouts of the results screen partition the same way", () => {
  it("every met section is followed by the unsettled one", expectUnsettledAfterEveryMet);

  it("neither layout counts an unsettled route as open", () => {
    for (const [name, verdict] of layouts) {
      for (const group of listGroups(verdict).filter((g) => g.kind === "open"))
        for (const id of UNSETTLED) expect(listRouteIds(group), `${name}: ${id}`).not.toContain(id);
      if (verdict.layout.kind === "one-country") expect(verdict.layout.strip).toMatchObject({ open: 0, unsettled: 2 });
    }
    expect(listCountrySections(several).find((s) => s.country === "FR")!.tally).toMatchObject({ open: 0, unsettled: 2 });
  });

  it("the card in that section does not wear the met badge", () => {
    // The heading over the section does not say the criteria are met, so the
    // card's badge does not either: the badge is the sentence a reader acts on.
    for (const [name, verdict] of layouts) {
      const html = findPlaced(verdict, UNSETTLED[0])!.html;
      expect(html, name).toContain(`<span class="badge unsettled">${RULES_MET}</span>`);
      expect(html, name).not.toContain(STATUS_LABEL.met);
    }
  });

  it("neither the summary nor the headline says nothing is open when one is unsettled", expectUnsettledCountedInSummaryAndHeadline);
  it("the section's own line names no country and no passport", () => {
    const passportWords = criterionPhrase(SHIPPED_DATASET, findClosingRule(SHIPPED_DATASET)).split(" ").filter((word) => /^\p{Lu}/u.test(word));
    expect(passportWords, "precondition: the passport's phrase names its country").not.toEqual([]);
    for (const word of [phraseOf("FR"), countryAdjective("FR")!, phraseOf("DZ"), ...passportWords])
      expect(UNSETTLED_SECTION_LINE, word).not.toContain(word);
  });
});
