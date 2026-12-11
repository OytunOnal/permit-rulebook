// @level presentation
import { phraseOf } from "permit-rulebook-data";
import {
  NOTHING_OPEN_HEADLINE, sayPointsAwayLine, sayRoutesOpenHeadline, sayShortfallHeadline, sayStepsWouldChangeHeadline,
  sayUnsettledHeadline,
} from "../../copy/verdict.js";
import { composeStepTitle, type VerdictScreen } from "./card/cards.js";
import { findFirstPlaceOfStep, findRouteStanding, findStep } from "./find-route-standing.js";
import type { Headline } from "./masthead.js";
import type { ReckonedComparison, WrittenStateKey } from "../reckon/reckon-verdict.js";
import type { PackageTypes } from "../../data-package.js";
import { composePrintedShortfall } from "./printed-shortfall.js";
import { composeWrittenState } from "./written-state.js";

/**
 * How near the nearest route within reach is, or nothing where there is none
 * (a nearest the results do not hold throws): "up to" its gap on
 * a bounded band, as the card says it; on a band open at the bottom, the line
 * it asks, never that line as the reader's shortfall; or its points. The
 * shortfall is the route's standing's, as the card's. On the four-country
 * result it says which country the route is in; a one-country result names
 * none (ruling 2 on #362).
 */
function composeNearNote(screen: VerdictScreen, compared: ReckonedComparison<PackageTypes>, nearest: string | null): string {
  if (nearest === null) return "";
  const named = compared.inView.results.find((r) => r.route.id === nearest);
  if (!named) throw new Error(`the results hold no nearest route ${nearest}`);
  const country = compared.layout.kind === "countries" ? phraseOf(named.country) : undefined;
  const money = findRouteStanding(compared.layout, named.route.id).shortfall;
  if (money) return sayShortfallHeadline(composePrintedShortfall(screen.dataset, money), country);
  if (named.gap_points) return sayPointsAwayLine(named.gap_points, country);
  return "";
}

/** A headline's words with the nearest route's gap stressed after them, where
 * there is one. */
function stressNearNote(headline: string, note: string): Headline {
  return note ? { headline, emphasis: note } : { headline };
}

/** The written state's words, for the key the layout's headline carries. */
function composeWrittenStateHeadline(screen: VerdictScreen, writtenStateKey: WrittenStateKey<PackageTypes>): Headline {
  const writtenState = composeWrittenState(screen.dataset, writtenStateKey);
  return { headline: writtenState.headline, writtenState };
}

/**
 * The headline of a comparison, in words, of the kind the layout reckoned
 * (#314): the written state; their rules met under an open question,
 * which is not "nothing open" — the doubt is the notice's business — the
 * nearest within reach stressed; the steps, and the step the list offers
 * first by its card's title; nothing open, with what to do next as part
 * of the one line; or the open routes, the nearest within reach stressed.
 */
export function composeComparedHeadline(screen: VerdictScreen, compared: ReckonedComparison<PackageTypes>): Headline {
  const reckoned = compared.layout.headline;
  switch (reckoned.kind) {
    case "written-state":
      return composeWrittenStateHeadline(screen, reckoned.writtenStateKey);
    case "unsettled":
      return stressNearNote(sayUnsettledHeadline(reckoned.routes), composeNearNote(screen, compared, reckoned.nearest));
    case "steps": {
      const step = findStep(compared, reckoned.nearest);
      const nearest = composeStepTitle(screen, { step, place: findFirstPlaceOfStep(compared.layout, reckoned.nearest) });
      return { headline: sayStepsWouldChangeHeadline(reckoned.steps), nearest };
    }
    case "nothing-open":
      return { headline: NOTHING_OPEN_HEADLINE, explore: reckoned.explore };
    case "open":
      return stressNearNote(sayRoutesOpenHeadline(reckoned.routes, reckoned.countries), composeNearNote(screen, compared, reckoned.nearest));
  }
}
