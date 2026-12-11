import { describe, expect, it } from "vitest";
import type { Profile } from "permit-rulebook-data";
import { ABBREVIATIONS, createPageGlossary } from "../src/lib/gloss.js";
import { drawDeclaration } from "../src/lib/interview-screen/interview-screen.js";
import { replayRecord } from "../src/lib/arrival.js";
import { drawVerdict } from "../src/lib/verdict/verdict.js";
import { readPlainText } from "./text-of.js";
import { PAINTED_AS_COMPOSED, composePaintedAsComposedScript, composeVerdictFor } from "./verdict-cards.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { SHIPPED_DATASET } from "./shipped-dataset.js";
import { arrivalReads } from "../src/lib/data-package.js";

/**
 * A reader on a phone asked what "§" means (human walk, 2026-09-08).
 *
 * It is in the name of every German route, so it reaches a stranger on the
 * results card before any prose does — and the card is the screen most readers
 * see first. One first use per screen says it in words; after that the short
 * form stands, because a name repeated with its gloss stops being a name.
 *
 * The sign is read as a reader reads it, and carries no explainer anywhere.
 * What a citation still explains, on first use, is the act it names — in its
 * own form, in its own bracket, the number standing once in the citation.
 */

/** The words that are gone (amendment 6) — pinned absent, never present. */
const RETIRED_EXPLAINER = "§ = section";

/** Checks a citation that names an act says the act once, in the citation's own form, without the sign's words. */
function expectActSaidOnceInTheCitationsForm(): void {
  const glossary = createPageGlossary();
  // Outside a bracket, the act's words follow the citation in one form, the
  // form any abbreviation takes there: "§ 18g AufenthG (the Residence Act)"
  // (#151, story 25; the fix round, 2026-10-22).
  expect(glossary.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG (the Residence Act)");
  expect(createPageGlossary().prose("§ 18g AufenthG")).toBe(`§ 18g ${createPageGlossary().prose("AufenthG")}`);
  // And does not then explain AufenthG a second time.
  expect(glossary.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG");
  expect(createPageGlossary().prose("§ 6 BeschV")).toBe("§ 6 BeschV (the Employment Ordinance)");
  // Inside a name's own bracket the words follow the citation there.
  expect(createPageGlossary().section("Card (§ 6 BeschV)")).toBe("Card (§ 6 BeschV; BeschV = the Employment Ordinance)");
  for (const text of ["§ 18g AufenthG", "§ 6 BeschV", "Card (§ 6 BeschV)"])
    expect(createPageGlossary().prose(text), text).not.toContain(RETIRED_EXPLAINER);
}

/** Checks nothing inside a citation is expanded, and a run of several sections stays whole. */
function expectCitationsLeftWhole(): void {
  // A route is known by its name, and a citation is a string a person pastes
  // into a search box: "§ 19c / § 6 BeschV" has to survive whole (Spec
  // review, 2026-09-08; it used to cut the run in half). The act is named
  // only where one section cites it; a run of several adds nothing and
  // leaves the act for the prose after it.
  expect(createPageGlossary().section("Experienced worker (§ 19c / § 6 BeschV)"))
    .toBe("Experienced worker (§ 19c / § 6 BeschV)");
  for (const name of [
    "Experienced worker (§ 19c / § 6 BeschV)",
    "Opportunity Card (Chancenkarte, § 20a)",
    "Skilled worker — academic (§ 18b)",
  ])
    expect(createPageGlossary().section(name), name).toContain(name.slice(name.indexOf("§"), name.indexOf(")")));
}

describe("the section sign carries no explainer; the act it names is said once per page", () => {
  it("a citation naming no act is left exactly as written, first use or not", () => {
    const glossary = createPageGlossary();
    expect(glossary.prose("Researcher (§ 18d)")).toBe("Researcher (§ 18d)");
    expect(glossary.prose("Skilled worker — academic (§ 18b)")).toBe("Skilled worker — academic (§ 18b)");
    expect(createPageGlossary().prose("Skilled worker — academic (§ 18b)")).toBe("Skilled worker — academic (§ 18b)");
    expect(createPageGlossary().section("§ 18d states it")).toBe("§ 18d states it");
    expect(createPageGlossary().section("Opportunity Card (Chancenkarte, § 20a)")).toBe("Opportunity Card (Chancenkarte, § 20a)");
    // And nothing is spent by it: no key for the sign exists any more, so
    // every abbreviation is still explained on this page's first use of it.
    for (const [token, words] of ABBREVIATIONS) expect(glossary.prose(token), token).toBe(`${token} (${words})`);
  });

  it("keeps each page's memory its own: one page's first use spends nothing on another", () => {
    const first = createPageGlossary();
    const second = createPageGlossary();
    expect(first.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG (the Residence Act)");
    expect(first.section("Card (§ 6 BeschV)")).toBe("Card (§ 6 BeschV; BeschV = the Employment Ordinance)");
    expect(second.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG (the Residence Act)");
    expect(second.section("Card (§ 6 BeschV)")).toBe("Card (§ 6 BeschV; BeschV = the Employment Ordinance)");
    expect(first.prose("§ 18g AufenthG")).toBe("§ 18g AufenthG");
  });

  it("says the act where the citation names one, in the citation's own bracket, without the sign's words", () => {
    expectActSaidOnceInTheCitationsForm();
  });

  it("expands nothing inside a citation, and a run of several sections is left whole", () => {
    expectCitationsLeftWhole();
  });

  it("leaves text with no citation alone", () => {
    const glossary = createPageGlossary();
    expect(glossary.prose("EU Blue Card — general")).toBe("EU Blue Card — general");
    expect(glossary.prose("ICT Card — intra-corporate transfer (§ 19)")).toBe("ICT Card — intra-corporate transfer (§ 19)");
  });
});

/** A German profile that opens German routes, so the cards carry § names.
 * A real passport: the record keeps only answers a question offers (s25), and
 * the class the rules reason with was never one (Spec review, 2026-09-08). */
const GERMAN: Profile = {
  destination: "de", citizenship: "IN", situation: "offer",
  qualification: "degree", recognition_de: "recognized", occupation_shortage: "yes",
  experience_5y: "2plus", experience_7y: "3to5", german: "b1", funds_eur_month: "band_1", salary_eur_year: "band_4",
};

describe("the results card carries the sign without an explainer, from the verdict", () => {
  it("prints the § names bare — no explainer, no number restated (amendment 6)", () => {
    // The results screen's box and its ledger, as the verdict and the
    // declaration renderer compose them for the reader's record.
    const text = readPlainText(drawVerdict(composeVerdictFor(GERMAN)) + drawDeclaration(SHIPPED_DATASET, { answers: GERMAN, asked: Object.keys(GERMAN), currentField: null }));
    expect(text, "no German route name reached the card").toContain("§ 18");
    expect(text).not.toContain(RETIRED_EXPLAINER);
    expect(text).not.toMatch(/section [0-9]/);
    expect(text).not.toMatch(/\(§ [0-9]+[a-z]? \(section/);
  });
});

/** And the results card carries the sign bare, in the route names that cite it, as painted. */
const skipped = skipReason();
if (skipped)
  process.stderr.write([
    "",
    `  !! THE SECTION SIGN WAS NOT SEEN ON THE RESULTS CARD: ${skipped}.`,
    "     Run: npm run build && npm test",
    "",
    "",
  ].join("\n"));

describe.skipIf(skipped !== null)("the results card carries the sign without an explainer", () => {
  it("prints the § names bare — no explainer, no number restated (amendment 6)", async () => {
    // What the card says is the verdict's (the case above); the page paints
    // the verdict the record, as it restores, composes.
    const painted = await walkBuiltSite(async (site) => {
      const { page } = site;
      const interview = new InterviewPage(site);
      await interview.seed(GERMAN);
      await interview.open();
      const restored = replayRecord(arrivalReads, SHIPPED_DATASET, { answers: GERMAN, order: Object.keys(GERMAN) }).answers;
      return JSON.parse(await page.evaluate(composePaintedAsComposedScript(composeVerdictFor(restored))));
    }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as typeof PAINTED_AS_COMPOSED;

    expect(painted).toEqual(PAINTED_AS_COMPOSED);
  }, 180000);
});
