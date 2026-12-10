// @level presentation
import {
  EVERY_VALUE_BELOW_QUOTED, EXPLORE_ONE_COUNTRY, EXPLORE_SEVERAL_COUNTRIES, NOTHING_TO_COMPARE, answersCheckedLine,
  nearestLine, noticeHeadline,
} from "../../copy/verdict.js";
import { escapeHtml, sentenceWithLinkHtml } from "../../escape-html.js";
import type { VerdictMasthead } from "../../screen.js";
import type { WrittenState } from "./written-state.js";
import type { Explore } from "../reckon/reckon-verdict.js";

/** What the masthead says of a comparison: the verdict in words, the words
 * after it the headline stresses, the next step it names, the nothing-open
 * screen's way forward, or the s19 written state in place of the subline. */
export interface Headline {
  headline: string;
  emphasis?: string;
  nearest?: string;
  explore?: Explore;
  writtenState?: WrittenState;
}

/** The only two ways the nothing-open screen can offer a way forward, written
 * as part of the one subline: appending a sentence to the element afterwards
 * made a second author of the one line the masthead keeps honest (review J2). */
const EXPLORE_SENTENCE: Record<Explore, string> = {
  "one-country": EXPLORE_ONE_COUNTRY,
  "several-countries": EXPLORE_SEVERAL_COUNTRIES,
};

const headlineHtml = ({ headline, emphasis }: Headline): string =>
  emphasis ? `${escapeHtml(headline)} <b>${escapeHtml(emphasis)}</b>` : escapeHtml(headline);

/**
 * The sentence is written once, in words; the emphasis is markup laid over
 * it, so the announced line is the sentence itself rather than a strip of its
 * own HTML (Standards review, 2026-09-08). A verdict arriving with no live
 * region told a screen-reader user nothing happened (critique F16).
 */
const announcedOf = ({ headline, emphasis }: Headline): string => (emphasis ? `${headline} ${emphasis}` : headline);

/** The s19 written state's subline: the whole sentence as text, and the door
 * a link only in the HTML form, so what is announced is what is read. */
function writtenStateMasthead(headline: Headline, writtenState: WrittenState): VerdictMasthead {
  const { subline, door } = writtenState;
  const sublineHtml = door ? sentenceWithLinkHtml(subline, door.text, door.href) : escapeHtml(subline);
  return { headline: headlineHtml(headline), subline, sublineHtml, announced: announcedOf(headline) };
}

/** A comparison's masthead: its headline, and a subline counting what was
 * compared — the reader's answers, the routes checked — then the step it names
 * or its way forward. */
export function comparedMastheadOf(headline: Headline, answered: number, routes: number): VerdictMasthead {
  if (headline.writtenState) return writtenStateMasthead(headline, headline.writtenState);
  const subline = [
    answersCheckedLine(answered, routes), EVERY_VALUE_BELOW_QUOTED,
    ...(headline.nearest ? [nearestLine(headline.nearest)] : []),
    ...(headline.explore ? [EXPLORE_SENTENCE[headline.explore]] : []),
  ].join(" ");
  return { headline: headlineHtml(headline), subline, announced: announcedOf(headline) };
}

/** The notice screen's masthead: the notice's own title, and that nothing was
 * compared. */
export function noticeMastheadOf(title: string): VerdictMasthead {
  const headline = noticeHeadline(title);
  return { headline: escapeHtml(headline), subline: NOTHING_TO_COMPARE, announced: headline };
}
