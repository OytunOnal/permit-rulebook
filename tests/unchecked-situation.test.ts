import { describe, expect, it } from "vitest";
import {
  SITUATION_FIELD, deriveBands, evaluate, fieldOptions, isScored, phraseAtStartOf, scopeWords, situationsAsked,
  type Profile,
} from "permit-rulebook-data";
import { escapeHtml } from "../src/lib/escape-html.js";
import { drawWrittenStateMark } from "../src/lib/interview-screen/interview-screen.js";
import { findWrittenStateMark } from "../src/lib/situations.js";
import { NOT_CHECKED_HEADING, READ_ITS_RULES, STATUS_LABEL } from "../src/lib/copy/verdict.js";
import { READ_IT_HERE, sayNotCheckedLine, sayNotCheckedQuotedLine } from "../src/lib/copy/interview.js";
import { sayCountryHeadline } from "../src/lib/copy/country-page.js";
import { drawVerdict, composeVerdict } from "../src/lib/verdict/verdict.js";
import { makeCountryPage } from "../src/lib/make-country-page.js";
import { listCountryAddresses } from "../src/lib/slug.js";
import { makeDataPage } from "../src/lib/make-data-page.js";
import { drawHomeDocument } from "./reader-pages.js";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { resolveSiteUrl } from "../src/lib/site.js";
import {
  PAINTED_AS_COMPOSED, readCardBlocks, readDrawnRoute, listEveryDrawnRoute, listGroups, composePaintedAsComposedScript, findPlaced, composeVerdictFor,
} from "./verdict-cards.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { InterviewPage, type ScreenShown } from "../scripts/interview-page/interview-page.mjs";
import { readMarks, drawSituationScreen, readWrittenState } from "./situation-marks.js";
import { PINNED_WATCH_STATE, composeWatchState } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { situationReads } from "../src/lib/data-package.js";

/** The written state's headline for France → research. */
const FRANCE_RESEARCH_HEADLINE = "No route we check in France takes a research hosting agreement.";
/** The written state's subline for France → research, as text. */
const FRANCE_RESEARCH_SUBLINE =
  "France's route for a research hosting agreement — Talent — researcher (chercheur) — is quoted here but not checked: "
  + "read its rules. The routes below need a job offer or an intra-corporate transfer.";

const readCollapsedText = (html: string): string =>
  html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, "\"")
    .replace(/\s+/g, " ").trim();

/** What else a route's card on the verdict for these answers says is required. */
const readPrecond = (answers: Profile, route: string): string =>
  readCardBlocks(readDrawnRoute(composeVerdictFor(answers), route), "preconditions", "preconditions asked");

/**
 * A situation no scored route asks: France's scored routes gate on offer or
 * ict, so the research answer is marked rather than leading to "Nothing open".
 */
describe("the interview knows which situations a destination's scored routes ask", () => {
  it("derives the France mark from the dataset, and links the quoted route that would have asked", () => {
    const mark = findWrittenStateMark(situationReads, SHIPPED_DATASET, { destination: "fr", situation: "research" });
    expect(mark).not.toBeNull();
    expect(mark!.country).toBe("France");
    expect(mark!.quoted?.route.name).toBe("Talent — researcher (chercheur)"); // ruling 19: the route, not its address
    expect(mark!.quoted?.country.code).toBe("FR"); // ruling 19: and its country, the address the drawing's to build
    // The route is the dataset's own: quoted, not scored, and carrying the answer it would have asked about.
    const route = SHIPPED_DATASET.countries.find((c) => c.code === "FR")!.routes.find((r) => r.id === "fr-talent-chercheur")!;
    expect(isScored(route)).toBe(false);
    expect(route.situations).toEqual(["research"]);
  });

  it("marks nothing a scored route takes, and never the fallback — every country lacking a seek route lacks `none`", () => {
    expectOnlyUnaskedSituationsMarked();
  });

  it("question 2 for France draws the mark under research only, with the link, and the option stays a button", () => {
    expectFranceResearchMarkedAfterItsButton();
  });

  it("question 2 for Germany, Spain, the Netherlands and all four draws no mark", () => {
    for (const destination of ["de", "es", "nl", "all"])
      expect(readMarks(drawSituationScreen(destination)), destination).toEqual({});
  });

  it("the plain line, where no quoted route carries the situation", () => {
    expect(sayNotCheckedLine("France")).toBe("Not checked for France yet.");
    expect(drawWrittenStateMark({ country: "France" })).toBe("Not checked for France yet.");
    expect(sayNotCheckedQuotedLine("France", "Talent — researcher (chercheur)"))
      .toBe("Not checked for France yet — Talent — researcher (chercheur) is quoted, not checked: read it here.");
  });

  it("escapes the names it prints", () => {
    expectMarkEscapesTheNamesItPrints();
  });
});

/** Checks that only a situation no scored route asks is marked, never the fallback, and only `fr:research` today. */
function expectOnlyUnaskedSituationsMarked(): void {
  const asked = situationsAsked(SHIPPED_DATASET);
  expect(asked.get("fr")!.has("none")).toBe(false);
  expect(asked.get("es")!.has("none")).toBe(false);
  for (const destination of ["de", "fr", "es", "nl", "all"])
    for (const o of fieldOptions(SHIPPED_DATASET, SITUATION_FIELD)) {
      const mark = findWrittenStateMark(situationReads, SHIPPED_DATASET, { destination, situation: o.value });
      if (o.is_fallback || asked.get(destination)!.has(o.value)) expect(mark, `${destination}:${o.value}`).toBeNull();
      else expect(mark, `${destination}:${o.value}`).not.toBeNull();
    }
  // Which leaves exactly one marked answer in the whole dataset today.
  const marked = ["de", "fr", "es", "nl", "all"].flatMap((d) =>
    fieldOptions(SHIPPED_DATASET, SITUATION_FIELD).filter((o) => findWrittenStateMark(situationReads, SHIPPED_DATASET, { destination: d, situation: o.value })).map((o) => `${d}:${o.value}`));
  expect(marked).toEqual(["fr:research"]);
  // And no mark before the destination is known.
  expect(findWrittenStateMark(situationReads, SHIPPED_DATASET, { destination: undefined, situation: "research" })).toBeNull();
}

/** Checks France's question 2 marks research alone, with its link, after a still-selectable button. */
function expectFranceResearchMarkedAfterItsButton(): void {
  const html = drawSituationScreen("fr");
  const marks = readMarks(html);
  expect(Object.keys(marks)).toEqual(["research"]);
  const country = SHIPPED_DATASET.countries.find((c) => c.code === "FR")!;
  const route = country.routes.find((r) => r.id === "fr-talent-chercheur")!;
  expect(marks.research!.replace(/<[^>]+>/g, "")).toBe(sayNotCheckedQuotedLine(country.name, route.name));
  expect(marks.research).toContain(`<a href="${resolveSiteUrl("/france/talent-researcher")}">${READ_IT_HERE}</a>`);
  // The mark sits after its button, never inside it: a link inside a button is not a link.
  expect(html).toMatch(/<button class="opt" data-value="research"[^>]*>[\s\S]*?<\/button><small class="opt-mark"[^>]*data-for="research">/);
  expect(html).not.toMatch(/<button[^>]*>[^<]*(?:<(?!\/button)[^<]*)*<small class="opt-mark"/);
  // Selectable: the same button every other option is.
  expect(html.match(/<button class="opt"/g)!.length).toBe(4);
}

/** Checks the mark escapes the country and route names it prints, and its address goes through `resolveSiteUrl`. */
function expectMarkEscapesTheNamesItPrints(): void {
  // Ruling 19: the mark carries a route and its country, and the address is
  // built from them. France's quoted route, renamed, its address a query.
  const { country, route } = findWrittenStateMark(situationReads, SHIPPED_DATASET, { destination: "fr", situation: "research" })!.quoted!;
  const quoted = {
    country: { ...country, name: "A" },
    route: { ...route, name: "<x>", slug: "b?c=d&e" },
  };
  const html = drawWrittenStateMark({ country: "A & B", quoted });
  expect(html).toContain("A &amp; B");
  expect(html).toContain("&lt;x&gt;");
  // Through `resolveSiteUrl`, like every internal link: the page's slash, then the query.
  expect(html).toContain('href="/a/b/?c=d&amp;e"');
}

describe("the zero-open result through a marked option is a written state", () => {
  it("the headline names the country and the situation, the subline names the route and what the rest need", () => {
    const v = readWrittenState({ destination: "fr", situation: "research" });
    expect(v).toBeDefined();
    expect(v!.headline).toBe(FRANCE_RESEARCH_HEADLINE);
    expect(v!.subline).toBe(FRANCE_RESEARCH_SUBLINE);
    expect(v!.door).toEqual({ text: READ_ITS_RULES, href: resolveSiteUrl("/france/talent-researcher") });
  });

  it("is only for a marked situation: every other destination and answer leaves the verdicts as they were", () => {
    expect(readWrittenState({ destination: "es", situation: "research" })).toBeUndefined();
    expect(readWrittenState({ destination: "fr", situation: "offer" })).toBeUndefined();
    expect(readWrittenState({ destination: "fr", situation: "none" })).toBeUndefined();
    expect(readWrittenState({ destination: "all", situation: "research" })).toBeUndefined();
    expect(readWrittenState({ situation: "research" })).toBeUndefined();
  });

  it("the masthead carries it with the door as the only markup, and announces the words", () => {
    const answers: Profile = { destination: "fr", situation: "research" };
    const m = composeVerdict(SHIPPED_DATASET, answers, { cameFrom: null, answered: 2 }).action.masthead;
    expect(m.headline).toBe(FRANCE_RESEARCH_HEADLINE);
    expect(m.subline).toBe(FRANCE_RESEARCH_SUBLINE);
    expect(m.announced).toBe(FRANCE_RESEARCH_HEADLINE);
    expect(m.sublineHtml).toBe(
      `France's route for a research hosting agreement — Talent — researcher (chercheur) — is quoted here but not checked: `
      + `<a href="${resolveSiteUrl("/france/talent-researcher")}">read its rules</a>. `
      + "The routes below need a job offer or an intra-corporate transfer.",
    );
    // Without it, the subline is text and text only, as it always was.
    const spain: Profile = { destination: "es", situation: "research" };
    expect(composeVerdict(SHIPPED_DATASET, spain, { cameFrom: null, answered: 2 }).action.masthead.sublineHtml).toBeUndefined();
  });
});

/** The two walks the browser takes below: France, then the marked answer; and
 * Spain, the same answer and a Turkish passport. */
const FRANCE_RESEARCH: Profile = { destination: "fr", situation: "research" };
// Spain's walk: the same answer, where a scored route does take it, so the mark must not change its verdict.
const SPAIN_RESEARCH: Profile = { destination: "es", situation: "research", citizenship: "TR" };

describe("the two walks' results, from the verdict", () => {
  it("France → research is the written state with its door, over the not-yet rows as today", () => {
    const verdict = composeVerdictFor(FRANCE_RESEARCH);
    const m = verdict.action.masthead;
    expect(m.announced).toBe(FRANCE_RESEARCH_HEADLINE);
    expect(m.subline).toBe(FRANCE_RESEARCH_SUBLINE);
    expect(/<a href="([^"]*)">([^<]*)<\/a>/.exec(m.sublineHtml ?? "")?.slice(1)).toEqual([resolveSiteUrl("/france/talent-researcher"), "read its rules"]);
    const body = readCollapsedText(drawVerdict(verdict));
    expect(m.announced + m.subline + body).not.toContain("Nothing open");
    // Then the not-yet list as today.
    expect(listGroups(verdict).some((g) => g.kind === "not-yet")).toBe(true);
    expect(body).toContain("5 routes need a job offer or an intra-corporate transfer");
  });

  it("Spain → research is met, as before: open first, its badge Criteria met, the hosting agreement declared", () => {
    const verdict = composeVerdictFor(SPAIN_RESEARCH);
    expect(verdict.action.masthead.announced).toMatch(/^1 route looks open\./);
    expect(listGroups(verdict)[0]!.kind).toBe("open");
    expect(findPlaced(verdict, "es-researcher")?.kind).toBe("open");
    expect(readDrawnRoute(verdict, "es-researcher")).toContain(`<span class="badge met">${STATUS_LABEL.met}</span>`);
    const body = readCollapsedText(drawVerdict(verdict));
    expect(body).not.toContain("not checked here: A hosting agreement");
    expect(body).toContain("you declared “I have (or expect) a hosting agreement with a research institution there”");
  });
});

/**
 * A precondition the interview asked (the statement's `field` was answered)
 * renders as answered, never under "Also required — not checked here".
 */
describe("a condition the interview asked is never \"not checked here\"", () => {
  it("over every scored route with a full profile", () => {
    expectNoAskedPreconditionNotCheckedOnAFullProfile();
  });

  it("the Spanish researcher card says what was declared, in the interview's words", () => {
    const answers: Profile = { destination: "es", citizenship: "TR", situation: "research", situation_country: "es" };
    const html = readPrecond(answers, "es-researcher");
    expect(html).toContain(`Asked in the interview — you declared “I have (or expect) a hosting agreement with a research institution there”:`);
    expect(html).toContain("A hosting agreement — the formal agreement a research institution signs to take you on");
    expect(html).not.toContain(NOT_CHECKED_HEADING);
  });

  it("with no reader, and with an unknown answer, nothing is called answered", () => {
    expect(readPrecond({}, "es-researcher")).toContain(NOT_CHECKED_HEADING);
    expect(readPrecond({}, "es-researcher")).not.toContain("you declared");
    // A field answered with the door for "none of these fits" is not declared.
    expect(readPrecond({ salary_eur_month: "unknown" }, "nl-researcher")).not.toContain("you declared");
  });
});

/** Every question answered with a real answer — the widest walk there is. */
const makeFullyAnsweredProfile = (): Profile => {
  const p: Profile = {};
  for (const f of SHIPPED_DATASET.fields) {
    if (f.type === "money_band") { p[f.id] = deriveBands(SHIPPED_DATASET, f.id).at(-1)!.id; continue; }
    const real = fieldOptions(SHIPPED_DATASET, f.id).find((o) => !o.is_unknown);
    if (real) p[f.id] = real.value;
  }
  return p;
};

/** Checks that on a full profile, no scored route's card leaves an asked precondition under "not checked here". */
function expectNoAskedPreconditionNotCheckedOnAFullProfile(): void {
  // Every country on the screen, so every scored route has its card.
  const answers: Profile = { ...makeFullyAnsweredProfile(), destination: "all" };
  const results = evaluate(SHIPPED_DATASET, answers).filter((r) => isScored(r.route));
  const drawnRoutes = listEveryDrawnRoute(composeVerdictFor(answers));
  expect(drawnRoutes.length).toBe(results.length);
  let moved = 0;
  for (const drawnRoute of drawnRoutes) {
    const r = results.find((x) => x.route.id === drawnRoute.route)!;
    const html = readCardBlocks(drawnRoute.html, "preconditions", "preconditions asked");
    const notChecked = html.match(new RegExp(`<div class="preconditions"><b>${NOT_CHECKED_HEADING}</b>([\\s\\S]*?)</div>`))?.[1] ?? "";
    for (const s of (r.route.statements ?? []).filter((x) => x.kind === "precondition")) {
      if (s.field === undefined || answers[s.field] === undefined) continue;
      moved++;
      expect(notChecked, `${r.route.id}: ${s.id} is asked and still "not checked here"`).not.toContain(s.text);
      expect(html, `${r.route.id}: ${s.id} is asked and not rendered as answered`).toContain("you declared");
      expect(html, `${r.route.id}: ${s.id} dropped off the card`).toContain(s.text.replace(/&/g, "&amp;"));
    }
  }
  expect(moved).toBeGreaterThan(0);
}

describe("the quoted route, the counts and the data page follow", () => {
  it("France's page says 7 routes, the checker asks about 5, and the researcher page renders through the quoted path", () => {
    const address = listCountryAddresses(SHIPPED_DATASET).find((a) => a.country.code === "FR")!;
    const page = makeCountryPage(SHIPPED_DATASET, address, PINNED_WATCH_STATE);
    expect(page.html).toContain(`<h1>${escapeHtml(sayCountryHeadline(phraseAtStartOf("FR"), 7, 5))}`);
    const researcher = makeRoutePages(SHIPPED_DATASET, composeWatchState("2026-09-16")).find((p) => p.path === "/france/talent-researcher");
    expect(researcher).toBeDefined();
    expect(readCollapsedText(researcher!.html))
      .toContain(scopeWords("rules-quoted-nothing-asked", { stated: 0, noted: 0 }, { reader: "not-answered" }));
    expect(readCollapsedText(researcher!.html)).toContain("Avoir une convention d'accueil souscrite");
  });

  it("/data/ says schema 0.8.6, and counts 23 scored and 6 quoted", () => {
    // The pin moves with the dataset's schema: each schema change updates it here.
    const text = readCollapsedText(makeDataPage(SHIPPED_DATASET, PINNED_WATCH_STATE).html);
    expect(text).toContain("0.8.6");
    expect(text).toContain("2026-09-16");
    expect(text).toContain("23 routes scored against your answers");
    expect(text).toContain("6 more quoted and dated but not scored");
  });
});

/**
 * The browser: the mark where the reader is standing, the written state where
 * the walk ended, and the Spanish researcher still met.
 */
const skipped = skipReason();
if (skipped)
  process.stderr.write(`\n  !! THE UNCHECKED-SITUATION WALK WAS NOT SEEN IN A BROWSER: ${skipped}.\n     Run: npm run build && npm test\n\n`);

/** Each mark drawn under an answer on the screen, so the browser cases compare the marks the reader sees. */
const listMarks = ({ answers }: ScreenShown) =>
  answers.flatMap(({ value, mark }) => (mark ? [{ under: value, text: mark.text, href: mark.href }] : []));

// The cold HTML is the builder's, so this block needs no browser.
describe("the cold page", () => {
  it("question 2 is never in the cold HTML; the mark is drawn after the destination answer", () => {
    const cold = drawHomeDocument(PINNED_WATCH_STATE);
    expect(cold).not.toContain("opt-mark");
    expect(cold).not.toContain("Which best describes your situation?");
  });
});

describe.skipIf(skipped !== null)("in the browser", () => {
  it("France marks research with the link; Germany, Spain, the Netherlands and all four mark nothing", async () => {
    await expectOnlyFranceMarkedInTheBrowser();
  }, 120_000);

  it("France → research reads the written state; Spain → research is met, as before", async () => {
    await expectBothWalksPaintedInTheBrowser();
  }, 120_000);
});

/** Checks, in the browser, that question 2 marks research for France with its link and nothing for the rest. */
async function expectOnlyFranceMarkedInTheBrowser(): Promise<void> {
  const seen = await walkBuiltSite(async (site) => {
    const { page } = site;
    const interview = new InterviewPage(site);
    const out: Record<string, unknown> = {};
    for (const destination of ["fr", "de", "es", "nl", "all"]) {
      await interview.seed({ destination });
      await interview.open();
      await page.waitUntilAtRest();
      const screen = await interview.readScreen();
      out[destination] = { question: screen.question, marks: listMarks(screen) };
    }
    return out;
  }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as Record<string,
    { question: string; marks: { under: string; text: string; href: string | null }[] }>;
  for (const [destination, s] of Object.entries(seen)) {
    expect(s.question, destination).toBe("Which best describes your situation?");
  }
  expect(seen.fr!.marks).toEqual([{
    under: "research",
    text: "Not checked for France yet — Talent — researcher (chercheur) is quoted, not checked: read it here.",
    href: resolveSiteUrl("/france/talent-researcher"),
  }]);
  for (const destination of ["de", "es", "nl", "all"]) expect(seen[destination]!.marks, destination).toEqual([]);
}

/** Checks, in the browser, that France → research paints the written state and Spain → research paints its verdict. */
async function expectBothWalksPaintedInTheBrowser(): Promise<void> {
  const seen = await walkBuiltSite(async (site) => {
    const { page } = site;
    const interview = new InterviewPage(site);
    // Each screen is read once the page is at rest.
    const read = async (answers: Profile) => {
      const { screen, announced } = await interview.readScreen();
      return { status: announced, painted: JSON.parse(await page.evaluate(composePaintedAsComposedScript(composeVerdictFor(answers)))), state: screen };
    };
    // France, by the buttons: the destination on the record, then the marked answer tapped.
    await interview.seed({ destination: "fr" });
    await interview.open();
    await interview.answer("situation", "research");
    const france = await read(FRANCE_RESEARCH);
    // Spain, the same two answers — and the passport, which is Spain's third
    // tap (CRITERIA MET in three).
    await interview.seed(SPAIN_RESEARCH);
    await interview.open();
    await page.waitUntilAtRest();
    const spain = await read(SPAIN_RESEARCH);
    return { france, spain };
  }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as Record<string, {
    status: string; painted: typeof PAINTED_AS_COMPOSED; state: string;
  }>;

  // What each screen says is the verdict's ("the two walks' results, from
  // the verdict"); the page paints it, and says France's written state.
  const { france, spain } = seen;
  expect(france!.state).toBe("results");
  expect(france!.status).toBe("No route we check in France takes a research hosting agreement.");
  expect(france!.painted).toEqual(PAINTED_AS_COMPOSED);

  expect(spain!.painted).toEqual(PAINTED_AS_COMPOSED);
}
