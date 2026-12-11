import { describe, expect, it } from "vitest";
import { routeStatements, type Profile, type Route } from "permit-rulebook-data";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { findRoute } from "./route-of.js";
import { readDrawnRoute, composeVerdictFor, dropGlosses } from "./verdict-cards.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

// The route whose caveat the IND writes about Turkish passports alone.
const ORIENTATION_YEAR = "nl-orientation-year";

/** The orientation year's caveat about Turkish passports, as the dataset
 * writes it. */
const readTurkishCaveat = (): string =>
  routeStatements(findRoute(SHIPPED_DATASET, ORIENTATION_YEAR))
    .find((s) => s.id === "turkish-citizens-differ")!.text;

/** A graduate of a Dutch university looking for work in the Netherlands,
 * with the passport these answers name, or none declared. */
const makeGraduate = (passport?: string): Profile => ({
  destination: "nl", situation: "offer", nl_recent_grad: "yes",
  ...(passport ? { citizenship: passport } : {}),
});

/** The orientation year's card on this reader's verdict, read without the
 * explainers. */
const drawCard = (answers: Profile): string => dropGlosses(readDrawnRoute(composeVerdictFor(answers), ORIENTATION_YEAR));

/**
 * A Passport-only statement on the screens a reader sees
 * (OytunOnal/permit-rulebook#407): the IND's caveat about Turkish passports
 * reaches a Turkish reader and a reader who has not said which passport they
 * hold, never a reader who declared another one; the route page, which has no
 * reader, shows it to everyone.
 */
describe("the orientation year's caveat about Turkish passports", () => {
  it("is not on a Brazilian reader's card", () => {
    expect(drawCard(makeGraduate("BR"))).not.toContain(readTurkishCaveat());
  });

  it("is on a Turkish reader's card", () => {
    expect(drawCard(makeGraduate("TR"))).toContain(readTurkishCaveat());
  });

  it("is on the card of a reader who has not declared a passport", () => {
    expect(drawCard(makeGraduate())).toContain(readTurkishCaveat());
  });

  it("is on the orientation-year route page", () => {
    const pages = makeRoutePages(SHIPPED_DATASET, PINNED_WATCH_STATE).filter((p) => (p.json.route as Route).id === ORIENTATION_YEAR);
    expect(pages.length).toBe(1);
    expect(dropGlosses(pages[0]!.html)).toContain(readTurkishCaveat());
  });
});
