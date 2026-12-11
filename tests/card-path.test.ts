import { describe, expect, it } from "vitest";
import {
  fieldOptions, routeStatements, scopeLine, type Dataset, type Profile, type Route, type RouteStatement,
} from "permit-rulebook-data";
import { sayOtherPathNeedsLine, sayPathTakenLine } from "../src/lib/copy/verdict.js";
import { PERSONA_A } from "./personas.js";
import { readPlainText } from "./text-of.js";
import { findRoute } from "./route-of.js";
import { readCardBlocks, readDrawnRoute, findPlaced, composeVerdictFor, composeVerdictOn, dropGlosses } from "./verdict-cards.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * A result card says the path it went through (#315, seam 1 of #310): one
 * line per criterion whose paths the dataset names, under the title, in the
 * badge's words, then each other path's unmet rules in the not-yet rows' form
 * (rulings 3, 4 and 18 on #187 and #310); and an "Also required" item linked
 * to one path shows only when that path decided (ruling 5).
 */

/** The shortage Blue Card: degree or IT, persona A's met route. */
const SHORTAGE = "de-blue-card-shortage";
/** The orientation year: where you studied, with one path-linked item. */
const ORIENTATION = "nl-orientation-year";

/** The statements a route links to one of its paths, by the path's words; a
 * route with none fails the case. */
function findLinkedStatements(route: string, path: string): RouteStatement[] {
  const linked = routeStatements(findRoute(SHIPPED_DATASET, route)).filter((s) => s.path === path);
  if (!linked.length) throw new Error(`${route} links no item to ${path}`);
  return linked;
}

/** The "Also required" items a route links to one of its paths, as the dataset writes them. */
const listLinkedItems = (route: string, path: string): string[] => findLinkedStatements(route, path).map((s) => s.text);

/** The paths the cases name, by the dataset's words. */
const IT_PATH = "the IT-specialist path";
const RECOGNISED_PATH = "the recognised-degree path";  // the shortage Blue Card's other way in
const DUTCH_PATH = "the Dutch-institution path";  // the orientation year's first way in
const DESIGNATED_PATH = "the designated-foreign-institution path";  // its second
const VOCATIONAL_PATH = "the vocational path";  // the third path a written dataset adds

/** The two items the shortage Blue Card links to its IT-specialist path. */
const IT_PATH_ITEMS = listLinkedItems(SHORTAGE, IT_PATH);
/** The orientation year's one item for designated foreign institutions. */
const [DESIGNATED_ITEM] = listLinkedItems(ORIENTATION, DESIGNATED_PATH);

/** An answer's words, from the dataset: its button's label, and its short
 * phrase where it has one. */
function readAnswerLabels(field: string, value: string): { label: string; short: string } {
  const option = fieldOptions(SHIPPED_DATASET, field).find((o) => o.value === value);
  if (!option?.short) throw new Error(`${field} has no answer ${value} with a short phrase`);
  return { label: option.label, short: option.short };
}

/** The recognised-degree path's unmet rule for a degree not yet assessed, in the not-yet row's form. */
const RECOGNISED_PATH_UNMET = sayOtherPathNeedsLine(RECOGNISED_PATH, [
  { asks: readAnswerLabels("recognition_de", "recognized").short, declared: readAnswerLabels("recognition_de", "not_assessed").label },
]);

/** A card's markup, without the abbreviations' explainers. */
const drawCard = (data: Dataset, answers: Profile, route: string): string =>
  dropGlosses(readDrawnRoute(composeVerdictOn(data, answers), route));

/** The path lines a card draws, as text, one per marked criterion. */
const readPathLines = (html: string): string[] =>
  [...html.matchAll(/<div class="path">[\s\S]*?<\/div>/g)].map((m) => readPlainText(m[0]));

/** The "Also required" blocks of a card, as text. */
const readAlsoRequired = (html: string): string => readPlainText(readCardBlocks(html, "preconditions", "preconditions asked"));

/** The shipped dataset with a third path on the shortage Blue Card's degree-or-IT criterion. */
function addThirdShortagePath(): Dataset {
  const written = structuredClone(SHIPPED_DATASET);
  const route = findRoute(written, SHORTAGE);
  const marked = route.criteria.find((c) => c.op === "any" && c.paths.some((p) => p.subject !== undefined));
  if (marked?.op !== "any") throw new Error("the shortage Blue Card has no marked criterion");
  marked.paths.push({
    label: "vocational qualification", subject: VOCATIONAL_PATH,
    criteria: [{ field: "qualification", op: "eq", value: "vocational" }],
  });
  return written;
}

/** The shipped dataset with the open question the Algerian talent routes
 * carry put over the shortage Blue Card for persona A's Turkish passport. */
function putOpenQuestionOverShortage(): Dataset {
  const written = structuredClone(SHIPPED_DATASET);
  const shipped = written.notices?.find((n) => n.kind === "open-question");
  if (!shipped) throw new Error("the dataset carries no open question to copy");
  written.notices?.push({
    ...structuredClone(shipped), id: "written-open-question",
    when: { field: "citizenship", op: "eq", value: "TR" }, routes: [SHORTAGE],
  });
  return written;
}

describe("a card under \"unsettled for your passport\" names its path in the badge's words", () => {
  it("an open question over the shortage Blue Card, on a written dataset: \"Rules met through …\"", () => {
    const written = putOpenQuestionOverShortage();
    expect(findPlaced(composeVerdictOn(written, PERSONA_A), SHORTAGE)?.kind).toBe("unsettled");
    expect(readPathLines(drawCard(written, PERSONA_A, SHORTAGE))).toEqual([
      `${sayPathTakenLine("rules-met", IT_PATH)} ${RECOGNISED_PATH_UNMET}`,
    ]);
  });
});

describe("a full card says the path it went through", () => {
  it("persona A, not yet assessed, on the met band: met through the IT-specialist path, the recognised-degree path's unmet rule after it, the two IT items kept", () => {
    const card = drawCard(SHIPPED_DATASET, PERSONA_A, SHORTAGE);
    expect(findPlaced(composeVerdictFor(PERSONA_A), SHORTAGE)?.kind).toBe("open");
    expect(readPathLines(card)).toEqual([`${sayPathTakenLine("met", IT_PATH)} ${RECOGNISED_PATH_UNMET}`]);
    for (const item of IT_PATH_ITEMS) expect(readAlsoRequired(card)).toContain(item);
    // Under the title, ahead of the route's summary.
    expect(card.indexOf('<div class="path">')).toBeGreaterThan(card.indexOf("</h3>"));
    expect(card.indexOf('<div class="path">')).toBeLessThan(card.indexOf('<p class="why">'));
  });

  it("persona A, fully recognised: met through the recognised-degree path, both paths met so one sentence only, the IT items gone", () => {
    const answers = { ...PERSONA_A, recognition_de: "recognized" };
    const card = drawCard(SHIPPED_DATASET, answers, SHORTAGE);
    for (const item of IT_PATH_ITEMS) expect(readPlainText(card)).not.toContain(item);
    expect(readPathLines(card)).toEqual([sayPathTakenLine("met", RECOGNISED_PATH)]);
  });

  it("persona A on the lowest band, a card short on a figure: \"Through …\", whatever its badge says", () => {
    const answers = { ...PERSONA_A, salary_eur_year: "band_0" };
    const card = drawCard(SHIPPED_DATASET, answers, SHORTAGE);
    expect(findPlaced(composeVerdictFor(answers), SHORTAGE)?.kind).toBe("within-reach");
    expect(readPathLines(card)).toEqual([`${sayPathTakenLine("short", IT_PATH)} ${RECOGNISED_PATH_UNMET}`]);
  });

  it("a criterion with three paths, on a written dataset: each other path states its unmet rule in turn", () => {
    const card = drawCard(addThirdShortagePath(), PERSONA_A, SHORTAGE);
    const vocationalUnmet = sayOtherPathNeedsLine(VOCATIONAL_PATH, [
      { asks: readAnswerLabels("qualification", "vocational").short, declared: readAnswerLabels("qualification", "degree").label },
    ]);
    expect(readPathLines(card)).toEqual([`${sayPathTakenLine("met", IT_PATH)} ${RECOGNISED_PATH_UNMET} ${vocationalUnmet}`]);
  });
});

describe("an \"Also required\" item linked to a path shows only when that path decided", () => {
  it("the orientation year's linked item shows when the designated-foreign-institution path decided, and drops when the Dutch-institution path did", () => {
    const reader: Profile = { destination: "nl", citizenship: "IN", nl_recent_grad: "no", top200_grad: "yes" };
    const dutch = drawCard(SHIPPED_DATASET, { ...reader, nl_recent_grad: "yes" }, ORIENTATION);
    expect(readPlainText(dutch)).not.toContain(DESIGNATED_ITEM);
    expect(readPathLines(dutch)).toEqual([sayPathTakenLine("met", DUTCH_PATH)]);

    const designated = drawCard(SHIPPED_DATASET, reader, ORIENTATION);
    expect(readAlsoRequired(designated)).toContain(DESIGNATED_ITEM);
    const dutchUnmet = sayOtherPathNeedsLine(DUTCH_PATH, [
      { asks: readAnswerLabels("nl_recent_grad", "yes").short, declared: readAnswerLabels("nl_recent_grad", "no").label },
    ]);
    expect(readPathLines(designated)).toEqual([`${sayPathTakenLine("met", DESIGNATED_PATH)} ${dutchUnmet}`]);
  });

  it("a not-yet row carries no path line, and keeps a path-linked item as written", () => {
    const answers = { ...PERSONA_A, occupation_it: "no" };
    expect(findPlaced(composeVerdictFor(answers), SHORTAGE)?.kind).toBe("not-yet");
    const row = drawCard(SHIPPED_DATASET, answers, SHORTAGE);
    expect(readPathLines(row)).toEqual([]);
    for (const item of IT_PATH_ITEMS) expect(readAlsoRequired(row)).toContain(item);
  });
});

/** A card's scope line, as text. */
const readScope = (card: string): string => readPlainText(readCardBlocks(card, "scoped"));
/** A card's source list, as text. */
const readSources = (card: string): string => readPlainText(readCardBlocks(card, "sources"));

describe("an item a card drops is gone from its scope line's count and its source list too (ruling 5)", () => {
  const shortage = findRoute(SHIPPED_DATASET, SHORTAGE);
  const dropped = findLinkedStatements(SHORTAGE, IT_PATH);
  const quotes = dropped.map((s) => s.source?.quote ?? "");
  /** The shortage Blue Card as a card met through the recognised-degree path states it. */
  const asStated: Route = { ...shortage, statements: routeStatements(shortage).filter((s) => !dropped.includes(s)) };

  it("persona A, not yet assessed: the IT path decided, so its items' count and quotes stand", () => {
    expect(quotes.every((q) => q !== ""), "precondition: each IT item stands on a quote").toBe(true);
    const card = drawCard(SHIPPED_DATASET, PERSONA_A, SHORTAGE);
    expect(readScope(card)).toContain(scopeLine(shortage, { reader: "answered", profile: PERSONA_A }));
    for (const quote of quotes) expect(readSources(card)).toContain(quote);
  });

  it("persona A, fully recognised: the scope line does not count the dropped IT items, and the source list carries none of their quotes", () => {
    const recognised = { ...PERSONA_A, recognition_de: "recognized" };
    const counted = scopeLine(asStated, { reader: "answered", profile: recognised });
    expect(counted, "precondition: the IT items are counted on the route")
      .not.toBe(scopeLine(shortage, { reader: "answered", profile: recognised }));
    const card = drawCard(SHIPPED_DATASET, recognised, SHORTAGE);
    expect(readScope(card)).toContain(counted);
    for (const quote of quotes) expect(readSources(card)).not.toContain(quote);
  });
});
