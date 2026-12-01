import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import rawDataset from "permit-rulebook-data/data/dataset.json";
import { remainingQuestions, type Dataset } from "permit-rulebook-data";
import { LINK_ARRIVAL_LINE, NO_SCRIPT_LINE, RETURNING_LINE } from "../src/lib/copy/interview.js";
import { interviewPage } from "../src/lib/interview-page.js";
import { questionCardHtml, renderStandInsOverQuestionOne } from "../src/lib/question.js";
import { FEEDBACK_PATH, url } from "../src/lib/site.js";
import { watchStateAt } from "./watch-state-at.js";
import { warnBuildNotTested, whyNoBuild } from "./why-no-build.js";

/**
 * The first paint: the page shipped `<main id="main"></main>` empty and a
 * 220 KB module drew the first question into it afterwards; everything below
 * moved down to make room. Now the screen is in the HTML the page's builder
 * draws (s10).
 */
// The dataset the renderer draws question one from, read as the build reads it.
const DATASET = rawDataset as unknown as Dataset;

/** Checks the box the build ships is byte for byte the renderer's question one with its stand-ins. */
function expectTheRenderersMarkup(dataset: Dataset, inMain: string): void {
  // Byte for byte, which is the whole claim: the label, the options, what
  // each one means and the help link are in the page because the renderer
  // put them there, so there is no second copy to drift.
  const questions = remainingQuestions(dataset, {});
  expect(inMain).toBe(questionCardHtml({
    dataset, question: questions[0], answers: {}, asked: [], editing: null,
    total: questions.length,
  }) + renderStandInsOverQuestionOne());
}

/** Checks the noscript box ships the product's one sentence saying JavaScript is missing. */
function expectTheNoScriptSentence(inMain: string): void {
  // Asserted as a sentence off the built page, not as the constant read back
  // to itself: emptying the copy line used to leave every case green and
  // ship `<noscript><p class="nojs"></p></noscript>` (Standards review;
  // ROADKEEPER_STANDARDS.md, Tests — a test asserts a decision, not content).
  const line = /<noscript>([\s\S]*?)<\/noscript>/.exec(inMain)?.[1] ?? "";
  const words = line.replace(/<[^>]*>/g, "").trim();
  expect(words, "the noscript box shipped empty").not.toBe("");
  expect(words.length, `too short to be a sentence: ${JSON.stringify(words)}`).toBeGreaterThan(20);
  expect(words, "it does not say what is missing").toMatch(/JavaScript/);
  expect(words, "not a sentence").toMatch(/\.$/);
  // And it is the product's one wording for it, said in the copy module.
  expect(words).toBe(NO_SCRIPT_LINE);
}

/** Checks each stand-in ships as the product's sentence for its reader. */
function expectAStandInSentencePerReader(inMain: string): void {
  // Asserted as sentences off the built page and not as the constants read
  // back to themselves: emptying either one has to turn this red, the way
  // emptying the noscript line does (ROADKEEPER_STANDARDS.md, Tests — a test
  // asserts a decision, not content). The decision is that a reader who is about to
  // have their screen replaced is told so, in words, rather than being shown
  // a question they have already answered.
  for (const [where, expected] of [
    ["stand-in-record", RETURNING_LINE],
    ["stand-in-link", LINK_ARRIVAL_LINE],
  ] as const) {
    const said = new RegExp(`<p class="stand-in ${where}">([^<]*)</p>`).exec(inMain)?.[1] ?? "";
    expect(said, `${where} shipped empty`).not.toBe("");
    expect(said.length, `${where} is too short to be a sentence: ${JSON.stringify(said)}`)
      .toBeGreaterThan(20);
    expect(said, `${where} is not a sentence`).toMatch(/[.!]$/);
    expect(said).toBe(expected);
  }
}

/**
 * The other half of the promise, read off the drawn page rather than measured:
 * the screen is there before any script is, and it is the renderer's own
 * output — not a second copy of the markup kept in step by hand.
 */
describe("the first question ships in the HTML (s10)", () => {
  const dataset = DATASET;
  // Nothing dated is read here; the pinned run only keeps a data update from moving the page.
  const { body } = interviewPage(dataset, watchStateAt("2026-09-15"));
  const inMain = /<main id="main">([\s\S]*?)<\/main>/.exec(body)?.[1] ?? "";

  it("is the very markup the renderer draws, drawn by the renderer", () => {
    expectTheRenderersMarkup(dataset, inMain);
  });

  it("tells a reader with no script, in a sentence, why they cannot answer it", () => {
    expectTheNoScriptSentence(inMain);
  });

  it("offers no feedback line: the cold / is a question, and the line is the verdict's (s13)", () => {
    // The line under the verdict — "Something to say about this result?" —
    // appears on a results screen only, never on a question, never before an
    // answer (`tests/s13-frame.test.ts`). The drawn first paint is question one
    // with nothing on the record, so the box the page paints must not link
    // the page the line leads to.
    expect(inMain, "the cold first paint links /feedback/").not.toContain(url(FEEDBACK_PATH));
    expect(inMain).not.toContain('class="say"');
  });

  it("carries a sentence for each reader whose screen is not the one it painted", () => {
    expectAStandInSentencePerReader(inMain);
  });
});

/** Why the built page cannot be read here, or null when it can. */
const noBuild = whyNoBuild("dist/index.html");
if (noBuild) warnBuildNotTested("the builder's parts in the built page", noBuild);

/** The policy's tag, which the frame writes only in a build: under the suite it draws none. */
const POLICY_TAG = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/;

/**
 * What the cases above cannot see: that the build places what the builder
 * draws. The page is drawn as the build draws it, on the live watch state.
 * The policy is the one piece the suite cannot draw; the CSP cases read it
 * off the build.
 */
describe.skipIf(noBuild !== null)("the built page is the builder's", () => {
  it("carries the builder's head, body and closing, each whole", () => {
    const shipped = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
    expect(shipped, "precondition: the built page carries its policy").toMatch(POLICY_TAG);
    const built = shipped.replace(POLICY_TAG, "");
    const { head, body, closing } = interviewPage(DATASET);
    expect(head, "precondition: the suite draws no policy").not.toMatch(POLICY_TAG);
    for (const [part, html] of Object.entries({ head, body, closing })) {
      expect(html.length, `the builder drew no ${part}`).toBeGreaterThan(0);
      expect(built.includes(html), `the built page does not carry the builder's ${part}`).toBe(true);
    }
  });
});
