import { describe, expect, it } from "vitest";
import dataset from "permit-rulebook-data/data/dataset.json";
import { unlockTitleOf, unlocks, type Dataset, type Profile } from "permit-rulebook-data";
import {
  moreWithDifferentSituationCount, moreWithJobOfferCount, notYetCount, orAbove, upToTitle,
} from "../src/lib/copy/verdict.js";
import { DUTCH_JOB_OFFER_ON_FOUR } from "../scripts/seeded-results.mjs";
import { ALGERIAN, PERSONA_A, PERSONA_C, PRIYA } from "./personas.js";
import { plainTextOf } from "./reader-pages.js";
import { layoutPinOf, sectionNamed, summaryRowOf, verdictFor, type LayoutPin } from "./verdict-cards.js";

const ds = dataset as unknown as Dataset;

/**
 * Today's layout, held as data at the verdict's entry (#314, seam 1 of #310):
 * each section's groups in order and the routes in each, which sections
 * open, each fold's rows and whether it opens, the strip's and each tally's
 * numbers, the lead country, and the headline's kind with the route or step
 * its second sentence names. The cases guard the move of the layout's rules
 * into one file; a change of rule moves an expectation here, by its ruling.
 */

/** The Nigerian reader of the hostile walk, on €41,356.36–€45,630. */
const NIGERIAN: Profile = {
  destination: "de", citizenship: "NG", situation: "offer", situation_country: "de", qualification: "none",
  occupation_it: "yes", experience_5y: "2plus", salary_eur_year: "band_3",
};

/** Persona A on the lowest salary band. */
const PERSONA_A_LOWEST: Profile = { ...PERSONA_A, salary_eur_year: "band_0" };

/** The title the dataset gives the step for this answer, for these answers'
 * reader; an answer with no row, or rows titled apart, fails the case. */
function stepTitleOf(answers: Profile, field: string, value: string): string {
  const titles = new Set(unlocks(ds, answers)
    .filter((u) => u.field === field && u.option.value === value)
    .map((u) => unlockTitleOf(ds, u, answers)));
  if (titles.size !== 1) throw new Error(`${field}=${value} has ${titles.size} step titles for these answers`);
  return [...titles][0]!;
}

/** A headline whose second sentence names neither a route nor a step. */
const NO_NAMED = { route: null, step: null };

/** The German not-yet rows every persona A screen draws, each on its own row. */
const GERMAN_NOT_YET = [
  "de-blue-card-general", "de-skilled-academic", "de-skilled-vocational", "de-chancenkarte", "de-researcher", "de-ict-card",
];

/** The arranged line of a transfer and a hosting agreement, one route each. */
const ARRANGED = { kind: "arranged", arranged: [1, 1] };

/** Persona A on €45,934.20–€50,700: two open, two steps, the arranged line, six not yet. */
const PERSONA_A_PIN: LayoutPin = {
  kind: "one-country", headline: { kind: "open", ...NO_NAMED },
  strip: { open: 2, withinReach: 0, unsettled: 0, closed: 0, notYet: 6, openUnknowns: 1 },
  groups: [
    { kind: "open", routes: ["de-blue-card-shortage", "de-experienced-worker"] },
    {
      kind: "steps", jobOfferLine: false,
      steps: [stepTitleOf(PERSONA_A, "recognition_de", "recognized"), stepTitleOf(PERSONA_A, "funds_eur_month", "band_1")],
    },
    ARRANGED,
    { kind: "not-yet", count: 6, items: GERMAN_NOT_YET },
  ],
};

/** Persona A on the lowest band: both routes within reach, each missing its
 * whole amount, the headline measuring the one asking less, the experienced
 * worker's €45,630, as the salary step does (ruling 29 on #310). */
const PERSONA_A_LOWEST_PIN: LayoutPin = {
  kind: "one-country", headline: { kind: "open", route: "de-experienced-worker", step: null },
  strip: { open: 0, withinReach: 2, unsettled: 0, closed: 0, notYet: 6, openUnknowns: 1 },
  groups: [
    { kind: "within-reach", routes: ["de-blue-card-shortage", "de-experienced-worker"] },
    {
      kind: "steps", jobOfferLine: false,
      steps: [
        stepTitleOf(PERSONA_A_LOWEST, "recognition_de", "recognized"), stepTitleOf(PERSONA_A_LOWEST, "salary_eur_year", "band_4"),
        stepTitleOf(PERSONA_A_LOWEST, "funds_eur_month", "band_1"),
      ],
    },
    ARRANGED,
    { kind: "not-yet", count: 6, items: GERMAN_NOT_YET },
  ],
};

/** What a tally of not-yet rows only counts besides them: its unknowns, its
 * steps, and the routes its job offer line and arranged line would check or
 * open (ruling 7 of #187). */
interface NotYetCounts {
  notYet: number;
  openUnknowns: number;
  steps: number;
  checkedWithJobOffer: number;
  openedByArrangedAnswers: number;
}

/** A section's tally of not-yet rows only, as persona C's are. */
const notYetTally = (counts: NotYetCounts) =>
  ({ open: 0, unsettled: 0, withinReach: 0, closed: 0, ...counts, mark: null });

/** A fold of rows gated on a path answer alone, collapsed. */
const gatedFold = (routes: string[]) => ({ fold: "needs-path-answers", open: false, routes });

/** A steps block that holds the job offer line and no step. */
const JOB_OFFER_LINE_ONLY = { kind: "steps", steps: [], jobOfferLine: true };

/** The step persona C's headline calls nearest, and Germany's steps list first. */
const PERSONA_C_NEAREST_STEP = stepTitleOf(PERSONA_C, "recognition_de", "recognized");

/** Persona C's German section: three steps, the arranged line, two rows and a
 * fold of six. A recognition not yet assessed or refused is no step: only the
 * answers the dataset marks as reachable by acting are (ruling 28 on #310). */
const PERSONA_C_GERMANY = {
  country: "Germany", open: true,
  tally: notYetTally({ notYet: 8, openUnknowns: 1, steps: 3, checkedWithJobOffer: 4, openedByArrangedAnswers: 2 }),
  groups: [
    {
      kind: "steps", jobOfferLine: true,
      steps: [
        PERSONA_C_NEAREST_STEP, stepTitleOf(PERSONA_C, "recognition_de", "partial"), orAbove(stepTitleOf(PERSONA_C, "german", "b1")),
      ],
    },
    ARRANGED,
    {
      kind: "not-yet", count: 8,
      items: ["de-skilled-vocational", "de-chancenkarte", gatedFold([
        "de-blue-card-shortage", "de-blue-card-general", "de-skilled-academic", "de-experienced-worker",
        "de-researcher", "de-ict-card",
      ])],
    },
  ],
};

/** Persona C on all four countries: every section open, each holding something
 * to act on — France and the Netherlands their job offer line, the
 * Netherlands its live unknown too (ruling 6 of #187). Each
 * tally counts the routes its job offer line and arranged line would check or
 * open (ruling 7). */
const PERSONA_C_PIN: LayoutPin = {
  kind: "countries", headline: { kind: "steps", route: null, step: PERSONA_C_NEAREST_STEP }, lead: null,
  strip: { open: 0, withinReach: 0, unsettled: 0, closed: 0, notYet: 23, openUnknowns: 2 },
  sections: [
    PERSONA_C_GERMANY,
    {
      country: "France", open: true,
      tally: notYetTally({ notYet: 5, openUnknowns: 0, steps: 0, checkedWithJobOffer: 3, openedByArrangedAnswers: 0 }),
      groups: [JOB_OFFER_LINE_ONLY, {
        kind: "not-yet", count: 5,
        items: [gatedFold(["fr-talent-qualifie", "fr-talent-blue-card", "fr-ict", "fr-talent-innovante", "fr-talent-mission"])],
      }],
    },
    {
      country: "Spain", open: true,
      tally: notYetTally({ notYet: 4, openUnknowns: 0, steps: 0, checkedWithJobOffer: 2, openedByArrangedAnswers: 2 }),
      groups: [JOB_OFFER_LINE_ONLY, ARRANGED, {
        kind: "not-yet", count: 4, items: [gatedFold(["es-blue-card", "es-highly-qualified", "es-ict", "es-researcher"])],
      }],
    },
    {
      country: "Netherlands", open: true,
      tally: notYetTally({ notYet: 6, openUnknowns: 1, steps: 0, checkedWithJobOffer: 2, openedByArrangedAnswers: 0 }),
      groups: [JOB_OFFER_LINE_ONLY, {
        kind: "not-yet", count: 6,
        items: ["nl-hsm-under30", "nl-orientation-year", gatedFold(["nl-hsm-30plus", "nl-blue-card", "nl-ict", "nl-researcher"])],
      }],
    },
  ],
};

/** A salary step from a band with a floor, for these answers' reader, titled
 * by its bound, "up to" (ruling 1 on #187, leftover 2). */
const salaryStepUpTo = (answers: Profile, field: string, band: string) =>
  ({ kind: "steps", steps: [upToTitle(stepTitleOf(answers, field, band))], jobOfferLine: false });

/** Priya: the Dutch Blue Card within reach and named by the headline, five not yet. */
const PRIYA_PIN: LayoutPin = {
  kind: "one-country", headline: { kind: "open", route: "nl-blue-card", step: null },
  strip: { open: 0, withinReach: 1, unsettled: 0, closed: 0, notYet: 5, openUnknowns: 2 },
  groups: [
    { kind: "within-reach", routes: ["nl-blue-card"] },
    salaryStepUpTo(PRIYA, "salary_eur_month", "band_6"),
    ARRANGED,
    { kind: "not-yet", count: 5, items: ["nl-hsm-30plus", "nl-hsm-under30", "nl-ict", "nl-orientation-year", "nl-researcher"] },
  ],
};

/** The Nigerian reader: the experienced worker within reach, seven not yet. */
const NIGERIAN_PIN: LayoutPin = {
  kind: "one-country", headline: { kind: "open", route: "de-experienced-worker", step: null },
  strip: { open: 0, withinReach: 1, unsettled: 0, closed: 0, notYet: 7, openUnknowns: 0 },
  groups: [
    { kind: "within-reach", routes: ["de-experienced-worker"] },
    salaryStepUpTo(NIGERIAN, "salary_eur_year", "band_4"),
    ARRANGED,
    { kind: "not-yet", count: 7, items: ["de-blue-card-shortage", ...GERMAN_NOT_YET] },
  ],
};

/** The Algerian reader: one unsettled, one within reach, the transfer closed.
 * With nothing open, the unsettled route leads the headline and the route
 * within reach is its second sentence (ruling 12 on #187). */
const ALGERIAN_PIN: LayoutPin = {
  kind: "one-country", headline: { kind: "unsettled", route: "fr-talent-blue-card", step: null },
  strip: { open: 0, withinReach: 1, unsettled: 1, closed: 1, notYet: 2, openUnknowns: 0 },
  groups: [
    { kind: "unsettled", routes: ["fr-talent-qualifie"] },
    { kind: "within-reach", routes: ["fr-talent-blue-card"] },
    salaryStepUpTo(ALGERIAN, "salary_eur_year", "band_7"),
    { kind: "not-yet", count: 2, items: ["fr-talent-innovante", "fr-talent-mission"] },
    { kind: "closed", routes: ["fr-ict"] },
  ],
};

/** Each guarded reader, the answers they gave, and the layout they are shown. */
const GUARDED: [string, Profile, LayoutPin][] = [
  ["persona A on €45,934.20–€50,700", PERSONA_A, PERSONA_A_PIN],
  ["persona A on the lowest band", PERSONA_A_LOWEST, PERSONA_A_LOWEST_PIN],
  ["persona C on all four countries", PERSONA_C, PERSONA_C_PIN],
  ["Priya in the Netherlands", PRIYA, PRIYA_PIN],
  ["the Nigerian reader on €41,356.36–€45,630", NIGERIAN, NIGERIAN_PIN],
  ["the Algerian reader in France on €50,700–€59,373", ALGERIAN, ALGERIAN_PIN],
];

describe("the verdict's layout, as data, at its entry", () => {
  for (const [reader, answers, pin] of GUARDED)
    it(`${reader}: the layout is today's`, () => {
      expect(layoutPinOf(verdictFor(answers))).toEqual(pin);
    });
});

/** Each country section's name and whether it opens, in the order drawn. */
function sectionsOpenIn(answers: Profile): [string, boolean][] {
  const { sections } = layoutPinOf(verdictFor(answers));
  if (!sections) throw new Error("this verdict draws no country sections");
  return sections.map((s) => [s.country, s.open]);
}

/** Persona C with a German offer, a recognised degree and no top-200 degree:
 * France, Spain and the Netherlands hold only not-yet rows placed elsewhere. */
const PERSONA_C_WITH_GERMAN_OFFER: Profile = {
  ...PERSONA_C, situation: "offer", situation_country: "de", recognition_de: "recognized", top200_grad: "no",
};

/** A country's summary row as the reader reads it, without its markup. */
const summaryRowTextOf = (answers: Profile, name: string): string => plainTextOf(summaryRowOf(verdictFor(answers), name));

describe("a country with something to act on opens, and its row names each action", () => {
  // Ruling 6 of #187: France opens on its job offer line, the Netherlands on
  // its job offer line and persona C's own "I don't know".
  it("persona C: all four sections open", () => {
    expect(sectionsOpenIn(PERSONA_C)).toEqual([
      ["Germany", true], ["France", true], ["Spain", true], ["Netherlands", true],
    ]);
  });

  // Ruling 6 of #187: rows placed in another country, with no step, line or
  // live unknown beside them, are nothing to act on.
  it("a section of not-yet rows with nothing to act on stays collapsed", () => {
    expect(sectionsOpenIn(PERSONA_C_WITH_GERMAN_OFFER)).toEqual([
      ["Germany", true], ["France", false], ["Spain", false], ["Netherlands", false],
    ]);
  });

  // Ruling 7 of #187: the row counts the routes the job offer line would
  // check and the routes the arranged line would open — Spain's transfer and
  // hosting agreement open one route each.
  it("persona C: France's and Spain's summary rows count the job offer line's and the arranged line's routes", () => {
    const verdict = verdictFor(PERSONA_C);
    expect(sectionNamed(verdict, "France").tally).toMatchObject({ checkedWithJobOffer: 3, openedByArrangedAnswers: 0 });
    expect(sectionNamed(verdict, "Spain").tally).toMatchObject({ checkedWithJobOffer: 2, openedByArrangedAnswers: 2 });
    expect(summaryRowTextOf(PERSONA_C, "France")).toBe([notYetCount(5), moreWithJobOfferCount(3)].join(" · "));
    expect(summaryRowTextOf(PERSONA_C, "Spain"))
      .toBe([notYetCount(4), moreWithJobOfferCount(2), moreWithDifferentSituationCount(2)].join(" · "));
  });
});

/** A researcher with a French hosting agreement on the direct path: nothing open. */
const FRENCH_RESEARCHER_DIRECT: Profile = { destination: "fr", situation: "research" };
/** The same researcher on all four, France named at question 3, nothing open anywhere (s26's walk). */
const FRENCH_RESEARCHER_ON_FOUR: Profile = {
  destination: "all", situation: "research", situation_country: "fr", citizenship: "TR", qualification: "none",
  nl_recent_grad: "no", top200_grad: "no",
};
/** The same walk with a recognised degree, some German and the funds: Germany's Opportunity Card opens. */
const FRENCH_RESEARCHER_WITH_A_GERMAN_ROUTE: Profile = {
  ...FRENCH_RESEARCHER_ON_FOUR, qualification: "degree", recognition_de: "recognized", german: "a1", funds_eur_month: "band_1",
};
/** France's mark for a research hosting agreement: its phrase, and the quoted route that takes it. */
const FRANCE_RESEARCH_MARK = { country: "France", quoted: { country: { code: "FR" }, route: { id: "fr-talent-chercheur" } } };

// Ruling 3 on #322: the written state's key holds once for the screen, on the
// written-state headline; a country's mark per country, on its tally.
describe("the written state's key and each country's mark ride on the layout", () => {
  it("on the direct path, the written-state headline carries its key: the destination, no named country, the mark and the situation", () => {
    const { layout } = verdictFor(FRENCH_RESEARCHER_DIRECT);
    if (layout.kind === "notice") throw new Error("the direct verdict draws a notice screen");
    expect(layout.headline).toMatchObject({
      kind: "written-state",
      writtenStateKey: { key: "fr", named: undefined, situation: "research", mark: FRANCE_RESEARCH_MARK },
    });
  });

  it("on the four-country path, the written-state headline carries the named country as its key", () => {
    const { layout } = verdictFor(FRENCH_RESEARCHER_ON_FOUR);
    if (layout.kind !== "countries") throw new Error("the four-country verdict draws no country sections");
    expect(layout.headline).toMatchObject({
      kind: "written-state",
      writtenStateKey: { key: "fr", named: "fr", situation: "research", mark: FRANCE_RESEARCH_MARK },
    });
  });

  it("a country whose scored routes do not take the reader's situation carries its mark on its tally; one whose routes take it carries none", () => {
    for (const answers of [FRENCH_RESEARCHER_ON_FOUR, FRENCH_RESEARCHER_WITH_A_GERMAN_ROUTE]) {
      const verdict = verdictFor(answers);
      expect(sectionNamed(verdict, "France").tally).toMatchObject({ mark: FRANCE_RESEARCH_MARK });
      for (const name of ["Germany", "Spain", "Netherlands"])
        expect(sectionNamed(verdict, name).tally.mark, name).toBeNull();
    }
  });
});

/** An intra-corporate transfer to Spain, on all four. */
const SPANISH_TRANSFER_ON_FOUR: Profile = {
  destination: "all", situation: "ict", situation_country: "es", citizenship: "TR", qualification: "degree",
  recognition_de: "recognized", german: "b1", funds_eur_month: "band_1", nl_recent_grad: "no", top200_grad: "no",
};
/** A research hosting agreement in the Netherlands, on all four. */
const DUTCH_HOSTING_ON_FOUR: Profile = { ...SPANISH_TRANSFER_ON_FOUR, situation: "research", situation_country: "nl" };

/** The country the layout leads with, by name, or null. */
function leadIn(answers: Profile): string | null {
  const { lead } = layoutPinOf(verdictFor(answers));
  if (lead === undefined) throw new Error("this verdict draws no country sections");
  return lead;
}

/** The sections' names in the order drawn, once the first is checked open. */
function sectionNamesWithFirstOpen(answers: Profile): string[] {
  const sections = sectionsOpenIn(answers);
  expect(sections[0]![1], `${sections[0]![0]} is drawn first, collapsed`).toBe(true);
  return sections.map(([name]) => name);
}

// Ruling 1 on #362: the country named at question 3 leads and opens, whatever
// is open elsewhere; the others keep the dataset's order.
describe("on the four-country result, the country named at question 3 leads, open", () => {
  it("a job offer in the Netherlands: the Netherlands first and open, then Germany, France, Spain", () => {
    expect(sectionNamesWithFirstOpen(DUTCH_JOB_OFFER_ON_FOUR)).toEqual(["Netherlands", "Germany", "France", "Spain"]);
    expect(leadIn(DUTCH_JOB_OFFER_ON_FOUR)).toBe("Netherlands");
  });

  it("a transfer to Spain: Spain first and open, then Germany, France, the Netherlands", () => {
    expect(sectionNamesWithFirstOpen(SPANISH_TRANSFER_ON_FOUR)).toEqual(["Spain", "Germany", "France", "Netherlands"]);
    expect(leadIn(SPANISH_TRANSFER_ON_FOUR)).toBe("Spain");
  });

  it("a hosting agreement in the Netherlands: the Netherlands first and open, then Germany, France, Spain", () => {
    expect(sectionNamesWithFirstOpen(DUTCH_HOSTING_ON_FOUR)).toEqual(["Netherlands", "Germany", "France", "Spain"]);
    expect(leadIn(DUTCH_HOSTING_ON_FOUR)).toBe("Netherlands");
  });

  it("a named country holding only not-yet rows, a route open in Germany: France first and open all the same", () => {
    const verdict = verdictFor(FRENCH_RESEARCHER_WITH_A_GERMAN_ROUTE);
    expect(layoutPinOf(verdict).strip.open).toBeGreaterThan(0);
    expect(sectionNamed(verdict, "France").groups.map((g) => g.kind)).toEqual(["not-yet"]);
    expect(sectionsOpenIn(FRENCH_RESEARCHER_WITH_A_GERMAN_ROUTE)).toEqual([
      ["France", true], ["Germany", true], ["Spain", false], ["Netherlands", false],
    ]);
    expect(leadIn(FRENCH_RESEARCHER_WITH_A_GERMAN_ROUTE)).toBe("France");
  });

  it("no country named: the explorer keeps the dataset's order, and nothing leads", () => {
    expect(sectionsOpenIn(PERSONA_C).map(([name]) => name)).toEqual(["Germany", "France", "Spain", "Netherlands"]);
    expect(leadIn(PERSONA_C)).toBeNull();
  });
});
