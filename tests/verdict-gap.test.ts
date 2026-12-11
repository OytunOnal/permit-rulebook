import { describe, expect, it } from "vitest";
import {
  deriveBands, evaluate, formatEURPer, gapCriterionOf, periodOf, shortLabelOf, unlockProfile, unlocks, type Profile, type RouteResult,
} from "permit-rulebook-data";
import {
  ABOVE_THE_AMOUNT, BELOW_THE_AMOUNT, WOULD_THEN_BE_SHORT_ONLY, sayAsksOrMore, sayNeedsOrMoreLine,
  sayPointsAwayLine, sayShortByUpTo, sayShortByUpToLine, sayShortfallNote, sayUpToShort,
} from "../src/lib/copy/verdict.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import type { RouteStanding } from "../src/lib/verdict/verdict.js";
import { HOSTILE } from "./personas.js";
import { readCardBlocks, readDrawnRoute, listEveryDrawnRoute, findStanding, listSteps, composeVerdictFor } from "./verdict-cards.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A gap is said one way and drawn on every rail (#174; rulings 2, 3 and 11 on
 * #55, adjustment 1 of the v1.2.1 gate).
 *
 * The headline, the card's note and the rail's row print one gap in one form:
 * the exact amount with its period, "up to" on a bounded band. A band open at
 * the bottom has no lower edge to measure a gap from, so all three name the
 * line instead. And every rail draws the reader's band: a bar where it has
 * two edges, a point at the rail's edge where it is open at one end.
 */

/** A reader every German salary route can be measured against. */
const QUALIFIED: Profile = {
  destination: "de", citizenship: "NG", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "recognized", occupation_shortage: "yes", occupation_it: "no", experience_5y: "2plus",
  experience_7y: "3to5", german: "b1", english: "none", funds_eur_month: "band_1",
};

/** A vocational qualification in Germany with an offer and a partner: one
 * route open, and one within reach on its points alone. */
const POINTS_SHORT: Profile = {
  destination: "de", citizenship: "IN", situation: "offer", qualification: "vocational", occupation_it: "yes",
  recognition_de: "not_recognised", experience_5y: "lt2", experience_7y: "3to5", occupation_shortage: "no",
  salary_eur_year: "band_6", german: "b1", english: "none", age_band: "a35to40", de_stay6m: "no", partner_ck: "yes",
  funds_eur_month: "band_1",
};

/** The money field every gap here is measured on: the yearly salary, the German routes' threshold. */
const SALARY = "salary_eur_year";
const bands = deriveBands(SHIPPED_DATASET, SALARY);
const lowest = bands.find((b) => b.min === undefined)!;
const highest = bands.find((b) => b.max === undefined)!;
const period = SHIPPED_DATASET.fields.find((f) => f.id === SALARY)!.period;

/** The route within reach on a reader's answers, and the threshold it was measured against. */
function findNear(answers: Profile) {
  const near = evaluate(SHIPPED_DATASET, answers).filter((r) => r.status === "near" && r.gap_max !== undefined);
  expect(near.length, "precondition: one route within reach on a money gap").toBe(1);
  const nearest = near[0]!;
  return { route: nearest.route.id, threshold: gapCriterionOf(SHIPPED_DATASET, nearest, answers)!.threshold.amount };
}

/** The line the hostile walk's one route within reach asks. */
const readAskedLine = (): number => findNear({ ...HOSTILE, [SALARY]: lowest.id }).threshold;

/** The headline's emphasis, as the page draws it. */
const readEmphasis = (answers: Profile): string => {
  const emphasis = /<b>([\s\S]*)<\/b>/.exec(composeVerdictFor(answers).action.masthead.headline);
  expect(emphasis, "the headline carries no emphasis").not.toBeNull();
  return emphasis![1]!;
};

/** The words a copy template puts round its one argument, read out of `text`;
 * undefined where `text` is not that template's sentence. */
function readFilledIn(template: (amount: string) => string, text: string): string | undefined {
  const [before, after] = template("\u0000").split("\u0000") as [string, string];
  const start = text.indexOf(before);
  if (start < 0) return undefined;
  // The last match of what follows: an amount carries a full stop of its own.
  const end = after ? text.lastIndexOf(after) : text.length;
  return end < start + before.length ? undefined : text.slice(start + before.length, end);
}

/** The words a card's note stresses. */
const readStressed = (note: string): string => /<b>([\s\S]*?)<\/b>/.exec(note)?.[1] ?? "";

/** The rows of a rail, as text. */
const listRows = (rail: string): string[] =>
  [...rail.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]!.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).join(" "));

/** The mark a rail draws for the reader's answer: a bar with its left edge and
 * width, or a point at one edge of the rail. */
function readAnswerMark(rail: string): { bar?: { left: number; width: number }; point?: string } {
  const bar = /class="you" style="left:([-\d.]+)%;width:([-\d.]+)%"/.exec(rail);
  const point = /class="you-point at-(left|right)"/.exec(rail);
  return {
    ...(bar ? { bar: { left: Number.parseFloat(bar[1]!), width: Number.parseFloat(bar[2]!) } } : {}),
    ...(point ? { point: point[1] } : {}),
  };
}

/** Every rail the verdict on these answers draws, by route. */
const listRails = (answers: Profile): [string, string][] =>
  listEveryDrawnRoute(composeVerdictFor(answers)).map((c) => [c.route, readCardBlocks(c.html, "rail")] as [string, string])
    .filter(([, rail]) => rail !== "");

describe("a band open at the bottom names the line", () => {
  const answers: Profile = { ...HOSTILE, [SALARY]: lowest.id };
  const { route, threshold } = findNear(answers);
  const line = formatEURPer(threshold, period);

  it("the headline names the line the route asks, never an amount short", () => {
    expect(readEmphasis(answers)).toBe(escapeHtml(sayNeedsOrMoreLine(line)));
    expect(readFilledIn(sayShortByUpToLine, readEmphasis(answers))).toBeUndefined();
  });

  it("the card names the line and the reader's band", () => {
    const verdict = composeVerdictFor(answers);
    // The reckoning: the route is short of the line, with the reader's band,
    // never of a bounded gap (ruling 7 on #322).
    expect(findStanding(verdict, route).shortfall).toEqual({ kind: "open-below", field: SALARY, line: threshold, band: lowest });
    // The words: the card's note says it in the copy's.
    const note = readCardBlocks(readDrawnRoute(verdict, route), "gap-note");
    const field = shortLabelOf(SHIPPED_DATASET, SALARY).toLowerCase();
    const { lead, rest } = sayShortfallNote({ kind: "open-below", line, band: lowest.label }, field);
    expect(note).toContain(`<b>${escapeHtml(lead)}</b> ${escapeHtml(rest)}`);
  });

  it("every rail says below the amount and draws a point at its left edge", () => {
    const rails = listRails(answers);
    expect(rails.length, "precondition: a rail is drawn").toBeGreaterThan(0);
    for (const [id, rail] of rails) {
      const amounts = listRows(rail).slice(0, -1);
      expect(amounts.length, id).toBeGreaterThan(0);
      for (const row of amounts) expect(row.endsWith(BELOW_THE_AMOUNT), `${id}: ${row}`).toBe(true);
      expect(readAnswerMark(rail), id).toEqual({ point: "left" });
    }
  });
});

/** The gap as the headline, the card's note and the rail's row print it. */
function readPrintedGaps(answers: Profile) {
  const { route } = findNear(answers);
  const card = readDrawnRoute(composeVerdictFor(answers), route);
  const rows = listRows(readCardBlocks(card, "rail"));
  return {
    headline: readFilledIn(sayShortByUpToLine, readEmphasis(answers)),
    card: readFilledIn(sayShortByUpTo, readStressed(readCardBlocks(card, "gap-note"))),
    rail: rows.map((row) => readFilledIn(sayUpToShort, row)).find((g) => g !== undefined),
  };
}

describe("a bounded band is short by up to one gap, printed one way", () => {
  it("the headline says up to, and the headline, the card and the rail print the same gap", () => {
    const band = bands.find((b) => b.min !== undefined && b.max !== undefined && b.max <= readAskedLine())!;
    const answers: Profile = { ...HOSTILE, [SALARY]: band.id };
    const gaps = readPrintedGaps(answers);
    expect(gaps.headline, "the headline does not say up to").toBeDefined();
    expect(gaps.card).toBe(gaps.headline);
    expect(gaps.rail).toBe(gaps.headline);
  });

  it("a gap with cents is printed with its cents everywhere", () => {
    // The band whose distance to the line it sits under is not whole euros.
    const threshold = readAskedLine();
    const band = bands.find((b) => b.min !== undefined && b.max === threshold)!;
    expect(Math.round((threshold - band.min!) * 100) % 100, "precondition: a gap with cents").not.toBe(0);
    const answers: Profile = { ...HOSTILE, [SALARY]: band.id };
    const exact = escapeHtml(formatEURPer(threshold - band.min!, period));
    expect(readPrintedGaps(answers)).toEqual({ headline: exact, card: exact, rail: exact });
  });

  it("every rail draws a bounded band as a bar of positive width", () => {
    const bounded = bands.filter((b) => b.min !== undefined && b.max !== undefined);
    expect(bounded.length, "precondition: bounded bands").toBeGreaterThan(0);
    for (const band of bounded) {
      const rails = listRails({ ...HOSTILE, [SALARY]: band.id });
      expect(rails.length, `precondition: a rail is drawn on ${band.id}`).toBeGreaterThan(0);
      for (const [id, rail] of rails) {
        const mark = readAnswerMark(rail);
        expect(mark.point, `${band.id} ${id}`).toBeUndefined();
        expect(mark.bar?.width ?? 0, `${band.id} ${id}`).toBeGreaterThan(0);
      }
    }
  });
});

/** A graduate whose degree is not yet assessed, with under two years'
 * experience: recognition and experience are steps that bring German routes
 * within reach on salary. */
const STEPPER: Profile = {
  ...QUALIFIED, recognition_de: "not_assessed", experience_5y: "lt2", experience_7y: "lt3", german: "none",
  funds_eur_month: "band_0",
};

/** What the verdict's steps print after "would then be short only" (ruling
 * 9 on #187). */
const listLeftShortLines = (answers: Profile): string[] =>
  listSteps(composeVerdictFor(answers)).flatMap((step) =>
    [...step.html.matchAll(new RegExp(`${WOULD_THEN_BE_SHORT_ONLY} ([^<]*)`, "g"))].map((m) => m[1]!));
/** Whether one of the steps' printed gaps carries these words. */
const printsAmong = (printed: string[], words: string): boolean => printed.some((p) => p.includes(words));

/** The routes the engine's steps bring within reach on a money gap, with the
 * answers as they would stand with each step taken. */
const listMoneyReached = (answers: Profile) =>
  unlocks(SHIPPED_DATASET, answers).flatMap((unlock) => unlock.routes
    .filter((r) => r.status === "near" && r.gap_max)
    .map((result) => ({ result, taken: unlockProfile(unlock, answers) })));

describe("a step prints the gap it leaves the same way", () => {
  it("a bounded band's gap, exact, with its cents and its period", () => {
    const band = bands.find((b) => b.min !== undefined && b.max !== undefined && b.max === readAskedLine())!;
    const answers: Profile = { ...STEPPER, [SALARY]: band.id };
    const reached = listMoneyReached(answers);
    expect(reached.length, "precondition: a step brings a route within reach on money").toBeGreaterThan(0);
    const printed = listLeftShortLines(answers);
    for (const { result, taken } of reached) {
      const measured = gapCriterionOf(SHIPPED_DATASET, result, taken)!;
      const exact = formatEURPer(measured.threshold.amount - band.min!, period);
      expect(printsAmong(printed, escapeHtml(exact)), result.route.id).toBe(true);
    }
    expect(printed.some((p) => /\.\d\d\//.test(p)), "precondition: a gap with cents").toBe(true);
  });

  it("a band open at the bottom: the line it asks, never an amount short", () => {
    const answers: Profile = { ...STEPPER, [SALARY]: lowest.id };
    const reached = listMoneyReached(answers);
    expect(reached.length, "precondition: a step brings a route within reach on money").toBeGreaterThan(0);
    const printed = listLeftShortLines(answers);
    for (const { result, taken } of reached) {
      const line = formatEURPer(gapCriterionOf(SHIPPED_DATASET, result, taken)!.threshold.amount, period);
      expect(printsAmong(printed, escapeHtml(sayAsksOrMore(line))), result.route.id).toBe(true);
    }
  });
});

describe("a route within reach on points is said in points (#174)", () => {
  it("the headline says how many points away the route within reach is", () => {
    const results = evaluate(SHIPPED_DATASET, POINTS_SHORT);
    const near = results.filter((r) => r.status === "near");
    expect(results.some((r) => r.status === "met"), "precondition: a route is open").toBe(true);
    expect(near.length, "precondition: one route within reach").toBe(1);
    expect(near[0]!.gap_max, "precondition: no money gap").toBeUndefined();
    expect(near[0]!.gap_points, "precondition: a points gap").toBeGreaterThan(0);
    expect(readEmphasis(POINTS_SHORT)).toBe(escapeHtml(sayPointsAwayLine(near[0]!.gap_points!)));
  });
});

describe("a band open at the top is a point at the right edge", () => {
  it("every rail draws a point at its right edge and says above the amount", () => {
    const answers: Profile = { ...QUALIFIED, [SALARY]: highest.id };
    const rails = listRails(answers);
    expect(rails.length, "precondition: several rails are drawn").toBeGreaterThan(1);
    for (const [id, rail] of rails) {
      // Every row but the last, which is the reader's own answer.
      const amounts = listRows(rail).slice(0, -1);
      expect(amounts.length, id).toBeGreaterThan(0);
      for (const row of amounts) expect(row.endsWith(ABOVE_THE_AMOUNT), `${id}: ${row}`).toBe(true);
      expect(readAnswerMark(rail), id).toEqual({ point: "right" });
    }
  });
});

/** A bounded band under the line the hostile walk's route within reach asks. */
const findBoundedBelowTheLine = () => bands.find((b) => b.min !== undefined && b.max !== undefined && b.max <= readAskedLine())!;

/** Readers whose screens hold routes open, within reach on money, within
 * reach on points alone, not yet and closed, between them. */
const READERS = (): Profile[] => [
  { ...HOSTILE, [SALARY]: lowest.id }, { ...QUALIFIED, [SALARY]: highest.id }, POINTS_SHORT,
  { ...QUALIFIED, [SALARY]: findBoundedBelowTheLine().id },
];

/** Each route a verdict on these answers draws, with its answers and the
 * engine's result for it. */
function listDrawnResults(answers: Profile): { answers: Profile; result: RouteResult }[] {
  const results = new Map(evaluate(SHIPPED_DATASET, answers).map((r) => [r.route.id, r]));
  return listEveryDrawnRoute(composeVerdictFor(answers)).map(({ route }) => {
    const result = results.get(route);
    if (!result) throw new Error(`the verdict draws ${route}, which the engine did not evaluate`);
    return { answers, result };
  });
}

/** Whether the engine puts a route within reach on a money gap. */
const isShortOnMoney = (r: RouteResult): boolean => r.status === "near" && r.gap_max !== undefined;

/** What a route standing says a route is measured on. */
type MeasuredOn = NonNullable<RouteStanding["measuredOn"]>;

/** A route a verdict draws: what its route standing says it is measured on,
 * what the engine measures it on (its deciding criterion and the reader's band
 * there), and the rail its card draws, empty where none. */
interface MeasuredRoute {
  route: string;
  measuredOn: MeasuredOn | null;
  byTheEngine: Pick<MeasuredOn, "criterion" | "band"> | null;
  rail: string;
}

/** Each route the verdict on these answers draws, as `MeasuredRoute` says. */
function listMeasuredRoutes(answers: Profile): MeasuredRoute[] {
  const verdict = composeVerdictFor(answers);
  return listDrawnResults(answers).map(({ result }) => {
    const criterion = gapCriterionOf(SHIPPED_DATASET, result, answers);
    const band = criterion && deriveBands(SHIPPED_DATASET, criterion.field).find((b) => b.id === answers[criterion.field]);
    return {
      route: result.route.id, measuredOn: findStanding(verdict, result.route.id).measuredOn,
      byTheEngine: criterion ? { criterion, band: band ?? null } : null,
      rail: readCardBlocks(readDrawnRoute(verdict, result.route.id), "rail"),
    };
  });
}

describe("a route standing carries its money shortfall and what it is measured on (#374)", () => {
  it("a route within reach on money from a bounded band carries its bounded gap", () => {
    const band = findBoundedBelowTheLine();
    const answers: Profile = { ...HOSTILE, [SALARY]: band.id };
    const { route, threshold } = findNear(answers);
    expect(findStanding(composeVerdictFor(answers), route).shortfall)
      .toEqual({ kind: "bounded", field: SALARY, gap: expect.closeTo(threshold - band.min!, 2) });
  });

  it("a route not short on money carries no shortfall", () => {
    const notShort = READERS().flatMap(listDrawnResults).filter(({ result }) => !isShortOnMoney(result));
    expect(new Set(notShort.map(({ result }) => result.status)), "precondition: open, within reach on points, not yet")
      .toEqual(new Set(["met", "near", "hold"]));
    for (const { answers, result } of notShort)
      expect(findStanding(composeVerdictFor(answers), result.route.id).shortfall, result.route.id).toBeNull();
  });

  it("each route is measured on the engine's deciding criterion and the reader's band there, which its rail draws", () => {
    const measured = READERS().flatMap(listMeasuredRoutes);
    for (const { route, measuredOn, byTheEngine } of measured)
      expect(measuredOn && { criterion: measuredOn.criterion, band: measuredOn.band }, route).toEqual(byTheEngine);
    const railed = measured.flatMap(({ route, measuredOn, rail }) =>
      (rail && measuredOn?.band ? [{ route, rail, criterion: measuredOn.criterion, band: measuredOn.band }] : []));
    expect(railed.length, "precondition: rails are drawn").toBeGreaterThan(1);
    for (const { route, rail, criterion, band } of railed) {
      expect(rail, route).toContain(`<b>${escapeHtml(formatEURPer(criterion.threshold.amount, periodOf(SHIPPED_DATASET, criterion.field)))}</b>`);
      expect(rail, route).toContain(`<b>${escapeHtml(band.label)}</b>`);
    }
  });
});

describe("a route standing's money gap carries its shortfall decided (#375)", () => {
  it("from a bounded band, its figure gap is the bounded gap", () => {
    const band = findBoundedBelowTheLine();
    const answers: Profile = { ...HOSTILE, [SALARY]: band.id };
    const { route, threshold } = findNear(answers);
    expect(findStanding(composeVerdictFor(answers), route).figureGaps).toEqual([
      { kind: "money", shortfall: { kind: "bounded", field: SALARY, gap: expect.closeTo(threshold - band.min!, 2) } },
    ]);
  });

  it("from a band open at the bottom, its figure gap is the line, with the reader's band", () => {
    const answers: Profile = { ...HOSTILE, [SALARY]: lowest.id };
    const { route, threshold } = findNear(answers);
    expect(findStanding(composeVerdictFor(answers), route).figureGaps).toEqual([
      { kind: "money", shortfall: { kind: "open-below", field: SALARY, line: threshold, band: lowest } },
    ]);
  });
});

describe("a route standing says where the reader's band stands against each threshold its rail draws (ruling 22)", () => {
  /** Every route measured on a band asks a threshold, and the band stands as `stands` against each. */
  function expectEveryBandStands(answers: Profile, stands: MeasuredOn["thresholds"][number]["bandStands"]): void {
    const measured = listMeasuredRoutes(answers).filter(({ measuredOn }) => measuredOn?.band);
    expect(measured.length, "precondition: routes measured on a band").toBeGreaterThan(1);
    for (const { route, measuredOn } of measured) {
      const thresholds = measuredOn?.thresholds ?? [];
      expect(thresholds.length, route).toBeGreaterThan(0);
      for (const { bandStands } of thresholds) expect(bandStands, route).toEqual(stands);
    }
  }

  it("a band open at the bottom stands below every threshold, with no gap to name", () => {
    expectEveryBandStands({ ...HOSTILE, [SALARY]: lowest.id }, { kind: "below" });
  });

  it("a band open at the top stands above every threshold", () => {
    expectEveryBandStands({ ...QUALIFIED, [SALARY]: highest.id }, { kind: "above" });
  });

  it("a bounded band under a threshold is short of it by up to the threshold less the band's floor", () => {
    const band = findBoundedBelowTheLine();
    const answers: Profile = { ...HOSTILE, [SALARY]: band.id };
    const { route, threshold } = findNear(answers);
    expect(findStanding(composeVerdictFor(answers), route).measuredOn?.thresholds).toEqual([{
      criterion: expect.objectContaining({ field: SALARY, threshold: expect.objectContaining({ amount: threshold }) }),
      bandStands: { kind: "short", gap: expect.closeTo(threshold - band.min!, 2) },
    }]);
  });
});
