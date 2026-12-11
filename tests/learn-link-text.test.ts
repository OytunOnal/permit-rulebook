import { describe, expect, it } from "vitest";
import { deriveQuestions, evaluate, type Dataset, type Profile } from "permit-rulebook-data";
import { composePageGlossary } from "../src/lib/gloss.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { escapeHtml, escapeAttribute } from "../src/lib/escape-html.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { FIND_OUT_YOURSELF } from "../src/lib/copy/route-page.js";
import { composeLearnLinkText } from "../src/lib/quote.js";
import { drawVerdict } from "../src/lib/verdict/verdict.js";
import { walkFrom } from "./reader-pages.js";
import { readPlainText } from "./text-of.js";
import { readFieldOnScreen, walkBuiltSite, skipReason } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import {
  PAINTED_AS_COMPOSED, readCardBlocks, readDrawnRoute, listEveryDrawnRoute, composePaintedAsComposedScript, findStanding, composeVerdictFor,
  composeVerdictOn,
} from "./verdict-cards.js";
import { composeWatchState } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A learn link says what the reader does there (v1.2 fix from the
 * human's walk, 2026-09-17).
 *
 * The dataset's `learn` label is the text of a link on three surfaces: under
 * the question, in the result card's box, on the route page. Two of the three
 * glossed it, so the shortage link read "§ 18g AufenthG (§ = section;
 * AufenthG = the Residence Act) lists …" — an explainer inside a link,
 * underlined end to end. (The sign's own words have since gone everywhere,
 * s32 amendment 6.) The labels are the data's, and their own test keeps
 * citations out of them; since #151's ruling 8 the site glosses link text on
 * the screen's memory like the rest of our words, which is why a citation in a
 * label would put its act's explainer inside the link. What the site decides
 * is that and that the three surfaces agree. The link text is the glossed
 * label, followed by the page's kind where the page is a consolidated text
 * (#158).
 */

/** The shortage field: the one door whose label carried the symbol. */
const SHORTAGE = "occupation_shortage";

/** A label carrying a citation, which the contract keeps out of the data. */
const SYMBOL_LABEL = "§ 18g AufenthG lists the shortage groups";
/** What glossing the label adds — the act on first use (the sign's own
 * explainer is gone from every screen since s32's amendment 6). */
const ACT_EXPANSION = composePageGlossary().prose("AufenthG");

/** A label as a screen that has explained nothing prints it. */
const sayFirstUse = (label: string): string => composePageGlossary().prose(label);

/** A door's link text on a screen that has explained nothing: the label's
 * first use, then the page's kind where it is a consolidated text (#158). */
const sayFirstUseLink = (door: { label: string; url: string }): string =>
  composeLearnLinkText({ ...door, label: sayFirstUse(door.label) });

/** The dataset with one door's label swapped: the decision is about the
 * renderer, not about the words the data ships today. */
const swapLabel = (field: string, label: string): Dataset => ({
  ...SHIPPED_DATASET,
  fields: SHIPPED_DATASET.fields.map((f) => (f.id === field && f.learn ? { ...f, learn: { ...f.learn, label } } : f)),
});

/** Deniz with the shortage question answered "I don't know": the box on the
 * shortage Blue Card carries that door and no other. */
const UNSURE: Profile = {
  destination: "de", citizenship: "TR", situation: "offer", situation_country: "de", qualification: "degree",
  recognition_de: "recognized", occupation_shortage: "unknown", experience_5y: "lt2", salary_eur_year: "band_0",
  german: "none", english: "none", funds_eur_month: "band_0",
};

/** A reader with a French offer, not sure the employer counts as innovative:
 * the box on the fr-talent-innovante card carries that door. */
const FRENCH_UNSURE: Profile = {
  destination: "fr", situation: "offer", qualification: "degree", fr_degree: "yes", citizenship: "TR",
  fr_innovative_employer: "unknown", salary_eur_year: "band_0",
};

/** Every link in a piece of markup: where it goes and the text between its tags. */
const listAnchors = (html: string): { href: string; text: string }[] =>
  [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: /href="([^"]*)"/.exec(m[1])?.[1] ?? "", text: m[2],
  }));

/** Checks the card's box explains the act in a label on a screen that has
 * explained nothing, and not on one that has, both screens reached. */
function expectBoxExplainsTheActOnlyOnAFreshScreen(): void {
  // Two screens: the shortage card's, whose own title cites the act first,
  // and a French card's, the same label put on its door, where nothing
  // before the box cites it.
  const branches = new Set<string>();
  for (const [field, route, answers] of [
    [SHORTAGE, "de-blue-card-shortage", UNSURE], ["fr_innovative_employer", "fr-talent-innovante", FRENCH_UNSURE],
  ] as const) {
    const seen = swapLabel(field, SYMBOL_LABEL);
    const door = seen.fields.find((f) => f.id === field)!.learn!;
    const verdict = composeVerdictOn(seen, answers);
    const html = readCardBlocks(readDrawnRoute(verdict, route), "learn");
    const [link, ...rest] = listAnchors(html);
    expect(rest, "the box carries more than the one door").toEqual([]);
    // Whether anything above the box on this screen has already named the act.
    const body = drawVerdict(verdict);
    const spent = body.slice(0, body.indexOf(html)).includes(ACT_EXPANSION.replace("AufenthG ", ""));
    branches.add(spent ? "spent" : "fresh");
    if (spent) {
      // A screen whose citation line already named the act prints the label as written.
      expect(link.text, route).toBe(escapeHtml(composeLearnLinkText(door)));
    } else {
      expect(link.text, route).toBe(escapeHtml(sayFirstUseLink(door)));
      expect(html, route).toContain(ACT_EXPANSION);
    }
  }
  expect(branches.size, `only the ${[...branches].join()} screen was reached`).toBe(2);
}

describe("link text is glossed on the screen's memory (#151, ruling 8)", () => {
  it("the card's box explains the act in a label on a screen that has explained nothing, and not on one that has", () => {
    expectBoxExplainsTheActOnlyOnAFreshScreen();
  });

  it("the question line prints the same label, explained on the card's first use", () => {
    const seen = swapLabel(SHORTAGE, SYMBOL_LABEL);
    const question = deriveQuestions(seen).find((q) => q.field === SHORTAGE)!;
    const html = drawQuestionCard({
      dataset: seen, question, answers: {}, asked: [], editing: null, total: 10,
    });
    const line = /<p class="qlearn">([\s\S]*?)<\/p>/.exec(html);
    expect(line, "no help line under the shortage question").not.toBeNull();
    const [link, ...rest] = listAnchors(line![1]);
    expect(rest).toEqual([]);
    expect(link.text).toBe(escapeHtml(sayFirstUseLink(seen.fields.find((f) => f.id === SHORTAGE)!.learn!)));
  });
});

/** A door as the dataset ships it, with the field it hangs on. */
type FieldDoor = NonNullable<Dataset["fields"][number]["learn"]> & { field: string };

/** Checks the door's question line, and every route page block that asks its
 * question, carry the one label and the one href. */
function expectQuestionLineAndRoutePagesAgreeOn(door: FieldDoor, asks: { path: string; html: string }[]): void {
  const question = deriveQuestions(SHIPPED_DATASET).find((q) => q.field === door.field)!;
  const qhtml = drawQuestionCard({ dataset: SHIPPED_DATASET, question, answers: {}, asked: [], editing: null, total: 10 });
  const qline = /<p class="qlearn">([\s\S]*?)<\/p>/.exec(qhtml)![1];
  // Each surface is a screen of its own, and nothing before the door on
  // any of them uses its shorthand: each prints the label's first use.
  expect(listAnchors(qline)).toEqual([{ href: escapeAttribute(door.url), text: escapeHtml(sayFirstUseLink(door)) }]);

  // A route page draws the block only under a rule with no quote to show,
  // so a door reaches this surface only where its rule is unquoted: the
  // two German doors do, the French and the Dutch do not (corrected
  // 2026-09-17). Where it is drawn, it agrees — label and href both. A
  // block is found by the question it lists, never by the href it is
  // then held to.
  const asked = `<li>${escapeHtml(SHIPPED_DATASET.fields.find((f) => f.id === door.field)!.label)}</li>`;
  for (const b of asks.filter((b) => b.html.includes(asked))) {
    // The route page draws its own external mark after the label.
    const links = listAnchors(b.html).map((a) => ({ href: a.href, text: a.text.replace(/\s*&#8599;$/, "") }));
    expect(links.filter((a) => a.text === escapeHtml(sayFirstUseLink(door)) || a.href === escapeAttribute(door.url)), b.path)
      .toEqual([{ href: escapeAttribute(door.url), text: escapeHtml(sayFirstUseLink(door)) }]);
  }
}

/** Checks the shortage door's href is in the asks block of the shortage Blue Card's page and no other. */
function expectOnlyTheShortageBlueCardPageAsksTheShortageDoor(asks: { path: string; html: string }[]): void {
  const door = SHIPPED_DATASET.fields.find((f) => f.id === SHORTAGE)!.learn!;
  const on = asks.filter((b) => b.html.includes(`href="${escapeAttribute(door.url)}"`)).map((b) => b.path);
  expect(on).toEqual(["/germany/eu-blue-card-shortage-occupation"]);
}

/** Checks the route is on hold for this profile and the box on its card carries the field's door. */
function expectHeldCardBoxCarriesTheDoor(field: string, route: string, profile: Profile): void {
  const result = evaluate(SHIPPED_DATASET, profile).find((r) => r.route.id === route)!;
  expect(result.status, `${route} is not on hold`).toBe("hold");
  const door = SHIPPED_DATASET.fields.find((f) => f.id === field)!.learn!;
  const box = readCardBlocks(readDrawnRoute(composeVerdictFor(profile), route), "learn");
  expect(listAnchors(box)).toEqual([{ href: escapeAttribute(door.url), text: escapeHtml(sayFirstUseLink(door)) }]);
}

describe("the three surfaces agree", () => {
  const doors = SHIPPED_DATASET.fields.flatMap((f) => (f.learn ? [{ field: f.id, ...f.learn }] : []));
  const pages = makeRoutePages(SHIPPED_DATASET, composeWatchState("1970-01-01"));

  it("there are doors to agree on", () => {
    expect(doors.length).toBeGreaterThan(0);
  });

  /** Every "What the checker asks" block on every route page — the block's
   * own links only: a route's source link may share a door's address, and
   * that link is the route's, not the door's. */
  const asks = pages.flatMap((p) =>
    [...p.html.matchAll(/<div class="asks">([\s\S]*?)<\/div>/g)].map((m) => ({ path: p.path, html: m[1] })));

  for (const door of doors) {
    it(`${door.field}: the question line and every route page that asks it carry one label and one href`, () => {
      expectQuestionLineAndRoutePagesAgreeOn(door, asks);
    });
  }

  it("the shortage door reaches the third surface: the shortage Blue Card's page asks it", () => {
    expectOnlyTheShortageBlueCardPageAsksTheShortageDoor(asks);
  });

  /** Two cards the doors still bind: the German one from the human's walk and
   * a French one — a reader with a French offer, not sure the employer counts
   * as innovative — so the box is held on a door no route page draws. */
  for (const [field, route, profile] of [
    [SHORTAGE, "de-blue-card-shortage", UNSURE],
    ["fr_innovative_employer", "fr-talent-innovante", FRENCH_UNSURE],
  ] as const) {
    it(`${field}: the box on the card it still binds carries the label and href the other surfaces do`, () => {
      expectHeldCardBoxCarriesTheDoor(field, route, profile);
    });
  }
});

/** The record the walk below starts from — out of IT: Germany asks
 * `occupation_it` early since the shortage Blue Card's IT path reads it
 * (#134), and only a reader out of IT is asked the shortage question straight
 * after the passport — and the answers it taps from there, in order. */
const WALK_START: Profile = { destination: "de", situation: "offer", qualification: "degree", occupation_it: "no" };
// Named once so the browser walk taps the same answers `readAnswersWalked()` composes its verdict from.
const WALK_TAPS = ["unknown", "recognized", "lt2", "band_0", "none", "none", "band_0"];

/** The answers the walk ends on: a Turkish passport, then the taps, one per
 * question as the interview asks them. */
function readAnswersWalked(): Profile {
  const taps = [...WALK_TAPS];
  return walkFrom(WALK_START, (q) => (q.field === "citizenship" ? "TR" : taps.shift()!)).answers;
}

describe("the walk's result, from the verdict", () => {
  it("one box, on the card the unknown still binds, drawn open: the sentence as one link, no act around it", () => {
    const door = SHIPPED_DATASET.fields.find((f) => f.id === SHORTAGE)!.learn!;
    const answers = readAnswersWalked();
    expect(answers[SHORTAGE], "the walk did not answer the shortage question unsure").toBe("unknown");
    const verdict = composeVerdictFor(answers);
    // The one route the unknown still binds, and its row opens on it (#376,
    // ruling 7 on #322).
    const live = listEveryDrawnRoute(verdict).filter((c) => findStanding(verdict, c.route).liveUnknowns.length > 0);
    expect(live.map((c) => c.route)).toEqual(["de-blue-card-shortage"]);
    expect(findStanding(verdict, "de-blue-card-shortage").rowOpens).toBe(true);
    const box = readCardBlocks(readDrawnRoute(verdict, "de-blue-card-shortage"), "learn");
    expect(listAnchors(box)).toEqual([{ href: escapeAttribute(door.url), text: escapeHtml(sayFirstUseLink(door)) }]);
    expect(readPlainText(box)).not.toContain(ACT_EXPANSION);
  });
});

/** Deniz with no offer, still unsure of the shortage list: the shortage Blue
 * Card fails on her situation, which nothing she finds out can change. */
const NO_OFFER: Profile = { ...UNSURE, situation: "none" };

describe("a route standing carries its live unknowns and whether its row opens (#376)", () => {
  const route = "de-blue-card-shortage";

  it("an unknown on a hard-failed route is not live", () => {
    const result = evaluate(SHIPPED_DATASET, NO_OFFER).find((r) => r.route.id === route)!;
    expect(result.hard_fail, `${route} is not hard-failed`).toBe(true);
    expect(result.unknown_fields, `${route} leaves the shortage answer unknown`).toContain(SHORTAGE);
    expect(findStanding(composeVerdictFor(NO_OFFER), route).liveUnknowns).toEqual([]);
  });

  it("the route the reader came from opens with no live unknown", () => {
    const standing = findStanding(composeVerdictOn(SHIPPED_DATASET, NO_OFFER, route), route);
    expect(standing.liveUnknowns).toEqual([]);
    expect(standing.rowOpens).toBe(true);
    expect(findStanding(composeVerdictFor(NO_OFFER), route).rowOpens, "it opens with no arrival behind it").toBe(false);
  });

  it("a route with a live unknown opens", () => {
    const standing = findStanding(composeVerdictFor(UNSURE), route);
    expect(standing.liveUnknowns).toEqual([SHORTAGE]);
    expect(standing.rowOpens).toBe(true);
  });
});

/**
 * The browser: the walk the human made, at the phone. Germany, an offer, a
 * degree, a Turkish passport, "I don't know" on the shortage list, then the
 * rest — a result where the shortage Blue Card is on hold with the door open
 * in its box; and the route page carries the same sentence.
 */
const { PHONE } = await import("../scripts/browser/browser.mjs");

const skipped = skipReason();
if (skipped)
  process.stderr.write(`\n  !! THE LEARN LINK WAS NOT READ IN A BROWSER: ${skipped}.\n     Run: npm run build && npm test\n\n`);

/** One link read off the page: its text as drawn and where it goes. */
interface Link { text: string; href: string }
/** In the page: each link `selector` finds, its text as drawn and where it goes, as JSON. */
function readLinksInPage(selector: string): string {
  return JSON.stringify([...document.querySelectorAll(selector)].map((a) => ({ text: a.textContent!.trim(), href: a.getAttribute("href") })));
}
// The page script that reads a selector's links, so the help line and the route page are read alike.
const LINKS = (selector: string) => `(${readLinksInPage})(${JSON.stringify(selector)})`;

/** In the page: the text of the "What the checker asks" block holding the link `selector` finds, or "". */
function readAsksBlockOf(selector: string): string {
  const a = document.querySelector(selector);
  return a ? (a.closest(".asks")?.textContent ?? "").replace(/\s+/g, " ").trim() : "";
}
interface Walk {
  help: Link[]; helpText: string; state: string; painted: typeof PAINTED_AS_COMPOSED;
  asks: Link[]; asksText: string;
}

describe.skipIf(skipped !== null)("in the browser at 390×844", () => {
  it("Germany → offer → degree → Türkiye → not sure on the shortage list → … : the box is the sentence as one link; the route page says the same", async () => {
    const door = SHIPPED_DATASET.fields.find((f) => f.id === SHORTAGE)!.learn!;
    const seen = await walkBuiltSite(async (site) => {
      const { page, url } = site;
      const interview = new InterviewPage(site);
      await interview.seed(WALK_START);
      await interview.open();
      await interview.answer("citizenship", "TR");
      // The shortage question is next; its help line is the door.
      const help = JSON.parse(await page.evaluate(LINKS(".qlearn a"))) as Link[];
      const helpText = await page.evaluate('document.querySelector(".qlearn") ? document.querySelector(".qlearn").textContent.trim() : ""');
      for (const value of WALK_TAPS) await interview.answer(await readFieldOnScreen(page), value);
      const state = (await interview.readScreen()).screen;
      const painted = JSON.parse(await page.evaluate(composePaintedAsComposedScript(composeVerdictFor(readAnswersWalked()))));
      await page.goto(url("/germany/eu-blue-card-shortage-occupation/"));
      // Nothing thrown on the route page is read once it is at rest.
      await page.waitUntilAtRest();
      const asks = JSON.parse(await page.evaluate(LINKS(`.asks a[href="${door.url}"]`))) as Link[];
      // The block that carries the door — the page draws one per unquoted rule.
      const asksText = await page.evaluate(`(${readAsksBlockOf})(${JSON.stringify(`.asks a[href="${door.url}"]`)})`);
      return { help, helpText, state, painted, asks, asksText };
    }, PHONE) as Walk;

    // Under the question: the sentence as one link, its shorthand explained
    // in it, and no act around it.
    expect(seen.help).toEqual([{ text: sayFirstUseLink(door), href: door.url }]);
    expect(seen.helpText).not.toContain(ACT_EXPANSION);
    // The result: one box, on the card the unknown still binds, drawn open
    // ("the walk's result, from the verdict" reads it), as painted.
    expect(seen.state).toBe("results");
    expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
    // The route page: the same sentence, the same address.
    expect(seen.asks.map((a) => ({ text: a.text.replace(/\s*↗$/, ""), href: a.href }))).toEqual([{ text: sayFirstUseLink(door), href: door.url }]);
    expect(seen.asksText).toContain(FIND_OUT_YOURSELF);
    expect(seen.asksText).not.toContain(ACT_EXPANSION);
  }, 180000);
});
