import { describe, expect, it } from "vitest";
import {
  SITUATION_FIELD, phraseOf, routesAJobOfferFrees, subjectOf, unlockTitleOf, unlocks,
  type Dataset, type Profile,
} from "permit-rulebook-data";
import {
  EXPLORE_ONE_COUNTRY, NOTHING_OPEN_HEADLINE, SHORT_ON_A_FIGURE_HEADING, STATUS_LABEL, STEPS_HEADING, WOULD_BE_MET,
  sayArrangedLine, sayNearestLine, sayOrAbove, sayStepsWouldChangeHeadline, sayJobOfferLine,
} from "../src/lib/copy/verdict.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import {
  drawVerdict, type ArrangedLine, type CountrySection, type JobOfferLine, type Verdict, type VerdictGroup,
} from "../src/lib/verdict/verdict.js";
import { sayAnswerWords, listGroups, listSteps, composeVerdictFor, composeVerdictOn } from "./verdict-cards.js";
import { DENIZ, PRIYA_EXPLORING_ALL } from "./personas.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * Steps are what the reader can do (#175; rulings 7, 8, 14, 16, 17 on #55).
 *
 * A transfer and a hosting agreement are arranged answers: someone else
 * decides them, so they are never a step, never "Nearest:", never in a
 * tally, and what they would open is one line apart from the steps. An
 * explorer with no offer reads, per country, what a job offer would have
 * checked — never that it would be met. The not-yet fold points up only at
 * something that stands above it.
 */

/** The hostile walk's offer-holder in Spain with no qualification: nothing
 * open, and nothing but a hosting agreement would open anything. */
const SPAIN_JOB_OFFER: Profile = {
  destination: "es", citizenship: "TR", situation: "offer", situation_country: "es", qualification: "none",
};

/** The titles the engine gives the rows an arranged answer would open. */
const listArrangedTitles = (answers: Profile): string[] =>
  unlocks(SHIPPED_DATASET, answers).filter((u) => u.option.is_arranged).map((u) => unlockTitleOf(SHIPPED_DATASET, u, answers));

/** What an arranged answer would open in one country, from the engine's rows:
 * each answer by its field and value, and its count of routes there. */
function listArranged(answers: Profile, code: string): { field: string; value: string; routes: number }[] {
  const out = new Map<string, { field: string; value: string; routes: number }>();
  for (const unlock of unlocks(SHIPPED_DATASET, answers).filter((x) => x.option.is_arranged)) {
    const routesHere = unlock.routes.filter((r) => r.country === code).length;
    const counted = out.get(unlock.option.value) ?? { field: unlock.field, value: unlock.option.value, routes: 0 };
    if (routesHere) out.set(unlock.option.value, { ...counted, routes: counted.routes + routesHere });
  }
  return [...out.values()];
}

/** The job offer, as the line names it. */
const JOB_OFFER = sayAnswerWords(SITUATION_FIELD, "offer");

/** A job offer line's words, from the layout's data: the dataset's phrases. */
const sayJobOfferWords = (line: JobOfferLine) => ({
  jobOffer: JOB_OFFER, country: phraseOf(line.country), routes: line.routes, fields: line.fields.map((f) => subjectOf(SHIPPED_DATASET, f)),
});

/** An arranged line's words, from the layout's data: the dataset's phrases. */
const sayArrangedWords = (line: ArrangedLine) => ({
  country: phraseOf(line.country), answers: line.answers.map((a) => ({ answer: sayAnswerWords(a.field, a.value), routes: a.routes })),
});

const findGroup = <K extends VerdictGroup["kind"]>(groups: VerdictGroup[], kind: K) =>
  groups.find((g): g is Extract<VerdictGroup, { kind: K }> => g.kind === kind);

const listSections = (verdict: Verdict): CountrySection[] =>
  verdict.layout.kind === "countries" ? verdict.layout.sections : [];

/** The step the masthead names, where it names one: the title in "Nearest: …". */
const findNearest = (verdict: Verdict, titles: string[]): string | undefined =>
  titles.find((t) => verdict.action.masthead.subline.includes(sayNearestLine(t)));

describe("#175 — an arranged answer is never a step", () => {
  it("the explorer's steps, Nearest and tallies leave a transfer and a hosting agreement out", () => {
    const verdict = composeVerdictFor(PRIYA_EXPLORING_ALL);
    const arranged = listArrangedTitles(PRIYA_EXPLORING_ALL);
    expect(arranged.length, "the explorer no longer has an arranged answer that opens a route").toBeGreaterThan(0);
    const steps = listSteps(verdict).map((s) => s.title);
    for (const title of arranged) expect(steps).not.toContain(title);
    expect(findNearest(verdict, arranged)).toBeUndefined();
    for (const section of listSections(verdict)) {
      const block = findGroup(section.groups, "steps");
      expect(section.tally.steps, section.country).toBe(block?.steps.length ?? 0);
    }
  });

  it("the arranged line stands in each country it opens a route in, naming only that country's routes", () => {
    const verdict = composeVerdictFor(PRIYA_EXPLORING_ALL);
    const sections = listSections(verdict);
    expect(sections.length).toBeGreaterThan(1);
    let drawn = 0;
    for (const section of sections) {
      const expected = listArranged(PRIYA_EXPLORING_ALL, section.country);
      const line = findGroup(section.groups, "arranged");
      if (!expected.length) { expect(line, section.country).toBeUndefined(); continue; }
      drawn++;
      expect(line?.answers, section.country).toEqual(expected);
      expect(line?.country).toBe(section.country);
      expect(drawVerdict(verdict)).toContain(escapeHtml(sayArrangedLine(sayArrangedWords(line!))));
      // Nothing is open anywhere, and here a different situation would open a
      // route: the section opens on it, as it did on the steps (critique #4).
      expect(section.isOpen, section.country).toBe(true);
    }
    expect(drawn, "no section drew an arranged line").toBeGreaterThan(0);
  });
});

describe("#175 — an arranged answer is never a step", () => {
  it("an offer-holder's steps hold none, and the line after them says what one would open", () => {
    const verdict = composeVerdictFor(DENIZ);
    if (verdict.layout.kind !== "one-country") throw new Error("Deniz's verdict is not one country flat");
    const { groups } = verdict.layout;
    const steps = listSteps(verdict).map((s) => s.title);
    expect(steps.length).toBeGreaterThan(0);
    for (const title of listArrangedTitles(DENIZ)) expect(steps).not.toContain(title);
    const kinds = groups.map((g) => g.kind);
    expect(kinds.indexOf("arranged")).toBe(kinds.indexOf("steps") + 1);
    const line = findGroup(groups, "arranged");
    expect(line?.answers).toEqual(listArranged(DENIZ, "DE"));
    expect(drawVerdict(verdict)).toContain(escapeHtml(sayArrangedLine(sayArrangedWords(line!))));
  });
});

describe("#175 — where only an arranged answer would open something", () => {
  it("the headline is the nothing-open one with its explore sentence, and the arranged line stands alone", () => {
    expect(listArranged(SPAIN_JOB_OFFER, "ES").length, "a hosting agreement no longer opens a Spanish route").toBeGreaterThan(0);
    expect(unlocks(SHIPPED_DATASET, SPAIN_JOB_OFFER).every((u) => u.option.is_arranged)).toBe(true);
    const verdict = composeVerdictFor(SPAIN_JOB_OFFER);
    const { headline, subline } = verdict.action.masthead;
    expect(headline).toBe(escapeHtml(NOTHING_OPEN_HEADLINE));
    expect(subline).toContain(EXPLORE_ONE_COUNTRY);
    expect(findNearest(verdict, listArrangedTitles(SPAIN_JOB_OFFER))).toBeUndefined();
    const groups = listGroups(verdict);
    expect(findGroup(groups, "steps")).toBeUndefined();
    const line = findGroup(groups, "arranged");
    expect(line?.answers).toEqual(listArranged(SPAIN_JOB_OFFER, "ES"));
    const html = drawVerdict(verdict);
    expect(html).toContain(escapeHtml(sayArrangedLine(sayArrangedWords(line!))));
    expect(html).not.toContain(escapeHtml(STEPS_HEADING));
  });
});

describe("#175 — the job offer line", () => {
  it("opens the explorer's steps block in each country an offer frees routes in", () => {
    const freed = routesAJobOfferFrees(SHIPPED_DATASET, PRIYA_EXPLORING_ALL);
    expect(freed.length, "an offer frees nothing for the explorer").toBeGreaterThan(0);
    const verdict = composeVerdictFor(PRIYA_EXPLORING_ALL);
    const html = drawVerdict(verdict);
    for (const section of listSections(verdict)) {
      const here = freed.find((f) => f.country === section.country);
      const block = findGroup(section.groups, "steps");
      if (!here) { expect(block?.jobOfferLine ?? null, section.country).toBeNull(); continue; }
      expect(block?.jobOfferLine, section.country).toEqual({
        country: here.country, routes: here.routes.length, fields: here.fieldsLeftOpen,
      });
      // The line is drawn in the dataset's words — the job offer's phrase, the
      // country's, each open field by its subject — and before any step card of its block.
      const line = escapeHtml(sayJobOfferLine({
        jobOffer: JOB_OFFER, country: phraseOf(here.country), routes: here.routes.length,
        fields: here.fieldsLeftOpen.map((f) => subjectOf(SHIPPED_DATASET, f)),
      }));
      expect(html, section.country).toContain(line);
      for (const step of block!.steps) expect(html.indexOf(line)).toBeLessThan(html.indexOf(verdict.cards.steps[step.id]!.html));
    }
  });
});

describe("#175 — the job offer line", () => {
  // A job offer line promises a check, never a verdict: no group's words (ruling 9 on #187).
  it("never says met or short on a figure, and is in neither the headline's count nor Nearest", () => {
    const verdict = composeVerdictFor(PRIYA_EXPLORING_ALL);
    const lines = listSections(verdict).flatMap((s) => {
      const block = findGroup(s.groups, "steps");
      return block?.jobOfferLine ? [sayJobOfferLine(sayJobOfferWords(block.jobOfferLine))] : [];
    });
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line).not.toContain(WOULD_BE_MET);
      expect(line.toLowerCase()).not.toContain(SHORT_ON_A_FIGURE_HEADING.toLowerCase());
      expect(line.toLowerCase()).not.toContain(STATUS_LABEL.met.toLowerCase());
      expect(verdict.action.masthead.subline).not.toContain(line);
    }
    const titles = [...new Set(listSteps(verdict).map((s) => s.title))];
    expect(verdict.action.masthead.headline).toBe(escapeHtml(sayStepsWouldChangeHeadline(titles.length)));
    expect(findNearest(verdict, titles)).toBe(titles[0]);
  });

  it("with no step to take, the steps heading stands over the job offer line", () => {
    const explorer: Profile = { destination: "fr", citizenship: "TR", situation: "none", qualification: "none" };
    expect(unlocks(SHIPPED_DATASET, explorer).filter((u) => !u.option.is_arranged)).toEqual([]);
    const verdict = composeVerdictFor(explorer);
    const block = findGroup(listGroups(verdict), "steps");
    expect(block?.steps).toEqual([]);
    const html = drawVerdict(verdict);
    expect(html.indexOf(escapeHtml(STEPS_HEADING))).toBeGreaterThan(-1);
    expect(html.indexOf(escapeHtml(STEPS_HEADING))).toBeLessThan(html.indexOf(escapeHtml(sayJobOfferLine(sayJobOfferWords(block!.jobOfferLine!)))));
  });
});

describe("#175 — the job offer line", () => {
  it("a freed route's open field with no subject is refused, not named by its id", () => {
    const [first] = routesAJobOfferFrees(SHIPPED_DATASET, PRIYA_EXPLORING_ALL);
    const field = first!.fieldsLeftOpen[0]!;
    // A dataset that breaks the contract: the field written without its subject.
    const dropSubject = (entry: Dataset["fields"][number]) =>
      entry.id === field ? Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "subject")) : entry;
    const unnamed = { ...SHIPPED_DATASET, fields: SHIPPED_DATASET.fields.map(dropSubject) } as unknown as Dataset;
    expect(() => composeVerdictOn(unnamed, PRIYA_EXPLORING_ALL)).toThrow(field);
  });

  it("an offer-holder never gets it", () => {
    for (const answers of [DENIZ, SPAIN_JOB_OFFER])
      for (const group of listGroups(composeVerdictFor(answers)))
        if (group.kind === "steps") expect(group.jobOfferLine ?? null).toBeNull();
  });
});

describe("#175 — the not-yet fold points up only at something above it", () => {
  /** Profiles drawing a fold of rows gated on a path answer, some with the
   * steps block, the job offer line or the arranged line above it, some with none. */
  const PROFILES: Profile[] = [
    PRIYA_EXPLORING_ALL, DENIZ, SPAIN_JOB_OFFER,
    { destination: "fr", citizenship: "TR", situation: "none", qualification: "none" },
    { destination: "fr", citizenship: "TR", situation: "research", situation_country: "fr", qualification: "none" },
    { destination: "de", citizenship: "TR", situation: "ict", situation_country: "de", qualification: "none" },
    { destination: "es", citizenship: "TR", situation: "research", situation_country: "es", qualification: "none" },
  ];

  /** Each section's country code and groups: the flat layout's, or every country's. */
  const listSectionGroups = (verdict: Verdict, answers: Profile): [string, VerdictGroup[]][] =>
    verdict.layout.kind === "one-country"
      ? [[String(answers.destination).toUpperCase(), verdict.layout.groups]]
      : listSections(verdict).map((s) => [s.country, s.groups]);

  /** Whether the engine has something to stand above a country's not-yet
   * group: a step, what an offer frees, or what an arranged answer opens. */
  function standsAbove(answers: Profile, code: string): boolean {
    const opensHere = unlocks(SHIPPED_DATASET, answers).some((u) => u.routes.some((r) => r.country === code));
    return opensHere || routesAJobOfferFrees(SHIPPED_DATASET, answers).some((f) => f.country === code);
  }

  it("'see the steps above' appears exactly when the steps, the job offer line or the arranged line stands above", () => {
    const seen = new Set<boolean>();
    for (const answers of PROFILES)
      for (const [code, groups] of listSectionGroups(composeVerdictFor(answers), answers)) {
        const notYet = findGroup(groups, "not-yet");
        const fold = notYet?.items.find((i) => typeof i !== "string" && i.kind === "needs-path-answers");
        const isPathAnswersFold = fold !== undefined && typeof fold !== "string" && fold.kind === "needs-path-answers";
        if (!isPathAnswersFold) continue;
        const above = standsAbove(answers, code);
        expect(fold.pointsAtStepsAbove, `${code} ${JSON.stringify(answers)}`).toBe(above);
        seen.add(above);
      }
    expect([...seen].sort(), "the profiles no longer draw a fold both with and without something above").toEqual([false, true]);
  });
});

describe("Nearest names a step as its card titles it", () => {
  it("a folded ladder, by its lowest rung, '… or above'", () => {
    // Priya with no English: nothing is open, and the nearest step is German's ladder.
    const answers: Profile = { ...PRIYA_EXPLORING_ALL, english: "none" };
    const lowest = unlocks(SHIPPED_DATASET, answers).find((u) => u.field === "german")!;
    const verdict = composeVerdictFor(answers);
    const nearest = findNearest(verdict, listSteps(verdict).map((s) => s.title));
    expect(nearest).toBe(sayOrAbove(unlockTitleOf(SHIPPED_DATASET, lowest, answers)));
  });
});
