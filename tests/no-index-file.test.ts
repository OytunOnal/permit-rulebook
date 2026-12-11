import { describe, expect, it } from "vitest";
import { readRefusals, readRuleSetting } from "./code-to-lint.js";

/**
 * The lint refuses a file named `index` in the code and the scripts (#309,
 * rulings 2 and 3): a file is named for its main export, so a module's entry
 * says what it does. Read through ESLint's own API with the project's config,
 * so the rule cannot go quiet when its files drift.
 */

/** The rule's id in the project's config, which every case reads its messages by. */
const RULE = "names/no-index-file";

/** What the rule says, word for word (ruling 3). */
const REFUSAL = "Name the file for its main export, not `index` (ROADKEEPER_STANDARDS.md › Names).";

/** A module's entry, written as one line of code. */
const AN_ENTRY = "export const answer = 42;\n";

/** Files named `index` in the code and the scripts, each refused. */
const INDEX_FILES = [
  "src/lib/a-module/index.ts",
  "src/lib/a-module/inner/index.ts",
  "scripts/a-tool/index.mjs",
  "scripts/index.ts",
];

/** Files named for what they do, each passing. */
const NAMED_FILES = ["src/lib/a-module/a-module.ts", "scripts/a-tool/open-tool.mjs", "src/lib/a-module/indexes.ts"];

describe("the lint on files named index", () => {
  it("the config runs the rule on every file the cases lint", async () => {
    for (const filePath of [...INDEX_FILES, ...NAMED_FILES])
      expect(await readRuleSetting(filePath, RULE), `the config runs no ${RULE} on ${filePath}`).toEqual([2]);
  });

  it.each(INDEX_FILES)("%s is refused, the refusal naming the rule it breaks", async (filePath) => {
    expect(await readRefusals(AN_ENTRY, filePath, RULE)).toEqual([REFUSAL]);
  });

  it.each(NAMED_FILES)("%s, named for what it does, passes", async (filePath) => {
    expect(await readRefusals(AN_ENTRY, filePath, RULE)).toEqual([]);
  });

  it("a page named index is a route, outside the rule", async () => {
    expect(await readRuleSetting("src/pages/index.astro", RULE)).toBeUndefined();
    expect(await readRuleSetting("src/pages/[country]/index.astro", RULE)).toBeUndefined();
  });
});
