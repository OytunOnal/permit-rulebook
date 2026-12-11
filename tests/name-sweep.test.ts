import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { makeRoutePages } from "../src/lib/route-page/make-route-page.js";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DISCLAIMER, PRODUCT_NAME, TAGLINE } from "../src/lib/copy/frame.js";
import { drawHomeDocument } from "./reader-pages.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { readText } from "./read-text.js";

/**
 * s6 decision 1 — the name changed in one sweep, and nothing user-facing may
 * still say the working name.
 *
 * It is checked by grep, not by eye, so this is a grep, run over what
 * `git ls-files` tracks in both repositories. What it does NOT read is stated
 * in its name and enforced below, because each exclusion is a decision
 * someone could otherwise quietly widen:
 *
 *   · `GLOSSARY.md` and everything
 *     under `docs/roadkeeper/**` are the project's own record of itself, not
 *     strings a reader of the product ever sees;
 *   · git history itself, which is the point of having it.
 *
 * Everything else — every page, every library, every README, both package
 * manifests, the workflows, the schema, the issue templates — is in scope.
 */

const resolveHere = (url: string): string =>
  fileURLToPath(new URL(url, import.meta.url)).replace(/[\\/]+$/, "");

/**
 * The two working copies. The data repository is found the way the site itself
 * finds it — through the `file:` dependency that `npm install` linked — rather
 * than by guessing at a sibling directory: in CI the two are checked out where
 * the workflow puts them, and a test that assumes a sibling directory by name fails
 * there for a reason that has nothing to do with the name.
 */
const REPOS = {
  "permit-rulebook": resolveHere(".."),
  "permit-rulebook-data": dirname(fileURLToPath(
    new URL("../node_modules/permit-rulebook-data/package.json", import.meta.url),
  )),
};

/**
 * The paths the sweep does not reach, said once so the exclusion cannot drift.
 * A directory name on disk is not a user-facing string: decision 1 renames the
 * product, and the human renames the repositories on GitHub — so the `file:` path
 * in a package manifest is a path, not a name, and is excluded by that rule
 * rather than by an oversight.
 */
const HISTORY = ["GLOSSARY.md"];

/** Directory and filename prefixes that are records of what happened, not
 * strings a reader of the product meets. Each is named in the describe() below,
 * so the two lists cannot drift apart unseen. */
const HISTORY_PREFIXES = ["docs/roadkeeper/", "docs/adr/", "data/verify-"];

const isHistory = (file: string): boolean =>
  HISTORY_PREFIXES.some((prefix) => file.startsWith(prefix)) || HISTORY.includes(file);

/**
 * Every file the repository will carry, not only the ones it already carries.
 *
 * `git ls-files` alone lists the index, so a file not yet added would go
 * unread and turn the gate red only on the commit that adds it.
 * `--others --exclude-standard` adds what is new and still honours .gitignore,
 * so `node_modules` and `dist` stay out.
 */
const listRepoFiles = (repo: string): string[] =>
  execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: repo, encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
  }).split("\n").map((l) => l.trim()).filter(Boolean);

/** A file of `repo`'s, matched the way a person reads it. */
const read = (repo: string, file: string): string => readText(`${repo}/${file}`);

/** A sentence wrapped across two lines of prose is still the sentence. */
const readFlowed = (repo: string, file: string): string => read(repo, file).replace(/\s+/g, " ");

// The product's working names, in any spacing or case: the strings the rename of decision 1 retired.
const WORKING_NAME = /visa[\s_-]?navigator|visa[\s_-]?rules/i;

/**
 * The directory the data package sits in on disk, read from the manifest that
 * points at it rather than typed here.
 *
 * Decision 1 renames the product, and the folders on disk are the human's, so
 * the dependency path may name the old directory. That is a path, not a name a
 * reader meets, and it is exempt for that reason. Read rather than written
 * because a gate that has to spell the thing it forbids is a gate that reports
 * itself.
 */
const DEPENDENCY_PATH: string = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).dependencies["permit-rulebook-data"].replace(/^file:/, "");

/** The directory's own name, without the `../`. */
const DEPENDENCY_DIR = DEPENDENCY_PATH.replace(/^(\.\.\/)+/, "");

/**
 * The two lines that may name the directory on disk, each because it IS the
 * path and not a name a reader meets — and no others: stripping the directory
 * from every line would be a blanket exemption wearing the shape of a rule.
 * The folder rename that would end them is the human's.
 */
const isTheDependencyPath = (file: string, line: string): boolean => {
  const bare = line.split(DEPENDENCY_PATH).join(" ").split(DEPENDENCY_DIR).join(" ");
  if (WORKING_NAME.test(bare)) return false;
  // The manifest's own `file:` dependency — the one fact that fixes the
  // directory's name for everything else — and the lock file npm derives from
  // it, which nobody writes by hand.
  if (file === "package.json" && /"permit-rulebook-data":\s*"file:/.test(line)) return true;
  if (file === "package-lock.json") return true;
  // This file states the rule, so it has to be able to describe it.
  if (file === "tests/name-sweep.test.ts") return true;
  // The README's clone command, which has to put the data repository where the
  // manifest expects to find it.
  return file === "README.md" && line.startsWith("git clone ");
};

/**
 * The one line that may still carry the old name, identified by where it lives
 * and what it declares — never by quoting it, which would put the name in this
 * file and make the gate report itself.
 *
 * It is the browser key a record was written under before the rename. It is
 * read once, migrated on the first save and then removed, so a person who
 * answered questions yesterday still finds their record today; a name tidied at
 * the cost of a thirteen-question interview is not a tidier product.
 */
const isTheMigratedKey = (file: string, line: string): boolean =>
  file === "src/lib/record.ts" && /^export const LEGACY_STORAGE_KEY = /.test(line.trim());

/** Every line of `repo`'s files outside the excluded history that still carries the working name, with its file. */
function listOffenders(repo: string): string[] {
  const offenders: string[] = [];
  for (const file of listRepoFiles(repo)) {
    if (isHistory(file)) continue;
    // A deletion not yet staged is still listed, and has nothing left to say.
    if (!existsSync(`${repo}/${file}`)) continue;
    for (const line of read(repo, file).split("\n")) {
      if (!WORKING_NAME.test(line)) continue;
      if (isTheDependencyPath(file, line)) continue;
      if (isTheMigratedKey(file, line)) continue;
      offenders.push(`${file}: ${line.trim().slice(0, 120)}`);
    }
  }
  return offenders;
}

/** Checks the new name stands in the places decision 1 names: both manifests, both READMEs, a route page and the schema. */
function expectNewNameInDecisionOnesPlaces(): void {
  const site = REPOS["permit-rulebook"];
  const data = REPOS["permit-rulebook-data"];
  expect(JSON.parse(read(site, "package.json")).name).toBe("permit-rulebook");
  expect(JSON.parse(read(data, "package.json")).name).toBe("permit-rulebook-data");
  expect(readFlowed(site, "README.md")).toContain(PRODUCT_NAME);
  expect(readFlowed(data, "README.md")).toContain(PRODUCT_NAME);
  // The route pages, which the suite renders without a build.
  const page = makeRoutePages(dataset as unknown as Dataset, PINNED_WATCH_STATE)[0];
  expect(page.title).toContain(PRODUCT_NAME);
  expect(page.html).not.toMatch(WORKING_NAME);
  expect(JSON.parse(read(data, "schema/ruleset.schema.json")).title).toBe("Permit Rulebook dataset");
}

/** Checks the home page's title says the product's name and the page carries no working name. */
function expectNewNameOnTheHomePage(): void {
  // What the page's builder actually draws, not which identifier it happens
  // to use: a page could import PRODUCT_NAME and print nothing.
  const html = drawHomeDocument(PINNED_WATCH_STATE);
  expect(/<title>([^<]*)<\/title>/.exec(html)?.[1]).toContain(PRODUCT_NAME);
  expect(html).not.toMatch(WORKING_NAME);
}

/** Checks the tagline and the disclaimer have one source and both READMEs quote it. */
function expectTaglineAndDisclaimerQuotedFromOneSource(): void {
  const site = REPOS["permit-rulebook"];
  const data = REPOS["permit-rulebook-data"];
  for (const readme of [readFlowed(site, "README.md"), readFlowed(data, "README.md")]) {
    expect(readme).toContain(TAGLINE);
    expect(readme).toContain(DISCLAIMER);
  }
}

describe("s6 — the working name is gone from everything a reader can see (ledgers, GLOSSARY.md, docs/roadkeeper, docs/adr, data/verify-* and git history excluded by name)", () => {
  for (const [name, repo] of Object.entries(REPOS))
    it(`${name}: no tracked file outside the excluded history carries the working name`, () => {
      expect(listOffenders(repo)).toEqual([]);
    });

  it("and the new name is actually there, in the places decision 1 names", expectNewNameInDecisionOnesPlaces);

  it("and on the home page, whose title says it", expectNewNameOnTheHomePage);

  it("the tagline and the disclaimer have one source, and both READMEs quote it", expectTaglineAndDisclaimerQuotedFromOneSource);
});
