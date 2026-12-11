import { describe, expect, it } from "vitest";
import {
  SCREEN_PLACE_PHRASES, screenPlacePhrasesIn, textsCheckedForScreenPlace, type CheckedText,
} from "permit-rulebook-data";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { DEFAULT_PASSPORT, listNoticePassports, sayResultsWhere, listUnknowingWalks, listWalks } from "./reader-pages.js";
import { readPlainText } from "./text-of.js";
import { listEveryDrawnRoute, composeVerdictFor, dropGlosses } from "./verdict-cards.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** Markup a reader is shown, and where it was read. */
interface DrawnMarkup {
  where: string;
  html: string;
}

/** Each phrase of the declared screen-place set the markup carries, by where it was read. */
const listScreenPlacePhrases = (markup: DrawnMarkup[]): string[] =>
  markup.flatMap(({ where, html }) => screenPlacePhrasesIn(readPlainText(html)).map((phrase) => `${where}: ${phrase}`));

/** The texts the data's screen-place check reads that `holder` holds. */
const listCheckedTextsHeldBy = (holder: CheckedText["holder"]): string[] =>
  textsCheckedForScreenPlace(SHIPPED_DATASET).filter((t) => t.holder === holder).map((t) => t.text);

/** The notices and route cards drawn at the end of every destination under
 * every situation: with a passport no Notice names, with each passport a
 * Notice names, and answering "I don't know" wherever a question offers it. */
function drawResultNoticesAndCards(): DrawnMarkup[] {
  const walksTaken = [...[DEFAULT_PASSPORT, ...listNoticePassports()].flatMap((passport) => listWalks(passport)), ...listUnknowingWalks()];
  return walksTaken.map((walk) => {
    const verdict = composeVerdictFor(walk.answers);
    return { where: sayResultsWhere(walk), html: verdict.notices + listEveryDrawnRoute(verdict).map((r) => r.html).join("") };
  });
}

/**
 * No sentence a reader is shown points at a place on the screen
 * (OytunOnal/permit-rulebook#409): a route page has no answer, no questions
 * and no routes above or below it, so the dataset's words, drawn there and on
 * a result screen, carry no phrase of the set the data package declares.
 */
describe("the screens a reader sees point at no place on the screen", () => {
  it("finds no phrase of the declared set on any route page", () => {
    expect(SCREEN_PLACE_PHRASES.length, "a set to look for").toBeGreaterThan(0);
    const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE).map((p) => ({ where: p.path, html: p.html }));
    expect(pages.length, "a page for every route").toBe(SHIPPED_DATASET.countries.flatMap((c) => c.routes).length);
    expect(listScreenPlacePhrases(pages)).toEqual([]);
  });

  it("finds no phrase of the declared set in the notices and route cards of the walks' results", () => {
    const noticesAndCards = drawResultNoticesAndCards();
    const drawnText = dropGlosses(noticesAndCards.map((s) => s.html).join(""));
    expect(listCheckedTextsHeldBy("notice").filter((t) => !drawnText.includes(t)), "a notice's title or body the results never draw").toEqual([]);
    expect(listCheckedTextsHeldBy("statement").filter((t) => drawnText.includes(t)).length, "route statements the results draw").toBeGreaterThan(0);
    expect(listScreenPlacePhrases(noticesAndCards)).toEqual([]);
  });
});
