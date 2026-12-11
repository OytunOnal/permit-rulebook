import { describe, expect, it } from "vitest";
import { SITUATION_FIELD, deriveQuestions, evaluate, isClosed, type Dataset, type Profile } from "permit-rulebook-data";
import { INTRO_SUBLINE, SHORT_SUBLINE } from "../src/lib/copy/interview.js";
import {
  EVERY_VALUE_BELOW_QUOTED, EXPLORE_ONE_COUNTRY, EXPLORE_SEVERAL_COUNTRIES, NOTHING_OPEN_HEADLINE, sayAnswersCheckedLine,
  sayNearestLine, sayNoticeHeadline,
} from "../src/lib/copy/verdict.js";
import {
  EMPTY_INTERVIEW, stepInterview, bindInterviewRules, type Gesture, type InterviewState, type InterviewStep,
} from "../src/lib/interview/start-interview.js";
import { composeQuestionMasthead } from "../src/lib/interview-screen/interview-screen.js";
import type { Masthead } from "../src/lib/screen.js";
import { composeVerdict, type Verdict } from "../src/lib/verdict/verdict.js";
import { listSteps } from "./verdict-cards.js";
import { PRIYA_EXPLORING_ALL } from "./personas.js";
import { findNoPermitNeededNotice } from "./no-permit-needed-notice.js";
import { copyOfDataset } from "./copy-of-dataset.js";
import { makeSeededRandom } from "./seeded-random.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const rules = bindInterviewRules(SHIPPED_DATASET);

/**
 * Whether a line makes a checkable statement about a comparison that happened,
 * so that no question screen carries one. The four shapes such a statement
 * takes: the verb, its denial, a pointer at results that may not be there, and
 * a count of what was compared. A bare digit is not one of them.
 *
 * The verb is the past one. The word "compared" also stands in the intro's
 * promise, "your answers ARE compared", in the present, which claims nothing
 * has happened; so the shape this looks for is the comparison that has been
 * done: "were compared", "was compared", or "compared your". Preceded by "is"
 * or "are" it is the promise and does not count. The results say "were
 * checked", and that is the same claim.
 */
function claimsAComparison(text: string): boolean {
  return /(?<!\b(?:is|are)\s)\bcompared\b/i.test(text) ||
    /\b(?:was|were)\s+checked\b/i.test(text) ||
    /nothing to compare/i.test(text) ||
    /\bbelow\b/i.test(text) ||
    /\b\d+\s+(?:answers?|routes?|published|rule)/i.test(text);
}

/** The masthead a step's screen shows: the question card's on a question
 * screen, the one the verdict composed on the verdict — as the page draws it. */
function composeMastheadOn(step: InterviewStep): Masthead {
  if (step.screen.kind === "question") return composeQuestionMasthead(step.screen);
  const { answers, asked } = step.state;
  return composeVerdict(SHIPPED_DATASET, answers, { cameFrom: step.state.arrivalRouteId, answered: asked.length }).action.masthead;
}

/** The step a gesture leads to, where it leads to one. */
function readStepAfter(state: InterviewState, gesture: Gesture): InterviewStep {
  const step = stepInterview(rules, state, gesture);
  if (step === null) throw new Error(`precondition: ${gesture.kind} leads to a step`);
  return step;
}

/** The page opened onto `answers`, asked in the order they are written. */
const openOnto = (answers: Profile): InterviewStep =>
  readStepAfter(EMPTY_INTERVIEW, { kind: "loaded", record: { answers, history: Object.keys(answers) }, search: "" });

/** A reader of the Netherlands alone, with an offer there: one route open,
 * one within reach, the rest not yet. */
const DUTCH_JOB_OFFER: Profile = {
  destination: "nl", citizenship: "IN", situation: "offer", situation_country: "nl", english: "b1", age_band: "u30",
  qualification: "none", experience_7y: "lt3", occupation_it: "yes", salary_eur_month: "band_0", nl_recent_grad: "yes",
};
/** France with no offer: nothing open, and no step that changes it. */
const FRANCE_NOTHING: Profile = { destination: "fr", situation: "none", citizenship: "IN" };
/** A passport free movement covers: the notice answers outright. */
const EU_PASSPORT: Profile = { destination: "de", citizenship: "PL" };

const composeVerdictOn = (data: Dataset, answers: Profile, answered = Object.keys(answers).length): Verdict =>
  composeVerdict(data, answers, { cameFrom: null, answered });

/** The routes the engine leaves on a one-country reader's screen: the
 * destination's, less the ones their passport is shut out of. */
const countRoutesChecked = (answers: Profile): number =>
  evaluate(SHIPPED_DATASET, answers).filter((r) => r.country === answers.destination!.toUpperCase() && !isClosed(r)).length;

/** The dataset with France and a second country that has no routes: two
 * countries on the screen, and still nothing a step could open. */
function composeTwoCountriesNothingOpen(): Dataset {
  const copy = copyOfDataset();
  const france = copy.countries.find((c) => c.code === "FR")!;
  const empty = { ...copy.countries.find((c) => c.code === "NL")!, routes: [] };
  copy.countries = [france, empty];
  return copy;
}

/** The dataset with one Dutch route only. */
function composeOneDutchRoute(): Dataset {
  const copy = copyOfDataset();
  const nl = copy.countries.find((c) => c.code === "NL")!;
  nl.routes = nl.routes.filter((r) => r.id === "nl-orientation-year");
  return copy;
}

/** Each question's answers, to answer it with one of them. */
const OPTIONS = new Map(deriveQuestions(SHIPPED_DATASET).map((q) => [q.field, q.options.map((o) => o.value)]));

/** The addresses Start over can be pressed on: a plain `/`, a country's arrival and a route's,
 * each of which arrives again. */
const START_OVER_ON = ["", "?country=de", "?route=de-blue-card-general"];

/** One of `items`, chosen by `rand`. */
const pick = <T>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)];

/**
 * A gesture the page can make on the screen `step` drew: on a question, an
 * answer from its options, Keep on an edit, Back in place; anywhere, a ledger
 * row's ✎, the browser's Back or Forward and Start over.
 */
function pickGesture(rand: () => number, step: InterviewStep): Gesture {
  const { asked, editing } = step.state;
  const anywhere: Gesture[] = [
    { kind: "restarted", search: pick(rand, START_OVER_ON) }, { kind: "browserMoved", field: null, ontoFirstScreen: false },
  ];
  if (asked.length > 0) {
    anywhere.push({ kind: "editedRow", field: pick(rand, asked) });
    anywhere.push({ kind: "browserMoved", field: pick(rand, asked), ontoFirstScreen: rand() < 0.3 });
  }
  if (step.screen.kind === "verdict") return pick(rand, anywhere);
  const onQuestion: Gesture[] = [{ kind: "answered", value: pick(rand, OPTIONS.get(step.screen.field)!) }];
  if (editing) onQuestion.push({ kind: "kept" }, { kind: "back", field: pick(rand, asked) });
  // Answering is what moves an interview forward, so it is half of every walk.
  return rand() < 0.5 ? pick(rand, onQuestion) : pick(rand, anywhere);
}

/** Whether the masthead `step` draws claims a comparison, with where it was drawn. */
function readClaim(step: InterviewStep): { claims: boolean; where: string } {
  const { headline, subline } = composeMastheadOn(step);
  return { claims: claimsAComparison(headline) || claimsAComparison(subline), where: subline };
}

function assertNoWalkClaimsAComparison(): void {
  // A claim can outlive the answers it was about when a gesture clears them
  // and leaves the masthead standing, so the walk is what is tested: every
  // gesture the page can make, in any order, Start over and an edit included.
  const rand = makeSeededRandom(2718);
  const trails: string[][] = [];
  for (let walk = 0; walk < 300; walk++) {
    let step = openOnto({});
    const trail: string[] = [];
    trails.push(trail);
    for (let move = 0; move < 12; move++) {
      const gesture = pickGesture(rand, step);
      trail.push(gesture.kind === "restarted" ? `restarted on "${gesture.search}"` : gesture.kind);
      step = stepInterview(rules, step.state, gesture) ?? step;
      // Only the verdict states what was compared.
      if (step.screen.kind === "verdict") continue;
      const { claims, where } = readClaim(step);
      expect(claims, `after ${trail.join(" → ")}: "${where}"`).toBe(false);
    }
    // And from wherever that walk ended — the verdict included — both ways
    // back into the interview, Start over on every address, land on a screen that claims nothing.
    const backs: Gesture[] = START_OVER_ON.map((search) => ({ kind: "restarted", search }));
    if (step.state.asked.length > 0) backs.push({ kind: "editedRow", field: step.state.asked[0] });
    for (const back of backs)
      expect(readClaim(readStepAfter(step.state, back)).claims, `${back.kind} after ${trail.join(" → ")}`).toBe(false);
  }
  for (const search of START_OVER_ON)
    expect(trails.flat(), `precondition: Start over on "${search}" was walked`).toContain(`restarted on "${search}"`);
}

function assertUnderWayShortAndUntouchedLong(): void {
  const threeAnswered = openOnto({ destination: "de", situation: "offer", citizenship: "IN" });
  const underWay: Gesture[] = [
    { kind: "answered", value: "degree" }, { kind: "editedRow", field: "situation" },
    { kind: "back", field: "citizenship" }, { kind: "browserMoved", field: "destination", ontoFirstScreen: true },
  ];
  expect(composeMastheadOn(threeAnswered).subline, "loaded").toBe(SHORT_SUBLINE);
  for (const gesture of underWay) expect(composeMastheadOn(readStepAfter(threeAnswered.state, gesture)).subline, gesture.kind).toBe(SHORT_SUBLINE);
  const untouched = openOnto({});
  expect(composeMastheadOn(untouched).subline, "loaded").toBe(INTRO_SUBLINE);
  const moved = readStepAfter(untouched.state, { kind: "browserMoved", field: "destination", ontoFirstScreen: true });
  expect(composeMastheadOn(moved).subline, "browserMoved").toBe(INTRO_SUBLINE);
}

function assertQuestionPromiseClaimsNothing(): void {
  // "Are compared" is the promise, and the word "compared" alone does not
  // tell it from a claim: the detector does.
  expect(claimsAComparison(INTRO_SUBLINE)).toBe(false);
  expect(INTRO_SUBLINE).not.toMatch(/\d/);
  // The shortened form, once the interview is under way, claims no more.
  expect(SHORT_SUBLINE).not.toMatch(/\d/);
  expect(claimsAComparison(SHORT_SUBLINE)).toBe(false);
  expect(SHORT_SUBLINE.length).toBeLessThan(INTRO_SUBLINE.length);
}

describe("invariant: a screen that has compared nothing claims nothing", () => {
  it("holds over random walks of the flow, at every point in every walk", assertNoWalkClaimsAComparison);

  it("\"Start over\" starts over regardless of what the caller believes", () => {
    // The reset does not take a count on trust: nothing was answered, so the
    // long promise is what a first-time reader gets, every time.
    const restarted = readStepAfter(openOnto(DUTCH_JOB_OFFER).state, { kind: "restarted", search: "" });
    expect(restarted.screen).toMatchObject({ kind: "question", started: false });
    expect(composeMastheadOn(restarted).subline).toBe(INTRO_SUBLINE);
  });

  it("an interview under way keeps the short promise, and an untouched one the long", assertUnderWayShortAndUntouchedLong);

  it("the promise on a question screen is present tense, and counts nothing", assertQuestionPromiseClaimsNothing);

  it("only a result screen states what was compared, and states it exactly", () => {
    const { subline } = composeVerdictOn(SHIPPED_DATASET, DUTCH_JOB_OFFER, 13).action.masthead;
    expect(subline).toContain("13 answers");
    expect(subline).toContain(`the published rules of ${countRoutesChecked(DUTCH_JOB_OFFER)} routes`);
    expect(claimsAComparison(subline)).toBe(true);
  });

  it("one answer and one route are singular, and the verb agrees with the one answer", () => {
    const { subline } = composeVerdictOn(composeOneDutchRoute(), DUTCH_JOB_OFFER, 1).action.masthead;
    expect(subline).toContain(sayAnswersCheckedLine(1, 1));
  });

  it("the no-permit-needed screen says a comparison did not happen, and is a result", () => {
    const { action } = composeVerdictOn(SHIPPED_DATASET, EU_PASSPORT);
    expect(action.kind).toBe("answered-outright");
    expect(openOnto(EU_PASSPORT).screen.kind).toBe("verdict");
    expect(action.masthead.headline).toBe(sayNoticeHeadline(findNoPermitNeededNotice(SHIPPED_DATASET).title));
    expect(action.masthead.subline).toMatch(/nothing to compare/i);
  });
});

describe("the masthead has exactly one author", () => {
  it("the nothing-open screen's own next step comes from here, not from a second writer", () => {
    const one = composeVerdictOn(SHIPPED_DATASET, FRANCE_NOTHING, 3).action.masthead;
    const several = composeVerdictOn(composeTwoCountriesNothingOpen(), { ...FRANCE_NOTHING, destination: "all" }, 3).action.masthead;
    expect(one.headline).toBe(NOTHING_OPEN_HEADLINE);
    expect(several.headline).toBe(NOTHING_OPEN_HEADLINE);
    expect(one.subline.startsWith(sayAnswersCheckedLine(3, countRoutesChecked(FRANCE_NOTHING)))).toBe(true);
    expect(several.subline.startsWith(sayAnswersCheckedLine(3, countRoutesChecked(FRANCE_NOTHING)))).toBe(true);
    // A single country has no country sections to send anyone to.
    expect(one.subline).toContain(EXPLORE_ONE_COUNTRY);
    expect(several.subline).toContain(EXPLORE_SEVERAL_COUNTRIES);
  });

  it("a nearest near-miss and an explore hint never fight over the same sentence", () => {
    const verdict = composeVerdictOn(SHIPPED_DATASET, PRIYA_EXPLORING_ALL);
    const { subline } = verdict.action.masthead;
    const steps = listSteps(verdict).map((s) => s.title);
    expect(steps.length, "precondition: the explorer is offered steps").toBeGreaterThan(0);
    expect(steps.some((title) => subline.endsWith(sayNearestLine(title))), subline).toBe(true);
    expect(subline).not.toContain(EXPLORE_ONE_COUNTRY);
    expect(subline).not.toContain(EXPLORE_SEVERAL_COUNTRIES);
  });
});

describe("the comparison has no subject called \"Code\"", () => {
  // The comparison is told in the passive: the subject leaves the sentence,
  // and the claim, a comparison by code rather than a judgement by a person,
  // stays.
  it("the results screen says what was compared, in the passive, with the counts", () => {
    const { subline } = composeVerdictOn(SHIPPED_DATASET, DUTCH_JOB_OFFER, 3).action.masthead;
    expect(subline).toBe(`${sayAnswersCheckedLine(3, countRoutesChecked(DUTCH_JOB_OFFER))} ${EVERY_VALUE_BELOW_QUOTED}`);
  });

  it("no masthead line, on any screen, has \"Code\" as the subject of the comparison", () => {
    const mastheads: Array<[string, Masthead]> = [
      ["question, fresh", composeQuestionMasthead({ kind: "question", started: false })],
      ["question, started", composeQuestionMasthead({ kind: "question", started: true })],
      ["results, open", composeVerdictOn(SHIPPED_DATASET, DUTCH_JOB_OFFER).action.masthead],
      ["results, nearest", composeVerdictOn(SHIPPED_DATASET, PRIYA_EXPLORING_ALL).action.masthead],
      ["results, explore", composeVerdictOn(SHIPPED_DATASET, FRANCE_NOTHING).action.masthead],
      ["notice", composeVerdictOn(SHIPPED_DATASET, EU_PASSPORT).action.masthead],
    ];
    for (const [where, { headline, subline }] of mastheads) {
      expect(subline, where).not.toMatch(/\bCode compar/);
      expect(headline, where).not.toMatch(/\bCode compar/);
    }
  });
});

function assertPromiseToldFromPastClaim(): void {
  // The bare word "compared" stands in the intro's promise, which claims
  // nothing has happened yet. What the detector is named for is a comparison
  // that HAS happened: "were compared", "was compared", or "compared your".
  // "Are compared" is the promise, in the present, and must not fire, or the
  // invariant above would forbid the intro's own sentence.
  for (const promise of [
    "Your answers are compared against published rules — every value shows its official quote.",
    "Each answer is compared with what the authority publishes.",
  ])
    expect(claimsAComparison(promise), promise).toBe(false);
  for (const claim of [
    "Your 3 answers were compared against 4 published rule sets.",
    "Your 1 answer was compared against 1 published rule set.",
    "Code compared your answers against the rules.",
    "Your 3 answers were checked against the published rules of 4 routes.",
    "Your 1 answer was checked against the published rules of 1 route.",
  ])
    expect(claimsAComparison(claim), claim).toBe(true);
}

describe("claimsAComparison tests what it is named for", () => {
  it("catches the four shapes a claim about a past comparison takes", () => {
    for (const claim of [
      "Your 13 answers were compared against 23 published rule sets.",
      "Nothing to compare: the published rule below answers your situation directly.",
      "Every value below shows its official quote.",
      "3 answers against 23 published rule sets.",
    ])
      expect(claimsAComparison(claim), claim).toBe(true);
  });

  it("does not fire on a digit that counts nothing compared", () => {
    for (const honest of [
      "Which work-permit routes could fit? A few quick questions.",
      "Answer 3 quick questions — nothing is checked against anything yet.",
      "Your answers stay on this device.",
    ])
      expect(claimsAComparison(honest), honest).toBe(false);
  });

  it("tells a promise in the present passive from a claim in the past", assertPromiseToldFromPastClaim);
});

describe("the headline escapes what the dataset says", () => {
  // The headline is drawn as markup, for its one <b>. A notice's title, a
  // country's name, a situation's label and an amount's period are the
  // dataset's, and a pull request can put a tag in any of them: a <meta>
  // refresh there sends the reader off the site, and the CSP does not stop it.
  const HOSTILE = "<meta http-equiv=refresh content=0;url=https://example.org>";
  const hasTagOtherThanBold = (html: string) => /<(?!\/?b>)/.test(html);

  it("a notice's title", () => {
    const data = copyOfDataset();
    findNoPermitNeededNotice(data).title = HOSTILE;
    const { action } = composeVerdictOn(data, EU_PASSPORT);
    expect(action.kind).toBe("answered-outright");
    expect(hasTagOtherThanBold(action.masthead.headline)).toBe(false);
  });

  it("the sentence and its emphasis, as the page hands them over", () => {
    // The emphasis prints the nearest gap with its period, which is the
    // dataset's word for the field's amount.
    const data = copyOfDataset();
    data.fields.find((f) => f.id === "salary_eur_month")!.period = HOSTILE as "month";
    const { headline } = composeVerdictOn(data, DUTCH_JOB_OFFER).action.masthead;
    expect(headline).toContain("<b>");
    expect(headline).toContain("&lt;meta");
    expect(hasTagOtherThanBold(headline)).toBe(false);
  });

  it("an unscored verdict built from a country's name and a situation's label", () => {
    const data = copyOfDataset();
    data.countries.find((c) => c.code === "FR")!.name = HOSTILE;
    const option = data.fields.find((f) => f.id === SITUATION_FIELD)!.options!.find((o) => o.value === "research")!;
    option.short = HOSTILE;
    const answers: Profile = { destination: "fr", situation: "research" };
    const masthead = composeVerdictOn(data, answers).action.masthead;
    // Only the written state carries a subline in markup, for its door.
    expect(masthead.sublineHtml, "precondition: the written state").toBeDefined();
    expect(hasTagOtherThanBold(masthead.headline)).toBe(false);
  });
});
