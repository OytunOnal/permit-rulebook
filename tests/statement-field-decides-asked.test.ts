import { describe, expect, it } from "vitest";
import {
  answerLabel, evaluate, forEachCriterion, provenancedValuesOf,
  type Dataset, type Profile,
} from "permit-rulebook-data";
import { NOT_CHECKED_HEADING, STATUS_LABEL, sayAskedHeading } from "../src/lib/copy/verdict.js";
import { escapeHtml } from "../src/lib/escape-html.js";
import { PHONE } from "../scripts/browser/browser.mjs";
import { InterviewPage } from "../scripts/interview-page/interview-page.mjs";
import {
  PAINTED_AS_COMPOSED, readDrawnRoute, listEveryDrawnRoute, composePaintedAsComposedScript, findPlaced, composeVerdictOn, dropGlosses,
} from "./verdict-cards.js";
import { walkBuiltSite, skipReason } from "./browser-walk.js";
import { findRoute, findStatement } from "./route-of.js";
import { copyOfDataset } from "./copy-of-dataset.js";
import { SHIPPED_DATASET } from "./shipped-dataset.js";

/** A route's card on the verdict these answers read, its explainers taken
 * out: a card explains a shorthand on its first use on the screen. */
const drawCard = (d: Dataset, answers: Profile, route: string): string =>
  dropGlosses(readDrawnRoute(composeVerdictOn(d, answers), route));

/** The blocks a card's precondition markup draws: the not-checked list and
 * every asked block, each as its text. */
function readBlocks(html: string): { notChecked: string | null; asked: string[] } {
  const notChecked = html.match(new RegExp(`<div class="preconditions"><b>${NOT_CHECKED_HEADING}</b>([\\s\\S]*?)</div>`))?.[1] ?? null;
  const asked: string[] = [];
  const re = /<div class="preconditions asked"><b>([\s\S]*?)<\/b>([\s\S]*?)<\/div>/g;
  for (let m = re.exec(html); m; m = re.exec(html)) asked.push(`${m[1]} ${m[2]}`);
  return { notChecked, asked };
}

/** The eleven this suite decides, by id: the nine that name their question
 * and the two tenures that name none. What the sweep below holds the cards
 * to, so the test does not read the implementation's own key back. */
const DECIDED: { route: string; statement: string; field?: string }[] = [
  { route: "fr-talent-qualifie", statement: "employment-contract-of-more-than-three-months", field: "situation" },
  { route: "fr-talent-blue-card", statement: "employment-contract-of-at-least-six-months", field: "situation" },
  { route: "fr-talent-innovante", statement: "work-tied-to-the-research-and-development-project", field: "situation" },
  { route: "fr-talent-innovante", statement: "a-young-innovative-company-or-one-the-ministry-recognises", field: "fr_innovative_employer" },
  { route: "fr-talent-mission", statement: "a-move-inside-one-company-or-group", field: "situation" },
  { route: "es-researcher", statement: "hosting-agreement-or-contract-with-the-research-body", field: "situation" },
  { route: "nl-blue-card", statement: "employment-contract-valid-for-six-months", field: "situation" },
  { route: "nl-ict", statement: "three-months-with-the-company-outside-the-union", field: "situation" },
  { route: "de-researcher", statement: "hosting-agreement-with-a-research-facility", field: "situation" },
  { route: "de-ict-card", statement: "six-months-with-the-company-before-the-transfer" },
  { route: "fr-ict", statement: "six-months-with-the-group-already" },
];

/** Three readers, one per changed card: a researcher in Germany, a transferee
 * in Germany, a transferee in France. */
const RESEARCHER_DE: Profile = { destination: "de", situation: "research", citizenship: "TR" };
// The reader whose ICT tenure the situation question does not ask, so de-ict-card keeps it under not checked here.
const TRANSFEREE_DE: Profile = { destination: "de", situation: "ict", citizenship: "TR" };
// The same reader in France, so fr-ict's tenure is held to the same decision.
const TRANSFEREE_FR: Profile = { destination: "fr", situation: "ict", citizenship: "TR" };

/**
 * A statement names the question that asks it.
 *
 * s19 read "asked" off a shared sentence: a precondition whose quote a
 * criterion of the same route quoted verbatim was rendered as answered. Three
 * more shared a sentence by containment, and the sentence would have decided
 * two of them wrongly — de-ict-card's six months with the company wraps the
 * situation gate's own quote, and a tenure is not what the situation question
 * asks. The dataset now types the decision on the statement (`field`), and
 * the card reads that and nothing else.
 */
describe("the card reads the statement's field, not its sentence", () => {
  it("de-researcher: the hosting agreement moves into the asked block, beside the research answer", () => {
    expectResearcherHostingAgreementAsked();
  });

  it("de-ict-card: the tenure stays under not checked here for a transferee — the situation question asks a transfer, not the tenure", () => {
    expectTransfereeTenureNotChecked();
  });

  it("fr-ict: likewise", () => {
    const route = findRoute(SHIPPED_DATASET, "fr-ict");
    const tenure = findStatement(SHIPPED_DATASET, "fr-ict", "six-months-with-the-group-already");
    expect(tenure.field).toBeUndefined();
    const { notChecked, asked } = readBlocks(drawCard(SHIPPED_DATASET, TRANSFEREE_FR, route.id));
    expect(asked).toEqual([]);
    expect(notChecked).toContain(tenure.text);
  });

  it("the field decides, whatever the sentences do", () => {
    expectFieldDecidesWhateverTheSentences();
  });

  it("a field the reader has not declared is not asked of them — the heading that says so stays", () => {
    const route = findRoute(SHIPPED_DATASET, "de-researcher");
    const hosting = findStatement(SHIPPED_DATASET, "de-researcher", "hosting-agreement-with-a-research-facility");
    for (const answers of [{}, { destination: "de", citizenship: "TR" }] as Profile[]) {
      const { notChecked, asked } = readBlocks(drawCard(SHIPPED_DATASET, answers, route.id));
      expect(asked).toEqual([]);
      expect(notChecked).toContain(hosting.text);
    }
  });

  it("nothing else moves: every scored route draws exactly the asked blocks the eleven give it, and no other", () => {
    expectOnlyTheElevenDrawAskedBlocks();
  });
});

/** Checks de-researcher's hosting agreement names the situation question and is drawn in its asked block alone. */
function expectResearcherHostingAgreementAsked(): void {
  const route = findRoute(SHIPPED_DATASET, "de-researcher");
  const hosting = findStatement(SHIPPED_DATASET, "de-researcher", "hosting-agreement-with-a-research-facility");
  expect(hosting.field).toBe("situation");
  const { notChecked, asked } = readBlocks(drawCard(SHIPPED_DATASET, RESEARCHER_DE, route.id));
  expect(asked).toHaveLength(1);
  expect(asked[0]).toContain(sayAskedHeading(answerLabel(SHIPPED_DATASET, "situation", "research")));
  expect(asked[0]).toContain(hosting.text);
  // Nothing else is stated on the route, so the not-checked list is gone.
  expect(notChecked).toBeNull();
}

/** Checks de-ict-card's tenure names no question and stays under not checked here for a transferee. */
function expectTransfereeTenureNotChecked(): void {
  const route = findRoute(SHIPPED_DATASET, "de-ict-card");
  const tenure = findStatement(SHIPPED_DATASET, "de-ict-card", "six-months-with-the-company-before-the-transfer");
  expect(tenure.field).toBeUndefined();
  const { notChecked, asked } = readBlocks(drawCard(SHIPPED_DATASET, TRANSFEREE_DE, route.id));
  expect(asked).toEqual([]);
  expect(notChecked).toContain(tenure.text);
  expect(notChecked).toContain(findStatement(SHIPPED_DATASET, "de-ict-card", "transfer-longer-than-ninety-days").text);
}

/** Checks the statement's field alone decides asked: a struck quote stays asked, a struck field does not. */
function expectFieldDecidesWhateverTheSentences(): void {
  // The quote struck: still asked, because the field says so.
  const reworded = copyOfDataset();
  const es = findStatement(reworded, "es-researcher", "hosting-agreement-or-contract-with-the-research-body");
  es.source!.quote = "a sentence no criterion quotes";
  const esHtml = drawCard(reworded, { destination: "es", situation: "research", citizenship: "TR" }, "es-researcher");
  expect(readBlocks(esHtml).asked).toHaveLength(1);
  expect(readBlocks(esHtml).notChecked).toBeNull();
  // The field struck: not asked, though the criterion quotes the very sentence — the old key.
  const unfielded = copyOfDataset();
  const nl = findStatement(unfielded, "nl-blue-card", "employment-contract-valid-for-six-months");
  let verbatim = false;
  forEachCriterion(findRoute(unfielded, "nl-blue-card").criteria, (c) => {
    for (const p of provenancedValuesOf(c)) if (p.value.quote === nl.source!.quote) verbatim = true;
  });
  expect(verbatim).toBe(true);
  delete nl.field;
  const nlHtml = drawCard(unfielded, { destination: "nl", situation: "offer", citizenship: "TR" }, "nl-blue-card");
  expect(readBlocks(nlHtml).asked).toEqual([]);
  expect(readBlocks(nlHtml).notChecked).toContain(nl.text);
}

/** Checks every scored route draws exactly the asked blocks DECIDED gives it for a reader who declared a situation. */
function expectOnlyTheElevenDrawAskedBlocks(): void {
  // Held to the list above, not to the dataset's fields: a reader who has
  // declared a situation, and nothing the employer question could cover.
  const answers: Profile = { destination: "all", citizenship: "TR", situation: "offer", situation_country: "de" };
  const drawnRoutes = listEveryDrawnRoute(composeVerdictOn(SHIPPED_DATASET, answers));
  expect(drawnRoutes.length).toBe(evaluate(SHIPPED_DATASET, answers).length);
  for (const drawnRoute of drawnRoutes) {
    const decided = DECIDED.filter((d) => d.route === drawnRoute.route && d.field !== undefined && answers[d.field] !== undefined);
    const { asked } = readBlocks(dropGlosses(drawnRoute.html));
    expect(asked.length, drawnRoute.route).toBe(new Set(decided.map((d) => d.field)).size);
    for (const d of decided)
      expect(asked.join(" "), `${drawnRoute.route}: ${d.statement}`).toContain(escapeHtml(findStatement(SHIPPED_DATASET, d.route, d.statement).text));
  }
}

/** A transferee in Germany, every question the interview puts to them
 * answered, so the record restores straight to the verdict (s22). */
const transferee: Profile = { ...TRANSFEREE_DE, qualification: "none" };

describe("the transferee's ICT card, from the verdict", () => {
  it("a transferee in Germany reads the tenure under not checked here on the ICT card, the card met", () => {
    const verdict = composeVerdictOn(SHIPPED_DATASET, transferee);
    const ict = findPlaced(verdict, "de-ict-card");
    expect(ict?.kind).toBe("open");
    expect(ict!.html).toContain(`<span class="badge met">${STATUS_LABEL.met}</span>`);
    const card = dropGlosses(ict!.html);
    const tenure = findStatement(SHIPPED_DATASET, "de-ict-card", "six-months-with-the-company-before-the-transfer").text;
    expect(card.match(/<div class="preconditions">/g) ?? []).toHaveLength(1);
    const { notChecked, asked } = readBlocks(card);
    expect(notChecked).toContain(tenure);
    expect(asked).toEqual([]);
  });
});

/**
 * The browser: a transferee in Germany reads the ICT card at 390×844 with the
 * tenure under "not checked here", and nothing on the card called answered —
 * the card the case above reads, as the phone paints it.
 */
const skipped = skipReason();
if (skipped)
  process.stderr.write(`\n  !! THE TRANSFEREE'S ICT CARD WAS NOT SEEN IN A BROWSER: ${skipped}.\n     Run: npm run build && npm test\n\n`);

describe.skipIf(skipped !== null)("the transferee's ICT card, in the browser", () => {
  it("a transferee in Germany reads the tenure under not checked here on the ICT card at 390×844", async () => {
    const seen = await walkBuiltSite(async (site) => {
      const { page } = site;
      const interview = new InterviewPage(site);
      // The transferee's finished record, stored so the page restores straight to their verdict.
      await interview.seed(transferee, { done: true });
      await interview.open();
      return {
        state: await page.evaluate('document.getElementById("app").dataset.state'),
        painted: JSON.parse(await page.evaluate(composePaintedAsComposedScript(composeVerdictOn(SHIPPED_DATASET, transferee)))) as typeof PAINTED_AS_COMPOSED,
      };
    }, PHONE);
    expect(seen.state).toBe("results");
    expect(seen.painted).toEqual(PAINTED_AS_COMPOSED);
  }, 120_000);
});
