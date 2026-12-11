// @level presentation
import { declaredPlace, joinOr, type Dataset } from "permit-rulebook-data";
import {
  sayRoutesInCountryWhereYouToldUs, sayRoutesInCountryYouAreNotLookingAt, sayRoutesNeed, sayRoutesNeedSeeStepsAbove,
} from "../../copy/verdict.js";
import { findCountry } from "../../countries.js";
import { escapeHtml } from "../../escape-html.js";
import { phraseAnswerRef } from "./answer-phrase.js";
import type { VerdictScreen } from "./card/cards.js";
import { findDrawnRoute, joinDrawnRoutes, type DrawnCards } from "./drawn-cards.js";
import type { AnswerRef, Fold } from "../reckon/reckon-verdict.js";

/** The path answers a fold's rows ask for, named by the dataset, each name
 * once: only the answers these rows still ask for, never a fixed list that
 * would name one the reader already declared. */
const namePathAnswers = (dataset: Dataset, answers: AnswerRef[]): string[] =>
  [...new Set(answers.map((a) => phraseAnswerRef(dataset, a)))];

function composeNeedsPathAnswersSummary(dataset: Dataset, fold: Extract<Fold, { kind: "needs-path-answers" }>): string {
  const pathAnswers = joinOr(namePathAnswers(dataset, fold.pathAnswers));
  return fold.pointsAtStepsAbove ? sayRoutesNeedSeeStepsAbove(fold.routes.length, pathAnswers) : sayRoutesNeed(fold.routes.length, pathAnswers);
}

/** The rows placed in another country, said by the country's name and, where
 * the reader declared one, the place they told us. */
function composeElsewhereSummary(screen: VerdictScreen, fold: Extract<Fold, { kind: "elsewhere" }>): string {
  const told = declaredPlace(screen.dataset, screen.answers) ?? null;
  const country = findCountry(screen.dataset, fold.country).name;
  return told
    ? sayRoutesInCountryWhereYouToldUs(fold.routes.length, country, told)
    : sayRoutesInCountryYouAreNotLookingAt(fold.routes.length, country);
}

function drawFold(screen: VerdictScreen, fold: Fold, cards: DrawnCards): string {
  if (fold.kind === "needs-path-answers")
    return `<details class="fold"${fold.opensByItself ? " open" : ""}>
          <summary>${escapeHtml(composeNeedsPathAnswersSummary(screen.dataset, fold))}</summary>
          <div class="fold-body">${joinDrawnRoutes(cards, fold.routes)}</div>
        </details>`;
  return `<details class="fold">
            <summary>${escapeHtml(composeElsewhereSummary(screen, fold))}</summary>
            <div class="fold-body">${joinDrawnRoutes(cards, fold.routes)}</div>
          </details>`;
}

/** The not-yet group's rows and folds, in the order the layout lists them:
 * each row its own drawn card, each fold under its summary line. */
export const drawNotYetItems = (screen: VerdictScreen, items: (string | Fold)[], cards: DrawnCards): string =>
  items.map((item) => (typeof item === "string" ? findDrawnRoute(cards, item) : drawFold(screen, item, cards))).join("");
