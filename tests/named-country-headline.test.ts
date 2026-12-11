import { describe, expect, it } from "vitest";
import {
  DESTINATION_FIELD, SITUATION_FIELD, possessiveAtStartOf, evaluate, fieldOptions, isClosed, situationsAsked,
  type Profile,
} from "permit-rulebook-data";
import { SITUATION_COUNTRY_FIELD } from "../src/lib/situations.js";
import {
  READ_ITS_RULES, sayWrittenStateHeadline, sayWrittenStateNamedRestLine, sayWrittenStateRestLine, sayWrittenStateRouteLine, sayWrittenStateTallyLine,
} from "../src/lib/copy/verdict.js";
import { resolveSiteUrl } from "../src/lib/site.js";
import { listCountrySections, readSaidLine, composeVerdictFor } from "./verdict-cards.js";
import { WALKED_TO_A_GERMAN_ROUTE, WALKED_TO_NOTHING_OPEN, makeFourCountryAnswers, frenchResearcherWords } from "./four-country-walks.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** The direct answers: that country at question 1, the situation at question 2. */
const makeDirectAnswers = (situation: string, country: string): Profile =>
  ({ [DESTINATION_FIELD]: country, [SITUATION_FIELD]: situation });

/** The written state as a reader meets it: the headline, the subline as
 * text, the words of the subline that are its door, and the country whose
 * section leads. */
interface WrittenState {
  headline: string;
  subline: string;
  door?: { text: string; href: string };
  lead?: string;
}

/**
 * The written state the verdict for these answers reads, or null where it
 * reads none: its masthead is the only one whose subline is drawn in markup,
 * for the door in it. On the four-country layout the country it is about
 * leads the sections.
 */
function findWrittenState(answers: Profile): WrittenState | null {
  const { action, layout } = composeVerdictFor(answers);
  const m = action.masthead;
  if (m.sublineHtml === undefined) return null;
  const door = /<a href="([^"]*)">([^<]*)<\/a>/.exec(m.sublineHtml);
  const first = layout.kind === "countries" ? SHIPPED_DATASET.countries.find((c) => c.code === layout.sections[0]!.country) : undefined;
  return {
    headline: m.announced, subline: m.subline,
    ...(door ? { door: { text: door[2]!, href: door[1]! } } : {}),
    ...(first ? { lead: first.code.toLowerCase() } : {}),
  };
}

/** The subline in its two sentences: the route line, with the door, and the rest. */
const splitSentences = (v: WrittenState): { route: string; rest: string } => {
  const cut = v.subline.indexOf(`${READ_ITS_RULES}. `);
  if (cut < 0) return { route: "", rest: v.subline };
  const end = cut + READ_ITS_RULES.length + 1;
  return { route: v.subline.slice(0, end), rest: v.subline.slice(end + 1) };
};

/** Whether nothing is open anywhere on these answers, the way the results screen counts it. */
const isNothingOpen = (answers: Profile): boolean =>
  evaluate(SHIPPED_DATASET, answers).filter((r) => !isClosed(r)).every((r) => r.status === "hold");

/**
 * One reader, one hierarchy.
 *
 * A researcher with a French hosting agreement reads France's written state
 * on the France path. On the four-country path, a plain "Nothing open on these
 * answers." over a green 0 OPEN would put the sentence that explains it third,
 * in France's line, under Germany's. But they named France at question 3: the
 * product knows which country their agreement is in, and the headline is
 * that country's. This file holds the headline and the order of the
 * sections; `named-country-walk.test.ts` holds the results the walks end on and the
 * walks.
 */

/** Checks, over every (situation × country) pair situationsAsked marks, that
 * the four-country answers read the direct path's headline and route line,
 * the rest sentence differing only by the country's name. */
function expectFourCountryReadsTheDirectHeadlineAtEveryPair(): void {
  const asked = situationsAsked(SHIPPED_DATASET);
  const pairs: string[] = [];
  for (const s of fieldOptions(SHIPPED_DATASET, SITUATION_FIELD)) {
    for (const c of fieldOptions(SHIPPED_DATASET, SITUATION_COUNTRY_FIELD)) {
      const four = findWrittenState(makeFourCountryAnswers(s.value, c.value));
      const one = findWrittenState(makeDirectAnswers(s.value, c.value));
      const takenByScoredRoutes = s.is_fallback || s.is_unknown || asked.get(c.value)!.has(s.value);
      if (takenByScoredRoutes) {
        // A situation the country's scored routes take: no written state either way.
        expect(four, `${s.value}:${c.value}`).toBeNull();
        expect(one, `${s.value}:${c.value}`).toBeNull();
        continue;
      }
      pairs.push(`${s.value}:${c.value}`);
      expect(four, `${s.value}:${c.value}`).not.toBeNull();
      expect(one, `${s.value}:${c.value}`).not.toBeNull();
      // One function, one copy: the same headline, the same door.
      expect(four!.headline).toBe(one!.headline);
      expect(four!.door).toEqual(one!.door);
      const country = SHIPPED_DATASET.countries.find((x) => x.code.toLowerCase() === c.value)!;
      const f = splitSentences(four!);
      const d = splitSentences(one!);
      expect(f.route).toBe(d.route);
      // "The routes below need …" on the direct path; "France's routes below need …" on this one.
      expect(f.rest).toBe(d.rest.replace(/^The\b/, possessiveAtStartOf(country.code)));
      expect(f.rest).not.toBe(d.rest);
      // The four-country verdict names the country whose section leads; the direct path has no list to lead.
      expect(four!.lead).toBe(c.value);
      expect(one!.lead).toBeUndefined();
    }
  }
  // Which is one pair on the whole dataset today.
  expect(pairs).toEqual(["research:fr"]);
}

describe("the named country gets the four-country headline", () => {
  it("over every (situation × country) pair situationsAsked marks, the four-country answers read the direct path's headline and route line; the rest sentence differs only by the country's name", () => {
    expectFourCountryReadsTheDirectHeadlineAtEveryPair();
  });

  it("the two rest sentences are one sentence, but for the name", () => {
    const { steps } = frenchResearcherWords;
    // The data package's possessive at a sentence's start in place of "The", for a name with an article too.
    for (const code of ["FR", "NL"]) {
      expect(sayWrittenStateNamedRestLine(possessiveAtStartOf(code), steps), code)
        .toBe(sayWrittenStateRestLine(steps).replace(/^The /, `${possessiveAtStartOf(code)} `));
    }
  });

  it("the France researcher, both ways: the same words, the door to the quoted route", () => {
    const { country, opening, situation, route, steps } = frenchResearcherWords;
    const four = findWrittenState(makeFourCountryAnswers("research", "fr"))!;
    expect(four.headline).toBe(sayWrittenStateHeadline(country, situation));
    expect(four.subline).toBe(`${sayWrittenStateRouteLine(opening, situation, route)} ${sayWrittenStateNamedRestLine(opening, steps)}`);
    expect(four.door).toEqual({ text: READ_ITS_RULES, href: resolveSiteUrl("/france/talent-researcher") });
    expect(four.lead).toBe("fr");
    // The direct path keeps its own rest line.
    expect(findWrittenState(makeDirectAnswers("research", "fr"))!.subline)
      .toBe(`${sayWrittenStateRouteLine(opening, situation, route)} ${sayWrittenStateRestLine(steps)}`);
  });

  it("is keyed by the named country only where the destination is all four: no country named, or a country that takes the situation, leaves the verdicts as they were", () => {
    expect(findWrittenState({ [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: "research" })).toBeNull();
    expect(findWrittenState(makeFourCountryAnswers("research", "de"))).toBeNull();
    expect(findWrittenState(makeFourCountryAnswers("offer", "fr"))).toBeNull();
    expect(findWrittenState(makeFourCountryAnswers("none", "fr"))).toBeNull();
    // A stray country answer under a one-country destination is not a key: the direct path never asks it.
    expect(findWrittenState({ ...makeDirectAnswers("research", "es"), [SITUATION_COUNTRY_FIELD]: "fr" })).toBeNull();
  });
});

/** The country sections the verdict draws, in order. */
const listSections = (answers: Profile) => listCountrySections(composeVerdictFor(answers));
/** The order the result draws, by country code. */
const listOrder = (answers: Profile): string[] => listSections(answers).map((s) => s.country);
/** The country the verdict leads with, where its headline names one. */
const readLead = (answers: Profile): string | undefined => findWrittenState(answers)?.lead;

/** Checks the named country leads, alone and open, with the Written state's line, on this walk to nothing open. */
function expectNamedCountryLeadsWhenNothingIsOpen(walk: Profile): void {
  expect(isNothingOpen(walk)).toBe(true);
  expect(readLead(walk)).toBe("fr");
  expect(listOrder(walk)).toEqual(["FR", "DE", "ES", "NL"]);
  // The one predicate: the named country leads, and it is the only one that does.
  const first = listSections(walk)[0]!;
  expect(SHIPPED_DATASET.countries.map((c) => c.code === first.country)).toEqual([false, true, false, false]);
  expect(first.isOpen).toBe(true);
  // Its line keeps the Written state's sentence and link.
  const { country, situation, route } = frenchResearcherWords;
  expect(readSaidLine(composeVerdictFor(walk), first)!.text).toBe(sayWrittenStateTallyLine(country, situation, route));
}

describe("the named country's section leads", () => {
  const walk = WALKED_TO_NOTHING_OPEN;
  const opened = WALKED_TO_A_GERMAN_ROUTE;
  /** An offer in Germany, nothing met: zero open, but Germany's routes take an offer. */
  const readerWithJobOffer: Profile = { [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: "offer", [SITUATION_COUNTRY_FIELD]: "de", citizenship: "TR", qualification: "none" };
  /** An explorer: no offer, transfer or agreement, so no country named. */
  const explorer: Profile = { [DESTINATION_FIELD]: "all", [SITUATION_FIELD]: "none", citizenship: "TR", qualification: "none" };

  it("first, before the others in dataset order, when nothing is open anywhere", () => {
    expectNamedCountryLeadsWhenNothingIsOpen(walk);
  });

  it("first with something open anywhere and with no written state too; dataset order with no country named", () => {
    // Ruling 1 on #362: the answer at question 3 alone leads. The headline is
    // the open one and no written state is drawn, yet France leads, open.
    expect(isNothingOpen(opened)).toBe(false);
    expect(findWrittenState(opened)).toBeNull();
    expect(listOrder(opened)).toEqual(["FR", "DE", "ES", "NL"]);
    expect(listSections(opened)[0]!.isOpen).toBe(true);
    // Zero open, no written state for Germany: Germany, named, leads.
    expect(isNothingOpen(readerWithJobOffer)).toBe(true);
    expect(findWrittenState(readerWithJobOffer)).toBeNull();
    expect(listOrder(readerWithJobOffer)).toEqual(["DE", "FR", "ES", "NL"]);
    expect(listSections(readerWithJobOffer)[0]!.isOpen).toBe(true);
    // The explorer: nothing named, the dataset's order.
    expect(isNothingOpen(explorer)).toBe(true);
    expect(readLead(explorer)).toBeUndefined();
    expect(listOrder(explorer)).toEqual(["DE", "FR", "ES", "NL"]);
    // The order is stable: with France leading, nothing else moves.
    expect(listOrder(walk).slice(1)).toEqual(SHIPPED_DATASET.countries.map((c) => c.code).filter((c) => c !== "FR"));
  });
});
