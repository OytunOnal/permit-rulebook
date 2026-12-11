import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ESLint } from "eslint";
import { THE_WALKS_SUITE, walksPlugin } from "../eslint.config.mjs";
import { ARROW, FUNCTION, joinLines, projectRoot, makeRefusalReader, readRefusals, readRuleSetting } from "./code-to-lint.js";

/**
 * The lint refuses `errorsExpected` in a test (#353, ruling 7 on #288): the
 * walk fails on any page's error by itself, and only the walk's own suite
 * turns that off, to read its error cases. Read through ESLint's own API with
 * the project's config, so the rule cannot go quiet when its files drift.
 */

/** The rule's id in the project's config, which every case reads its messages by. */
const RULE = "walks/no-errors-expected";

/** A test file's path, as the project's config sees one. */
const A_TEST = "tests/a-browser-case.test.ts";

/** The rule's messages linted with the project's config with the rule forced on for the walk's own suite too. */
const refusalsForcedOnTheWalksSuite = makeRefusalReader(new ESLint({
  cwd: projectRoot,
  overrideConfig: { files: [THE_WALKS_SUITE], plugins: { walks: walksPlugin }, rules: { [RULE]: "error" } },
}));

describe("the lint on errorsExpected", () => {
  it("errorsExpected in a test file, as an object's key or as a member, is an error naming the walk's own suite", async () => {
    expect(await readRuleSetting(A_TEST, RULE), `the config runs no ${RULE} on ${A_TEST}`).toEqual([2]);
    const refused = await readRefusals(joinLines(
      `declare ${FUNCTION} walkSite(walk: object, walker: () ${ARROW} Promise<void>): Promise<void>;`,
      `export const quoted = () ${ARROW} walkSite({ "errorsExpected": true }, async () ${ARROW} {});`,
      "export const walk = { screen: 390, errorsExpected: true };",
      "export const errorsExpected = false;",
      "export const shorthand = { errorsExpected };",
      `export const set = (w: { errorsExpected?: boolean }) ${ARROW} { w.errorsExpected = true; };`,
    ), A_TEST, RULE);
    expect(refused).toHaveLength(4);
    expect(refused[0]).toContain(THE_WALKS_SUITE);
  });

  it("the walk's own suite may pass it", async () => {
    expect(await readRuleSetting(THE_WALKS_SUITE, RULE), `the config runs ${RULE} on ${THE_WALKS_SUITE}`).toBeUndefined();
    const code = readFileSync(new URL(`../${THE_WALKS_SUITE}`, import.meta.url), "utf8");
    expect(await refusalsForcedOnTheWalksSuite(code, THE_WALKS_SUITE, RULE),
      "the rule, forced on, finds no errorsExpected in the walk's own suite").not.toEqual([]);
    expect(await readRefusals(code, THE_WALKS_SUITE, RULE)).toEqual([]);
  });
});
