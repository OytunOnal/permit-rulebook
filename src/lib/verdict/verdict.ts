// @level presentation
/**
 * The verdict: the whole results screen as data, from the dataset, the
 * answers and the interview, and the body the interview paints from it.
 *
 * The interview keeps what has a side effect — painting, the arrival line, the
 * announcement, the landing and the focus, recording the screen — and asks
 * this module everything a verdict decides: which screen it is (a
 * comparison, or a notice that answers outright), that screen's whole masthead with the sentence the live region
 * announces, and the layout as data — each group's routes in order, which
 * sections open, what each fold holds and what is counted — with each drawn
 * route's and step's markup by its id (#314).
 */
import {
  contradictionsIn, decidingCriteria, deriveBands, evaluate, forEachCriterion, gapCriterionOf, isClosed, isPlacedElsewhere,
  isStepGated, itemRows, liveUnknowns, notices, periodOf, routesAJobOfferFrees, unlockProfile, unlocks,
  type Dataset, type Profile,
} from "permit-rulebook-data";
import { drawNotice, type VerdictScreen } from "./compose/card/cards.js";
import { situationReads, type PackageTypes } from "../data-package.js";
import { escapeHtml } from "../escape-html.js";
import { composePageGlossary } from "../gloss.js";
import { drawCards } from "./compose/drawn-cards.js";
import {
  reckonVerdict, type ComparedLayout as ComparedLayoutOf, type CountrySection as CountrySectionOf,
  type HeadlineLayout as HeadlineLayoutOf, type ReckonedComparison, type ReckonedNoticeScreen, type ResultsInView,
  type RouteStanding as RouteStandingOf, type Tally as TallyOf, type VerdictLayout as VerdictLayoutOf, type VerdictReads,
} from "./reckon/reckon-verdict.js";
import { composeComparedHeadline } from "./compose/headline.js";
import { drawBody } from "./compose/body-html.js";
import { composeComparedMasthead, composeNoticeMasthead } from "./compose/masthead.js";
import { drawStepsLine } from "./compose/steps-line.js";
import type { InterviewSoFar, Verdict } from "./compose/types.js";
// The verdict's look travels with its markup: the page that paints a verdict
// links these stylesheets in its <head>. A quote line's look comes first, from
// the one file the pages built as strings inline too (ruling 36 on #382).
import "../quote-line.css";
import "./verdict.css";

export type { InterviewSoFar, Verdict, VerdictAction } from "./compose/types.js";
export type { StepCard } from "./compose/drawn-cards.js";
export type {
  AnswerRef, ArrangedLine, Explore, Fold, JobOfferLine, RouteGroupKind, StepPlace, Strip, VerdictGroup,
} from "./reckon/reckon-verdict.js";

/** A comparison's layout, its routes' standings in the data package's types. */
export type ComparedLayout = ComparedLayoutOf<PackageTypes>;
/** One country's section, its written-state mark in the data package's types. */
export type CountrySection = CountrySectionOf<PackageTypes>;
/** The headline's kind, its written-state mark in the data package's types. */
export type HeadlineLayout = HeadlineLayoutOf<PackageTypes>;
/** One country's summary row, its written-state mark in the data package's types. */
export type Tally = TallyOf<PackageTypes>;
/** A route's standing on the reader's answers, in the data package's types. */
export type RouteStanding = RouteStandingOf<PackageTypes>;
/** The screen's body as data, in the data package's types. */
export type VerdictLayout = VerdictLayoutOf<PackageTypes>;

/** What the verdict's reckoning reads from the data package, handed to it
 * here, so the reckoning imports nothing outside the project: the
 * written-state mark's reads, and its own. */
const verdictReads: VerdictReads<PackageTypes> = {
  ...situationReads,
  evaluate, isClosed, deriveBands, forEachCriterion, isPlacedElsewhere, isStepGated,
  listNotices: notices,
  listUnlocks: unlocks,
  readPeriod: periodOf,
  listItemRows: itemRows,
  listRoutesFreedByAJobOffer: routesAJobOfferFrees,
  composeAnswersWithUnlock: unlockProfile,
  findGapCriterion: gapCriterionOf,
  listDecidingCriteria: decidingCriteria,
  listLiveUnknowns: liveUnknowns,
};

/**
 * The screen no route can produce: this passport needs no permit at all, and
 * the notice IS the result. Only a notice that answers instead of the routes
 * takes the screen; any other notice still stands on it, after.
 */
function composeOutrightVerdict(screen: VerdictScreen, reckoned: ReckonedNoticeScreen<PackageTypes>): Verdict {
  const { outright, others } = reckoned;
  return {
    action: { kind: "answered-outright", masthead: composeNoticeMasthead(outright[0].title) },
    notices: [...outright, ...others].map((n) => drawNotice(n, screen.glossary)).join(""),
    layout: { kind: "notice" }, cards: { routes: {}, steps: {} }, body: "",
  };
}

/**
 * The notices above a comparison, with the results intact. Two answers that
 * cannot both be true ride at the very top: a met verdict resting on an
 * answer the reader contradicted must never arrive silently. The pairs and
 * their wording are the dataset's.
 */
function drawNoticesAbove(screen: VerdictScreen, inView: ResultsInView<PackageTypes>): string {
  const clash = contradictionsIn(screen.dataset, screen.answers)
    .map((c) => `<p class="clash" role="status">${escapeHtml(c.say)}</p>`).join("");
  return clash + inView.notices.map((n) => drawNotice(n, screen.glossary)).join("");
}

/**
 * A comparison: the layout as the reckoning hands it, drawn — the notices
 * first, the masthead with the Steps line where there is one, then every card in the order the screen lists them, so
 * a screen explains an abbreviation on its first use.
 */
function composeComparedVerdict(screen: VerdictScreen, compared: ReckonedComparison<PackageTypes>, interview: InterviewSoFar): Verdict {
  const notices = drawNoticesAbove(screen, compared.inView);
  const { layout } = compared;
  const headline = composeComparedHeadline(screen, compared);
  const stepsLine = drawStepsLine(layout);
  const masthead = {
    ...composeComparedMasthead(headline, interview.answered, compared.inView.results.length),
    ...(stepsLine ? { stepsLineHtml: stepsLine } : {}),
  };
  const cards = drawCards(screen, compared);
  return { action: { kind: "compare", masthead }, notices, layout, cards, body: drawBody(screen, layout, cards) };
}

/** The verdict on these answers: the reckoning's, drawn. */
export function composeVerdict(dataset: Dataset, answers: Profile, interview: InterviewSoFar): Verdict {
  const screen: VerdictScreen = { dataset, answers, glossary: composePageGlossary(), cameFrom: interview.cameFrom };
  const reckoned = reckonVerdict(verdictReads, { dataset, answers }, interview.cameFrom);
  return reckoned.kind === "answered-outright"
    ? composeOutrightVerdict(screen, reckoned)
    : composeComparedVerdict(screen, reckoned, interview);
}

/** The body the interview paints for a verdict, under its arrival line. */
export const drawVerdict = (verdict: Verdict): string => verdict.notices + verdict.body;
