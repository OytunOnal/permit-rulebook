// @level presentation
/**
 * The page the interview draws on: the dataset, the elements it writes into,
 * the breakpoints it reads at the moment of a gesture, the beat, and the
 * hands a drawn control gives its gesture to.
 */
import type { Dataset, Question } from "permit-rulebook-data";
import { WIDE_QUERY } from "../../../first-paint.js";
import { STAMP_IDS } from "../../../identity.js";
import { INTERVIEW_PAGE_IDS } from "../../../interview-page-ids.js";
import type { Gesture } from "../../flow/interview-after.js";

/** Where a drawn control's gesture goes. */
export interface GestureHands {
  /** A gesture the interview decides on. */
  makeGesture(gesture: Gesture): void;
  /** The screen's "← Back", which the history answers before the interview does. */
  pressBack(): void;
}

/** The elements the interview writes into, found once. */
export interface PageElements {
  /** Where the pre-paint script left what it read about this reader. */
  root: HTMLElement;
  app: HTMLElement;
  main: HTMLElement;
  ledger: HTMLDetailsElement;
  ledgerList: HTMLElement;
  ledgerSetAside: HTMLElement;
  ledgerSetAsideFolded: HTMLElement;
  ledgerCount: HTMLElement;
  restart: HTMLElement;
  headline: HTMLElement;
  subline: HTMLElement;
  /** The box under the masthead's rule a verdict's Steps line is drawn in. */
  stepsLine: HTMLElement;
  masthead: HTMLElement;
  /** The site header, whose height a narrow landing goes under. */
  head: HTMLElement | null;
  stampLabel: HTMLElement;
  stampDate: HTMLElement;
  stampTime: HTMLElement;
}

/**
 * The beat (#86; GLOSSARY: Beat): a question card a gesture draws fades in,
 * and for the beat nothing on it commits an answer.
 *
 * Every question's options sit in the same spot, so a reflex second click or
 * Enter would land on a question nobody has read. The guard is time, not
 * motion: it holds the same under reduced motion, where the fade is off. The
 * card's one door for a commit asks `inside()`, so a click on an option or a
 * row, Enter on a focused option and the search's Enter are refused alike.
 */
interface Beat {
  /** Starts the beat on the card just drawn. */
  begin(): void;
  /** Whether the beat is running. */
  inside(): boolean;
}

export interface DrawingSurface {
  dataset: Dataset;
  questions: Question[];
  elements: PageElements;
  /** The dataset's newest read date, the end of its read range, which the stamp says on the questions. */
  rulesRead: string;
  /** The width the ledger stops being a disclosure at, said once (`first-paint.ts`). */
  wide: MediaQueryList;
  reducedMotion: MediaQueryList;
  beat: Beat;
  hands: GestureHands;
}

/**
 * The beat's length, the token `--motion-beat` (`tokens.css` says why either
 * unit is read). A token that is not a positive duration is logged and runs
 * no beat, never a beat that refuses every click.
 */
function readBeatMs(token: string): number {
  const duration = /^(\d*\.?\d+)(ms|s)$/.exec(token);
  const ms = duration ? Number(duration[1]) * (duration[2] === "ms" ? 1 : 1000) : NaN;
  if (Number.isFinite(ms) && ms > 0) return ms;
  console.error(`--motion-beat is not a positive duration (${JSON.stringify(token)}): the interview runs without a beat`);
  return 0;
}

/** The beat of the cards drawn into `main`. */
function readBeat(main: HTMLElement): Beat {
  const ms = readBeatMs(getComputedStyle(document.documentElement).getPropertyValue("--motion-beat").trim());
  let endsAt = 0;
  return {
    inside: () => performance.now() < endsAt,
    begin: () => {
      if (ms === 0) return;
      endsAt = performance.now() + ms;
      // The fade starts again even where the box kept the nodes it had.
      delete main.dataset.beat;
      void main.offsetWidth;
      main.dataset.beat = "";
    },
  };
}

const findElementById = (id: string): HTMLElement => document.getElementById(id)!;

function findPageElements(): PageElements {
  return {
    root: document.documentElement,
    app: findElementById(INTERVIEW_PAGE_IDS.app),
    main: findElementById(INTERVIEW_PAGE_IDS.main),
    ledger: findElementById(INTERVIEW_PAGE_IDS.ledger) as HTMLDetailsElement,
    ledgerList: findElementById(INTERVIEW_PAGE_IDS.ledgerList),
    ledgerSetAside: findElementById(INTERVIEW_PAGE_IDS.ledgerSetAside),
    ledgerSetAsideFolded: findElementById(INTERVIEW_PAGE_IDS.ledgerSetAsideFolded),
    ledgerCount: findElementById(INTERVIEW_PAGE_IDS.ledgerCount),
    restart: findElementById(INTERVIEW_PAGE_IDS.restart),
    headline: findElementById(INTERVIEW_PAGE_IDS.headline),
    subline: findElementById(INTERVIEW_PAGE_IDS.subline),
    stepsLine: findElementById(INTERVIEW_PAGE_IDS.stepsLine),
    masthead: document.querySelector<HTMLElement>(".masthead-with-stamps")!,
    head: document.querySelector<HTMLElement>(".site-head"),
    stampLabel: findElementById(STAMP_IDS.label),
    stampDate: findElementById(STAMP_IDS.date),
    stampTime: findElementById(STAMP_IDS.time),
  };
}

export function openDrawingSurface(dataset: Dataset, questions: Question[], hands: GestureHands): DrawingSurface {
  const elements = findPageElements();
  return {
    dataset, questions, elements, hands,
    // The day the build's stamp printed, from the page's one reckoning of the
    // dataset's facts (#384), read before any screen repaints it. Reckoning it
    // again here would ship the watch's whole state to the browser.
    rulesRead: elements.stampTime.getAttribute("datetime") ?? "",
    wide: window.matchMedia(WIDE_QUERY),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)"),
    beat: readBeat(elements.main),
  };
}
