// @level presentation
import {
  EVERY_VALUE_BELOW_QUOTED, EXPLORE_ONE_COUNTRY, EXPLORE_SEVERAL_COUNTRIES, NOTHING_TO_COMPARE, sayAnswersCheckedLine,
  sayNearestLine, sayNoticeHeadline,
} from "../../copy/verdict.js";
import { escapeHtml, sentenceWithLinkHtml } from "../../escape-html.js";
import type { VerdictMasthead } from "../../screen.js";
import type { WrittenState } from "./written-state.js";
import type { Explore } from "../reckon/reckon-verdict.js";

/** What the masthead says of a comparison: the verdict in words, the words
 * after it the headline stresses, the next step it names, the nothing-open
 * screen's way forward, or the written state in place of the subline. */
export interface Headline {
  headline: string;
  emphasis?: string;
  nearest?: string;
  explore?: Explore;
  writtenState?: WrittenState;
}

/** The only two ways the nothing-open screen can offer a way forward, written
 * as part of the one subline, so the masthead stays its only author. */
const EXPLORE_SENTENCE: Record<Explore, string> = {
  "one-country": EXPLORE_ONE_COUNTRY,
  "several-countries": EXPLORE_SEVERAL_COUNTRIES,
};

const drawHeadline = ({ headline, emphasis }: Headline): string =>
  emphasis ? `${escapeHtml(headline)} <b>${escapeHtml(emphasis)}</b>` : escapeHtml(headline);

/**
 * The sentence is written once, in words; the emphasis is markup laid over
 * it, so the announced line is the sentence itself rather than a strip of its
 * own HTML. The live region announces it, so a screen-reader user hears the
 * verdict arrive.
 */
const composeAnnouncement = ({ headline, emphasis }: Headline): string => (emphasis ? `${headline} ${emphasis}` : headline);

/** The written state's subline: the whole sentence as text, and the door
 * a link only in the HTML form, so what is announced is what is read. */
function composeWrittenStateMasthead(headline: Headline, writtenState: WrittenState): VerdictMasthead {
  const { subline, door } = writtenState;
  const sublineHtml = door ? sentenceWithLinkHtml(subline, door.text, door.href) : escapeHtml(subline);
  return { headline: drawHeadline(headline), subline, sublineHtml, announced: composeAnnouncement(headline) };
}

/** A comparison's masthead: its headline, and a subline counting what was
 * compared — the reader's answers, the routes checked — then the step it names
 * or its way forward. */
export function composeComparedMasthead(headline: Headline, answered: number, routes: number): VerdictMasthead {
  if (headline.writtenState) return composeWrittenStateMasthead(headline, headline.writtenState);
  const subline = [
    sayAnswersCheckedLine(answered, routes), EVERY_VALUE_BELOW_QUOTED,
    ...(headline.nearest ? [sayNearestLine(headline.nearest)] : []),
    ...(headline.explore ? [EXPLORE_SENTENCE[headline.explore]] : []),
  ].join(" ");
  return { headline: drawHeadline(headline), subline, announced: composeAnnouncement(headline) };
}

/** The notice screen's masthead: the notice's own title, and that nothing was
 * compared. */
export function composeNoticeMasthead(title: string): VerdictMasthead {
  const headline = sayNoticeHeadline(title);
  return { headline: escapeHtml(headline), subline: NOTHING_TO_COMPARE, announced: headline };
}
