import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import dataset from "permit-rulebook-data/data/dataset.json";
import type { Dataset } from "permit-rulebook-data";
import { INTRO_SUBLINE, SHORT_SUBLINE } from "../src/lib/copy/interview.js";
import { makeInterviewPage } from "../src/lib/make-interview-page.js";
import { PINNED_WATCH_STATE } from "./watch-state-at.js";
import { drawPages } from "./reader-pages.js";
import { readSeenText } from "./text-of.js";
import { readText } from "./read-text.js";
import { runGit } from "../scripts/run-git.mjs";

/**
 * The comparison has no subject called "Code": the site says its answers "are
 * compared" against published rules, in the passive, so the claim (a
 * comparison by code, not a judgement by a person) stays without "Code" as
 * the sentence's subject.
 *
 * The sentences themselves are asserted beside `composeQuestionMasthead` and
 * `composeVerdict` in `screen.test.ts`. What is asserted here is that "Code" as
 * that subject is absent from everything a reader meets (the built site) and
 * from everything that writes it, so no page can carry it.
 */

const resolveHere = (url: string): string => fileURLToPath(new URL(url, import.meta.url));

/** "Code" as the comparison's subject, in either tense. */
const CODE_AS_SUBJECT = /\bCode compar/;

describe("the comparison has no subject called \"Code\"", () => {
  it("nothing under src/ writes \"Code compar\" — the sweep the scenario names, as a case", () => {
    // Run over what git tracks and what is new, so an untracked file under
    // src/ is inspected too.
    const root = resolveHere("..");
    const files = runGit(root, "ls-files", "--cached", "--others", "--exclude-standard", "src")
      .split("\n").map((l) => l.trim()).filter(Boolean);
    expect(files.length, "src/ has no files").toBeGreaterThan(5);
    const carrying = files.filter((f) => CODE_AS_SUBJECT.test(readText(join(root, f))));
    expect(carrying).toEqual([]);
  });

  it("neither standing promise on a question screen has \"Code\" as its subject", () => {
    expect(INTRO_SUBLINE).not.toMatch(CODE_AS_SUBJECT);
    expect(SHORT_SUBLINE).not.toMatch(CODE_AS_SUBJECT);
    expect(INTRO_SUBLINE).not.toMatch(/^Code\b/);
    expect(SHORT_SUBLINE).not.toMatch(/^Code\b/);
  });
});

describe("every page, as a reader meets it", () => {
  const pages = drawPages(PINNED_WATCH_STATE);

  it("no page carries \"Code compar\"", () => {
    expect(pages.length, "the builders drew too few pages").toBeGreaterThan(20);
    const carrying = pages.filter((p) => CODE_AS_SUBJECT.test(readSeenText(p.html)) || CODE_AS_SUBJECT.test(p.html));
    expect(carrying.map((p) => p.where)).toEqual([]);
  });
});

describe("the home page, as a reader meets it", () => {
  it("the cold / carries the new promise in its first paint — the masthead is server-rendered", () => {
    // Both standing forms are painted by the page's builder and the pre-paint
    // script picks one, so the HTML itself has to say the sentences: a module
    // that swapped them in afterwards would leave the first paint without them.
    const home = makeInterviewPage(dataset as unknown as Dataset, PINNED_WATCH_STATE);
    const words = readSeenText(home.body);
    expect(words).toContain(INTRO_SUBLINE);
    expect(words).toContain(SHORT_SUBLINE);
    expect(words).toContain("Your answers are compared against published rules");
  });
});
