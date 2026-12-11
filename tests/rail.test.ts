import { describe, expect, it } from "vitest";
import { deriveBands, evaluate, forEachCriterion, formatEURPer, type Profile } from "permit-rulebook-data";
import { ABOVE_THE_AMOUNT, WHAT_THIS_ROUTE_ASKS, YOUR_ANSWER, sayUpToShort } from "../src/lib/copy/verdict.js";
import { readCardBlocks, listEveryDrawnRoute, findPlaced, composeVerdictFor } from "./verdict-cards.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The results card's salary rail names every mark it draws: each tick is an
 * amount this route asks, named in a row under the bar beside its swatch, never
 * only in a hover `title`, which is nothing on a phone or to a reader who does
 * not hover. The band and the ticks share one scale and one rounding, so a band
 * starting on an amount meets its tick.
 */

// An NL ICT reader whose band starts on the route's one amount (€5,942): one tick, the band on it.
const WALK: Profile = {
  destination: "nl", citizenship: "TR", situation: "ict", salary_eur_month: "band_6",
  nl_recent_grad: "no", top200_grad: "no", age_band: "a30to35",
};

/** The rail a route's card draws on the verdict these answers read, or "" where
 * the card draws none. */
const readRail = (profile: Profile, id: string): string => {
  const drawnRoute = findPlaced(composeVerdictFor(profile), id);
  if (!drawnRoute) throw new Error(`${id} is not on this verdict`);
  return readCardBlocks(drawnRoute.html, "rail");
};

const listTicks = (html: string) => [...html.matchAll(/class="rail-tick" style="left:([^"]+)"/g)].map((m) => m[1]);
const listRows = (html: string) => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)]
  .map((m) => m[1].replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).join(" "));
const listAsksRows = (html: string) => listRows(html).filter((row) => row.includes(WHAT_THIS_ROUTE_ASKS));
const readBandLeft = (html: string) => /class="you" style="left:([^;]+);width:([^"]+)"/.exec(html);

function expectBandStartsOnItsTick() {
  // A band with two edges is drawn as a bar; this one starts on the one
  // amount the German experienced worker's route asks of this reader.
  const answers: Profile = {
    destination: "de", citizenship: "NG", situation: "offer", situation_country: "de", qualification: "none",
    occupation_it: "yes", experience_5y: "2plus", salary_eur_year: "band_4",
  };
  const band = deriveBands(SHIPPED_DATASET, "salary_eur_year").find((b) => b.id === answers.salary_eur_year)!;
  expect(band.max, "precondition: a band with two edges").toBeDefined();
  const rail = readRail(answers, "de-experienced-worker");
  const drawn = readBandLeft(rail);
  expect(drawn, "the band is not drawn").not.toBeNull();
  expect(listTicks(rail).length, "precondition: the route asks one amount").toBe(1);
  expect(rail).toContain(`€${band.min!.toLocaleString("en-US")}/year`);
  // The band's left edge and the tick are the same string, not two roundings
  // of one number.
  expect(drawn![1]).toBe(listTicks(rail)[0]);
  expect(drawn![1]).toMatch(/^\d+\.\d{2}%$/);
}

function expectEveryDecidingAmountLabelled() {
  // The Dutch Blue Card states two salaries — the standard one and the
  // reduced one for a recent graduate — as a choice of paths.
  const profile: Profile = {
    destination: "nl", citizenship: "TR", situation: "offer", salary_eur_month: "band_3",
    qualification: "degree", experience_5y: "2plus", experience_7y: "3to5", nl_recent_grad: "yes", top200_grad: "no",
    age_band: "a30to35",
  };
  const blueCardResult = evaluate(SHIPPED_DATASET, profile).find((x) => x.route.id === "nl-blue-card")!;
  expect(blueCardResult.status, "a not-yet row draws no rail").not.toBe("hold");
  // The amounts the route states on the salary it is measured on, from the dataset.
  const amounts = new Set<number>();
  forEachCriterion(blueCardResult.route.criteria, (c) => {
    if (c.op === "gte" && c.field === "salary_eur_month") amounts.add(c.threshold.amount);
  });
  expect(amounts.size).toBeGreaterThan(1);
  const html = readRail(profile, "nl-blue-card");
  // However many amounts decide it, that many ticks and that many named rows,
  // each naming one of the route's own amounts.
  const asks = listAsksRows(html);
  expect(asks.length).toBeGreaterThan(0);
  expect(listTicks(html).length).toBe(asks.length);
  expect(listRows(html).length).toBe(asks.length + 1);
  const sayAmount = (amount: number) => `€${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/month`;
  for (const row of asks)
    expect([...amounts].some((amount) => row.includes(sayAmount(amount))), `${row} names no amount the route asks`).toBe(true);
}

function expectEveryDrawnRailNamesItsTicks() {
  // Every route, every band: as many ticks as named amounts, always.
  let drawn = 0;
  for (const country of SHIPPED_DATASET.countries)
    for (const drawnRoute of listEveryDrawnRoute(composeVerdictFor({ ...WALK, destination: country.code.toLowerCase() }))) {
      const html = readCardBlocks(drawnRoute.html, "rail");
      if (!html) continue;
      drawn++;
      const ticks = listTicks(html).length;
      expect(listRows(html).length, `${drawnRoute.route}: ${ticks} ticks, ${listRows(html).length} rows`)
        .toBe(ticks + 1);
      expect(html, `${drawnRoute.route} hides a mark in a title`).not.toContain("title=");
    }
  expect(drawn, "no card on these verdicts draws a rail").toBeGreaterThan(0);
}

describe("the rail draws only what it names", () => {
  const html = readRail(WALK, "nl-ict");

  it("one tick per amount this route asks — no neighbours, no hover titles", () => {
    expect(listTicks(html).length).toBe(1);
    expect(html).not.toContain("title=");
    expect(html).not.toContain("a threshold on another route");
    // The route asks one amount here, and the rail draws one.
    expect(listAsksRows(html).length).toBe(1);
  });

  it("one line per drawn mark, in reading order, each with its swatch", () => {
    const rows = listRows(html);
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain("€5,942/month");
    expect(rows[0]).toContain(WHAT_THIS_ROUTE_ASKS);
    expect(rows[0]).toContain("30 or older, 2026");
    expect(rows[1]).toContain(YOUR_ANSWER);
    expect(rows[1]).toContain("€5,942 or more");
    // A swatch per row, matching the bar's own colours.
    expect((html.match(/class="swatch swatch-asks"/g) ?? []).length).toBe(listTicks(html).length);
    expect((html.match(/class="swatch swatch-you"/g) ?? []).length).toBe(1);
    // Nothing is positioned over the bar: each mark is named in its row.
    expect(html).not.toContain('class="lbl');
    expect(html).not.toContain("translateX(-50%)");
  });

  it("one scale and one rounding: a band starting on an amount starts on its tick", expectBandStartsOnItsTick);
});

describe("the rail says where the reader stands", () => {
  it("labels every amount on the deciding path, not just one", expectEveryDecidingAmountLabelled);

  it("says how the band stands against each amount, in the card's own words", () => {
    // The reader who answered the band that starts on the route's amount.
    expect(deriveBands(SHIPPED_DATASET, "salary_eur_month").find((b) => b.id === WALK.salary_eur_month)!.min).toBe(5942);
    expect(listAsksRows(readRail(WALK, "nl-ict"))[0]).toContain(ABOVE_THE_AMOUNT);
    // A band wholly below says how far short, the way the gap note does.
    const below: Profile = { ...WALK, salary_eur_month: "band_5" };
    const band = deriveBands(SHIPPED_DATASET, "salary_eur_month").find((b) => b.id === below.salary_eur_month)!;
    expect(band.max).toBeLessThanOrEqual(5942);
    expect(listAsksRows(readRail(below, "nl-ict"))[0]).toContain(` · ${sayUpToShort(formatEURPer(5942 - band.min!, "month"))}`);
  });

  it("a band that crosses an amount is drawn crossing it", () => {
    const profile: Profile = { ...WALK, salary_eur_month: "band_5" };
    const declared = deriveBands(SHIPPED_DATASET, "salary_eur_month").find((b) => b.id === profile.salary_eur_month)!;
    const html = readRail(profile, "nl-ict");
    const band = readBandLeft(html)!;
    const left = Number.parseFloat(band[1]);
    const right = left + Number.parseFloat(band[2]);
    const tick = Number.parseFloat(listTicks(html)[0]);
    // The reader's band ends where the amount begins: the picture and the
    // words agree, and the words come from the same helper.
    expect(right).toBeLessThanOrEqual(tick + 0.01);
    expect(listRows(html)[0]).toContain(sayUpToShort(formatEURPer(5942 - declared.min!, "month")));
  });

  it("never draws a rail it cannot name", expectEveryDrawnRailNamesItsTicks);
});

/**
 * `.tick` is the chosen-answer checkmark on the results screen, and its
 * `margin-left:.35rem` would move a rail line sharing the class six pixels off
 * the amount it marks. That the drawn tick carries no margin and sits on its
 * amount is measured in Chrome (verdict-look.test.ts).
 */
describe("the rail's marks do not share a class with anything else", () => {
  it("draws rail-tick, never the checkmark's class", () => {
    const html = readRail(WALK, "nl-ict");
    expect(html).toContain('class="rail-tick"');
    expect(html).not.toMatch(/class="tick"/);
  });
});
