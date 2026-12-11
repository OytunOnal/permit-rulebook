import { describe, expect, it } from "vitest";
import type { Profile } from "permit-rulebook-data";
import { createPageGlossary } from "../src/lib/gloss.js";
import { replayRecord } from "../src/lib/arrival.js";
import { readPlainText } from "./text-of.js";
import { PAINTED_AS_COMPOSED, listEveryDrawnRoute, composePaintedAsComposedScript, composeVerdictFor } from "./verdict-cards.js";
import { walkBuiltSite, skipReason, warnNotWalked } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { arrivalReads } from "../src/lib/data-package.js";

/**
 * Two things the interview did not do, walked in a browser.
 *
 * The help for "German recognition" arrived three screens after the question,
 * on a result card that had already assumed an answer (isolated v1-gate
 * critique, 2026-09-08, F13) — the reader was made to guess, then told where
 * she could have looked.
 *
 * And a verdict arrived on two answers that cannot both be true, with both of
 * them in the sidebar and nothing on the screen noticing (F7).
 */

/** The critique's own hostile walk: no qualification, and a degree from a
 * designated institution. */
const CONTRADICTED: Profile = {
  destination: "nl", citizenship: "IN", situation: "offer",
  qualification: "none", experience_5y: "lt2", experience_7y: "3to5", occupation_it: "yes",
  salary_eur_month: "band_6", age_band: "a30to35", nl_recent_grad: "no", top200_grad: "yes",
};
/** The same walk with the qualification answered consistently. */
const CONSISTENT: Profile = { ...CONTRADICTED, qualification: "degree" };

/** The clash lines a verdict draws above everything, as text. */
const readClashes = (answers: Profile): string[] =>
  [...composeVerdictFor(answers).notices.matchAll(/<p class="clash"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => readPlainText(m[1]!));

describe("two answers that cannot both be true, from the verdict", () => {
  it("says so when two answers cannot both be true, before any verdict", () => {
    // The dataset's own line for this pair: no qualification, and a degree
    // from a designated institution.
    const designated = SHIPPED_DATASET.contradictions!.find((c) => c.id === "designated-graduate-without-a-qualification")!;
    expect(readClashes(CONTRADICTED), "the screen still says nothing").toEqual([designated.say]);
    // It says it beside the verdicts, which are still shown: this reports on
    // the answers, it does not withhold the result.
    expect(listEveryDrawnRoute(composeVerdictFor(CONTRADICTED)).filter((c) => c.html.includes('<span class="badge ')).length).toBeGreaterThan(0);
    // And a reader whose answers agree is not accused of anything.
    expect(readClashes(CONSISTENT)).toEqual([]);
  });
});

const skipped = skipReason();
if (skipped) warnNotWalked("THE INTERVIEW", skipped);

/** In the page: the help under the question, and its link's address, as JSON. */
function readQuestionHelpInPage(): string {
  const help = document.querySelector(".qlearn");
  const link = document.querySelector<HTMLAnchorElement>(".qlearn a");
  return JSON.stringify({ help: help ? help.textContent!.trim() : null, href: link ? link.href : null });
}

/** Checks the German recognition question carries its Anabin lookup at the question itself. */
async function expectLookupAtTheRecognitionQuestion() {
  const seen = await walkBuiltSite(async (site) => {
    const interview = new InterviewPage(site);
    // Answered up to the German recognition question, and no further — with
    // a real passport, since the record keeps only answers a question
    // offers (s25) and the class the rules reason with was never one.
    await interview.seed({
      destination: "de", citizenship: "IN", situation: "offer",
      qualification: "degree", occupation_shortage: "yes",
    });
    await interview.open();
    const { question } = await interview.readScreen();
    return { question, ...JSON.parse(await site.page.evaluate(`(${readQuestionHelpInPage})()`)) };
  }, { viewport: { width: 1100, height: 900 }, mobile: false }) as
    { question: string; help: string | null; href: string | null };

  const recognition = SHIPPED_DATASET.fields.find((f) => f.id === "recognition_de")!;
  expect(seen.question).toContain(createPageGlossary().prose(recognition.label));
  expect(seen.help, "the question offers no way to find the answer out").toBeTruthy();
  expect(seen.help!).toContain(createPageGlossary().prose(recognition.learn!.label));
  expect(seen.href).toBe(recognition.learn!.url);
}

/** Checks the page paints the verdict as composed over the restored record, clashing or not. */
async function expectClashPaintedAsComposed() {
  // What the screen says, and that the verdicts still stand, is the
  // verdict's ("two answers that cannot both be true, from the verdict");
  // the page paints it, over the record as it restores it.
  const composePaintedScript = (answers: Profile) =>
    composePaintedAsComposedScript(composeVerdictFor(replayRecord(arrivalReads, SHIPPED_DATASET, { answers, order: Object.keys(answers) }).answers));
  const seen = await walkBuiltSite(async (site) => {
    const { page } = site;
    const interview = new InterviewPage(site);
    await interview.seed(CONTRADICTED);
    await interview.open();
    const contradicted = JSON.parse(await page.evaluate(composePaintedScript(CONTRADICTED)));
    await interview.seed(CONSISTENT);
    await interview.open();
    const consistent = JSON.parse(await page.evaluate(composePaintedScript(CONSISTENT)));
    return { contradicted, consistent };
  }, { viewport: { width: 1100, height: 900 }, mobile: false }) as Record<string, typeof PAINTED_AS_COMPOSED>;

  expect(seen.contradicted).toEqual(PAINTED_AS_COMPOSED);
  expect(seen.consistent).toEqual(PAINTED_AS_COMPOSED);
}

/**
 * The interview used to print "§" here — the shortage question's help cited
 * § 18g AufenthG — and glossed it on first use (Spec review, 2026-09-08),
 * so the link read "§ 18g AufenthG (§ = section; AufenthG = the Residence
 * Act) lists …": an explainer inside a link, underlined end to end (the
 * human's walk, 2026-09-17). The help is a link, and a link says what the
 * reader does there in the data's own words, with no citation in it (s28);
 * its other shorthand is explained on first use like the rest of the card
 * (#151, ruling 8).
 */
async function expectShortageHelpInTheDatasetsWords() {
  const seen = await walkBuiltSite(async (site) => {
    const interview = new InterviewPage(site);
    // `occupation_it` on the record: Germany asks it before the shortage
    // question since the shortage Blue Card's IT path reads it (#134), and
    // a reader out of IT is asked the shortage question next.
    await interview.seed({
      destination: "de", citizenship: "IN", situation: "offer",
      qualification: "degree", recognition_de: "recognized", occupation_it: "no",
    });
    await interview.open();
    const { question } = await interview.readScreen();
    return { question, ...JSON.parse(await site.page.evaluate(`(${readQuestionHelpInPage})()`)) };
  }, { viewport: { width: 1100, height: 900 }, mobile: false }) as
    { question: string; help: string | null; href: string | null };

  const shortage = SHIPPED_DATASET.fields.find((f) => f.id === "occupation_shortage")!;
  expect(seen.question).toContain(createPageGlossary().prose(shortage.label));
  expect(seen.help, "the shortage question offers no help at all").toBeTruthy();
  // The link's text is the label as the data wrote it, whole, glossed on
  // the card's memory: nothing above it on the card uses its shorthand.
  const door = shortage.learn!;
  expect(seen.help!).toContain(createPageGlossary().prose(door.label));
  // And no act was explained into it: no citation to explain.
  expect(seen.help!).not.toContain(createPageGlossary().prose("AufenthG"));
}

describe.skipIf(skipped !== null)("the interview helps where it asks", () => {
  it("puts the way to look an answer up at the question, not after it", expectLookupAtTheRecognitionQuestion, 180000);
  it("says so when two answers cannot both be true, before any verdict", expectClashPaintedAsComposed, 180000);
  it("prints the shortage question's help as the dataset's sentence, its shorthand explained and no act named", expectShortageHelpInTheDatasetsWords, 180000);
});
