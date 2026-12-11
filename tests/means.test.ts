import { describe, expect, it } from "vitest";
import { SITUATION_FIELD, fieldOptions, optionMeans, phraseOf, type Profile } from "permit-rulebook-data";
import { sayWithStepHtml } from "../src/lib/copy/verdict.js";
import { readPlainText } from "./text-of.js";
import { PAINTED_AS_COMPOSED, sayAnswerWords, composePaintedAsComposedScript, listSteps, composeVerdictFor } from "./verdict-cards.js";
import { findLabel } from "./interview-on-site.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/**
 * The human's walk, 2026-09-08.
 *
 * Profile: the Netherlands, a transfer to the employer's branch there, a
 * Turkish passport, €5,942 or more, no Dutch degree, not a designated
 * institution, 30–35. The leverage box said "With a job offer → Highly skilled
 * migrant — 30 or older would be met", and the reader asked: I already have my
 * employer's branch there — doesn't that count as a job offer?
 *
 * It does not, and the two places that could have said so said nothing: the
 * answer he picked, and the step he was offered. Both say it now, and neither
 * names a country — the place comes from what he declared.
 */

// The human's walk above, answer for answer, so every case reads the profile the reader was standing on.
const WALK = {
  destination: "nl", citizenship: "TR", situation: "ict", salary_eur_month: "band_6",
  nl_recent_grad: "no", top200_grad: "no", age_band: "a30to35",
};

/** One of the situation question's answers, as the dataset holds it. */
const findSituationOption = (value: string) => {
  const option = fieldOptions(SHIPPED_DATASET, SITUATION_FIELD).find((o) => o.value === value);
  if (!option) throw new Error(`${SITUATION_FIELD} offers no answer ${value}`);
  return option;
};

/** A step's heading as a reader reads it, from the step's own words. */
const sayStepHeading = (stepWords: string): string => readPlainText(sayWithStepHtml(stepWords));

/** The job-offer step's heading: the answer's short words alone, no subject or place. */
const JOB_OFFER_HEADING = sayStepHeading(sayAnswerWords(SITUATION_FIELD, "offer"));

/** An answer's own sentence from the dataset, its {place} filled with a country's phrase. */
const sayMeansIn = (value: string, code: string): string =>
  findSituationOption(value).means!.split("{place}").join(`in ${phraseOf(code)}`);

describe("the answer and the step both say what they mean", () => {
  it("the sentence is the dataset's, with the reader's own place in it", () => {
    const said = optionMeans(findSituationOption("offer"), SHIPPED_DATASET, WALK);
    expect(said).toBe(sayMeansIn("offer", "NL"));
    // Derived, not typed: the same option reads differently for another reader.
    const elsewhere = optionMeans(findSituationOption("offer"), SHIPPED_DATASET, { destination: "de" });
    expect(elsewhere).toBe(sayMeansIn("offer", "DE"));
    expect(elsewhere).not.toBe(said);
  });

  it("the transfer answer says what it is, so the pair can be told apart", () => {
    const transfer = optionMeans(findSituationOption("ict"), SHIPPED_DATASET, WALK);
    expect(transfer).toBe(sayMeansIn("ict", "NL"));
    expect(transfer).not.toBe(optionMeans(findSituationOption("offer"), SHIPPED_DATASET, WALK));
  });

  it("an answer with nothing to distinguish adds nothing", () => {
    for (const value of ["research", "none"])
      expect(optionMeans(findSituationOption(value), SHIPPED_DATASET, WALK), value).toBe("");
  });
});

/** Still deciding where to go: every step forks per country, so each row has a
 * place of its own that the reader has not declared. A real passport, since
 * the record keeps only answers a question offers (s25). */
const EXPLORER = {
  destination: "all", citizenship: "IN", situation: "none",
  qualification: "degree", recognition_de: "recognized", occupation_shortage: "yes",
  experience_5y: "2plus", experience_7y: "3to5", german: "b1", funds_eur_month: "band_1",
  nl_recent_grad: "no", top200_grad: "no",
};

/** Each step card the verdict for these answers draws: its heading, and the
 * sentence beside it, or null where it has none. */
const listStepRows = (answers: Profile): { head: string; means: string | null }[] =>
  listSteps(composeVerdictFor(answers)).map((s) => {
    const means = /<p class="unlock-means">([\s\S]*?)<\/p>/.exec(s.html);
    return { head: readPlainText(/<h3>([\s\S]*?)<\/h3>/.exec(s.html)![1]!), means: means ? readPlainText(means[1]!) : null };
  });

describe("the step says what it means, from the verdict", () => {
  it("beside the step in the results: the walk's job-offer step says it, and no other step says anything", () => {
    const rows = listStepRows(WALK);
    const step = rows.find((r) => r.head.startsWith(JOB_OFFER_HEADING));
    expect(step, "the walk's leverage row is gone").toBeDefined();
    expect(step!.head, "the row is still scanned by its short step").toBe(JOB_OFFER_HEADING);
    // The offer answer's own sentence, in the place the reader declared.
    expect(step!.means).toBe(optionMeans(findSituationOption("offer"), SHIPPED_DATASET, { destination: "nl" }));
    // A step with nothing to distinguish stays one line; a hosting agreement
    // is an arranged answer, no step card at all (#175).
    expect(rows.filter((r) => r !== step).filter((r) => r.means !== null)).toEqual([]);
    const hostingHeading = sayStepHeading(sayAnswerWords(SITUATION_FIELD, "research"));
    expect(rows.find((r) => r.head.startsWith(hostingHeading))).toBeUndefined();
  });

  /**
   * The phone walk of 2026-09-08: a reader still deciding where to go was told
   * "With a job offer in your offer, transfer or agreement in Germany", and
   * under it a sentence about "an employer there itself" — the place wrong
   * once and stated twice, then missing from the sentence entirely.
   */
  it("a forked step names its country once, and its sentence says the same one", () => {
    const rows = listStepRows(EXPLORER);
    const germany = phraseOf("DE");
    const german = rows.find((r) => r.head.startsWith(JOB_OFFER_HEADING) && r.head.includes(germany));
    expect(german, "the German fork of the job-offer step is gone").toBeDefined();
    expect(german!.head).toBe(sayStepHeading(`${sayAnswerWords(SITUATION_FIELD, "offer")} in ${germany}`));
    expect(german!.means).toBe(optionMeans(findSituationOption("offer"), SHIPPED_DATASET, { destination: "de" }));
    // The offer country's answers are subjects, written to follow "Needs".
    const subjects = fieldOptions(SHIPPED_DATASET, "situation_country").map((o) => o.short!);
    for (const r of rows) {
      for (const subject of subjects)
        expect(r.head, "a heading is carrying a field's subject text").not.toContain(subject);
      if (r.means) expect(r.means, r.head).not.toContain(" there ");
    }
  });
});

/** And the page actually shows both, where the reader was standing. */
const skipped = skipReason();
if (skipped)
  process.stderr.write([
    "",
    `  !! THE ANSWER AND STEP WORDING WAS NOT SEEN ON THE PAGE: ${skipped}.`,
    "     Run: npm run build && npm test",
    "",
    "",
  ].join("\n"));

/** The situation question and its answers' sentences, and the walk's results as painted, read in the browser. */
async function readWhatThePageShowsWhereTheReaderStood() {
  return await walkBuiltSite(async (site) => {
    const { page } = site;
    const interview = new InterviewPage(site);
    // 1. The situation question, with the destination already declared.
    await interview.seed({ destination: "nl" });
    await interview.open();
    const { question, answers } = await interview.readScreen();
    const options = answers.map(({ value, means }) => ({ value, means }));

    // 2. The results the walk reached: the verdict whose step the case
    // above reads, as painted.
    await interview.seed(WALK);
    await interview.open();
    const painted = JSON.parse(await page.evaluate(composePaintedAsComposedScript(composeVerdictFor(WALK))));
    return { question, options, painted };
  }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as {
    question: string;
    options: { value: string; means: string | null }[];
    painted: typeof PAINTED_AS_COMPOSED;
  };
}

describe.skipIf(skipped !== null)("the page shows it where the reader was standing", () => {
  it("under the answer in the interview, and beside the step in the results", async () => {
    const seen = await readWhatThePageShowsWhereTheReaderStood();

    expect(seen.question).toBe(findLabel(SITUATION_FIELD));
    const values = seen.options.map((o) => o.value);
    expect(values, "the job-offer and transfer answers are not both offered").toEqual(
      expect.arrayContaining(["offer", "ict"]));
    // Each answer's line is its own sentence with the declared place filled
    // in, and an answer with nothing to settle carries none.
    expect(seen.options).toEqual(values.map((value) => ({
      value, means: optionMeans(findSituationOption(value), SHIPPED_DATASET, { destination: "nl" }) || null,
    })));

    // Beside the step: what the step says is the verdict's ("the step says
    // what it means, from the verdict"); the page paints it.
    expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
  }, 180000);
});
