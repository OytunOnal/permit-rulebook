import { describe, expect, it } from "vitest";
import { fieldOptions, matchOptions, remainingQuestions } from "permit-rulebook-data";
import { sayMatchesHighlightedLine } from "../src/lib/copy/interview.js";
import { QUERY_MAX_LENGTH, createCountrySearch, type SearchView } from "../src/lib/country-search/country-search.js";
import { drawQuestionCard } from "../src/lib/interview-screen/interview-screen.js";
import { makeSeededRandom } from "./seeded-random.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

const countries = fieldOptions(SHIPPED_DATASET, "citizenship");

/** A search over the passports that keeps what it commits. */
function makeSearchKeepingCommits() {
  const commits: Array<{ value: string; label: string }> = [];
  const search = createCountrySearch(countries, { chosen: undefined, classed: null }, (value, label) => {
    commits.push({ value, label });
  });
  const press = (key: string) => search.pressKey({ key, isComposing: false });
  return { search, commits, press };
}

/** The rows a view draws, each by its id and its value, in order. */
const listRows = (view: SearchView): Array<{ id: string; value: string }> =>
  [...view.listHtml.matchAll(/<button[^>]*role="option" id="([^"]*)"[^>]*data-value="([^"]*)"/g)]
    .map(([, id, value]) => ({ id, value }));

/** The value of the row the view highlights, if any. */
const findHighlighted = (view: SearchView): string | undefined =>
  listRows(view).find((row) => row.id === view.activeRowId)?.value;

/** Type a needle, then press these keys. Returns what was committed and on
 * which key, if anything, and the view standing when it was. */
function typeThenPress(query: string, keys: string[]) {
  const { search, commits, press } = makeSearchKeepingCommits();
  let view = search.typeQuery(query);
  for (const key of keys) {
    const outcome = press(key);
    if (commits.length) return { commit: commits[0], committedOn: key, view, commits };
    if (outcome.view) view = outcome.view;
  }
  return { commit: undefined, committedOn: undefined, view, commits };
}

function expectCommitEqualsHighlightOverRandomNeedles() {
  const rand = makeSeededRandom(1861);
  const keys = ["ArrowDown", "ArrowUp", "ArrowDown", "Home", "End", "ArrowUp"];
  for (let i = 0; i < 400; i++) {
    // A needle a person would plausibly type: a prefix of some country name.
    const name = countries[Math.floor(rand() * countries.length)].label;
    const query = name.slice(0, 1 + Math.floor(rand() * name.length));
    const sequence: string[] = [];
    for (let k = 0; k < Math.floor(rand() * 5); k++)
      sequence.push(keys[Math.floor(rand() * keys.length)]);
    sequence.push("Enter");

    const { commit, committedOn, view, commits } = typeThenPress(query, sequence);
    const said = `"${query}" + ${sequence.join(",")}`;
    expect(commit?.value, said).toBe(findHighlighted(view));
    expect(commit, said).toBeDefined(); // a typed needle always has a highlight
    // And nothing else: one commit, by Enter, under the option's own name.
    expect(committedOn, said).toBe("Enter");
    expect(commits, said).toHaveLength(1);
    expect(commit!.label, said).toBe(countries.find((o) => o.value === commit!.value)!.label);
  }
}

function expectUntouchedBoxHighlightsNothing() {
  const { search, commits, press } = makeSearchKeepingCommits();
  expect(search.typeQuery("").activeRowId).toBeNull();
  press("Enter");
  expect(commits).toEqual([]);
  expect(press("ArrowDown").view?.activeRowId).toBeNull();
}

function expectHighlightStaysOnTheList() {
  const rand = makeSeededRandom(4242);
  for (let i = 0; i < 200; i++) {
    const { search, press } = makeSearchKeepingCommits();
    let view = search.typeQuery("an");
    for (let k = 0; k < 20; k++)
      view = press(rand() < 0.5 ? "ArrowDown" : "ArrowUp").view ?? view;
    expect(listRows(view).findIndex((row) => row.id === view.activeRowId)).toBeGreaterThanOrEqual(0);
    expect(findHighlighted(view)).toBeDefined();
  }
}

function expectRetypingReturnsHighlightToTop() {
  const { search, press } = makeSearchKeepingCommits();
  search.typeQuery("niger");
  const moved = press("ArrowDown").view!;
  expect(listRows(moved).findIndex((row) => row.id === moved.activeRowId)).toBe(1);
  // Typing re-ranks the list, and the highlight returns to the top.
  const view = search.typeQuery("nigeria");
  expect(view.activeRowId).toBe(listRows(view)[0].id);
  expect(findHighlighted(view)).toBe("NG");
}

describe("invariant: the committed country equals the highlighted option", () => {
  it("holds over random typed prefixes and arrow-key sequences", expectCommitEqualsHighlightOverRandomNeedles);

  it("↓ once from a fresh needle commits the SECOND row, not the first", () => {
    // "niger" + ↓ + Enter records the second row, which is what a person who
    // pressed ↓ once is looking at.
    const { commit } = typeThenPress("niger", ["ArrowDown", "Enter"]);
    expect(matchOptions(countries, "niger").slice(0, 2).map((o) => o.value)).toEqual(["NE", "NG"]);
    expect(commit!.value).toBe("NG");
  });

  it("Enter with no arrow key takes the exact match", () => {
    expect(typeThenPress("niger", ["Enter"]).commit!.value).toBe("NE");
    expect(typeThenPress("sudan", ["Enter"]).commit!.value).toBe("SD");
    expect(typeThenPress("sudan", ["ArrowDown", "Enter"]).commit!.value).toBe("SS");
  });

  it("Escape closes the list and commits nothing", () => {
    const { commit, view } = typeThenPress("germany", ["Escape", "Enter"]);
    expect(commit).toBeUndefined();
    expect(view.expanded).toBe(false);
    expect(findHighlighted(view)).toBeUndefined();
  });

  it("an untouched box highlights nothing, so a habitual Enter answers nothing", expectUntouchedBoxHighlightsNothing);

  it("the highlight never runs off either end of the list", expectHighlightStaysOnTheList);

  it("a needle that matches nothing has nothing to commit", () => {
    const { search, commits, press } = makeSearchKeepingCommits();
    expect(listRows(search.typeQuery("zzzz"))).toEqual([]);
    press("Enter");
    expect(commits).toEqual([]);
    expect(press("ArrowDown").view?.activeRowId).toBeNull(); // no rows: nothing to highlight
  });

  it("typing again re-ranks the list and returns the highlight to the top of it", expectRetypingReturnsHighlightToTop);
});

function expectTypingDrawsRankedRows() {
  const { search, commits } = makeSearchKeepingCommits();
  const view = search.typeQuery("niger");
  expect(listRows(view).map((row) => row.value)).toEqual(["NE", "NG"]);
  expect(findHighlighted(view)).toBe("NE");
  expect(view.expanded).toBe(true);
  expect(view.status).toBe(sayMatchesHighlightedLine(2, countries.find((o) => o.value === "NE")!.label));
  expect(commits).toEqual([]);
}

function expectArrowsMoveHighlightAndCommitNothing() {
  const { search, commits, press } = makeSearchKeepingCommits();
  search.typeQuery("niger");
  const down = press("ArrowDown");
  expect(down.handled).toBe(true);
  expect(findHighlighted(down.view!)).toBe("NG");
  expect(down.view!.expanded).toBe(true);
  const up = press("ArrowUp");
  expect(up.handled).toBe(true);
  expect(findHighlighted(up.view!)).toBe("NE");
  expect(commits).toEqual([]);
}

function expectHomeAndEndReachTheEndsOnceHighlighted() {
  const { search, commits, press } = makeSearchKeepingCommits();
  expect(press("Home")).toEqual({ handled: false, view: null });
  expect(press("End")).toEqual({ handled: false, view: null });
  const rows = listRows(search.typeQuery("an"));
  expect(press("End").view!.activeRowId).toBe(rows[rows.length - 1].id);
  expect(press("Home").view!.activeRowId).toBe(rows[0].id);
  expect(commits).toEqual([]);
}

function expectEscapeClosesTheList() {
  const { search, commits, press } = makeSearchKeepingCommits();
  search.typeQuery("germany");
  const escaped = press("Escape");
  expect(escaped.handled).toBe(true);
  expect(escaped.view).toMatchObject({ expanded: false, activeRowId: null, status: "" });
  expect(commits).toEqual([]);
}

describe("the search's controller, through createCountrySearch", () => {
  it("typing draws the ranked rows, highlights the first and counts them in the status", expectTypingDrawsRankedRows);

  it("ArrowDown and ArrowUp move the highlight, are handled, and commit nothing", expectArrowsMoveHighlightAndCommitNothing);

  it("Home and End go to the first and last rows once a row is highlighted, and are the caret's before", expectHomeAndEndReachTheEndsOnceHighlighted);

  it("Enter commits the highlighted row with its label, and leaves the view to the next screen", () => {
    const { search, commits, press } = makeSearchKeepingCommits();
    search.typeQuery("niger");
    press("ArrowDown");
    expect(press("Enter")).toEqual({ handled: true, view: null });
    expect(commits).toEqual([{ value: "NG", label: "Nigeria" }]);
  });

  it("Escape closes the list: nothing highlighted, nothing announced, nothing committed", expectEscapeClosesTheList);

  it("an IME's composing Enter is the IME's: not handled, nothing committed", () => {
    const { search, commits } = makeSearchKeepingCommits();
    search.typeQuery("niger");
    expect(search.pressKey({ key: "Enter", isComposing: true })).toEqual({ handled: false, view: null });
    expect(commits).toEqual([]);
  });

  it("a key that is not the search's is left to the box", () => {
    const { search, press } = makeSearchKeepingCommits();
    search.typeQuery("niger");
    expect(press("a")).toEqual({ handled: false, view: null });
  });

  it("a click commits the clicked row with its label, whatever is highlighted", () => {
    const { search, commits } = makeSearchKeepingCommits();
    search.typeQuery("niger");
    search.clickRow("NG");
    expect(commits).toEqual([{ value: "NG", label: "Nigeria" }]);
  });
});

describe("the search is bounded by length (#25)", () => {
  it("a query is cut to the cap before anything matches it", () => {
    // Past the cap, "zzz" would leave nothing to match; cut, the needle is the
    // name and its padding.
    const overlong = "Germany".padEnd(QUERY_MAX_LENGTH, " ") + "zzz";
    expect(matchOptions(countries, overlong)).toEqual([]);
    const { search } = makeSearchKeepingCommits();
    expect(findHighlighted(search.typeQuery(overlong))).toBe("DE");
  });

  it("the cap still fits every name a country is found by", () => {
    for (const o of countries)
      for (const name of [o.label, ...(o.aliases ?? [])])
        expect(name.length, name).toBeLessThanOrEqual(QUERY_MAX_LENGTH);
  });

  it("the box takes no more than the cap", () => {
    const question = remainingQuestions(SHIPPED_DATASET, {}).find((q) => q.field === "citizenship")!;
    const html = drawQuestionCard({ dataset: SHIPPED_DATASET, question, answers: {}, asked: [], editing: null, total: 12 });
    expect(html).toMatch(new RegExp(`id="cfilter"[^>]*maxlength="${QUERY_MAX_LENGTH}"`));
  });
});
