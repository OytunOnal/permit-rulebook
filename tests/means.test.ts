import { describe, expect, it } from "vitest";
import dataset from "permit-rulebook-data/data/dataset.json";
import { SITUATION_FIELD, fieldOptions, optionMeans, phraseOf, type Dataset, type Profile } from "permit-rulebook-data";
import { withStepHtml } from "../src/lib/copy/verdict.js";
import { plainTextOf } from "./reader-pages.js";
import { PAINTED_AS_COMPOSED, answerWordsOf, paintedAsComposedScript, stepsIn, verdictFor } from "./verdict-cards.js";
import { findLabel } from "./interview-on-site.js";
import { withSite, skipReason } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";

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

const ds = dataset as unknown as Dataset;
const optionOf = (field: string, value: string) =>
  ds.fields.find((f) => f.id === field)!.options!.find((o) => o.value === value)!;

// The human's walk above, answer for answer, so every case reads the profile the reader was standing on.
const WALK = {
  destination: "nl", citizenship: "TR", situation: "ict", salary_eur_month: "band_6",
  nl_recent_grad: "no", top200_grad: "no", age_band: "a30to35",
};

/** One of the situation question's answers, as the dataset holds it. */
const situationOption = (value: string) => {
  const option = fieldOptions(ds, SITUATION_FIELD).find((o) => o.value === value);
  if (!option) throw new Error(`${SITUATION_FIELD} offers no answer ${value}`);
  return option;
};

/** A step's heading as a reader reads it, from the step's own words. */
const stepHeading = (stepWords: string): string => plainTextOf(withStepHtml(stepWords));

/** The job-offer step's heading: the answer's short words alone, no subject or place. */
const JOB_OFFER_HEADING = stepHeading(answerWordsOf(SITUATION_FIELD, "offer"));

describe("the answer and the step both say what they mean", () => {
  it("the sentence is the dataset's, with the reader's own place in it", () => {
    const said = optionMeans(optionOf("situation", "offer"), ds, WALK);
    expect(said).toContain("An employment contract directly with an employer in the Netherlands");
    // A reader already employed by the Dutch company from abroad has a job, not
    // an offer, and hesitated at the label (human, 2026-09-08).
    expect(said).toContain("including one you already hold");
    expect(said).toContain("not a transfer to a branch on a contract you hold abroad");
    // Derived, not typed: the same option reads differently for another reader.
    expect(optionMeans(optionOf("situation", "offer"), ds, { destination: "de" }))
      .toContain("an employer in Germany");
    expect(said).not.toContain("{place}");
  });

  it("the transfer answer says what it is, so the pair can be told apart", () => {
    const transfer = optionMeans(optionOf("situation", "ict"), ds, WALK);
    expect(transfer).toContain("Your contract stays with the company abroad");
    expect(transfer).toContain("in the Netherlands");
  });

  it("an answer with nothing to distinguish adds nothing", () => {
    for (const value of ["research", "none"])
      expect(optionMeans(optionOf("situation", value), ds, WALK), value).toBe("");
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
const stepRowsFor = (answers: Profile): { head: string; means: string | null }[] =>
  stepsIn(verdictFor(answers)).map((s) => {
    const means = /<p class="unlock-means">([\s\S]*?)<\/p>/.exec(s.html);
    return { head: plainTextOf(/<h3>([\s\S]*?)<\/h3>/.exec(s.html)![1]!), means: means ? plainTextOf(means[1]!) : null };
  });

describe("the step says what it means, from the verdict", () => {
  it("beside the step in the results: the walk's job-offer step says it, and no other step says anything", () => {
    const rows = stepRowsFor(WALK);
    const step = rows.find((r) => r.head.startsWith(JOB_OFFER_HEADING));
    expect(step, "the walk's leverage row is gone").toBeDefined();
    expect(step!.head, "the row is still scanned by its short step").toBe(JOB_OFFER_HEADING);
    // The offer answer's own sentence, in the place the reader declared.
    expect(step!.means).toBe(optionMeans(situationOption("offer"), ds, { destination: "nl" }));
    // A step with nothing to distinguish stays one line; a hosting agreement
    // is an arranged answer, no step card at all (#175).
    expect(rows.filter((r) => r !== step).filter((r) => r.means !== null)).toEqual([]);
    const hostingHeading = stepHeading(answerWordsOf(SITUATION_FIELD, "research"));
    expect(rows.find((r) => r.head.startsWith(hostingHeading))).toBeUndefined();
  });

  /**
   * The phone walk of 2026-09-08: a reader still deciding where to go was told
   * "With a job offer in your offer, transfer or agreement in Germany", and
   * under it a sentence about "an employer there itself" — the place wrong
   * once and stated twice, then missing from the sentence entirely.
   */
  it("a forked step names its country once, and its sentence says the same one", () => {
    const rows = stepRowsFor(EXPLORER);
    const germany = phraseOf("DE");
    const german = rows.find((r) => r.head.startsWith(JOB_OFFER_HEADING) && r.head.includes(germany));
    expect(german, "the German fork of the job-offer step is gone").toBeDefined();
    expect(german!.head).toBe(stepHeading(`${answerWordsOf(SITUATION_FIELD, "offer")} in ${germany}`));
    expect(german!.means).toBe(optionMeans(situationOption("offer"), ds, { destination: "de" }));
    // The offer country's answers are subjects, written to follow "Needs".
    const subjects = fieldOptions(ds, "situation_country").map((o) => o.short!);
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
async function whatThePageShowsWhereTheReaderStood() {
  return await withSite(async (site) => {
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
    const painted = JSON.parse(await page.evaluate(paintedAsComposedScript(verdictFor(WALK))));
    return { question, options, painted };
  }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as {
    question: string;
    options: { value: string; means: string | null }[];
    painted: typeof PAINTED_AS_COMPOSED;
  };
}

describe.skipIf(skipped !== null)("the page shows it where the reader was standing", () => {
  it("under the answer in the interview, and beside the step in the results", async () => {
    const seen = await whatThePageShowsWhereTheReaderStood();

    expect(seen.question).toBe(findLabel(SITUATION_FIELD));
    const values = seen.options.map((o) => o.value);
    expect(values, "the job-offer and transfer answers are not both offered").toEqual(
      expect.arrayContaining(["offer", "ict"]));
    // Each answer's line is its own sentence with the declared place filled
    // in, and an answer with nothing to settle carries none.
    expect(seen.options).toEqual(values.map((value) => ({
      value, means: optionMeans(situationOption(value), ds, { destination: "nl" }) || null,
    })));

    // Beside the step: what the step says is the verdict's ("the step says
    // what it means, from the verdict"); the page paints it.
    expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
  }, 180000);
});
