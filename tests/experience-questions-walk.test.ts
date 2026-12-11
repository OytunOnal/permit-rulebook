import { describe, expect, it } from "vitest";
import { fillRouteSlots, type Profile } from "permit-rulebook-data";
import { STATUS_LABEL } from "../src/lib/copy/verdict.js";
import { sayResumedLine } from "../src/lib/copy/interview.js";
import { composePageGlossary } from "../src/lib/gloss.js";
import { walkFrom } from "./reader-pages.js";
import { readPlainText } from "./text-of.js";
import { type PageOnSite } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import {
  PAINTED_AS_COMPOSED, readCardBlocks, readDrawnRoute, composePaintedAsComposedScript, findPlaced, composeVerdictFor,
} from "./verdict-cards.js";
import { findRoute } from "./route-of.js";
import { FIVE, JOB_OFFER, SEVEN, ds, readCollapsedText, makeExperienceReader } from "./experience-reader.js";

/**
 * The experience ladder is two questions (v1.1 critique F2).
 *
 * One question with four rungs and a false implication (`y3in7 ⇒ y2in5`)
 * became two: how much related experience in the last five years, and how
 * much in the last seven. This file holds the walks: the interview walked
 * from a seeded record to the verdict, read from the verdict and in the
 * browser, and a record written before the split restored in the browser;
 * `experience-questions.test.ts` holds the cases read from the dataset and the drawn
 * HTML.
 */

/** The record the browser walks below start from: `occupation_it` is on it,
 * since Germany asks it before the experience questions now that the shortage
 * Blue Card's IT path reads it (#134). */
const SEEDED: Profile = {
  destination: "de", situation: "offer", qualification: "vocational", citizenship: "TR", recognition_de: "not_assessed",
  occupation_it: JOB_OFFER.occupation_it!,
};

/** The short label the dataset gives this field. */
const readShortLabel = (field: string): string => ds.fields.find((f) => f.id === field)!.short_label!;

/** The three ways the two questions are answered, and what each reads. */
const WAYS = [
  ["2plus", "3to5", { worker: STATUS_LABEL.met, tally: `${readShortLabel(FIVE)} +2` }],
  ["lt2", "3to5", { worker: STATUS_LABEL.hold, tally: null }],
  ["2plus", "5plus", { worker: STATUS_LABEL.met, tally: `${readShortLabel(SEVEN)} +3` }],
] as const;

/** The answers the interview ends on, from the seeded record, answering each
 * question it asks from the reader's profile. */
const readAnswersWalkedTo = (five: string, seven: string): Profile =>
  walkFrom(SEEDED, (q) => makeExperienceReader(five, seven)[q.field]!).answers;

/** The § 6 BeschV sentence the five-year rule quotes. */
const FIVE_YEAR_QUOTE = (() => {
  const route = findRoute(ds, "de-experienced-worker");
  const rule = route.criteria.find((c) => "field" in c && c.field === FIVE) as { source?: { quote: string } };
  return rule.source!.quote;
})();

describe("the walked results, from the verdict", () => {
  for (const [five, seven, expected] of WAYS)
    it(`${five} / ${seven}: the experienced worker is placed as ${expected.worker}, the Opportunity Card's tally ${expected.tally ?? "names no experience"}`, () => {
      const verdict = composeVerdictFor(readAnswersWalkedTo(five, seven));
      const worker = findPlaced(verdict, "de-experienced-worker");
      if (expected.worker === STATUS_LABEL.met) {
        expect(worker?.kind).toBe("open");
        expect(worker!.html).toContain(`<span class="badge met">${STATUS_LABEL.met}</span>`);
        // The § 6 BeschV sentence the rule quotes, on the met card, verbatim
        // from the dataset.
        expect(readPlainText(worker!.html)).toContain(FIVE_YEAR_QUOTE);
      } else {
        expect(worker?.kind).toBe("not-yet");
      }
      const tally = readCollapsedText(readCardBlocks(readDrawnRoute(verdict, "de-chancenkarte"), "points-line met", "points-line short"));
      expect(tally, "the Opportunity Card has no tally").not.toBe("");
      if (expected.tally) expect(tally).toContain(expected.tally);
      else {
        expect(tally).not.toContain(readShortLabel(FIVE));
        expect(tally).not.toContain(readShortLabel(SEVEN));
      }
    });
});

/**
 * The browser: the two questions answered three ways, by the buttons, to the
 * verdict the cases above read, as painted.
 */
const skipped = skipReason();
if (skipped)
  process.stderr.write(`\n  !! THE EXPERIENCE QUESTIONS WALK WAS NOT SEEN IN A BROWSER: ${skipped}.\n     Run: npm run build && npm test\n\n`);

/** In the page: the resumed line, or "" where none is drawn. */
function readResumedLine(): string {
  const p = document.querySelector("#main .resumed");
  return p ? (p.textContent ?? "").trim() : "";
}

// The page script that reads the resumed line: the cases check it counts the kept answers.
const RESUMED = `(${readResumedLine})()`;

/** Answer whatever question is on the screen from the profile, until the
 * verdict; then whether the page painted the verdict `painted` reads. */
async function walk(site: PageOnSite, profile: Profile, painted: string): Promise<{ asked: string[]; painted: typeof PAINTED_AS_COMPOSED }> {
  const interview = new InterviewPage(site);
  // Each label as its card draws it: the first words on the card, glossed
  // (#156), with any route it names said in full (#159).
  const byLabel = new Map(ds.fields.map((f) => [composePageGlossary().prose(fillRouteSlots(f.label, ds)), f.id]));
  const asked: string[] = [];
  for (let i = 0; i < 24; i++) {
    const { screen, question } = await interview.readScreen();
    if (screen === "results") break;
    const field = byLabel.get(question);
    if (!field) throw new Error(`no field for the question "${question}"`);
    asked.push(field);
    // A tap commits once the card's beat is over, and draws the next screen
    // in the task that handles it; the page is read once it is at rest.
    await interview.answer(field, profile[field]!);
  }
  return { asked, painted: JSON.parse(await site.page.evaluate(painted)) };
}

/** In the page: the field of each row the ledger lists, in order, joined by commas. */
function readLedgerFieldsInPage(): string {
  return [...document.querySelectorAll<HTMLElement>("#decl-list [data-field]")].map((r) => r.dataset.field).join(",");
}

describe.skipIf(skipped !== null)("in the browser", () => {
  for (const [five, seven, expected] of WAYS)
    it(`${five} / ${seven}: the experienced worker reads ${expected.worker}, the card's tally ${expected.tally ?? "names no experience"}`, async () => {
      const seen = await walkBuiltSite(async (site) => {
        const interview = new InterviewPage(site);
        await interview.seed(SEEDED);
        await interview.open();
        const resumed = await site.page.evaluate(RESUMED);
        const first = (await interview.readScreen()).question;
        const walked = await walk(site, makeExperienceReader(five, seven), composePaintedAsComposedScript(composeVerdictFor(readAnswersWalkedTo(five, seven))));
        return { resumed, first, ...walked };
      }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as
        { resumed: string; first: string; asked: string[]; painted: typeof PAINTED_AS_COMPOSED };
      expect(seen.resumed).toContain(sayResumedLine(Object.keys(SEEDED).length));
      expect(seen.first).toBe(ds.fields.find((f) => f.id === FIVE)!.label);
      expect(seen.asked.slice(0, 2)).toEqual([FIVE, SEVEN]);
      // Where the experienced worker stands, its quote and the Opportunity
      // Card's tally are the verdict's ("the walked results, from the
      // verdict"); the walk ends on that verdict, painted.
      expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
    }, 120_000);

  it("an old record with y3in7 restores without it and says how many answers were kept", async () => {
    const seen = await walkBuiltSite(async ({ page, url }) => {
      const interview = new InterviewPage({ page, url });
      await interview.seed({ ...SEEDED, experience: "y3in7", experience_7y: "yes" });
      await interview.open();
      await page.waitUntilAtRest();
      return {
        resumed: await page.evaluate(RESUMED),
        first: (await interview.readScreen()).question,
        rows: await page.evaluate(`(${readLedgerFieldsInPage})()`),
      };
    }, { viewport: { width: 1100, height: 1200 }, mobile: false }) as
      { resumed: string; first: string; rows: string };
    expect(seen.resumed).toContain(sayResumedLine(Object.keys(SEEDED).length));
    expect(seen.first).toBe(ds.fields.find((f) => f.id === FIVE)!.label);
    expect(seen.rows.split(",")).toEqual(Object.keys(SEEDED));
  }, 120_000);
});
