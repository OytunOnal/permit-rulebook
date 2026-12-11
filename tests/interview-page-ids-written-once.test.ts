import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { COUNTRY_SEARCH_IDS } from "../src/lib/country-search/country-search.js";
import { STAMP_IDS } from "../src/lib/identity.js";
import { INTERVIEW_PAGE_IDS } from "../src/lib/interview-page-ids.js";
import { EXIT_IDS } from "../src/lib/interview-screen/interview-screen.js";

/**
 * Each id the interview reads is written once, in its owner: the page's own in
 * `interview-page-ids.ts`, the stamp's in `identity.ts` (#498, Q507, Q514), the
 * question card's exits in `interview-screen/interview-screen.ts` and the search's in its markup (Q529, Q530).
 * Code names them from there and the lint refuses a typed lookup (Q520); a
 * stylesheet no test can run, so its `#id` selectors are read from the source
 * sheets here, and each must name an id an owner exports. A renamed id would
 * otherwise drop its rule without a word.
 */

/** The source folder, whose stylesheets are read as written: the built ones are minified together. */
const SOURCE = new URL("../src/", import.meta.url);

/** The stylesheet the interview's own ids are drawn by: the scan has not read the source sheets without it. */
const THE_INTERVIEW_STYLESHEET = "lib/interview/interview.css";

/** Every stylesheet under `src/`, by its path from there. */
const listSourceStylesheets = (): string[] =>
  readdirSync(SOURCE, { recursive: true, encoding: "utf8" })
    .map((path) => path.split("\\").join("/"))
    .filter((path) => path.endsWith(".css"));

/**
 * Every id a stylesheet's selectors name. Only a rule's prelude is read, the
 * text before its `{` back to the last `}` or `;`, so a colour such as `#fff`
 * in a declaration is no id; a comment, an attribute selector and a quoted
 * string are taken out first.
 */
const listIdsSelected = (css: string): string[] =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").split("{").slice(0, -1)
    .map((before) => before.split(/[;}]/).pop()!.replace(/\[[^\]]*\]|"[^"]*"|'[^']*'/g, ""))
    .flatMap((prelude) => [...prelude.matchAll(/#(-?[A-Za-z_][\w-]*)/g)].map((id) => id[1]!));

describe("each id the interview reads is written once", () => {
  it("every #id a source stylesheet selects is one an owner exports", () => {
    const owned = new Set<string>([INTERVIEW_PAGE_IDS, STAMP_IDS, EXIT_IDS, COUNTRY_SEARCH_IDS]
      .flatMap((owner): string[] => Object.values(owner)));
    const sheets = listSourceStylesheets();
    expect(sheets, "precondition: the scan reads the interview's stylesheet").toContain(THE_INTERVIEW_STYLESHEET);
    const selected = sheets.flatMap((sheet) =>
      listIdsSelected(readFileSync(new URL(sheet, SOURCE), "utf8")).map((id) => ({ sheet, id })));
    expect(selected.length, "precondition: the source stylesheets select by id").toBeGreaterThan(0);
    const unowned = selected.filter(({ id }) => !owned.has(id)).map(({ sheet, id }) => `${sheet}: #${id}`);
    expect(unowned, "a stylesheet selects an id no owner exports").toEqual([]);
  });
});
